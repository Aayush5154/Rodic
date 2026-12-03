const {
  RFI,
  RfiLayerState,
  ROLES,
  RFI_STATUSES,
  APPROVED_RFI_STATUSES,
  LAYERS,
  AUDIT_ACTIONS,
} = require('../models');
const { validateChainageRange, formatChainageRange } = require('../utils/chainage');
const { mergeRanges, findMissingRanges } = require('../utils/ranges');
const {
  forbidden,
  notFound,
  conflict,
  unprocessable,
} = require('../utils/app-error');
const { runInTransaction } = require('../utils/transaction');
const { recordAudit } = require('./audit.service');
const { getPackageForUser, assertRfiAccess, rfiScopeForUser } = require('./access.service');
const { getLayerForPackage } = require('./package.service');
const { validateLowerLayer } = require('./layer-validation.service');
const { assertNoOverlap, acquireSubmissionLock } = require('./overlap.service');

function ensureRange(fromM, toM, maxM) {
  try {
    return validateChainageRange(fromM, toM, maxM);
  } catch (error) {
    throw unprocessable(error.message, 'INVALID_CHAINAGE_RANGE');
  }
}

function rfiAuditValues(rfi) {
  return {
    number: rfi.number,
    status: rfi.status,
    fromM: rfi.fromM,
    toM: rfi.toM,
    approvedRanges: (rfi.approvedRanges || []).map((range) => ({
      fromM: range.fromM,
      toM: range.toM,
    })),
    rejectedRanges: (rfi.rejectedRanges || []).map((range) => ({
      fromM: range.fromM,
      toM: range.toM,
      revisionRfiId: range.revisionRfiId,
    })),
    inspectionRemarks: rfi.inspectionRemarks,
    decisionRemarks: rfi.decisionRemarks,
    submittedAt: rfi.submittedAt,
    scheduledAt: rfi.scheduledAt,
    inspectedAt: rfi.inspectedAt,
    decisionAt: rfi.decisionAt,
  };
}

function buildBaseNumber(roadPackage, layer, sequence) {
  const layerDefinition = LAYERS.find((item) => item.name === layer.name);
  const layerCode = layerDefinition ? layerDefinition.code : layer.name.slice(0, 3).toUpperCase();
  return `${roadPackage.code}/${layerCode}/${String(sequence).padStart(4, '0')}`;
}

async function getMaxBaseSequence(packageId, layerId, session) {
  const rfis = await RFI.find({ packageId, layerId, revisionNumber: 0 })
    .select('baseNumber')
    .session(session)
    .lean();

  return rfis.reduce((maximum, rfi) => {
    const sequence = Number(rfi.baseNumber.split('/').at(-1));
    return Number.isInteger(sequence) ? Math.max(maximum, sequence) : maximum;
  }, 0);
}

async function getNextBaseSequence(packageId, layerId, session) {
  let state = await RfiLayerState.findOne({ packageId, layerId }).session(session);

  if (!state) {
    const nextSequence = await getMaxBaseSequence(packageId, layerId, session);
    try {
      const [created] = await RfiLayerState.create(
        [{ packageId, layerId, nextSequence, submissionLock: 0 }],
        { session, ordered: true },
      );
      state = created;
    } catch (error) {
      if (error.code !== 11000) throw error;
      state = await RfiLayerState.findOne({ packageId, layerId }).session(session);
    }
  }

  const updated = await RfiLayerState.findOneAndUpdate(
    { _id: state._id },
    { $inc: { nextSequence: 1 } },
    { new: true, session },
  );

  return updated.nextSequence;
}

async function getNextRevisionNumber(rootRfiId, session) {
  const latest = await RFI.findOne({ rootRfiId })
    .sort({ revisionNumber: -1 })
    .select('revisionNumber')
    .session(session)
    .lean();

  return (latest?.revisionNumber || 0) + 1;
}

function assertEngineer(actor) {
  if (actor.role !== ROLES.ENGINEER) {
    throw forbidden('Only an Engineer can perform this inspection action.', 'ENGINEER_ONLY');
  }
}

function assertContractor(actor) {
  if (actor.role !== ROLES.CONTRACTOR) {
    throw forbidden('Only a Contractor can perform this action.', 'CONTRACTOR_ONLY');
  }
}

function assertVersion(rfi, expectedVersion) {
  if (rfi.version !== expectedVersion) {
    throw conflict(
      'This RFI was modified by another user. Reload it and try again.',
      'VERSION_CONFLICT',
      { currentVersion: rfi.version, currentStatus: rfi.status },
    );
  }
}

