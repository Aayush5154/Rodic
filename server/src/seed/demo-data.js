const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { seedDemoPassword } = require('../config/env');
const {
  User,
  Package,
  LayerConfiguration,
  RFI,
  RfiLayerState,
  MonthlyPlan,
  AuditLog,
  ROLES,
  RFI_STATUSES,
  AUDIT_ACTIONS,
  LAYERS,
} = require('../models');

const CURING_HOURS = {
  Embankment: 0,
  Subgrade: 0,
  GSB: 24,
  WMM: 0,
  DBM: 72,
  BC: 0,
};

const MONTHLY_TARGETS = {
  Embankment: [4000, 4000, 4000],
  Subgrade: [3000, 3000, 3000],
  GSB: [2000, 3000, 4000],
  WMM: [1000, 2000, 2000],
  DBM: [0, 1000, 1500],
  BC: [0, 500, 1000],
};

function workflowFields(status, users, createdAt) {
  const submittedAt = new Date(createdAt.getTime() + 60 * 60 * 1000);
  const scheduledAt = new Date(createdAt.getTime() + 2 * 60 * 60 * 1000);
  const inspectedAt = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000);
  const decisionAt = new Date(createdAt.getTime() + 25 * 60 * 60 * 1000);
  const fields = {};

  if (status !== RFI_STATUSES.DRAFT) {
    Object.assign(fields, { submittedBy: users.contractor._id, submittedAt });
  }

  if (![RFI_STATUSES.DRAFT, RFI_STATUSES.SUBMITTED].includes(status)) {
    Object.assign(fields, {
      scheduledBy: users.engineer1._id,
      scheduledAt,
      scheduledFor: inspectedAt,
    });
  }

  if (![RFI_STATUSES.DRAFT, RFI_STATUSES.SUBMITTED, RFI_STATUSES.SCHEDULED].includes(status)) {
    Object.assign(fields, {
      inspectedBy: users.engineer1._id,
      inspectedAt,
      inspectionRemarks: 'Inspection measurements and observations recorded.',
    });
  }

  if ([RFI_STATUSES.APPROVED, RFI_STATUSES.REJECTED, RFI_STATUSES.PARTLY_APPROVED].includes(status)) {
    Object.assign(fields, { decisionBy: users.engineer1._id, decisionAt });
  }

  return fields;
}

function decisionAuditAction(status) {
  if (status === RFI_STATUSES.APPROVED) return AUDIT_ACTIONS.RFI_APPROVED;
  if (status === RFI_STATUSES.REJECTED) return AUDIT_ACTIONS.RFI_REJECTED;
  return AUDIT_ACTIONS.RFI_PARTLY_APPROVED;
}

async function insertRfiAuditLogs({ rfi, status, createdAt, workflow, users, session }) {
  const histories = [
    {
      action: AUDIT_ACTIONS.RFI_CREATED,
      actor: users.contractor,
      timestamp: createdAt,
      oldValue: null,
      newValue: { status: RFI_STATUSES.DRAFT, fromM: rfi.fromM, toM: rfi.toM },
    },
  ];

  if (status !== RFI_STATUSES.DRAFT) {
    histories.push({
      action: AUDIT_ACTIONS.RFI_SUBMITTED,
      actor: users.contractor,
      timestamp: workflow.submittedAt,
      oldValue: { status: RFI_STATUSES.DRAFT },
      newValue: { status: RFI_STATUSES.SUBMITTED },
    });
  }

  if (![RFI_STATUSES.DRAFT, RFI_STATUSES.SUBMITTED].includes(status)) {
    histories.push({
      action: AUDIT_ACTIONS.INSPECTION_SCHEDULED,
      actor: users.engineer1,
      timestamp: workflow.scheduledAt,
      oldValue: { status: RFI_STATUSES.SUBMITTED },
      newValue: { status: RFI_STATUSES.SCHEDULED, scheduledFor: workflow.scheduledFor },
    });
  }

  if (![RFI_STATUSES.DRAFT, RFI_STATUSES.SUBMITTED, RFI_STATUSES.SCHEDULED].includes(status)) {
    histories.push({
      action: AUDIT_ACTIONS.INSPECTION_COMPLETED,
      actor: users.engineer1,
      timestamp: workflow.inspectedAt,
      oldValue: { status: RFI_STATUSES.SCHEDULED },
      newValue: { status: RFI_STATUSES.INSPECTED },
    });
  }

  if ([RFI_STATUSES.APPROVED, RFI_STATUSES.REJECTED, RFI_STATUSES.PARTLY_APPROVED].includes(status)) {
    histories.push({
      action: decisionAuditAction(status),
      actor: users.engineer1,
      timestamp: workflow.decisionAt,
      oldValue: { status: RFI_STATUSES.INSPECTED },
      newValue: {
        status,
        approvedRanges: rfi.approvedRanges.map((range) => ({
          fromM: range.fromM,
          toM: range.toM,
        })),
        rejectedRanges: rfi.rejectedRanges.map((range) => ({
          fromM: range.fromM,
          toM: range.toM,
        })),
      },
    });
  }

  if (rfi.revisionNumber > 0) {
    histories.push({
      action: AUDIT_ACTIONS.RFI_REVISION_CREATED,
      actor: users.contractor,
      timestamp: createdAt,
      oldValue: null,
      newValue: { number: rfi.number, status: rfi.status },
    });
  }

  await AuditLog.create(
    histories.map((history) => ({
      userId: history.actor._id,
      userRole: history.actor.role,
      action: history.action,
      entityType: 'RFI',
      entityId: rfi._id,
      oldValue: history.oldValue,
      newValue: history.newValue,
      timestamp: history.timestamp,
    })),
    { session, ordered: true },
  );
}

