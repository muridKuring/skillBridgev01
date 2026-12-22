import { z } from 'zod';

export const approvalIdParamSchema = z.object({
    approvalId: z.string().uuid('Parameter approvalId harus berupa UUID valid'),
});

export const createApprovalBodySchema = z
    .object({
        target_entity_type: z.enum(['business_plan', 'business_asset']),
        target_entity_id: z
            .string()
            .uuid('target_entity_id harus berupa UUID valid'),
        action_type: z.enum([
            'finalize_version',
            'export_asset_file',
            'publish_portfolio',
            'send_pitch_email',
        ]),
        action_metadata: z
            .object({
                recipient_email: z
                    .string()
                    .email('Format recipient_email tidak valid')
                    .optional(),
                recipient_name: z.string().trim().min(1).max(120).optional(),
                email_subject: z.string().trim().min(3).max(200).optional(),
                export_format: z.enum(['pdf', 'html']).optional(),
            })
            .optional(),
    })
    .superRefine((data, ctx) => {
        if (
            data.action_type === 'send_pitch_email' &&
            !data.action_metadata?.recipient_email
        ) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['action_metadata', 'recipient_email'],
                message:
                    'action_metadata.recipient_email wajib diisi saat mengajukan send_pitch_email',
            });
        }
    });

export const listApprovalsQuerySchema = z.object({
    decision: z
        .enum(['pending', 'approved', 'rejected', 'revision_requested'])
        .optional(),
    target_entity_type: z.enum(['business_plan', 'business_asset']).optional(),
    action_type: z
        .enum([
            'finalize_version',
            'export_asset_file',
            'publish_portfolio',
            'send_pitch_email',
        ])
        .optional(),
    include_integrity: z.enum(['true', 'false']).optional(),
});

export const decideApprovalBodySchema = z
    .object({
        decision: z.enum(['approved', 'rejected', 'revision_requested']),
        revision_notes: z
            .string()
            .trim()
            .max(1000, 'Catatan revisi maksimal 1000 karakter')
            .optional(),
    })
    .superRefine((data, ctx) => {
        if (
            data.decision === 'revision_requested' &&
            (!data.revision_notes || data.revision_notes.length < 5)
        ) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['revision_notes'],
                message:
                    'revision_notes wajib diisi minimal 5 karakter saat meminta revisi',
            });
        }
    });