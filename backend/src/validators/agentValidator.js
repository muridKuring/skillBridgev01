import { z } from 'zod';

export const opportunityIdParamSchema = z.object({
    opportunityId: z.string().uuid('Parameter opportunityId harus berupa UUID valid'),
});

export const skillOpportunityWorkflowSchema = z
    .object({
        user_goal_note: z
            .string()
            .trim()
            .max(500, 'Catatan tujuan maksimal 500 karakter')
            .optional(),
        })
    .default({});

export const businessPlanningWorkflowSchema = z
    .object({
        opportunity_id: z
            .string()
            .uuid('opportunity_id harus berupa UUID valid')
            .optional(),
        custom_notes: z
            .string()
            .trim()
            .max(500, 'Catatan khusus maksimal 500 karakter')
            .optional(),
    })
    .default({});

export const assetGenerationWorkflowSchema = z
    .object({
        business_plan_id: z
            .string()
            .uuid('business_plan_id harus berupa UUID valid')
            .optional(),
        custom_notes: z
            .string()
            .trim()
            .max(500, 'Catatan khusus maksimal 500 karakter')
            .optional(),
    })
    .default({});

export const assetRevisionWorkflowSchema = z.object({
    asset_id: z.string().uuid('asset_id harus berupa UUID valid'),
    revision_notes: z
        .string()
        .trim()
        .min(5, 'Catatan revisi minimal 5 karakter')
        .max(1000, 'Catatan revisi maksimal 1000 karakter'),
});
    