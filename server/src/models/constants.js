const ROLES = Object.freeze({
  ADMIN: 'Admin',
  CONTRACTOR: 'Contractor',
  ENGINEER: 'Engineer',
  PROJECT_MANAGER: 'Project Manager',
});

const LAYERS = Object.freeze([
  { name: 'Embankment', code: 'EMB', order: 1 },
  { name: 'Subgrade', code: 'SUB', order: 2 },
  { name: 'GSB', code: 'GSB', order: 3 },
  { name: 'WMM', code: 'WMM', order: 4 },
  { name: 'DBM', code: 'DBM', order: 5 },
  { name: 'BC', code: 'BC', order: 6 },
]);

const RFI_STATUSES = Object.freeze({
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  SCHEDULED: 'Scheduled',
  INSPECTED: 'Inspected',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  PARTLY_APPROVED: 'Partly Approved',
});

const RFI_STATUS_VALUES = Object.values(RFI_STATUSES);

// Active/open RFIs occupy their full requested range for overlap checks.
const ACTIVE_RFI_STATUSES = Object.freeze([
  RFI_STATUSES.SUBMITTED,
  RFI_STATUSES.SCHEDULED,
  RFI_STATUSES.INSPECTED,
]);

// Approved RFIs occupy only their approved sub-ranges.
const APPROVED_RFI_STATUSES = Object.freeze([
  RFI_STATUSES.APPROVED,
  RFI_STATUSES.PARTLY_APPROVED,
]);

// Draft is intentionally not active: a draft has not been raised yet, and
// excluding it prevents abandoned drafts from blocking real work. Rejected is
// terminal and frees the stretch for a revision or a new RFI.
const RFI_TRANSITIONS = Object.freeze({
  [RFI_STATUSES.DRAFT]: [RFI_STATUSES.SUBMITTED],
  [RFI_STATUSES.SUBMITTED]: [RFI_STATUSES.SCHEDULED],
  [RFI_STATUSES.SCHEDULED]: [RFI_STATUSES.INSPECTED],
  [RFI_STATUSES.INSPECTED]: [
    RFI_STATUSES.APPROVED,
    RFI_STATUSES.REJECTED,
    RFI_STATUSES.PARTLY_APPROVED,
  ],
  [RFI_STATUSES.REJECTED]: [RFI_STATUSES.DRAFT],
  [RFI_STATUSES.APPROVED]: [],
  [RFI_STATUSES.PARTLY_APPROVED]: [],
});

function canTransition(fromStatus, toStatus) {
  return Boolean(RFI_TRANSITIONS[fromStatus]?.includes(toStatus));
}

const AUDIT_ACTIONS = Object.freeze({
  USER_CREATED: 'USER_CREATED',
  USER_UPDATED: 'USER_UPDATED',
  USER_PACKAGES_ASSIGNED: 'USER_PACKAGES_ASSIGNED',
  PACKAGE_CREATED: 'PACKAGE_CREATED',
  PACKAGE_UPDATED: 'PACKAGE_UPDATED',
  CURING_CONFIGURATION_CHANGED: 'CURING_CONFIGURATION_CHANGED',
  LAYER_ORDER_CHANGED: 'LAYER_ORDER_CHANGED',
  RFI_CREATED: 'RFI_CREATED',
  RFI_UPDATED: 'RFI_UPDATED',
  RFI_SUBMITTED: 'RFI_SUBMITTED',
  INSPECTION_SCHEDULED: 'INSPECTION_SCHEDULED',
  INSPECTION_COMPLETED: 'INSPECTION_COMPLETED',
  RFI_APPROVED: 'RFI_APPROVED',
  RFI_REJECTED: 'RFI_REJECTED',
  RFI_PARTLY_APPROVED: 'RFI_PARTLY_APPROVED',
  RFI_REVISION_CREATED: 'RFI_REVISION_CREATED',
  MONTHLY_PLAN_UPDATED: 'MONTHLY_PLAN_UPDATED',
});

module.exports = {
  ROLES,
  ROLE_VALUES: Object.values(ROLES),
  LAYERS,
  LAYER_NAMES: LAYERS.map((layer) => layer.name),
  RFI_STATUSES,
  RFI_STATUS_VALUES,
  ACTIVE_RFI_STATUSES,
  APPROVED_RFI_STATUSES,
  RFI_TRANSITIONS,
  canTransition,
  AUDIT_ACTIONS,
};
