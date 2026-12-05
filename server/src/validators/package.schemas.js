const { z, idParams, objectId } = require('./common');

const createPackageBody = z
  .object({
    code: z
      .string()
      .trim()
      .min(2)
      .max(30)
      .regex(/^[A-Za-z0-9-]+$/, 'Package code may contain letters, numbers, and hyphens.')
      .transform((value) => value.toUpperCase()),
    name: z.string().trim().min(2).max(150),
  })
  .strict();

const updatePackageBody = z
  .object({
    name: z.string().trim().min(2).max(150).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  });

const layerParams = z
  .object({
    id: objectId,
    layerId: objectId,
  })
  .strict();

const updateLayerBody = z
  .object({
    curingHours: z.coerce
      .number()
      .int()
      .min(0)
      .max(24 * 365, 'Curing hours cannot exceed one year.')
      .optional(),
    order: z.coerce
      .number()
      .int()
      .min(1, 'Layer order starts at 1.')
      .max(6, 'Only six layer positions are available.')
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide curing hours, a layer order, or both.',
  });

module.exports = {
  createPackageBody,
  updatePackageBody,
  layerParams,
  updateLayerBody,
  idParams,
};
