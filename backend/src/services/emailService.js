import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const BREVO_SMTP_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

function escapeHtml(raw) {
    return String(raw || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
* Mengonversi naskah pitch polos/Markdown ringan menjadi HTML email yang rapi
* dan ramah filter spam, lengkap dengan catatan mode demo bila aktif.
*/
export function buildPitchEmailBodies({
    contentBody,
    senderName = 'SkillBridge',
    isDemoMode = false,
    originalRecipientEmail = null,
}) {
    const plainBody = String(contentBody || '').trim();
    const paragraphs = plainBody
        .split(/\r?\n\s*\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean);

    const htmlParagraphs = paragraphs
        .map((para) => {
            const withBreaks = escapeHtml(para).replace(/\r?\n/g, '<br />');
            return `<p style="margin: 0 0 14px 0; line-height: 1.6; color: #1e293b;">${withBreaks}</p>`;
        })
        .join('\n');

    const demoBannerHtml =
        isDemoMode && originalRecipientEmail
        ? `<div style="margin-top: 24px; padding: 10px 14px; background-color: #eff6ff; border-left: 3px solid #2563eb; font-size: 12px; color: #1e40af;">
                <strong>Mode Demo SkillBridge:</strong> Email ini dibelokkan ke kotak masuk pengujian. Tujuan asli yang diajukan adalah <code>${escapeHtml(originalRecipientEmail)}</code>.
            </div>`
        : '';

    const demoFooterText =
        isDemoMode && originalRecipientEmail
            ? `\n\n---\n[Mode Demo SkillBridge] Tujuan asli yang diajukan: ${originalRecipientEmail}`
            : '';

    const htmlContent = `<!DOCTYPE html>
    <html lang="id">
        <head>
            <meta charset="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        </head>
        <body style="margin: 0; padding: 24px; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
            <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 28px;">
                ${htmlParagraphs}
                ${demoBannerHtml}
                <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0 14px 0;" />
                <p style="margin: 0; font-size: 12px; color: #64748b;">
                    Dikirim atas nama ${escapeHtml(senderName)} melalui SkillBridge.
                </p>
            </div>
        </body>
    </html>`;

    const textContent = `${plainBody}${demoFooterText}`;

    return { htmlContent, textContent };
}

function isPlaceholderKey(apiKey) {
    if (!apiKey) return true;
    const normalized = String(apiKey).trim().toLowerCase();
    return (
        normalized.length === 0 ||
        normalized.startsWith('placeholder') ||
        normalized.startsWith('your-') ||
        normalized === 'changeme'
    );
}

export function createEmailService({
    fetchFn = globalThis.fetch,
    apiKey = env.BREVO_API_KEY,
    senderAddress = env.EMAIL_SENDER_ADDRESS,
    senderName = env.EMAIL_SENDER_NAME || 'SkillBridge',
    endpoint = BREVO_SMTP_ENDPOINT,
} = {}) {
    /**
    * Mengirim email penawaran (pitch) via Brevo REST API v3.
    */
    async function sendPitchEmail({
        toEmail,
        toName,
        subject,
        contentBody,
        replyToEmail,
        replyToName,
        isDemoMode = false,
        originalRecipientEmail = null,
    }) {
        if (!toEmail) {
            throw new AppError('Alamat email penerima wajib diisi', {
                statusCode: 400,
                code: 'RECIPIENT_EMAIL_REQUIRED',
            });
        }

        if (!subject || !contentBody) {
            throw new AppError('Subjek dan isi email penawaran tidak boleh kosong', {
                statusCode: 400,
                code: 'EMAIL_CONTENT_REQUIRED',
            });
        }

        const effectiveSenderName = replyToName || senderName;
        const { htmlContent, textContent } = buildPitchEmailBodies({
            contentBody,
            senderName: effectiveSenderName,
            isDemoMode,
            originalRecipientEmail,
        });

        // Fallback aman apabila kunci Brevo belum dikonfigurasi pada environment lain
        if (isPlaceholderKey(apiKey) || !senderAddress) {
            return {
                provider: 'brevo-sandbox',
                sandboxSimulated: true,
                messageId: `<sandbox-${Date.now()}@skillbridge.local>`,
                toEmail,
                subject,
            };
        }

        const brevoPayload = {
            sender: {
                name: effectiveSenderName,
                email: senderAddress,
            },
            to: [
                {
                email: toEmail,
                ...(toName ? { name: toName } : {}),
                },
            ],
            replyTo: {
                email: replyToEmail || senderAddress,
                name: effectiveSenderName,
            },
            subject,
            htmlContent,
            textContent,
        };

        let response;
        try {
            response = await fetchFn(endpoint, {
                method: 'POST',
                headers: {
                    accept: 'application/json',
                    'api-key': apiKey,
                    'content-type': 'application/json',
                },
                body: JSON.stringify(brevoPayload),
            });
        } catch (networkErr) {
            throw new AppError('Gagal menghubungi server layanan email Brevo', {
                statusCode: 502,
                code: 'BREVO_NETWORK_ERROR',
                details: networkErr.message,
            });
        }

        let responseBody = {};
        try {
            responseBody = await response.json();
        } catch {
            responseBody = {};
        }

        if (!response.ok) {
            throw new AppError(
                `Brevo menolak pengiriman email (${response.status}): ${responseBody.message || 'Unknown error'}`,
                {
                    statusCode: response.status >= 400 && response.status < 500 ? 400 : 502,
                    code: 'BREVO_API_ERROR',
                    details: responseBody,
                }
            );
        }

        return {
            provider: 'brevo',
            sandboxSimulated: false,
            messageId: responseBody.messageId || null,
            toEmail,
            subject,
            rawResponse: responseBody,
        };
    }

    return {
        sendPitchEmail,
    };
}

export const emailService = createEmailService();