function assertStatus(rfi, expectedStatus) {
  if (rfi.status !== expectedStatus) {
    throw conflict(
      `This action is not allowed while the RFI is ${rfi.status}; expected ${expectedStatus}.`,
      'INVALID_TRANSITION',
      { currentStatus: rfi.status, expectedStatus },
    );
  }
}

async function getRfiDocument(rfiId, session = null) {
  const query = RFI.findById(rfiId);
  if (session) query.session(session);
  const rfi = await query;
  if (!rfi) throw notFound('The requested RFI was not found.', 'RFI_NOT_FOUND');
  return rfi;
}

function populateRfi(query) {
  return query
    .populate('packageId', 'code name lengthM')
    .populate('layerId', 'name order curingHours')
    .populate('createdBy', 'name email role')
    .populate('submittedBy', 'name email role')
    .populate('scheduledBy', 'name email role')
    .populate('inspectedBy', 'name email role')
    .populate('decisionBy', 'name email role')
    .populate('approvedRanges.approvedBy', 'name email role')
    .populate('rejectedRanges.revisionRfiId', 'number status revisionNumber');
}

async function createRfi(actor, input) {
  assertContractor(actor);

  return runInTransaction(async (session) => {
    const roadPackage = await getPackageForUser(actor, input.packageId, { session });
    if (!roadPackage.isActive) {
      throw unprocessable('The selected package is inactive.', 'PACKAGE_INACTIVE');
    }

    const layer = await getLayerForPackage(roadPackage._id, input.layerId, { session });
    const range = ensureRange(input.fromM, input.toM, roadPackage.lengthM);

    await validateLowerLayer({
      packageId: roadPackage._id,
      layerId: layer._id,
      fromM: range.fromM,
      toM: range.toM,
      session,
    });

    await assertNoOverlap({
      packageId: roadPackage._id,
      layerId: layer._id,
      fromM: range.fromM,
      toM: range.toM,
      session,
    });

    const sequence = await getNextBaseSequence(roadPackage._id, layer._id, session);
    const baseNumber = buildBaseNumber(roadPackage, layer, sequence);
    const rfi = new RFI({
      packageId: roadPackage._id,
      layerId: layer._id,
      baseNumber,
      number: baseNumber,
      revisionNumber: 0,
      fromM: range.fromM,
      toM: range.toM,
      description: input.description || '',
      status: RFI_STATUSES.DRAFT,
      createdBy: actor._id,
    });
    rfi.rootRfiId = rfi._id;
    await rfi.save({ session });

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.RFI_CREATED,
        entityType: 'RFI',
        entityId: rfi._id,
        oldValue: null,
        newValue: rfiAuditValues(rfi),
      },
      session,
    );

    return rfi;
  });
}

async function updateDraft(actor, rfiId, input) {
  assertContractor(actor);

  return runInTransaction(async (session) => {
    const rfi = await getRfiDocument(rfiId, session);
    if (!rfi.createdBy.equals(actor._id)) {
      throw forbidden('Contractors can only edit their own RFIs.', 'RFI_ACCESS_DENIED');
    }
    assertStatus(rfi, RFI_STATUSES.DRAFT);
    assertVersion(rfi, input.expectedVersion);

    const roadPackage = await getPackageForUser(actor, rfi.packageId, { session });
    const nextLayerId = input.layerId || rfi.layerId;
    const layer = await getLayerForPackage(roadPackage._id, nextLayerId, { session });
    const range = ensureRange(
      input.fromM ?? rfi.fromM,
      input.toM ?? rfi.toM,
      roadPackage.lengthM,
    );

    await validateLowerLayer({
      packageId: roadPackage._id,
      layerId: layer._id,
      fromM: range.fromM,
      toM: range.toM,
      session,
    });

    await assertNoOverlap({
      packageId: roadPackage._id,
      layerId: layer._id,
      fromM: range.fromM,
      toM: range.toM,
      excludeRfiId: rfi._id,
      session,
    });

    const oldValue = rfiAuditValues(rfi);
    const updated = await RFI.findOneAndUpdate(
      {
        _id: rfi._id,
        version: input.expectedVersion,
        status: RFI_STATUSES.DRAFT,
        createdBy: actor._id,
      },
      {
        $set: {
          layerId: layer._id,
          fromM: range.fromM,
          toM: range.toM,
          description: input.description ?? rfi.description,
        },
        $inc: { version: 1 },
      },
      { new: true, session },
    );

    if (!updated) {
      throw conflict(
        'This RFI was modified by another user. Reload it and try again.',
        'VERSION_CONFLICT',
      );
    }

    // findOneAndUpdate bypasses document validators when custom validators rely
    // on `this`; validate the returned document inside the transaction so an
    // invalid write rolls back instead of persisting.
    await updated.validate();

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.RFI_UPDATED,
        entityType: 'RFI',
        entityId: updated._id,
        oldValue,
        newValue: rfiAuditValues(updated),
      },
      session,
    );

    return updated;
  });
}

