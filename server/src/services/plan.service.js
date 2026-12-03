const { LayerConfiguration, MonthlyPlan, ROLES, AUDIT_ACTIONS } = require('../models');
const { forbidden, unprocessable } = require('../utils/app-error');
const { runInTransaction } = require('../utils/transaction');
const { getPackageForUser } = require('./access.service');
const { recordAudit } = require('./audit.service');

function assertPlanEditor(actor) {
  if (![ROLES.PROJECT_MANAGER, ROLES.ADMIN].includes(actor.role)) {
    throw forbidden(
      'Only a Project Manager or Admin can load the monthly plan.',
      'PLAN_EDIT_FORBIDDEN',
    );
  }
}

async function listMonthlyPlans(user, packageId) {
  const roadPackage = await getPackageForUser(user, packageId);
  const layers = await LayerConfiguration.find({ packageId: roadPackage._id })
    .sort({ order: 1 })
    .lean();
  const layerById = new Map(layers.map((layer) => [layer._id.toString(), layer]));

  const plans = await MonthlyPlan.find({ packageId: roadPackage._id }).lean();
  return plans
    .map((plan) => ({
      id: plan._id,
      layerId: plan.layerId,
      layerName: layerById.get(plan.layerId.toString())?.name || 'Unknown layer',
      layerOrder: layerById.get(plan.layerId.toString())?.order || 0,
      month: plan.month,
      plannedM: plan.plannedM,
    }))
    .sort(
      (first, second) =>
        first.layerOrder - second.layerOrder || first.month.localeCompare(second.month),
    );
}

async function updateMonthlyPlans(actor, packageId, { plans }) {
  assertPlanEditor(actor);

  return runInTransaction(async (session) => {
    const roadPackage = await getPackageForUser(actor, packageId, { session });
    const layers = await LayerConfiguration.find({ packageId: roadPackage._id })
      .session(session)
      .lean();
    const layerById = new Map(layers.map((layer) => [layer._id.toString(), layer]));

    for (const plan of plans) {
      if (!layerById.has(plan.layerId.toString())) {
        throw unprocessable(
          `Layer ${plan.layerId} does not belong to this package.`,
          'LAYER_NOT_FOUND',
        );
      }
    }

    const existing = await MonthlyPlan.find({
      packageId: roadPackage._id,
      $or: plans.map((plan) => ({
        layerId: plan.layerId,
        month: plan.month,
      })),
    })
      .session(session)
      .lean();

    const oldValue = existing.map((plan) => ({
      layerId: plan.layerId,
      month: plan.month,
      plannedM: plan.plannedM,
    }));
    const newValue = [];

    for (const plan of plans) {
      const updated = await MonthlyPlan.findOneAndUpdate(
        {
          packageId: roadPackage._id,
          layerId: plan.layerId,
          month: plan.month,
        },
        {
          $set: { plannedM: plan.plannedM },
          $setOnInsert: { createdBy: actor._id },
        },
        {
          upsert: true,
          new: true,
          session,
          setDefaultsOnInsert: true,
        },
      );

      newValue.push({
        layerId: updated.layerId,
        month: updated.month,
        plannedM: updated.plannedM,
      });
    }

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.MONTHLY_PLAN_UPDATED,
        entityType: 'Package',
        entityId: roadPackage._id,
        oldValue: { plans: oldValue },
        newValue: { plans: newValue },
      },
      session,
    );

    return newValue;
  });
}

module.exports = {
  listMonthlyPlans,
  updateMonthlyPlans,
};
