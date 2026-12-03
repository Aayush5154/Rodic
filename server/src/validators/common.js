const { z } = require('zod');
const { ROLE_VALUES, RFI_STATUS_VALUES } = require('../models');

const objectId = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Must be a valid MongoDB ObjectId.');

const chainageMetres = z.coerce
  .number()
  .int('Chainage must be an integer number of metres.')
  .min(0, 'Chainage cannot be negative.')
  .max(20000, 'Chainage cannot exceed 20+000.');

const email = z
  .string()
  .email('Must be a valid email address.')
  .max(254)
  .transform((value) => value.toLowerCase());

const password = z.string().min(8, 'Password must be at least 8 characters.').max(128);

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const idParams = z.object({ id: objectId }).strict();

module.exports = {
  z,
  objectId,
  chainageMetres,
  email,
  password,
  pagination,
  idParams,
  roleEnum: z.enum(ROLE_VALUES),
  rfiStatusEnum: z.enum(RFI_STATUS_VALUES),
};