async function submitRfi(actor, rfiId, { expectedVersion }) {
  assertContractor(actor);

  return runInTransaction(async (session) => {
    const rfi = await getRfiDocument(rfiId, session);
    if (!rfi.createdBy.equals(actor._id)) {
      throw forbidden('Contractors can only submit their own RFIs.', 'RFI_ACCESS_DENIED');
    }
    assertStatus(rfi, RFI_STATUSES.DRAFT);
    assertVersion(rfi, expectedVersion);

    // Serializes concurrent submissions in the same package/layer. The
    // transaction retry then re-reads the winning submission before checking
    // overlap, so two overlapping submissions cannot both succeed.
    await acquireSubmissionLock({
      packageId: rfi.packageId,
      layerId: rfi.layerId,
      session,
    });

    const fresh = await getRfiDocument(rfiId, session);
    assertStatus(fresh, RFI_STATUSES.DRAFT);
    assertVersion(fresh, expectedVersion);

    await validateLowerLayer({
      packageId: fresh.packageId,
      layerId: fresh.layerId,
      fromM: fresh.fromM,
      toM: fresh.toM,
      session,
    });

    await assertNoOverlap({
      packageId: fresh.packageId,
      layerId: fresh.layerId,
      fromM: fresh.fromM,
      toM: fresh.toM,
      excludeRfiId: fresh._id,
      session,
    });

    const now = new Date();
    const oldValue = rfiAuditValues(fresh);
    const updated = await RFI.findOneAndUpdate(
      { _id: fresh._id, version: expectedVersion, status: RFI_STATUSES.DRAFT },
      {
        $set: {
          status: RFI_STATUSES.SUBMITTED,
          submittedBy: actor._id,
          submittedAt: now,
        },
        $inc: { version: 1 },
      },
      { new: true, session },
    );

    if (!updated) {
      throw conflict(
        'This RFI was modified by another user. Reload it and try again.',
        'VERSION_CONFLICT',
      );
    }

    // findOneAndUpdate bypasses document validators when custom validators rely
    // on `this`; validate the returned document inside the transaction so an
    // invalid write rolls back instead of persisting.
    await updated.validate();

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.RFI_SUBMITTED,
        entityType: 'RFI',
        entityId: updated._id,
        oldValue,
        newValue: rfiAuditValues(updated),
      },
      session,
    );

    return updated;
  });
}

async function scheduleInspection(actor, rfiId, { expectedVersion, scheduledFor }) {
  assertEngineer(actor);

  return runInTransaction(async (session) => {
    const rfi = await getRfiDocument(rfiId, session);
    assertRfiAccess(actor, rfi);
    assertStatus(rfi, RFI_STATUSES.SUBMITTED);
    assertVersion(rfi, expectedVersion);

    if (!(scheduledFor instanceof Date) || Number.isNaN(scheduledFor.getTime())) {
      throw unprocessable('A valid inspection date is required.', 'INVALID_INSPECTION_DATE');
    }
    if (scheduledFor <= new Date()) {
      throw unprocessable('The inspection must be scheduled in the future.', 'INSPECTION_DATE_IN_PAST');
    }

    const oldValue = rfiAuditValues(rfi);
    const now = new Date();
    const updated = await RFI.findOneAndUpdate(
      { _id: rfi._id, version: expectedVersion, status: RFI_STATUSES.SUBMITTED },
      {
        $set: {
          status: RFI_STATUSES.SCHEDULED,
          scheduledBy: actor._id,
          scheduledAt: now,
          scheduledFor,
        },
        $inc: { version: 1 },
      },
      { new: true, session },
    );

    if (!updated) {
      throw conflict(
        'This RFI was modified by another user. Reload it and try again.',
        'VERSION_CONFLICT',
      );
    }

    // findOneAndUpdate bypasses document validators when custom validators rely
    // on `this`; validate the returned document inside the transaction so an
    // invalid write rolls back instead of persisting.
    await updated.validate();

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.INSPECTION_SCHEDULED,
        entityType: 'RFI',
        entityId: updated._id,
        oldValue,
        newValue: rfiAuditValues(updated),
      },
      session,
    );

    return updated;
  });
}