async function insertDemoData(session) {
  const passwordHash = await bcrypt.hash(seedDemoPassword, 12);
  const [roadPackage] = await Package.create(
    [{ code: 'PKG-1', name: 'Package 1 – Demonstration Road', lengthM: 20000 }],
    { session, ordered: true },
  );

  const userDefinitions = [
    ['admin', 'System Admin', 'admin@rodic.demo', ROLES.ADMIN],
    ['contractor', 'Demo Contractor', 'contractor@rodic.demo', ROLES.CONTRACTOR],
    ['engineer1', 'Engineer One', 'engineer1@rodic.demo', ROLES.ENGINEER],
    ['engineer2', 'Engineer Two', 'engineer2@rodic.demo', ROLES.ENGINEER],
    ['projectManager', 'Project Manager', 'pm@rodic.demo', ROLES.PROJECT_MANAGER],
  ];

  const createdUsers = await User.create(
    userDefinitions.map(([, name, email, role]) => ({
      name,
      email,
      role,
      passwordHash,
      assignedPackages: [roadPackage._id],
    })),
    { session, ordered: true },
  );
  const users = Object.fromEntries(
    createdUsers.map((user, index) => [userDefinitions[index][0], user]),
  );

  const createdLayers = await LayerConfiguration.create(
    LAYERS.map((layer) => ({
      packageId: roadPackage._id,
      name: layer.name,
      order: layer.order,
      curingHours: CURING_HOURS[layer.name],
    })),
    { session, ordered: true },
  );
  const layers = Object.fromEntries(createdLayers.map((layer) => [layer.name, layer]));

  await MonthlyPlan.create(
    createdLayers.flatMap((layer) =>
      MONTHLY_TARGETS[layer.name].map((plannedM, index) => ({
        packageId: roadPackage._id,
        layerId: layer._id,
        month: `2026-${String(index + 1).padStart(2, '0')}`,
        plannedM,
        createdBy: users.projectManager._id,
      })),
    ),
    { session, ordered: true },
  );

  async function addRfi({
    layerName,
    sequence,
    fromM,
    toM,
    status,
    createdAt,
    revisionNumber = 0,
    rootRfiId,
    parentRfiId = null,
    baseNumber,
    approvedRanges = [],
    rejectedRanges = [],
  }) {
    const layer = layers[layerName];
    const layerCode = LAYERS.find((item) => item.name === layerName).code;
    const rfiBaseNumber = baseNumber || `${roadPackage.code}/${layerCode}/${String(sequence).padStart(4, '0')}`;
    const rfiId = new mongoose.Types.ObjectId();
    const workflow = workflowFields(status, users, new Date(createdAt));
    const approvalFields = (range) => ({
      ...range,
      approvedAt: workflow.decisionAt,
      approvedBy: users.engineer1._id,
    });

    const [rfi] = await RFI.create(
      [{
        _id: rfiId,
        packageId: roadPackage._id,
        layerId: layer._id,
        rootRfiId: rootRfiId || rfiId,
        parentRfiId,
        baseNumber: rfiBaseNumber,
        number: revisionNumber ? `${rfiBaseNumber}/R${revisionNumber}` : rfiBaseNumber,
        revisionNumber,
        fromM,
        toM,
        status,
        description: `${layerName} inspection request for the demonstration package.`,
        createdBy: users.contractor._id,
        createdAt: new Date(createdAt),
        updatedAt: new Date(createdAt),
        approvedRanges:
          status === RFI_STATUSES.APPROVED
            ? [approvalFields({ fromM, toM })]
            : approvedRanges.map(approvalFields),
        rejectedRanges:
          status === RFI_STATUSES.REJECTED
            ? [{ fromM, toM }]
            : rejectedRanges,
        ...workflow,
      }],
      { session, ordered: true },
    );

    await insertRfiAuditLogs({
      rfi,
      status,
      createdAt: new Date(createdAt),
      workflow,
      users,
      session,
    });

    return rfi;
  }

  await addRfi({ layerName: 'Embankment', sequence: 1, fromM: 10000, toM: 11000, status: RFI_STATUSES.APPROVED, createdAt: '2026-01-02T08:00:00.000Z' });
  await addRfi({ layerName: 'Subgrade', sequence: 1, fromM: 10000, toM: 11000, status: RFI_STATUSES.APPROVED, createdAt: '2026-01-04T08:00:00.000Z' });
  await addRfi({ layerName: 'GSB', sequence: 1, fromM: 10000, toM: 10500, status: RFI_STATUSES.APPROVED, createdAt: '2026-01-06T08:00:00.000Z' });
  await addRfi({ layerName: 'GSB', sequence: 2, fromM: 10700, toM: 11000, status: RFI_STATUSES.APPROVED, createdAt: '2026-01-08T08:00:00.000Z' });
  await addRfi({ layerName: 'Embankment', sequence: 2, fromM: 0, toM: 500, status: RFI_STATUSES.DRAFT, createdAt: '2026-01-10T08:00:00.000Z' });
  await addRfi({ layerName: 'Embankment', sequence: 3, fromM: 1000, toM: 1500, status: RFI_STATUSES.SUBMITTED, createdAt: '2026-01-10T09:00:00.000Z' });
  await addRfi({ layerName: 'Embankment', sequence: 4, fromM: 2000, toM: 2500, status: RFI_STATUSES.SCHEDULED, createdAt: '2026-01-10T10:00:00.000Z' });
  await addRfi({ layerName: 'Embankment', sequence: 5, fromM: 3000, toM: 3500, status: RFI_STATUSES.INSPECTED, createdAt: '2026-01-10T11:00:00.000Z' });
  await addRfi({ layerName: 'Embankment', sequence: 6, fromM: 4000, toM: 4500, status: RFI_STATUSES.REJECTED, createdAt: '2026-01-10T12:00:00.000Z' });

  const partial = await addRfi({
    layerName: 'Embankment',
    sequence: 7,
    fromM: 5000,
    toM: 6000,
    status: RFI_STATUSES.PARTLY_APPROVED,
    createdAt: '2026-01-10T13:00:00.000Z',
    approvedRanges: [{ fromM: 5000, toM: 5300 }],
    rejectedRanges: [{ fromM: 5300, toM: 6000 }],
  });
  const revision = await addRfi({
    layerName: 'Embankment',
    sequence: 7,
    fromM: 5300,
    toM: 6000,
    status: RFI_STATUSES.DRAFT,
    createdAt: '2026-01-11T08:00:00.000Z',
    revisionNumber: 1,
    rootRfiId: partial.rootRfiId,
    parentRfiId: partial._id,
    baseNumber: partial.baseNumber,
  });
  partial.rejectedRanges[0].revisionRfiId = revision._id;
  await partial.save({ session });

  for (const layer of createdLayers) {
    const rootRfis = await RFI.find({
      packageId: roadPackage._id,
      layerId: layer._id,
      revisionNumber: 0,
    })
      .select('baseNumber')
      .session(session)
      .lean();

    const nextSequence = rootRfis.reduce((maximum, rfi) => {
      const sequence = Number(rfi.baseNumber.split('/').at(-1));
      return Number.isInteger(sequence) ? Math.max(maximum, sequence) : maximum;
    }, 0);

    await RfiLayerState.create(
      [{
        packageId: roadPackage._id,
        layerId: layer._id,
        nextSequence,
        submissionLock: 0,
      }],
      { session, ordered: true },
    );
  }

  return { users: 5, layers: 6, rfis: 11, monthlyPlans: 18, layerStates: 6 };
}

module.exports = { insertDemoData, CURING_HOURS, MONTHLY_TARGETS };
