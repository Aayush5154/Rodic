const {
  parseChainage,
  formatChainage,
  validateChainageRange,
  parseChainageRange,
  formatChainageRange,
} = require('../src/utils/chainage');

describe('chainage parsing and formatting', () => {
  test.each([
    ['0+000', 0],
    ['0+005', 5],
    ['0+999', 999],
    ['1+000', 1000],
    ['1+500', 1500],
    ['12+300', 12300],
    ['20+000', 20000],
  ])('parses %s as integer metres', (chainage, expected) => {
    expect(parseChainage(chainage)).toBe(expected);
  });

  test('trims surrounding whitespace without accepting internal whitespace', () => {
    expect(parseChainage(' 12+300 ')).toBe(12300);
    expect(() => parseChainage('12 +300')).toThrow('Invalid chainage');
  });

  test.each([
    null,
    undefined,
    12300,
    '',
    '12300',
    '+000',
    '1+00',
    '1+0000',
    '1+1000',
    '1+02A',
    '1.5+000',
    '-1+000',
    '1+-001',
    '1+000 extra',
    '9007199254740991+000',
  ])('rejects invalid chainage input %p', (input) => {
    expect(() => parseChainage(input)).toThrow();
  });

  test.each([
    [0, '0+000'],
    [5, '0+005'],
    [999, '0+999'],
    [1000, '1+000'],
    [1500, '1+500'],
    [12300, '12+300'],
    [20000, '20+000'],
  ])('formats %i metres as %s', (metres, expected) => {
    expect(formatChainage(metres)).toBe(expected);
  });

  test('round-trips supported chainage values', () => {
    const values = ['0+000', '1+500', '12+300', '20+000'];
    for (const value of values) {
      expect(formatChainage(parseChainage(value))).toBe(value);
    }
  });

  test.each([-1, 1.5, '1000', null, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid metre value %p when formatting',
    (input) => {
      expect(() => formatChainage(input)).toThrow('non-negative integer');
    },
  );
});

describe('chainage range validation', () => {
  test('validates a package-boundary range and calculates its length', () => {
    expect(validateChainageRange(0, 20000, 20000)).toEqual({
      fromM: 0,
      toM: 20000,
      lengthM: 20000,
    });
  });

  test('parses and validates a chainage range', () => {
    expect(parseChainageRange('10+000', '10+500', 20000)).toEqual({
      fromM: 10000,
      toM: 10500,
      lengthM: 500,
    });
  });

  test.each([
    [500, 500, 20000],
    [600, 500, 20000],
    [-1, 500, 20000],
    [0, 1.5, 20000],
    [0, 20001, 20000],
  ])('rejects invalid range %i–%i with maximum %i', (fromM, toM, maxM) => {
    expect(() => validateChainageRange(fromM, toM, maxM)).toThrow();
  });

  test('identifies the package boundary in an out-of-bounds error', () => {
    expect(() => validateChainageRange(19900, 20001, 20000)).toThrow('20+000');
  });

  test('formats a range for backend validation messages', () => {
    expect(formatChainageRange({ fromM: 10500, toM: 10700 })).toBe(
      '10+500 to 10+700',
    );
  });
});