async function completeInspection(actor, rfiId, { expectedVersion, inspectionRemarks }) {
  assertEngineer(actor);

  return runInTransaction(async (session) => {
    const rfi = await getRfiDocument(rfiId, session);
    assertRfiAccess(actor, rfi);
    assertStatus(rfi, RFI_STATUSES.SCHEDULED);
    assertVersion(rfi, expectedVersion);

    const oldValue = rfiAuditValues(rfi);
    const now = new Date();
    const updated = await RFI.findOneAndUpdate(
      { _id: rfi._id, version: expectedVersion, status: RFI_STATUSES.SCHEDULED },
      {
        $set: {
          status: RFI_STATUSES.INSPECTED,
          inspectedBy: actor._id,
          inspectedAt: now,
          inspectionRemarks: inspectionRemarks || '',
        },
        $inc: { version: 1 },
      },
      { new: true, session },
    );

    if (!updated) {
      throw conflict(
        'This RFI was modified by another user. Reload it and try again.',
        'VERSION_CONFLICT',
      );
    }

    // findOneAndUpdate bypasses document validators when custom validators rely
    // on `this`; validate the returned document inside the transaction so an
    // invalid write rolls back instead of persisting.
    await updated.validate();

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.INSPECTION_COMPLETED,
        entityType: 'RFI',
        entityId: updated._id,
        oldValue,
        newValue: rfiAuditValues(updated),
      },
      session,
    );

    return updated;
  });
}

async function approveRfi(actor, rfiId, { expectedVersion, decisionRemarks }) {
  assertEngineer(actor);

  return runInTransaction(async (session) => {
    const rfi = await getRfiDocument(rfiId, session);
    assertRfiAccess(actor, rfi);
    assertStatus(rfi, RFI_STATUSES.INSPECTED);
    assertVersion(rfi, expectedVersion);

    const now = new Date();
    const oldValue = rfiAuditValues(rfi);
    const updated = await RFI.findOneAndUpdate(
      { _id: rfi._id, version: expectedVersion, status: RFI_STATUSES.INSPECTED },
      {
        $set: {
          status: RFI_STATUSES.APPROVED,
          decisionBy: actor._id,
          decisionAt: now,
          decisionRemarks: decisionRemarks || '',
          approvedRanges: [
            {
              fromM: rfi.fromM,
              toM: rfi.toM,
              approvedAt: now,
              approvedBy: actor._id,
            },
          ],
          rejectedRanges: [],
        },
        $inc: { version: 1 },
      },
      { new: true, session },
    );

    if (!updated) {
      throw conflict(
        'This RFI was modified by another user. Reload it and try again.',
        'VERSION_CONFLICT',
      );
    }

    // findOneAndUpdate bypasses document validators when custom validators rely
    // on `this`; validate the returned document inside the transaction so an
    // invalid write rolls back instead of persisting.
    await updated.validate();

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.RFI_APPROVED,
        entityType: 'RFI',
        entityId: updated._id,
        oldValue,
        newValue: rfiAuditValues(updated),
      },
      session,
    );

    return updated;
  });
}

async function rejectRfi(actor, rfiId, { expectedVersion, decisionRemarks }) {
  assertEngineer(actor);

  return runInTransaction(async (session) => {
    const rfi = await getRfiDocument(rfiId, session);
    assertRfiAccess(actor, rfi);
    assertStatus(rfi, RFI_STATUSES.INSPECTED);
    assertVersion(rfi, expectedVersion);

    const now = new Date();
    const oldValue = rfiAuditValues(rfi);
    const updated = await RFI.findOneAndUpdate(
      { _id: rfi._id, version: expectedVersion, status: RFI_STATUSES.INSPECTED },
      {
        $set: {
          status: RFI_STATUSES.REJECTED,
          decisionBy: actor._id,
          decisionAt: now,
          decisionRemarks: decisionRemarks || '',
          approvedRanges: [],
          rejectedRanges: [{ fromM: rfi.fromM, toM: rfi.toM, revisionRfiId: null }],
        },
        $inc: { version: 1 },
      },
      { new: true, session },
    );

    if (!updated) {
      throw conflict(
        'This RFI was modified by another user. Reload it and try again.',
        'VERSION_CONFLICT',
      );
    }

    // findOneAndUpdate bypasses document validators when custom validators rely
    // on `this`; validate the returned document inside the transaction so an
    // invalid write rolls back instead of persisting.
    await updated.validate();

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.RFI_REJECTED,
        entityType: 'RFI',
        entityId: updated._id,
        oldValue,
        newValue: rfiAuditValues(updated),
      },
      session,
    );

    return updated;
  });
}

