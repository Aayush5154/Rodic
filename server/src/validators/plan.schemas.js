const { z, objectId } = require('./common');

const month = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must use the YYYY-MM format.');

const planItem = z
  .object({
    layerId: objectId,
    month,
    plannedM: z.coerce
      .number()
      .int('Planned metres must be an integer.')
      .min(0, 'Planned metres cannot be negative.')
      .max(20000, 'Planned metres cannot exceed the 20 km package length.'),
  })
  .strict();

const updateMonthlyPlansBody = z
  .object({
    plans: z.array(planItem).min(1, 'At least one plan entry is required.').max(500),
  })
  .strict()
  .superRefine((value, context) => {
    const seen = new Set();
    value.plans.forEach((plan, index) => {
      const key = `${plan.layerId}:${plan.month}`;
      if (seen.has(key)) {
        context.addIssue({
          code: 'custom',
          path: ['plans', index, 'month'],
          message: 'Each layer/month pair may appear only once.',
        });
      }
      seen.add(key);
    });
  });

module.exports = {
  updateMonthlyPlansBody,
};
