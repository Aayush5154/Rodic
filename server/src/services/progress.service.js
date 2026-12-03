const {
  LayerConfiguration,
  MonthlyPlan,
  RFI,
  ACTIVE_RFI_STATUSES,
  APPROVED_RFI_STATUSES,
  RFI_STATUSES,
} = require('../models');
const { formatChainage, formatChainageRange } = require('../utils/chainage');
const {
  calculateTotalLength,
  findMissingRanges,
  mergeRanges,
} = require('../utils/ranges');
const { getPackageForUser } = require('./access.service');
const { getApprovedRangeRecordsForLayer } = require('./layer-validation.service');
const { stuckLowerLayerDays, inspectionWaitHours } = require('../config/env');

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function rangeView(range) {
  return {
    fromM: range.fromM,
    toM: range.toM,
    fromChainage: formatChainage(range.fromM),
    toChainage: formatChainage(range.toM),
    lengthM: range.toM - range.fromM,
  };
}

function monthStart(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber - 1, 1));
}

function nextMonthStart(month) {
  const start = monthStart(month);
  return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
}

function monthsBetween(plans) {
  return [...new Set(plans.map((plan) => plan.month))].sort();
}

async function getLayers(packageId) {
  return LayerConfiguration.find({ packageId }).sort({ order: 1 }).lean();
}

async function getPackageProgress(user, packageId) {
  const roadPackage = await getPackageForUser(user, packageId);
  const layers = await getLayers(roadPackage._id);

  const layerProgress = await Promise.all(
    layers.map(async (layer) => {
      const records = await getApprovedRangeRecordsForLayer(roadPackage._id, layer._id);
      const ranges = mergeRanges(records);
      const approvedM = calculateTotalLength(ranges);

      return {
        layerId: layer._id,
        name: layer.name,
        order: layer.order,
        curingHours: layer.curingHours,
        approvedM,
        approvedKm: round(approvedM / 1000, 3),
        progressPercent: round((approvedM / roadPackage.lengthM) * 100),
        approvedRanges: ranges.map(rangeView),
      };
    }),
  );

  return {
    package: {
      id: roadPackage._id,
      code: roadPackage.code,
      name: roadPackage.name,
      lengthM: roadPackage.lengthM,
      lengthKm: round(roadPackage.lengthM / 1000, 3),
    },
    layers: layerProgress,
    totals: {
      approvedLayerMetres: layerProgress.reduce((total, layer) => total + layer.approvedM, 0),
      approvedLayerKm: round(
        layerProgress.reduce((total, layer) => total + layer.approvedM, 0) / 1000,
        3,
      ),
    },
  };
}

async function getMonthlyProgress(user, packageId) {
  const roadPackage = await getPackageForUser(user, packageId);
  const layers = await getLayers(roadPackage._id);
  const plans = await MonthlyPlan.find({ packageId: roadPackage._id }).lean();
  const months = monthsBetween(plans);
  const now = new Date();

  const layerSeries = await Promise.all(
    layers.map(async (layer) => {
      const records = await getApprovedRangeRecordsForLayer(roadPackage._id, layer._id);
      const approvedM = calculateTotalLength(mergeRanges(records));
      const layerPlans = new Map(
        plans
          .filter((plan) => plan.layerId.toString() === layer._id.toString())
          .map((plan) => [plan.month, plan.plannedM]),
      );

      let cumulativePlannedM = 0;
      const series = months.map((month) => {
        const plannedM = layerPlans.get(month) || 0;
        cumulativePlannedM += plannedM;

        const start = monthStart(month);
        const end = nextMonthStart(month);
        const actualM = calculateTotalLength(
          mergeRanges(
            records.filter(
              (range) => range.approvedAt >= start && range.approvedAt < end,
            ),
          ),
        );
        const cumulativeActualM = calculateTotalLength(
          mergeRanges(records.filter((range) => range.approvedAt < end)),
        );

        return {
          month,
          plannedM,
          actualM,
          cumulativePlannedM,
          cumulativeActualM,
          cumulativePlannedKm: round(cumulativePlannedM / 1000, 3),
          cumulativeActualKm: round(cumulativeActualM / 1000, 3),
        };
      });

      // Days behind: the layer missed the earliest month whose cumulative plan
      // is still above the approved length. If the target is already met, or
      // the missed target is in the future, the layer is not behind yet.
      let daysBehind = 0;
      let behindByM = 0;
      let missedMonth = null;
      let cumulative = 0;
      for (const month of months) {
        cumulative += layerPlans.get(month) || 0;
        if (cumulative > approvedM) {
          const end = nextMonthStart(month);
          if (end <= now) {
            daysBehind = Math.floor((now.getTime() - end.getTime()) / DAY_MS);
            behindByM = cumulative - approvedM;
            missedMonth = month;
          }
          break;
        }
      }

      return {
        layerId: layer._id,
        name: layer.name,
        order: layer.order,
        curingHours: layer.curingHours,
        approvedM,
        approvedKm: round(approvedM / 1000, 3),
        daysBehind,
        behindByM,
        behindByKm: round(behindByM / 1000, 3),
        missedMonth,
        series,
      };
    }),
  );

  return {
    package: {
      id: roadPackage._id,
      code: roadPackage.code,
      name: roadPackage.name,
      lengthM: roadPackage.lengthM,
      lengthKm: round(roadPackage.lengthM / 1000, 3),
    },
    months,
    layers: layerSeries,
  };
}

