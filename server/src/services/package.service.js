const {
  Package,
  LayerConfiguration,
  RfiLayerState,
  ROLES,
  LAYERS,
  AUDIT_ACTIONS,
} = require('../models');
const { notFound, forbidden, unprocessable } = require('../utils/app-error');
const { runInTransaction } = require('../utils/transaction');
const { recordAudit } = require('./audit.service');
const { getPackageForUser, hasPackageAccess } = require('./access.service');

function packageAuditValues(roadPackage) {
  return {
    code: roadPackage.code,
    name: roadPackage.name,
    lengthM: roadPackage.lengthM,
    isActive: roadPackage.isActive,
  };
}

async function createPackage(actor, input) {
  return runInTransaction(async (session) => {
    const [roadPackage] = await Package.create(
      [{ code: input.code.toUpperCase(), name: input.name, lengthM: 20000 }],
      { session, ordered: true },
    );

    const layers = await LayerConfiguration.create(
      LAYERS.map((layer) => ({
        packageId: roadPackage._id,
        name: layer.name,
        order: layer.order,
        curingHours: 0,
      })),
      { session, ordered: true },
    );

    await RfiLayerState.create(
      layers.map((layer) => ({
        packageId: roadPackage._id,
        layerId: layer._id,
        nextSequence: 0,
        submissionLock: 0,
      })),
      { session, ordered: true },
    );

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.PACKAGE_CREATED,
        entityType: 'Package',
        entityId: roadPackage._id,
        oldValue: null,
        newValue: {
          ...packageAuditValues(roadPackage),
          layers: layers.map((layer) => ({
            name: layer.name,
            order: layer.order,
            curingHours: layer.curingHours,
          })),
        },
      },
      session,
    );

    return { ...roadPackage.toObject(), layers };
  });
}

async function listPackages(user) {
  const filter = user.role === ROLES.ADMIN ? {} : { _id: { $in: user.assignedPackages } };
  const packages = await Package.find(filter).sort({ code: 1 }).lean();
  return packages;
}

async function getPackage(user, packageId) {
  const roadPackage = await getPackageForUser(user, packageId);
  const layers = await LayerConfiguration.find({ packageId: roadPackage._id }).sort({ order: 1 });
  return { ...roadPackage.toObject(), layers };
}

async function updatePackage(actor, packageId, input) {
  return runInTransaction(async (session) => {
    const roadPackage = await Package.findById(packageId).session(session);
    if (!roadPackage) {
      throw notFound('The requested package was not found.', 'PACKAGE_NOT_FOUND');
    }

    const oldValue = packageAuditValues(roadPackage);
    if (input.name !== undefined) roadPackage.name = input.name;
    if (input.isActive !== undefined) roadPackage.isActive = input.isActive;
    await roadPackage.save({ session });

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.PACKAGE_UPDATED,
        entityType: 'Package',
        entityId: roadPackage._id,
        oldValue,
        newValue: packageAuditValues(roadPackage),
      },
      session,
    );

    return roadPackage;
  });
}

async function listLayers(user, packageId) {
  const roadPackage = await getPackageForUser(user, packageId);
  return LayerConfiguration.find({ packageId: roadPackage._id }).sort({ order: 1 });
}

async function getLayerForPackage(packageId, layerId, { session = null } = {}) {
  const query = LayerConfiguration.findOne({ _id: layerId, packageId });
  if (session) query.session(session);
  const layer = await query;

  if (!layer) {
    throw notFound(
      'The selected layer does not belong to this package.',
      'LAYER_NOT_FOUND',
    );
  }

  return layer;
}

// The (packageId, order) index is unique, so a swap parks the moved layer on a
// temporary order that no real layer uses before the two positions are set.
const TEMPORARY_ORDER = 0;

async function updateLayerConfiguration(actor, packageId, layerId, input) {
  return runInTransaction(async (session) => {
    const roadPackage = await Package.findById(packageId).session(session);
    if (!roadPackage) {
      throw notFound('The requested package was not found.', 'PACKAGE_NOT_FOUND');
    }

    const layer = await LayerConfiguration.findOne({ _id: layerId, packageId }).session(session);
    if (!layer) {
      throw notFound('The requested layer was not found.', 'LAYER_NOT_FOUND');
    }

    const oldOrder = layer.order;
    const oldCuringHours = layer.curingHours;
    let displacedLayer = null;

    if (input.order !== undefined && input.order !== oldOrder) {
      displacedLayer = await LayerConfiguration.findOne({
        packageId,
        order: input.order,
      }).session(session);

      if (!displacedLayer) {
        throw unprocessable(
          `No layer occupies position ${input.order} in this package.`,
          'LAYER_ORDER_UNAVAILABLE',
        );
      }

      await LayerConfiguration.updateOne(
        { _id: layer._id },
        { $set: { order: TEMPORARY_ORDER } },
        { session },
      );
      await LayerConfiguration.updateOne(
        { _id: displacedLayer._id },
        { $set: { order: oldOrder } },
        { session },
      );
      await LayerConfiguration.updateOne(
        { _id: layer._id },
        { $set: { order: input.order } },
        { session },
      );

      layer.order = input.order;
      displacedLayer.order = oldOrder;

      await recordAudit(
        {
          actor,
          action: AUDIT_ACTIONS.LAYER_ORDER_CHANGED,
          entityType: 'LayerConfiguration',
          entityId: layer._id,
          oldValue: { name: layer.name, order: oldOrder },
          newValue: {
            name: layer.name,
            order: layer.order,
            swappedWith: { name: displacedLayer.name, order: displacedLayer.order },
          },
        },
        session,
      );
    }

    if (input.curingHours !== undefined && input.curingHours !== oldCuringHours) {
      await LayerConfiguration.updateOne(
        { _id: layer._id },
        { $set: { curingHours: input.curingHours } },
        { session },
      );
      layer.curingHours = input.curingHours;

      await recordAudit(
        {
          actor,
          action: AUDIT_ACTIONS.CURING_CONFIGURATION_CHANGED,
          entityType: 'LayerConfiguration',
          entityId: layer._id,
          oldValue: { curingHours: oldCuringHours },
          newValue: { curingHours: layer.curingHours },
        },
        session,
      );
    }

    return layer;
  });
}

function assertPackageModificationAllowed(user) {
  if (user.role !== ROLES.ADMIN) {
    throw forbidden('Only an Admin can modify packages and layer configuration.');
  }
}

module.exports = {
  createPackage,
  listPackages,
  getPackage,
  updatePackage,
  listLayers,
  getLayerForPackage,
  updateLayerConfiguration,
  assertPackageModificationAllowed,
  hasPackageAccess,
};
