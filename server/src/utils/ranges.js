const { validateChainageRange } = require('./chainage');

function normalizeRange(range) {
  if (!range || typeof range !== 'object') {
    throw new TypeError('A chainage range must be an object with fromM and toM.');
  }

  const { fromM, toM } = validateChainageRange(range.fromM, range.toM);
  return { fromM, toM };
}

function mergeRanges(ranges) {
  if (!Array.isArray(ranges)) {
    throw new TypeError('Ranges must be an array.');
  }

  const sortedRanges = ranges
    .map(normalizeRange)
    .sort((first, second) => first.fromM - second.fromM || first.toM - second.toM);
  const merged = [];

  for (const range of sortedRanges) {
    const previous = merged.at(-1);

    if (previous && range.fromM <= previous.toM) {
      previous.toM = Math.max(previous.toM, range.toM);
    } else {
      merged.push({ ...range });
    }
  }

  return merged;
}

function getOverlap(first, second) {
  const firstRange = normalizeRange(first);
  const secondRange = normalizeRange(second);
  const fromM = Math.max(firstRange.fromM, secondRange.fromM);
  const toM = Math.min(firstRange.toM, secondRange.toM);

  return fromM < toM ? { fromM, toM } : null;
}

function rangesOverlap(first, second) {
  return getOverlap(first, second) !== null;
}

function findOverlaps(ranges, candidate) {
  if (!Array.isArray(ranges)) {
    throw new TypeError('Ranges must be an array.');
  }

  const normalizedCandidate = normalizeRange(candidate);
  return ranges
    .map((range) => getOverlap(range, normalizedCandidate))
    .filter(Boolean)
    .sort((first, second) => first.fromM - second.fromM || first.toM - second.toM);
}

function findMissingRanges(requestedRange, approvedRanges) {
  const requested = normalizeRange(requestedRange);
  const mergedApprovals = mergeRanges(approvedRanges);
  const missing = [];
  let cursor = requested.fromM;

  for (const approved of mergedApprovals) {
    if (approved.toM <= cursor) continue;
    if (approved.fromM >= requested.toM) break;

    if (approved.fromM > cursor) {
      missing.push({ fromM: cursor, toM: Math.min(approved.fromM, requested.toM) });
    }

    cursor = Math.max(cursor, Math.min(approved.toM, requested.toM));
    if (cursor >= requested.toM) break;
  }

  if (cursor < requested.toM) {
    missing.push({ fromM: cursor, toM: requested.toM });
  }

  return missing;
}

function calculateTotalLength(ranges) {
  return mergeRanges(ranges).reduce(
    (length, range) => length + (range.toM - range.fromM),
    0,
  );
}

module.exports = {
  mergeRanges,
  getOverlap,
  rangesOverlap,
  findOverlaps,
  findMissingRanges,
  calculateTotalLength,
};