function coverageForRfi(rfi) {
  if (APPROVED_RFI_STATUSES.includes(rfi.status)) {
    return (rfi.approvedRanges || []).map((range) => ({
      fromM: range.fromM,
      toM: range.toM,
    }));
  }

  return [{ fromM: rfi.fromM, toM: rfi.toM }];
}

function intervalRfis(rfis, fromM, toM) {
  return rfis.filter((rfi) => {
    if (rfi.status === RFI_STATUSES.PARTLY_APPROVED) {
      return [...(rfi.approvedRanges || []), ...(rfi.rejectedRanges || [])].some(
        (range) => range.fromM < toM && range.toM > fromM,
      );
    }
    if (APPROVED_RFI_STATUSES.includes(rfi.status)) {
      return (rfi.approvedRanges || []).some(
        (range) => range.fromM < toM && range.toM > fromM,
      );
    }
    return rfi.fromM < toM && rfi.toM > fromM;
  });
}

function statusForInterval(rfis, fromM, toM) {
  const approved = rfis.some(
    (rfi) =>
      APPROVED_RFI_STATUSES.includes(rfi.status) &&
      (rfi.approvedRanges || []).some(
        (range) => range.fromM < toM && range.toM > fromM,
      ),
  );
  if (approved) return 'approved';

  const underInspection = rfis.some(
    (rfi) =>
      ACTIVE_RFI_STATUSES.includes(rfi.status) &&
      rfi.fromM < toM &&
      rfi.toM > fromM,
  );
  if (underInspection) return 'under_inspection';

  const rejected = rfis.some(
    (rfi) =>
      (rfi.status === RFI_STATUSES.REJECTED &&
        rfi.fromM < toM &&
        rfi.toM > fromM) ||
      (rfi.status === RFI_STATUSES.PARTLY_APPROVED &&
        (rfi.rejectedRanges || []).some(
          (range) => range.fromM < toM && range.toM > fromM,
        )),
  );
  if (rejected) return 'rejected';

  return 'not_started';
}

function buildSegments(rfis, lengthM) {
  const boundaries = new Set([0, lengthM]);
  for (const rfi of rfis) {
    boundaries.add(rfi.fromM);
    boundaries.add(rfi.toM);
    for (const range of [...(rfi.approvedRanges || []), ...(rfi.rejectedRanges || [])]) {
      boundaries.add(range.fromM);
      boundaries.add(range.toM);
    }
  }

  const points = [...boundaries]
    .filter((point) => point >= 0 && point <= lengthM)
    .sort((first, second) => first - second);
  const segments = [];

  for (let index = 0; index < points.length - 1; index += 1) {
    const fromM = points[index];
    const toM = points[index + 1];
    if (fromM === toM) continue;

    const covering = intervalRfis(rfis, fromM, toM);
    const status = statusForInterval(rfis, fromM, toM);
    const rfiIds = covering.map((rfi) => rfi._id.toString());
    const rfiNumbers = covering.map((rfi) => rfi.number);

    const previous = segments.at(-1);
    const sameRfis =
      previous &&
      previous.rfiIds.length === rfiIds.length &&
      previous.rfiIds.every((id, rfiIndex) => id === rfiIds[rfiIndex]);

    if (previous && previous.status === status && sameRfis) {
      previous.toM = toM;
      previous.toChainage = formatChainage(toM);
      previous.lengthM = previous.toM - previous.fromM;
    } else {
      segments.push({
        fromM,
        toM,
        fromChainage: formatChainage(fromM),
        toChainage: formatChainage(toM),
        lengthM: toM - fromM,
        status,
        rfiIds,
        rfiNumbers,
      });
    }
  }

  return segments;
}

