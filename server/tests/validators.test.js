const { createRfiBody, partialApproveRfiBody } = require('../src/validators/rfi.schemas');
const { createUserBody } = require('../src/validators/user.schemas');
const { createPackageBody } = require('../src/validators/package.schemas');

const objectId = '507f1f77bcf86cd799439011';

describe('request validation schemas', () => {
  test('accepts a valid RFI payload and trims description', () => {
    const parsed = createRfiBody.parse({
      packageId: objectId,
      layerId: objectId,
      fromM: 10000,
      toM: 10500,
      description: '  GSB inspection  ',
    });

    expect(parsed).toMatchObject({ fromM: 10000, toM: 10500 });
    expect(parsed.description).toBe('GSB inspection');
  });

  test.each([
    [{ fromM: 500, toM: 500 }],
    [{ fromM: 600, toM: 500 }],
    [{ fromM: 0, toM: 20001 }],
    [{ fromM: 0.5, toM: 100 }],
  ])('rejects invalid RFI ranges %p', (range) => {
    expect(() =>
      createRfiBody.parse({
        packageId: objectId,
        layerId: objectId,
        ...range,
      }),
    ).toThrow();
  });

  test('rejects unknown RFI fields instead of silently ignoring them', () => {
    expect(() =>
      createRfiBody.parse({
        packageId: objectId,
        layerId: objectId,
        fromM: 0,
        toM: 100,
        status: 'Approved',
      }),
    ).toThrow();
  });

  test('rejects partial approval without ranges or with a reversed range', () => {
    expect(() =>
      partialApproveRfiBody.parse({ expectedVersion: 0, approvedRanges: [] }),
    ).toThrow();

    expect(() =>
      partialApproveRfiBody.parse({
        expectedVersion: 0,
        approvedRanges: [{ fromM: 300, toM: 200 }],
      }),
    ).toThrow();
  });

  test('enforces role and password rules for user creation', () => {
    expect(() =>
      createUserBody.parse({
        name: 'Bad Role',
        email: 'bad@example.com',
        password: 'short',
        role: 'Administrator',
      }),
    ).toThrow();

    const parsed = createUserBody.parse({
      name: 'Valid User',
      email: 'VALID@Example.com',
      password: 'long-enough-password',
      role: 'Engineer',
    });
    expect(parsed.email).toBe('valid@example.com');
  });

  test('uppercases package codes and rejects invalid characters', () => {
    expect(createPackageBody.parse({ code: 'pkg-2', name: 'Package 2' }).code).toBe('PKG-2');
    expect(() => createPackageBody.parse({ code: 'PKG 2', name: 'Package 2' })).toThrow();
  });
});
