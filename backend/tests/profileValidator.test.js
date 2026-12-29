import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    isValidContactUrl,
    isValidHttpsUrl,
    isValidMailtoUrl,
    sampleProjectSchema,
    updateSkillSchema,
    upsertProfileSchema,
} from '../src/validators/profileValidator.js';
import { updateAssetBodySchema } from '../src/validators/assetValidator.js';

describe('profileValidator & assetValidator (F2)', () => {
    it('memvalidasi URL https:// dan mailto: secara ketat serta menolak skema berbahaya', () => {
        assert.equal(isValidHttpsUrl('https://github.com/nuraidils'), true);
        assert.equal(isValidHttpsUrl('http://github.com/nuraidils'), false);
        assert.equal(isValidHttpsUrl('javascript:alert(1)'), false);
        assert.equal(isValidHttpsUrl('data:image/svg+xml,<svg onload=alert(1)>'), false);
        assert.equal(isValidHttpsUrl('https://user:pass@evil.com/foto.png'), false);

        assert.equal(isValidMailtoUrl('mailto:demo@skillbridge.id'), true);
        assert.equal(isValidMailtoUrl('mailto:abc'), false);
        assert.equal(isValidMailtoUrl('mailto:demo@skillbridge.id?bcc=evil@x.com'), false);
        assert.equal(isValidMailtoUrl('mailto:demo@skillbridge.id\r\nBcc:x@y.com'), false);

        assert.equal(isValidContactUrl('https://wa.me/6281234567890'), true);
        assert.equal(isValidContactUrl('mailto:demo@skillbridge.id'), true);
        assert.equal(isValidContactUrl('http://example.com'), false);
    });

    it('membedakan field profil yang tidak dikirim (undefined) vs dikosongkan (null)', () => {
        const partial = upsertProfileSchema.safeParse({
            goal_statement: 'Membangun jasa landing page UMKM lokal',
            weekly_available_hours: 10,
        });
        assert.equal(partial.success, true);
        assert.equal(Object.hasOwn(partial.data, 'public_email'), false);
        assert.equal(Object.hasOwn(partial.data, 'photo_url'), false);
        assert.equal(Object.hasOwn(partial.data, 'public_contacts'), false);

        const cleared = upsertProfileSchema.safeParse({
            goal_statement: 'Membangun jasa landing page UMKM lokal',
            weekly_available_hours: 10,
            summary_notes: '   ',
            public_email: '',
            photo_url: '',
            public_contacts: null,
        });
        assert.equal(cleared.success, true);
        assert.equal(cleared.data.summary_notes, null);
        assert.equal(cleared.data.public_email, null);
        assert.equal(cleared.data.photo_url, null);
        assert.deepEqual(cleared.data.public_contacts, []);
    });

    it('menerima array dinamis public_contacts valid dan menolak skema berbahaya', () => {
        const valid = upsertProfileSchema.safeParse({
            goal_statement: 'Membangun jasa landing page UMKM lokal',
            weekly_available_hours: 12,
            public_contacts: [
                { label: 'GitHub', url: 'https://github.com/nuraidils' },
                { label: 'Email', url: 'mailto:demo@skillbridge.id' },
            ],
        });
        assert.equal(valid.success, true);
        assert.equal(valid.data.public_contacts.length, 2);

        const invalid = upsertProfileSchema.safeParse({
            goal_statement: 'Membangun jasa landing page UMKM lokal',
            weekly_available_hours: 12,
            public_contacts: [{ label: 'Bad', url: 'javascript:alert(1)' }],
        });
        assert.equal(invalid.success, false);
    });

    it('mengonversi year angka ke string pada sample_projects dan menjaga updateSkillSchema tanpa default []', () => {
        const parsedProject = sampleProjectSchema.safeParse({
            title: 'Web Katalog Kopi',
            description: 'Landing page responsif UMKM',
            role: 'Frontend Developer',
            year: 2025,
            image: '',
            link: 'https://kopilokal.id',
        });
        assert.equal(parsedProject.success, true);
        assert.equal(parsedProject.data.year, '2025');
        assert.equal(parsedProject.data.image, undefined);
        assert.equal(parsedProject.data.link, 'https://kopilokal.id');

        const badDecimalYear = sampleProjectSchema.safeParse({
            title: 'Web Katalog Kopi',
            description: 'Landing page responsif UMKM',
            year: 2025.5,
        });
        assert.equal(badDecimalYear.success, false);

        const partialSkill = updateSkillSchema.safeParse({ skill_name: 'React + TS' });
        assert.equal(partialSkill.success, true);
        assert.equal(Object.hasOwn(partialSkill.data, 'sample_projects'), false);
    });

    it('mengizinkan content_json portofolio valid di updateAssetBodySchema dan menolak objek tidak lengkap/array/null/kosong', () => {
        const validContentJson = {
            name: 'Aidil',
            role: 'Web Developer',
            photo: '',
            email: 'aidil@example.com',
            headline: 'Landing page cepat untuk UMKM',
            about: 'Berfokus pada antarmuka ringkas.',
            contacts: [{ label: 'Email', url: 'mailto:aidil@example.com' }],
            projects: [
                {
                    title: 'Web Katalog Kopi',
                    role: 'Frontend Developer',
                    year: '2026',
                    image: '',
                    link: 'https://kopilokal.id',
                    description: 'Landing page responsif UMKM.',
                },
            ],
            services: [
                { name: 'Landing Page', detail: '1 halaman responsif', price: 'Rp500.000' },
            ],
            skills: ['React', 'Tailwind CSS'],
        };

        assert.equal(updateAssetBodySchema.safeParse({ content_json: validContentJson }).success, true);
        assert.equal(
            updateAssetBodySchema.safeParse({ content_json: { hero: { name: 'Aidil' } } }).success,
            false
        );
        assert.equal(updateAssetBodySchema.safeParse({ content_json: [] }).success, false);
        assert.equal(updateAssetBodySchema.safeParse({ content_json: null }).success, false);
        assert.equal(updateAssetBodySchema.safeParse({}).success, false);
    });
});