async function getStripView(user, packageId) {
  const roadPackage = await getPackageForUser(user, packageId);
  const layers = await getLayers(roadPackage._id);
  const rfis = await RFI.find({ packageId: roadPackage._id })
    .select('number status layerId fromM toM approvedRanges rejectedRanges')
    .lean();

  return {
    package: {
      id: roadPackage._id,
      code: roadPackage.code,
      name: roadPackage.name,
      lengthM: roadPackage.lengthM,
      lengthKm: round(roadPackage.lengthM / 1000, 3),
    },
    layers: layers.map((layer) => {
      const layerRfis = rfis.filter(
        (rfi) => rfi.layerId.toString() === layer._id.toString(),
      );
      return {
        layerId: layer._id,
        name: layer.name,
        order: layer.order,
        segments: buildSegments(layerRfis, roadPackage.lengthM),
      };
    }),
  };
}

async function getStuckStretches(user, packageId) {
  const roadPackage = await getPackageForUser(user, packageId);
  const layers = await getLayers(roadPackage._id);
  const now = new Date();
  const stuckCutoff = new Date(now.getTime() - stuckLowerLayerDays * DAY_MS);
  const delayedCutoff = new Date(now.getTime() - inspectionWaitHours * HOUR_MS);

  const rfis = await RFI.find({ packageId: roadPackage._id })
    .select('number status fromM toM approvedRanges submittedAt layerId')
    .lean();

  const rfisByLayer = new Map();
  for (const rfi of rfis) {
    const key = rfi.layerId.toString();
    if (!rfisByLayer.has(key)) rfisByLayer.set(key, []);
    rfisByLayer.get(key).push(rfi);
  }

  const stuckGroups = new Map();

  for (let index = 0; index < layers.length - 1; index += 1) {
    const lowerLayer = layers[index];
    const nextLayer = layers[index + 1];
    const nextRfis = rfisByLayer.get(nextLayer._id.toString()) || [];
    const nextCoverage = mergeRanges(
      nextRfis
        .filter(
          (rfi) =>
            ACTIVE_RFI_STATUSES.includes(rfi.status) ||
            APPROVED_RFI_STATUSES.includes(rfi.status),
        )
        .flatMap(coverageForRfi),
    );

    const records = await getApprovedRangeRecordsForLayer(
      roadPackage._id,
      lowerLayer._id,
    );

    for (const record of records) {
      if (!record.approvedAt || record.approvedAt > stuckCutoff) continue;
      const missing = findMissingRanges(record, nextCoverage);
      if (missing.length === 0) continue;

      const key = `${lowerLayer._id}:${nextLayer._id}`;
      if (!stuckGroups.has(key)) {
        stuckGroups.set(key, {
          lowerLayer,
          nextLayer,
          ranges: [],
          earliestApproval: record.approvedAt,
        });
      }

      const group = stuckGroups.get(key);
      group.ranges.push(...missing);
      if (record.approvedAt < group.earliestApproval) {
        group.earliestApproval = record.approvedAt;
      }
    }
  }

  const stuckStretches = [...stuckGroups.values()]
    .flatMap((group) =>
      mergeRanges(group.ranges).map((range) => ({
        layerId: group.lowerLayer._id,
        layerName: group.lowerLayer.name,
        nextLayerId: group.nextLayer._id,
        nextLayerName: group.nextLayer.name,
        ...rangeView(range),
        approvedAt: group.earliestApproval,
        daysSinceApproval: Math.floor(
          (now.getTime() - group.earliestApproval.getTime()) / DAY_MS,
        ),
      })),
    )
    .sort(
      (first, second) =>
        first.layerName.localeCompare(second.layerName) || first.fromM - second.fromM,
    );

  const layerById = new Map(layers.map((layer) => [layer._id.toString(), layer]));
  const delayedInspections = rfis
    .filter(
      (rfi) =>
        rfi.status === RFI_STATUSES.SUBMITTED &&
        rfi.submittedAt &&
        rfi.submittedAt <= delayedCutoff,
    )
    .map((rfi) => {
      const layer = layerById.get(rfi.layerId.toString());
      return {
        rfiId: rfi._id,
        number: rfi.number,
        layerId: rfi.layerId,
        layerName: layer?.name || 'Unknown layer',
        ...rangeView({ fromM: rfi.fromM, toM: rfi.toM }),
        submittedAt: rfi.submittedAt,
        hoursWaiting: Math.floor(
          (now.getTime() - rfi.submittedAt.getTime()) / HOUR_MS,
        ),
      };
    })
    .sort((first, second) => first.submittedAt - second.submittedAt);

  return {
    asOf: now,
    stuckStretches,
    delayedInspections,
  };
}

module.exports = {
  getPackageProgress,
  getMonthlyProgress,
  getStripView,
  getStuckStretches,
  getLayerApprovedRanges: async (packageId, layerId, options) =>
    mergeRanges(await getApprovedRangeRecordsForLayer(packageId, layerId, options)),
  getLayerApprovedMetres: async (packageId, layerId, options) =>
    calculateTotalLength(
      mergeRanges(await getApprovedRangeRecordsForLayer(packageId, layerId, options)),
    ),
  formatChainageRange,
};
