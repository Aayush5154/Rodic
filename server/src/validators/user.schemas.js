const {
  z,
  objectId,
  email,
  password,
  pagination,
  idParams,
  roleEnum,
} = require('./common');

const listUsersQuery = z
  .object({
    ...pagination,
    role: roleEnum.optional(),
    packageId: objectId.optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

const createUserBody = z
  .object({
    name: z.string().trim().min(2).max(100),
    email,
    password,
    role: roleEnum,
    assignedPackages: z.array(objectId).default([]),
    isActive: z.boolean().optional(),
  })
  .strict();

const updateUserBody = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    email: email.optional(),
    password: password.optional(),
    role: roleEnum.optional(),
    assignedPackages: z.array(objectId).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  });

const assignPackagesBody = z
  .object({
    packageIds: z.array(objectId),
  })
  .strict();

module.exports = {
  listUsersQuery,
  createUserBody,
  updateUserBody,
  assignPackagesBody,
  idParams,
};
