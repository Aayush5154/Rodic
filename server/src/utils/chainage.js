const CHAINAGE_PATTERN = /^(\d+)\+(\d{3})$/;

function assertNonNegativeInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative integer number of metres.`);
  }
}

function parseChainage(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Chainage must be a string in km+m format.');
  }

  const match = CHAINAGE_PATTERN.exec(value.trim());
  if (!match) {
    throw new Error('Invalid chainage. Expected km+m format, for example 12+300.');
  }

  const totalMetres = Number(match[1]) * 1000 + Number(match[2]);
  if (!Number.isSafeInteger(totalMetres)) {
    throw new RangeError('Chainage exceeds the supported integer range.');
  }

  return totalMetres;
}

function formatChainage(metres) {
  assertNonNegativeInteger(metres, 'Chainage');

  const kilometres = Math.floor(metres / 1000);
  const remainingMetres = metres % 1000;
  return `${kilometres}+${String(remainingMetres).padStart(3, '0')}`;
}

function validateChainageRange(fromM, toM, maxM = Number.MAX_SAFE_INTEGER) {
  assertNonNegativeInteger(maxM, 'Maximum chainage');
  assertNonNegativeInteger(fromM, 'Range start');
  assertNonNegativeInteger(toM, 'Range end');

  if (fromM >= toM) {
    throw new RangeError('Chainage range start must be less than its end.');
  }

  if (toM > maxM) {
    throw new RangeError(`Chainage range must end at or before ${formatChainage(maxM)}.`);
  }

  return { fromM, toM, lengthM: toM - fromM };
}

function parseChainageRange(from, to, maxM) {
  return validateChainageRange(parseChainage(from), parseChainage(to), maxM);
}

function formatChainageRange(range) {
  const { fromM, toM } = validateChainageRange(range.fromM, range.toM);
  return `${formatChainage(fromM)} to ${formatChainage(toM)}`;
}

module.exports = {
  parseChainage,
  formatChainage,
  validateChainageRange,
  parseChainageRange,
  formatChainageRange,
};
