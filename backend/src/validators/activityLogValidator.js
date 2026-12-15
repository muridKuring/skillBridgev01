import { z } from 'zod';

/**
* Validasi query string untuk GET /api/activity-logs.
*/
export const activityLogsQuerySchema = z.object({
    business_plan_id: z
        .string()
        .uuid('Parameter business_plan_id harus berupa UUID valid')
        .optional(),
    status: z.enum(['running', 'success', 'failed', 'retry']).optional(),
    limit: z.coerce
        .number()
        .int('Parameter limit harus berupa bilangan bulat')
        .min(1, 'Parameter limit minimal 1')
        .max(100, 'Parameter limit maksimal 100')
        .default(50),
});