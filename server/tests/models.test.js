const mongoose = require('mongoose');
const {
  User,
  Package,
  LayerConfiguration,
  RFI,
  MonthlyPlan,
  AuditLog,
  ROLES,
  RFI_STATUSES,
} = require('../src/models');

const objectId = () => new mongoose.Types.ObjectId();

function validRfi(overrides = {}) {
  return {
    packageId: objectId(),
    layerId: objectId(),
    baseNumber: 'PKG-1/GSB/0001',
    number: 'PKG-1/GSB/0001',
    fromM: 10000,
    toM: 10500,
    createdBy: objectId(),
    ...overrides,
  };
}

describe('User and Package schemas', () => {
  test('hashes are excluded from default queries and roles are restricted', () => {
    expect(User.schema.path('passwordHash').options.select).toBe(false);

    const user = new User({
      name: 'Invalid User',
      email: 'not-an-email',
      passwordHash: 'hash',
      role: 'Administrator',
    });
    const error = user.validateSync();

    expect(error.errors.email).toBeDefined();
    expect(error.errors.role).toBeDefined();
  });

  test('packages are exactly 20 kilometres', () => {
    expect(new Package({ code: 'PKG-1', name: 'Package 1' }).validateSync()).toBeUndefined();
    expect(
      new Package({ code: 'PKG-2', name: 'Invalid Package', lengthM: 19500 }).validateSync()
        .errors.lengthM,
    ).toBeDefined();
  });
});

describe('LayerConfiguration and MonthlyPlan schemas', () => {
  test('validates layer order and stores curing hours', () => {
    const validLayer = new LayerConfiguration({
      packageId: objectId(),
      name: 'GSB',
      order: 3,
      curingHours: 24,
    });
    const invalidLayer = new LayerConfiguration({
      packageId: objectId(),
      name: 'GSB',
      order: 3.5,
      curingHours: 24,
    });

    expect(validLayer.validateSync()).toBeUndefined();
    expect(invalidLayer.validateSync().errors.order).toBeDefined();
  });

  test('enforces unique layer name and order per package', () => {
    const indexes = LayerConfiguration.schema.indexes();
    expect(indexes).toEqual(
      expect.arrayContaining([
        [{ packageId: 1, name: 1 }, { unique: true, background: true }],
        [{ packageId: 1, order: 1 }, { unique: true, background: true }],
      ]),
    );
  });

  test.each(['2026-13', '01-2026', '2026-00', '2026-1'])('rejects invalid month %s', (month) => {
    const plan = new MonthlyPlan({
      packageId: objectId(),
      layerId: objectId(),
      month,
      plannedM: 2000,
      createdBy: objectId(),
    });

    expect(plan.validateSync().errors.month).toBeDefined();
  });

  test('requires planned metres to be an integer', () => {
    const plan = new MonthlyPlan({
      packageId: objectId(),
      layerId: objectId(),
      month: '2026-01',
      plannedM: 2000.5,
      createdBy: objectId(),
    });

    expect(plan.validateSync().errors.plannedM).toBeDefined();
  });
});

describe('RFI schema', () => {
  test('defaults to Draft revision zero with a self-referencing root', () => {
    const rfi = new RFI(validRfi());

    expect(rfi.validateSync()).toBeUndefined();
    expect(rfi.status).toBe(RFI_STATUSES.DRAFT);
    expect(rfi.revisionNumber).toBe(0);
    expect(rfi.version).toBe(0);
    expect(rfi.rootRfiId).toEqual(rfi._id);
  });

  test('rejects empty, reversed, and non-integer ranges', () => {
    expect(new RFI(validRfi({ fromM: 500, toM: 500 })).validateSync().errors.toM).toBeDefined();
    expect(new RFI(validRfi({ fromM: 600, toM: 500 })).validateSync().errors.toM).toBeDefined();
    expect(new RFI(validRfi({ fromM: 100.5 })).validateSync().errors.fromM).toBeDefined();
  });

  test('rejects approved and rejected ranges outside the request', () => {
    const approved = new RFI(validRfi({
      approvedRanges: [{ fromM: 9000, toM: 10200, approvedAt: new Date(), approvedBy: objectId() }],
    }));
    const rejected = new RFI(validRfi({
      rejectedRanges: [{ fromM: 10300, toM: 10600 }],
    }));

    expect(approved.validateSync().errors.approvedRanges).toBeDefined();
    expect(rejected.validateSync().errors.rejectedRanges).toBeDefined();
  });

  test('rejects an invalid nested approval range', () => {
    const rfi = new RFI(validRfi({
      approvedRanges: [{ fromM: 10200, toM: 10200, approvedAt: new Date(), approvedBy: objectId() }],
    }));

    expect(rfi.validateSync().errors['approvedRanges.0.toM']).toBeDefined();
  });
});

describe('AuditLog schema', () => {
  test('records actor, changes, and timestamp with immutable fields', () => {
    const log = new AuditLog({
      userId: objectId(),
      userRole: ROLES.ENGINEER,
      action: 'RFI approved',
      entityType: 'RFI',
      entityId: objectId(),
      oldValue: { status: 'Inspected' },
      newValue: { status: 'Approved' },
    });

    expect(log.validateSync()).toBeUndefined();
    expect(log.timestamp).toBeInstanceOf(Date);
    for (const path of ['userId', 'userRole', 'action', 'entityType', 'entityId', 'oldValue', 'newValue', 'timestamp']) {
      expect(AuditLog.schema.path(path).options.immutable).toBe(true);
    }
  });
});
