const {
  z,
  objectId,
  chainageMetres,
  pagination,
  idParams,
  rfiStatusEnum,
} = require('./common');

const rangeFields = {
  fromM: chainageMetres,
  toM: chainageMetres,
};

const createRfiBody = z
  .object({
    packageId: objectId,
    layerId: objectId,
    ...rangeFields,
    description: z.string().trim().max(2000).optional().default(''),
  })
  .strict()
  .refine((value) => value.fromM < value.toM, {
    message: 'RFI range start must be less than its end.',
    path: ['toM'],
  });

const updateRfiBody = z
  .object({
    expectedVersion: z.coerce.number().int().min(0),
    layerId: objectId.optional(),
    fromM: chainageMetres.optional(),
    toM: chainageMetres.optional(),
    description: z.string().trim().max(2000).optional(),
  })
  .strict();

const expectedVersionBody = z
  .object({
    expectedVersion: z.coerce.number().int().min(0),
  })
  .strict();

const submitRfiBody = expectedVersionBody;

const scheduleInspectionBody = z
  .object({
    expectedVersion: z.coerce.number().int().min(0),
    scheduledFor: z.coerce.date(),
  })
  .strict();

const completeInspectionBody = z
  .object({
    expectedVersion: z.coerce.number().int().min(0),
    inspectionRemarks: z.string().trim().max(2000).optional().default(''),
  })
  .strict();

const approveRfiBody = z
  .object({
    expectedVersion: z.coerce.number().int().min(0),
    decisionRemarks: z.string().trim().max(2000).optional().default(''),
  })
  .strict();

const rejectRfiBody = z
  .object({
    expectedVersion: z.coerce.number().int().min(0),
    decisionRemarks: z.string().trim().min(1, 'A rejection reason is required.').max(2000),
  })
  .strict();

const partialApproveRfiBody = z
  .object({
    expectedVersion: z.coerce.number().int().min(0),
    approvedRanges: z
      .array(
        z
          .object({
            fromM: chainageMetres,
            toM: chainageMetres,
          })
          .strict()
          .refine((value) => value.fromM < value.toM, {
            message: 'Approved range start must be less than its end.',
            path: ['toM'],
          }),
      )
      .min(1, 'At least one approved range is required.'),
    decisionRemarks: z.string().trim().max(2000).optional().default(''),
  })
  .strict();

const createRevisionBody = z
  .object({
    fromM: chainageMetres.optional(),
    toM: chainageMetres.optional(),
    description: z.string().trim().max(2000).optional(),
  })
  .strict();

const listRfisQuery = z
  .object({
    ...pagination,
    packageId: objectId.optional(),
    layerId: objectId.optional(),
    status: rfiStatusEnum.optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

module.exports = {
  createRfiBody,
  updateRfiBody,
  submitRfiBody,
  scheduleInspectionBody,
  completeInspectionBody,
  approveRfiBody,
  rejectRfiBody,
  partialApproveRfiBody,
  createRevisionBody,
  listRfisQuery,
  idParams,
};
