const {
  LayerConfiguration,
  RFI,
  APPROVED_RFI_STATUSES,
} = require('../models');
const { formatChainageRange } = require('../utils/chainage');
const { findMissingRanges, mergeRanges } = require('../utils/ranges');
const { unprocessable, notFound } = require('../utils/app-error');

async function getLayer(layerId, packageId, session = null) {
  const query = LayerConfiguration.findOne({ _id: layerId, packageId });
  if (session) query.session(session);
  const layer = await query;

  if (!layer) {
    throw notFound('The selected layer does not belong to this package.', 'LAYER_NOT_FOUND');
  }

  return layer;
}

async function getApprovedRangeRecordsForLayer(
  packageId,
  layerId,
  { session = null, asOf = null } = {},
) {
  const query = RFI.find({
    packageId,
    layerId,
    status: { $in: APPROVED_RFI_STATUSES },
  }).select('approvedRanges');
  if (session) query.session(session);

  const rfis = await query.lean();
  return rfis
    .flatMap((rfi) => rfi.approvedRanges || [])
    .filter((range) => !asOf || range.approvedAt <= asOf)
    .map((range) => ({
      fromM: range.fromM,
      toM: range.toM,
      approvedAt: range.approvedAt,
    }));
}

async function getApprovedRangesForLayer(packageId, layerId, { session = null, asOf = null } = {}) {
  const records = await getApprovedRangeRecordsForLayer(packageId, layerId, {
    session,
    asOf,
  });
  return mergeRanges(records);
}

async function validateLowerLayer({
  packageId,
  layerId,
  fromM,
  toM,
  session = null,
  asOf = new Date(),
}) {
  const layer = await getLayer(layerId, packageId, session);

  if (layer.order === 1) {
    return { layer, lowerLayer: null, missingRanges: [], curingHours: 0 };
  }

  const lowerQuery = LayerConfiguration.findOne({
    packageId,
    order: layer.order - 1,
  });
  if (session) lowerQuery.session(session);
  const lowerLayer = await lowerQuery;

  if (!lowerLayer) {
    throw unprocessable(
      `The lower layer for ${layer.name} is not configured for this package.`,
      'LAYER_CONFIGURATION_MISSING',
    );
  }

  const requested = { fromM, toM };
  const records = await getApprovedRangeRecordsForLayer(packageId, lowerLayer._id, {
    session,
  });
  const approvedRanges = mergeRanges(records);
  const missingRanges = findMissingRanges(requested, approvedRanges);

  if (missingRanges.length > 0) {
    const formatted = missingRanges.map(formatChainageRange);
    throw unprocessable(
      `${lowerLayer.name} is not approved from ${formatted.join(', ')}.`,
      'LAYER_DEPENDENCY_FAILED',
      {
        lowerLayer: lowerLayer.name,
        missingRanges: formatted,
      },
    );
  }

  // Variant A: a stretch becomes eligible only after the configured curing
  // duration of the lower layer has elapsed since that stretch was approved.
  // The duration is read on every check, so configuration changes apply
  // immediately to existing approvals.
  const curingHours = lowerLayer.curingHours || 0;
  if (curingHours > 0) {
    const cutoff = new Date(asOf.getTime() - curingHours * 60 * 60 * 1000);
    const eligibleRanges = mergeRanges(
      records.filter((range) => range.approvedAt && range.approvedAt <= cutoff),
    );
    const curingRanges = findMissingRanges(requested, eligibleRanges);

    if (curingRanges.length > 0) {
      const formatted = curingRanges.map(formatChainageRange);
      throw unprocessable(
        `${lowerLayer.name} was approved less than ${curingHours} hours ago on ${formatted.join(', ')}.`,
        'LAYER_CURING_IN_PROGRESS',
        {
          lowerLayer: lowerLayer.name,
          curingHours,
          missingRanges: formatted,
        },
      );
    }
  }

  return { layer, lowerLayer, missingRanges: [], curingHours };
}

module.exports = {
  getLayer,
  getApprovedRangeRecordsForLayer,
  getApprovedRangesForLayer,
  validateLowerLayer,
};
