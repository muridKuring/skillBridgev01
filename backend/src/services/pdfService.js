import { Buffer } from 'node:buffer';
import PDFDocument from 'pdfkit';
import { AppError } from '../utils/AppError.js';
import { escapeHtml } from './portfolioRenderer.js';

function formatIndonesianDate(date = new Date()) {
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(date);
}

/**
* Merender teks Markdown ringan (heading #, ##, ###, bullet -, *, dan paragraf)
* ke dalam instance PDFDocument secara terstruktur.
*/
function renderMarkdownBodyToPdf(doc, rawText) {
    const lines = String(rawText || '').split(/\r?\n/);

    for (const rawLine of lines) {
        const line = rawLine.trim();

        if (!line) {
            doc.moveDown(0.45);
            continue;
        }

        if (line.startsWith('### ')) {
            doc.moveDown(0.35);
            doc
                .font('Helvetica-Bold')
                .fontSize(12)
                .fillColor('#1e293b')
                .text(line.slice(4).trim(), { align: 'left' });
            doc.moveDown(0.2);
            continue;
        }

        if (line.startsWith('## ')) {
            doc.moveDown(0.5);
            doc
                .font('Helvetica-Bold')
                .fontSize(13.5)
                .fillColor('#0f172a')
                .text(line.slice(3).trim(), { align: 'left' });
            doc.moveDown(0.25);
            continue;
        }

        if (line.startsWith('# ')) {
            doc.moveDown(0.6);
            doc
                .font('Helvetica-Bold')
                .fontSize(15)
                .fillColor('#0f172a')
                .text(line.slice(2).trim(), { align: 'left' });
            doc.moveDown(0.3);
            continue;
        }

        if (line.startsWith('- ') || line.startsWith('* ')) {
            const bulletText = line.slice(2).replace(/\*\*/g, '').trim();
            doc
                .font('Helvetica')
                .fontSize(10.5)
                .fillColor('#334155')
                .text(`•  ${bulletText}`, {
                indent: 14,
                lineGap: 3,
                align: 'left',
                });
            continue;
        }

        // Paragraf standar (bersihkan penanda bold Markdown ** agar tidak mentah di PDF)
        const cleanParagraph = line.replace(/\*\*/g, '');
        doc
            .font('Helvetica')
            .fontSize(10.5)
            .fillColor('#334155')
            .text(cleanParagraph, {
                lineGap: 3.5,
                align: 'left',
            });
    }
}

