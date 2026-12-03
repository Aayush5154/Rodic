const {
  RFI,
  RfiLayerState,
  ACTIVE_RFI_STATUSES,
  APPROVED_RFI_STATUSES,
} = require('../models');
const { formatChainageRange } = require('../utils/chainage');
const { findOverlaps, mergeRanges } = require('../utils/ranges');
const { conflict } = require('../utils/app-error');

async function getClaimedRanges(packageId, layerId, { excludeRfiId = null, session = null } = {}) {
  const filter = {
    packageId,
    layerId,
    status: { $in: [...ACTIVE_RFI_STATUSES, ...APPROVED_RFI_STATUSES] },
  };
  if (excludeRfiId) filter._id = { $ne: excludeRfiId };

  const query = RFI.find(filter).select('fromM toM status approvedRanges');
  if (session) query.session(session);
  const rfis = await query.lean();

  const ranges = rfis.flatMap((rfi) => {
    if (APPROVED_RFI_STATUSES.includes(rfi.status)) {
      return (rfi.approvedRanges || []).map((range) => ({
        fromM: range.fromM,
        toM: range.toM,
      }));
    }
    return [{ fromM: rfi.fromM, toM: rfi.toM }];
  });

  return mergeRanges(ranges);
}

async function assertNoOverlap({
  packageId,
  layerId,
  fromM,
  toM,
  excludeRfiId = null,
  session = null,
}) {
  const claimedRanges = await getClaimedRanges(packageId, layerId, { excludeRfiId, session });
  const overlaps = findOverlaps(claimedRanges, { fromM, toM });

  if (overlaps.length > 0) {
    const formatted = overlaps.map(formatChainageRange);
    throw conflict(
      `This RFI overlaps an existing active or approved RFI from ${formatted.join(', ')}.`,
      'RFI_OVERLAP',
      { overlappingRanges: formatted },
    );
  }
}

async function acquireSubmissionLock({ packageId, layerId, session }) {
  try {
    return await RfiLayerState.findOneAndUpdate(
      { packageId, layerId },
      { $inc: { submissionLock: 1 }, $setOnInsert: { nextSequence: 0 } },
      { new: true, upsert: true, session, setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error.code === 11000) {
      return RfiLayerState.findOneAndUpdate(
        { packageId, layerId },
        { $inc: { submissionLock: 1 } },
        { new: true, session },
      );
    }
    throw error;
  }
}

module.exports = {
  getClaimedRanges,
  assertNoOverlap,
  acquireSubmissionLock,
};
