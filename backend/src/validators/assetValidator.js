import { z } from 'zod';

export const assetIdParamSchema = z.object({
    assetId: z.string().uuid('Parameter assetId harus berupa UUID valid'),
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
        title: z.string().trim().min(3).optional(),
        content_body: z.string().min(10, 'Konten draf aset minimal 10 karakter').optional(),
    })
    .refine((data) => data.title !== undefined || data.content_body !== undefined, {
        message: 'Minimal field title atau content_body harus disertakan',
    });