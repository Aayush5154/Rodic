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

module.exports = {
  ROLES,
  ROLE_VALUES: Object.values(ROLES),
  LAYERS,
  LAYER_NAMES: LAYERS.map((layer) => layer.name),
  RFI_STATUSES,
  RFI_STATUS_VALUES: Object.values(RFI_STATUSES),
};