export function createPdfService({ PDFDocumentClass = PDFDocument } = {}) {
    /**
    * Merender aset proposal_pdf menjadi Buffer PDF in-memory.
    */
    async function renderProposalPdfBuffer({
        asset,
        businessPlan = null,
        userProfile = null,
        generatedAt = new Date(),
    }) {
        if (!asset || !asset.content_body) {
            throw new AppError('Konten proposal tidak boleh kosong untuk ekspor PDF', {
                statusCode: 400,
                code: 'EMPTY_PROPOSAL_CONTENT',
            });
        }

        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocumentClass({
                    size: 'A4',
                    margins: { top: 52, bottom: 52, left: 52, right: 52 },
                    info: {
                        Title: asset.title || 'Proposal Layanan SkillBridge',
                        Author: userProfile?.name || 'SkillBridge',
                        Creator: 'SkillBridge AI-Assisted Proposal Generator',
                    },
                });

                const chunks = [];
                doc.on('data', (chunk) => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                doc.on('error', (err) =>
                    reject(
                        new AppError('Gagal merender dokumen PDF', {
                            statusCode: 500,
                            code: 'PDF_RENDER_ERROR',
                            details: err.message,
                        })
                    )
                );

                // Header Dokumen
                doc
                    .font('Helvetica-Bold')
                    .fontSize(9.5)
                    .fillColor('#2563eb')
                    .text('SKILLBRIDGE  |  PROPOSAL LAYANAN PROFESIONAL', {
                        characterSpacing: 0.8,
                    });

                doc.moveDown(0.35);

                doc
                    .font('Helvetica-Bold')
                    .fontSize(20)
                    .fillColor('#0f172a')
                    .text(asset.title || 'Proposal Penawaran Jasa');

                doc.moveDown(0.35);

                // Baris Metadata
                const metaParts = [
                    `Versi: v${asset.version_number ?? 1}`,
                    `Tanggal: ${formatIndonesianDate(generatedAt)}`,
                ];
                if (userProfile?.name) {
                    metaParts.push(`Penyusun: ${userProfile.name}`);
                }
                if (businessPlan?.target_client) {
                    metaParts.push(`Target Klien: ${businessPlan.target_client}`);
                }

                doc
                    .font('Helvetica')
                    .fontSize(9.5)
                    .fillColor('#64748b')
                    .text(metaParts.join('   •   '));

                doc.moveDown(0.6);

                // Garis pemisah horizontal
                const lineY = doc.y;
                doc
                    .moveTo(52, lineY)
                    .lineTo(543, lineY)
                    .lineWidth(1)
                    .strokeColor('#cbd5e1')
                    .stroke();

                doc.moveDown(0.9);

                // Konten Utama Proposal
                renderMarkdownBodyToPdf(doc, asset.content_body);

                // Lampiran Paket Layanan jika data businessPlan tersedia
                if (
                    Array.isArray(businessPlan?.service_packages) &&
                    businessPlan.service_packages.length > 0
                ) {
                    doc.moveDown(0.9);
                    doc
                        .font('Helvetica-Bold')
                        .fontSize(12.5)
                        .fillColor('#0f172a')
                        .text('Ringkasan Opsi Paket & Estimasi Biaya');
                    doc.moveDown(0.35);

                    for (const pkg of businessPlan.service_packages) {
                        const currency = pkg.currency || 'IDR';
                        const formattedPrice = Number(pkg.price_amount || 0).toLocaleString('id-ID');
                        const estimateTag = pkg.is_estimate !== false ? ' (Estimasi)' : '';

                        doc
                            .font('Helvetica-Bold')
                            .fontSize(10.5)
                            .fillColor('#1e293b')
                            .text(
                                `${pkg.tier_name} — ${currency} ${formattedPrice}${estimateTag} (~${pkg.estimated_hours} jam)`
                            );

                        if (Array.isArray(pkg.deliverables) && pkg.deliverables.length > 0) {
                            doc
                                .font('Helvetica')
                                .fontSize(9.5)
                                .fillColor('#475569')
                                .text(`Cakupan: ${pkg.deliverables.join(', ')}`, {
                                    indent: 12,
                                });
                        }
                        doc.moveDown(0.3);
                    }
                }

                // Footer Integritas & Catatan Estimasi
                doc.moveDown(1.2);
                const footerY = doc.y;
                doc
                    .moveTo(52, footerY)
                    .lineTo(543, footerY)
                    .lineWidth(0.5)
                    .strokeColor('#e2e8f0')
                    .stroke();
                doc.moveDown(0.45);

                const hashShort = asset.content_hash
                    ? String(asset.content_hash).slice(0, 16)
                    : 'verified';

                doc
                    .font('Helvetica')
                    .fontSize(8.5)
                    .fillColor('#64748b')
                    .text(
                        `Dokumen ini disetujui melalui SkillBridge Approval Center (Ref SHA-256: ${hashShort}...). Angka estimasi waktu & biaya bersifat indikatif dan dapat disesuaikan berdasarkan kesepakatan ruang lingkup akhir.`,
                        { lineGap: 2 }
                    );

                doc.end();
            } catch (err) {
                reject(
                    err instanceof AppError
                        ? err
                        : new AppError('Terjadi kesalahan saat menyusun PDF proposal', {
                            statusCode: 500,
                            code: 'PDF_BUILD_FAILED',
                            details: err.message,
                        })
                );
            }
        });
    }

    /**
    * Menyiapkan Buffer HTML siap unduh untuk aset portfolio_html.
    */
    function renderHtmlExportBuffer({ asset }) {
        if (!asset || !asset.content_body) {
            throw new AppError('Konten HTML aset tidak boleh kosong untuk ekspor', {
                statusCode: 400,
                code: 'EMPTY_HTML_CONTENT',
            });
        }

        const raw = String(asset.content_body).trim();
        const safeTitle = escapeHtml(asset.title || 'Portofolio SkillBridge');
        const wrappedHtml = /^<!doctype html>/i.test(raw) || /^<html/i.test(raw)
            ? raw
            : `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle}</title>
</head>
<body>
${raw}
</body>
</html>`;

        return Buffer.from(wrappedHtml, 'utf-8');
    }

    return {
        renderProposalPdfBuffer,
        renderHtmlExportBuffer,
    };
}

export const pdfService = createPdfService();