function normalizeApprovedRanges(rfi, approvedRanges) {
  const ranges = approvedRanges.map((range) => {
    if (range.fromM < rfi.fromM || range.toM > rfi.toM) {
      throw unprocessable(
        `Approved range ${formatChainageRange(range)} is outside the requested RFI range.`,
        'APPROVED_RANGE_OUTSIDE_REQUEST',
      );
    }
    return ensureRange(range.fromM, range.toM, rfi.toM);
  });

  return mergeRanges(ranges);
}

async function partialApproveRfi(actor, rfiId, { expectedVersion, approvedRanges, decisionRemarks }) {
  assertEngineer(actor);

  return runInTransaction(async (session) => {
    const rfi = await getRfiDocument(rfiId, session);
    assertRfiAccess(actor, rfi);
    assertStatus(rfi, RFI_STATUSES.INSPECTED);
    assertVersion(rfi, expectedVersion);

    const normalizedApproved = normalizeApprovedRanges(rfi, approvedRanges);
    const rejected = findMissingRanges(
      { fromM: rfi.fromM, toM: rfi.toM },
      normalizedApproved,
    );

    if (rejected.length === 0) {
      throw conflict(
        'The approved ranges cover the full request. Use the full approval action instead.',
        'USE_FULL_APPROVAL',
      );
    }

    const now = new Date();
    const nextRevisionNumber = await getNextRevisionNumber(rfi.rootRfiId, session);
    const revisions = [];
    const rejectedRanges = [];

    for (let index = 0; index < rejected.length; index += 1) {
      const rejectedRange = rejected[index];
      const revisionNumber = nextRevisionNumber + index;
      const revision = new RFI({
        packageId: rfi.packageId,
        layerId: rfi.layerId,
        rootRfiId: rfi.rootRfiId,
        parentRfiId: rfi._id,
        baseNumber: rfi.baseNumber,
        number: `${rfi.baseNumber}/R${revisionNumber}`,
        revisionNumber,
        fromM: rejectedRange.fromM,
        toM: rejectedRange.toM,
        description: `Revision for rejected stretch ${formatChainageRange(rejectedRange)}.`,
        status: RFI_STATUSES.DRAFT,
        createdBy: rfi.createdBy,
      });
      await revision.save({ session });
      revisions.push(revision);
      rejectedRanges.push({
        fromM: rejectedRange.fromM,
        toM: rejectedRange.toM,
        revisionRfiId: revision._id,
      });

      await recordAudit(
        {
          actor,
          action: AUDIT_ACTIONS.RFI_REVISION_CREATED,
          entityType: 'RFI',
          entityId: revision._id,
          oldValue: null,
          newValue: rfiAuditValues(revision),
        },
        session,
      );
    }

    const oldValue = rfiAuditValues(rfi);
    const updated = await RFI.findOneAndUpdate(
      { _id: rfi._id, version: expectedVersion, status: RFI_STATUSES.INSPECTED },
      {
        $set: {
          status: RFI_STATUSES.PARTLY_APPROVED,
          decisionBy: actor._id,
          decisionAt: now,
          decisionRemarks: decisionRemarks || '',
          approvedRanges: normalizedApproved.map((range) => ({
            ...range,
            approvedAt: now,
            approvedBy: actor._id,
          })),
          rejectedRanges,
        },
        $inc: { version: 1 },
      },
      { new: true, session },
    );

    if (!updated) {
      throw conflict(
        'This RFI was modified by another user. Reload it and try again.',
        'VERSION_CONFLICT',
      );
    }

    // findOneAndUpdate bypasses document validators when custom validators rely
    // on `this`; validate the returned document inside the transaction so an
    // invalid write rolls back instead of persisting.
    await updated.validate();

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.RFI_PARTLY_APPROVED,
        entityType: 'RFI',
        entityId: updated._id,
        oldValue,
        newValue: rfiAuditValues(updated),
      },
      session,
    );

    return { rfi: updated, revisions };
  });
}

