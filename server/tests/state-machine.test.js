const {
  RFI_STATUSES,
  canTransition,
} = require('../src/models/constants');

describe('RFI state machine', () => {
  test.each([
    [RFI_STATUSES.DRAFT, RFI_STATUSES.SUBMITTED],
    [RFI_STATUSES.SUBMITTED, RFI_STATUSES.SCHEDULED],
    [RFI_STATUSES.SCHEDULED, RFI_STATUSES.INSPECTED],
    [RFI_STATUSES.INSPECTED, RFI_STATUSES.APPROVED],
    [RFI_STATUSES.INSPECTED, RFI_STATUSES.REJECTED],
    [RFI_STATUSES.INSPECTED, RFI_STATUSES.PARTLY_APPROVED],
    [RFI_STATUSES.REJECTED, RFI_STATUSES.DRAFT],
  ])('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  test.each([
    [RFI_STATUSES.DRAFT, RFI_STATUSES.SCHEDULED],
    [RFI_STATUSES.DRAFT, RFI_STATUSES.APPROVED],
    [RFI_STATUSES.SUBMITTED, RFI_STATUSES.INSPECTED],
    [RFI_STATUSES.SCHEDULED, RFI_STATUSES.APPROVED],
    [RFI_STATUSES.INSPECTED, RFI_STATUSES.SUBMITTED],
    [RFI_STATUSES.APPROVED, RFI_STATUSES.SUBMITTED],
    [RFI_STATUSES.PARTLY_APPROVED, RFI_STATUSES.SUBMITTED],
    [RFI_STATUSES.REJECTED, RFI_STATUSES.APPROVED],
  ])('rejects %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  test('rejects unknown statuses', () => {
    expect(canTransition('Unknown', RFI_STATUSES.SUBMITTED)).toBe(false);
    expect(canTransition(RFI_STATUSES.DRAFT, 'Unknown')).toBe(false);
  });
});
