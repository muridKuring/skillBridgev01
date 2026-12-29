import { z } from 'zod';
import { portfolioContentJsonSchema } from './portfolioSchema.js';

export const assetIdParamSchema = z.object({
    assetId: z.string().uuid('Parameter assetId harus berupa UUID valid'),
});

export const publicPortfolioSlugParamSchema = z.object({
    slug: z
        .string()
        .min(1)
        .max(80)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug portofolio tidak valid'),
});

export const listAssetsQuerySchema = z.object({
    business_plan_id: z.string().uuid().optional(),
    current_only: z
        .enum(['true', 'false'])
        .transform((v) => v === 'true')
        .optional(),
});

export const updateAssetBodySchema = z
    .object({
        title: z.string().trim().min(3, 'Judul aset minimal 3 karakter').optional(),
        content_body: z.string().min(10, 'Konten draf aset minimal 10 karakter').optional(),
        content_json: portfolioContentJsonSchema.optional(),
    })
    .refine(
        (data) =>
            data.title !== undefined ||
            data.content_body !== undefined ||
            data.content_json !== undefined,
        {
            message: 'Minimal field title, content_body, atau content_json harus disertakan',
        }
    );