async function createRevision(actor, rfiId, input) {
  assertContractor(actor);

  return runInTransaction(async (session) => {
    const parent = await getRfiDocument(rfiId, session);
    if (!parent.createdBy.equals(actor._id)) {
      throw forbidden('Contractors can only revise their own RFIs.', 'RFI_ACCESS_DENIED');
    }
    assertStatus(parent, RFI_STATUSES.REJECTED);

    const fromM = input.fromM ?? parent.fromM;
    const toM = input.toM ?? parent.toM;
    if (fromM < parent.fromM || toM > parent.toM) {
      throw unprocessable(
        'A revision must stay within the rejected RFI range.',
        'REVISION_OUTSIDE_PARENT',
      );
    }
    const range = ensureRange(fromM, toM, parent.toM);

    await validateLowerLayer({
      packageId: parent.packageId,
      layerId: parent.layerId,
      fromM: range.fromM,
      toM: range.toM,
      session,
    });

    await assertNoOverlap({
      packageId: parent.packageId,
      layerId: parent.layerId,
      fromM: range.fromM,
      toM: range.toM,
      session,
    });

    const revisionNumber = await getNextRevisionNumber(parent.rootRfiId, session);
    const revision = new RFI({
      packageId: parent.packageId,
      layerId: parent.layerId,
      rootRfiId: parent.rootRfiId,
      parentRfiId: parent._id,
      baseNumber: parent.baseNumber,
      number: `${parent.baseNumber}/R${revisionNumber}`,
      revisionNumber,
      fromM: range.fromM,
      toM: range.toM,
      description: input.description || `Revision of ${parent.number}.`,
      status: RFI_STATUSES.DRAFT,
      createdBy: actor._id,
    });
    await revision.save({ session });

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.RFI_REVISION_CREATED,
        entityType: 'RFI',
        entityId: revision._id,
        oldValue: null,
        newValue: rfiAuditValues(revision),
      },
      session,
    );

    return revision;
  });
}

async function listRfis(actor, filters) {
  const filter = { ...rfiScopeForUser(actor) };
  if (filters.packageId) {
    await getPackageForUser(actor, filters.packageId);
    filter.packageId = filters.packageId;
  }
  if (filters.layerId) filter.layerId = filters.layerId;
  if (filters.status) filter.status = filters.status;
  if (filters.search) {
    filter.$or = [
      { number: { $regex: filters.search, $options: 'i' } },
      { description: { $regex: filters.search, $options: 'i' } },
    ];
  }

  const skip = (filters.page - 1) * filters.limit;
  const [rfis, total] = await Promise.all([
    populateRfi(RFI.find(filter).sort({ createdAt: -1 }).skip(skip).limit(filters.limit)),
    RFI.countDocuments(filter),
  ]);

  return {
    rfis,
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit) || 0,
    },
  };
}

async function getRfi(actor, rfiId) {
  const rfi = await populateRfi(RFI.findById(rfiId));
  if (!rfi) throw notFound('The requested RFI was not found.', 'RFI_NOT_FOUND');
  assertRfiAccess(actor, rfi);
  return rfi;
}

async function listRevisions(actor, rfiId) {
  const rfi = await getRfiDocument(rfiId);
  assertRfiAccess(actor, rfi);
  return populateRfi(
    RFI.find({ rootRfiId: rfi.rootRfiId }).sort({ revisionNumber: 1 }),
  );
}

async function listRfiAudit(actor, rfiId) {
  const rfi = await getRfiDocument(rfiId);
  assertRfiAccess(actor, rfi);

  const rootAndRevisions = await RFI.find({ rootRfiId: rfi.rootRfiId }).select('_id').lean();
  const ids = rootAndRevisions.map((item) => item._id);

  return require('../models').AuditLog.find({
    entityType: 'RFI',
    entityId: { $in: ids },
  })
    .sort({ timestamp: 1 })
    .populate('userId', 'name email role')
    .lean();
}

module.exports = {
  createRfi,
  updateDraft,
  submitRfi,
  scheduleInspection,
  completeInspection,
  approveRfi,
  rejectRfi,
  partialApproveRfi,
  createRevision,
  listRfis,
  getRfi,
  listRevisions,
  listRfiAudit,
  getNextBaseSequence,
  getNextRevisionNumber,
};
