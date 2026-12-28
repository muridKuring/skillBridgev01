import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeContentHash } from '../src/services/hashUtil.js';
import { escapeHtml, renderPortfolioHtml } from '../src/services/portfolioRenderer.js';
import { parsePortfolioContentJson } from '../src/validators/portfolioSchema.js';

const samplePortfolio = {
    name: 'Nadia Pratama',
    role: 'Desainer UI',
    photo: 'https://cdn.example.com/nadia.webp',
    email: 'nadia@example.com',
    headline: 'Desainer UI untuk UMKM lokal',
    about: 'Mahasiswa DKV.\nFokus antarmuka ringkas.',
    contacts: [
        { label: 'Email', url: 'mailto:nadia@example.com' },
        { label: 'GitHub', url: 'https://github.com/nadia' },
    ],
    projects: [
        {
            title: 'Aplikasi Kasir Warung',
            role: 'Desainer UI',
            year: '2026',
            image: 'https://cdn.example.com/kasir.webp',
            link: 'https://example.com/kasir',
            description: 'Redesign alur transaksi.',
        },
        {
            title: 'Katalog Toko Kue',
            role: '',
            year: '2025',
            image: '',
            link: '',
            description: 'Katalog sederhana ke WhatsApp.',
        },
    ],
    services: [{ name: 'Desain Landing Page', detail: '1 halaman', price: 'Rp500.000' }],
    skills: ['Figma', 'HTML dan CSS'],
};

describe('portfolioRenderer & portfolioSchema (F2)', () => {
    it('menghasilkan HTML SSR deterministik identik byte-per-byte tanpa ketergantungan urutan key', () => {
        const reordered = {
            skills: samplePortfolio.skills,
            services: samplePortfolio.services,
            projects: samplePortfolio.projects,
            contacts: samplePortfolio.contacts,
            about: samplePortfolio.about,
            headline: samplePortfolio.headline,
            email: samplePortfolio.email,
            photo: samplePortfolio.photo,
            role: samplePortfolio.role,
            name: samplePortfolio.name,
        };

        const htmlA = renderPortfolioHtml(samplePortfolio);
        const htmlB = renderPortfolioHtml(reordered);

        assert.equal(htmlA, htmlB);
        assert.equal(computeContentHash({ html: htmlA }), computeContentHash({ html: htmlB }));
        assert.match(htmlA, /^<!doctype html>/i);
        assert.match(htmlA, /<style>.*--accent:\s*#ff4b0f/s);
        assert.doesNotMatch(htmlA, /template-portofolio-1\.css/);
    });

    it('meng-escape seluruh input teks berbahaya (anti-XSS) dan menyematkan email di data attribute', () => {
        const xssPayload = {
            name: '<script>alert(1)</script> Aidil',
            role: 'Dev"><img src=x onerror=alert(2)>',
            photo: '',
            email: 'aidil@example.com',
            headline: 'Aman & "Cepat"',
            about: '</style><script>evil()</script>',
            contacts: [{ label: '<b>WA</b>', url: 'https://wa.me/628123456789' }],
            projects: [
                {
                    title: 'Proyek <svg onload=alert(3)>',
                    role: 'Lead',
                    year: '2026',
                    image: '',
                    link: '',
                    description: 'Deskripsi "uji" \'aman\'',
                },
            ],
            services: [{ name: 'Jasa <i>Web</i>', detail: 'Detail <x>', price: 'Rp100.000' }],
            skills: ['React <script>'],
        };

        const html = renderPortfolioHtml(xssPayload);
        assert.equal(escapeHtml('<>"\'&'), '&lt;&gt;&quot;&#39;&amp;');
        assert.doesNotMatch(html, /<script\b[^>]*>alert\(1\)/i);
        assert.doesNotMatch(html, /<script\b[^>]*>evil\(\)/i);
        assert.doesNotMatch(html, /<img\b/i);
        assert.doesNotMatch(html, /<svg\b/i);
        assert.match(html, /data-contact-email="aidil@example\.com"/);
        assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
        assert.match(html, /Dev&quot;&gt;&lt;img src=x onerror=alert\(2\)&gt;/);
        assert.match(html, /&lt;svg onload=alert\(3\)&gt;/);
    });

    it('merender foto https://, metadata role · year, dan target=_blank hanya untuk tautan https://', () => {
        const withPhoto = renderPortfolioHtml(samplePortfolio);
        assert.match(withPhoto, /<b><span class="accent">Nad<\/span>ia Pratama<\/b>/);
        assert.match(withPhoto, /Saya <span class="accent">Nadia Pratama<\/span>/);
        assert.match(withPhoto, /class="photo"/);
        assert.match(withPhoto, /referrerpolicy="no-referrer"/);
        assert.match(withPhoto, /<p class="meta">Desainer UI · 2026<\/p>/);
        assert.match(withPhoto, /<p class="meta">2025<\/p>/);
        assert.match(
            withPhoto,
            /<a href="https:\/\/github\.com\/nadia" target="_blank" rel="noopener noreferrer">GitHub<\/a>/
        );
        assert.match(
            withPhoto,
            /<a href="mailto:nadia@example\.com" rel="noopener noreferrer">Email<\/a>/
        );
        assert.doesNotMatch(withPhoto, /mailto:nadia@example\.com" target="_blank"/);

        const withoutPhotoAndEmail = renderPortfolioHtml({
            ...samplePortfolio,
            photo: '',
            email: '',
        });
        assert.doesNotMatch(withoutPhotoAndEmail, /class="photo"/);
        assert.doesNotMatch(withoutPhotoAndEmail, /<form /);
        assert.match(withoutPhotoAndEmail, /tautan kontak di bawah ini/);
    });

    it('menolak skema berbahaya dan menerima string kosong/null/year angka pada parsePortfolioContentJson', () => {
        const normalized = parsePortfolioContentJson({
            name: 'Aidil',
            role: 'Developer',
            photo: null,
            email: '',
            headline: null,
            about: 'Halo',
            contacts: [],
            projects: [{ title: 'Web UMKM', role: null, year: 2026, image: '', link: '', description: '' }],
            services: [],
            skills: ['Node.js'],
        });
        assert.equal(normalized.photo, '');
        assert.equal(normalized.email, '');
        assert.equal(normalized.projects[0].year, '2026');

        assert.throws(
            () => parsePortfolioContentJson({ ...samplePortfolio, photo: 'http://example.com/a.jpg' }),
            (err) => err.statusCode === 400 && err.code === 'VALIDATION_ERROR'
        );
        assert.throws(
            () =>
                parsePortfolioContentJson({
                    ...samplePortfolio,
                    contacts: [{ label: 'Bad', url: 'javascript:alert(1)' }],
                }),
            (err) => err.statusCode === 400 && err.code === 'VALIDATION_ERROR'
        );
        assert.throws(
            () =>
                parsePortfolioContentJson({
                    ...samplePortfolio,
                    contacts: [{ label: 'BadMail', url: 'mailto:a@b.com?bcc=evil@c.com' }],
                }),
            (err) => err.statusCode === 400 && err.code === 'VALIDATION_ERROR'
        );
    });
});