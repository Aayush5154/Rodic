const { formatChainageRange } = require('../src/utils/chainage');
const {
  mergeRanges,
  getOverlap,
  rangesOverlap,
  findOverlaps,
  findMissingRanges,
  calculateTotalLength,
} = require('../src/utils/ranges');

describe('range merging', () => {
  test('returns an empty array for no ranges', () => {
    expect(mergeRanges([])).toEqual([]);
  });

  test('merges unsorted overlapping and adjacent ranges', () => {
    expect(
      mergeRanges([
        { fromM: 10700, toM: 11000 },
        { fromM: 10000, toM: 10500 },
        { fromM: 10500, toM: 10700 },
      ]),
    ).toEqual([{ fromM: 10000, toM: 11000 }]);
  });

  test('merges contained ranges without shortening the outer range', () => {
    expect(
      mergeRanges([
        { fromM: 100, toM: 1000 },
        { fromM: 300, toM: 500 },
        { fromM: 200, toM: 700 },
      ]),
    ).toEqual([{ fromM: 100, toM: 1000 }]);
  });

  test('sorts disjoint ranges without merging real gaps', () => {
    expect(
      mergeRanges([
        { fromM: 800, toM: 900 },
        { fromM: 100, toM: 200 },
      ]),
    ).toEqual([
      { fromM: 100, toM: 200 },
      { fromM: 800, toM: 900 },
    ]);
  });

  test('does not mutate the input ranges', () => {
    const input = [
      { fromM: 100, toM: 200 },
      { fromM: 150, toM: 300 },
    ];
    const snapshot = structuredClone(input);

    mergeRanges(input);

    expect(input).toEqual(snapshot);
  });

  test('rejects an invalid input range', () => {
    expect(() => mergeRanges([{ fromM: 200, toM: 100 }])).toThrow(
      'start must be less than its end',
    );
  });

  test('rejects missing ranges and non-array collections', () => {
    expect(() => mergeRanges([null])).toThrow('must be an object');
    expect(() => mergeRanges(null)).toThrow('Ranges must be an array');
  });
});

describe('range overlap detection', () => {
  test.each([
    [{ fromM: 100, toM: 500 }, { fromM: 300, toM: 700 }],
    [{ fromM: 100, toM: 500 }, { fromM: 200, toM: 400 }],
    [{ fromM: 100, toM: 500 }, { fromM: 100, toM: 500 }],
    [{ fromM: 100, toM: 500 }, { fromM: 0, toM: 1000 }],
  ])('detects overlap between %p and %p', (first, second) => {
    expect(rangesOverlap(first, second)).toBe(true);
  });

  test.each([
    [{ fromM: 100, toM: 300 }, { fromM: 300, toM: 500 }],
    [{ fromM: 100, toM: 200 }, { fromM: 400, toM: 500 }],
  ])('does not treat adjacent or disjoint ranges as overlapping', (first, second) => {
    expect(rangesOverlap(first, second)).toBe(false);
  });

  test('returns the exact overlapping intersection', () => {
    expect(getOverlap({ fromM: 10000, toM: 10700 }, { fromM: 10300, toM: 11000 })).toEqual({
      fromM: 10300,
      toM: 10700,
    });
    expect(getOverlap({ fromM: 100, toM: 300 }, { fromM: 300, toM: 500 })).toBeNull();
  });

  test('rejects a non-array overlap collection', () => {
    expect(() => findOverlaps(null, { fromM: 100, toM: 200 })).toThrow(
      'Ranges must be an array',
    );
  });

  test('finds every intersection with a candidate range', () => {
    expect(
      findOverlaps(
        [
          { fromM: 100, toM: 200 },
          { fromM: 300, toM: 500 },
          { fromM: 800, toM: 900 },
        ],
        { fromM: 150, toM: 850 },
      ),
    ).toEqual([
      { fromM: 150, toM: 200 },
      { fromM: 300, toM: 500 },
      { fromM: 800, toM: 850 },
    ]);
  });
});

describe('missing range detection', () => {
  test('identifies the exact missing GSB stretch from the panel scenario', () => {
    const missing = findMissingRanges(
      { fromM: 10000, toM: 11000 },
      [
        { fromM: 10000, toM: 10500 },
        { fromM: 10700, toM: 11000 },
      ],
    );

    expect(missing).toEqual([{ fromM: 10500, toM: 10700 }]);
    expect(formatChainageRange(missing[0])).toBe('10+500 to 10+700');
  });

  test('detects multiple gaps including the start and end', () => {
    expect(
      findMissingRanges(
        { fromM: 0, toM: 1000 },
        [
          { fromM: 100, toM: 200 },
          { fromM: 300, toM: 400 },
          { fromM: 500, toM: 600 },
        ],
      ),
    ).toEqual([
      { fromM: 0, toM: 100 },
      { fromM: 200, toM: 300 },
      { fromM: 400, toM: 500 },
      { fromM: 600, toM: 1000 },
    ]);
  });

  test('returns the whole request when no approval exists', () => {
    expect(findMissingRanges({ fromM: 100, toM: 500 }, [])).toEqual([
      { fromM: 100, toM: 500 },
    ]);
  });

  test('returns no gaps for unsorted adjacent and overlapping full coverage', () => {
    expect(
      findMissingRanges(
        { fromM: 1000, toM: 2000 },
        [
          { fromM: 1500, toM: 2000 },
          { fromM: 1000, toM: 1400 },
          { fromM: 1400, toM: 1600 },
        ],
      ),
    ).toEqual([]);
  });

  test('clips approvals outside the requested range', () => {
    expect(
      findMissingRanges(
        { fromM: 1000, toM: 2000 },
        [{ fromM: 0, toM: 1500 }, { fromM: 1800, toM: 3000 }],
      ),
    ).toEqual([{ fromM: 1500, toM: 1800 }]);
  });
});

describe('approved length calculation', () => {
  test('adds adjacent stretches without losing the shared boundary length', () => {
    expect(
      calculateTotalLength([
        { fromM: 10000, toM: 10300 },
        { fromM: 10300, toM: 10500 },
      ]),
    ).toBe(500);
  });

  test('counts overlapping stretches only once', () => {
    expect(
      calculateTotalLength([
        { fromM: 0, toM: 500 },
        { fromM: 300, toM: 700 },
        { fromM: 800, toM: 900 },
      ]),
    ).toBe(800);
  });

  test('returns zero for no approved stretches', () => {
    expect(calculateTotalLength([])).toBe(0);
  });
});
