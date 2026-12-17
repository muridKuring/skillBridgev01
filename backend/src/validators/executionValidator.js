import { z } from 'zod';

export const executeActionBodySchema = z.object({
    approval_request_id: z
        .string()
        .uuid('approval_request_id harus berupa UUID valid'),
});

export const executePitchEmailBodySchema = z.object({
    approval_request_id: z
        .string()
        .uuid('approval_request_id harus berupa UUID valid'),
    recipient_email: z
        .string()
        .email('Format recipient_email tidak valid')
        .optional(),
    email_subject: z
        .string()
        .trim()
        .min(3, 'Subjek email minimal 3 karakter')
        .max(200, 'Subjek email maksimal 200 karakter')
        .optional(),
});

export const listExecutionsQuerySchema = z.object({
    action_type: z
        .enum(['export_file', 'publish_portfolio', 'send_email'])
        .optional(),
    execution_status: z
        .enum(['pending', 'success', 'failed'])
        .optional(),
});