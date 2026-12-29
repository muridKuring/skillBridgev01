import { z } from 'zod';

export const planIdParamSchema = z.object({
    planId: z.string().uuid('Parameter planId harus berupa UUID valid'),
});

export const checklistItemParamSchema = z.object({
    planId: z.string().uuid('Parameter planId harus berupa UUID valid'),
    itemId: z.string().uuid('Parameter itemId harus berupa UUID valid'),
});

export const listPlansQuerySchema = z.object({
    current_only: z
        .enum(['true', 'false'])
        .transform((v) => v === 'true')
        .optional(),
    });

export const updatePlanBodySchema = z
    .object({
        service_description: z.string().trim().min(10).optional(),
        target_client: z.string().trim().min(5).optional(),
        scope_of_work: z.string().trim().min(10).optional(),
        assumptions_and_estimates: z.array(z.string().trim().min(1)).optional(),
        checklist_items: z
            .array(
                z.object({
                    title: z.string().trim().min(3),
                    is_completed: z.boolean().optional(),
                    sort_order: z.number().int().nonnegative().optional(),
                })
            )
            .min(1)
            .optional(),
        service_packages: z
            .array(
                z.object({
                    tier_name: z.string().trim().min(2),
                    deliverables: z.array(z.string().trim().min(1)).min(1),
                    estimated_hours: z.number().positive(),
                    price_amount: z.number().nonnegative(),
                    currency: z.string().trim().min(3).max(5).optional(),
                    is_estimate: z.boolean().optional(),
                    simulated_clients_per_month: z.number().int().nonnegative().optional(),
                    simulated_monthly_income: z.number().nonnegative().optional(),
                })
            )
            .min(1)
            .max(5)
            .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: 'Minimal satu field harus disertakan untuk pembaruan rencana bisnis',
    });

export const updateChecklistItemBodySchema = z
    .object({
        title: z.string().trim().min(3).optional(),
        is_completed: z.boolean().optional(),
    })
    .refine((data) => data.title !== undefined || data.is_completed !== undefined, {
        message: 'Sertakan minimal field title atau is_completed',
    });

export const simulatePricingBodySchema = z.object({
    weekly_available_hours: z.number().positive().max(168),
    monthly_income_target: z.number().nonnegative().default(0),
    currency: z.string().trim().min(3).max(5).default('IDR'),
    packages: z
        .array(
            z.object({
                tier_name: z.string().trim().min(2),
                estimated_hours: z.number().positive(),
                complexity_multiplier: z.number().positive().optional(),
            })
        )
        .max(5)
        .optional(),
    });