import { z } from 'zod';
import { AppError } from '../utils/AppError.js';
import {
    isValidContactUrl,
    isValidEmailAddress,
    isValidHttpsUrl,
} from './profileValidator.js';

function normalizeToString(val) {
    if (val === null || val === undefined) return '';
    return typeof val === 'string' ? val.trim() : val;
}

function normalizeYearToString(val) {
    if (val === null || val === undefined) return '';
    if (typeof val === 'number' && Number.isInteger(val)) return String(val);
    return typeof val === 'string' ? val.trim() : val;
}

function makeOptionalStringField(label, maxLength) {
    return z.preprocess(
        normalizeToString,
        z
            .string({ error: `${label} harus berupa teks` })
            .trim()
            .max(maxLength, `${label} maksimal ${maxLength} karakter`)
    );
}

function makeOptionalHttpsField(label, maxLength = 1000) {
    return z.preprocess(
        normalizeToString,
        z
            .string({ error: `${label} harus berupa teks` })
            .trim()
            .max(maxLength, `${label} maksimal ${maxLength} karakter`)
            .refine(
                (val) => val === '' || isValidHttpsUrl(val),
                `${label} wajib kosong atau menggunakan skema https:// yang valid`
            )
    );
}

export const portfolioContactSchema = z.object({
    label: z
        .string({ error: 'Label kontak harus berupa teks' })
        .trim()
        .min(1, 'Label kontak wajib diisi')
        .max(50, 'Label kontak maksimal 50 karakter'),
    url: z
        .string({ error: 'URL kontak harus berupa teks' })
        .trim()
        .max(500, 'URL kontak maksimal 500 karakter')
        .refine(
            isValidContactUrl,
            'URL kontak wajib menggunakan skema https:// atau mailto: yang valid'
        ),
});

export const portfolioProjectSchema = z.object({
    title: z
        .string({ error: 'Judul proyek harus berupa teks' })
        .trim()
        .min(1, 'Judul proyek wajib diisi')
        .max(200, 'Judul proyek maksimal 200 karakter'),
    role: makeOptionalStringField('Peran proyek', 100),
    year: z.preprocess(
        normalizeYearToString,
        z
            .string({ error: 'Tahun proyek harus berupa teks singkat atau bilangan bulat' })
            .trim()
            .max(20, 'Tahun proyek maksimal 20 karakter')
    ),
    image: makeOptionalHttpsField('URL gambar proyek', 1000),
    link: makeOptionalHttpsField('URL tautan proyek', 500),
    description: makeOptionalStringField('Deskripsi proyek', 1000),
});

export const portfolioServiceSchema = z.object({
    name: z
        .string({ error: 'Nama layanan harus berupa teks' })
        .trim()
        .min(1, 'Nama layanan wajib diisi')
        .max(150, 'Nama layanan maksimal 150 karakter'),
    detail: makeOptionalStringField('Detail layanan', 500),
    price: makeOptionalStringField('Harga layanan', 80),
});

/**
* Skema kanonikal content_json untuk aset portfolio_html.
* Field opsional (photo, email, image, link, dll.) mengizinkan string kosong "".
*/
export const portfolioContentJsonSchema = z.object({
    name: z
        .string({ error: 'Nama pemilik portofolio harus berupa teks' })
        .trim()
        .min(1, 'Nama pemilik portofolio wajib diisi')
        .max(120, 'Nama pemilik portofolio maksimal 120 karakter'),
    role: z
        .string({ error: 'Peran atau profesi harus berupa teks' })
        .trim()
        .min(1, 'Peran atau profesi wajib diisi')
        .max(120, 'Peran atau profesi maksimal 120 karakter'),
    photo: makeOptionalHttpsField('URL foto profil', 1000),
    email: z.preprocess(
        normalizeToString,
        z
            .string({ error: 'Email kontak harus berupa teks' })
            .trim()
            .max(254, 'Email kontak maksimal 254 karakter')
            .refine(
                (val) => val === '' || isValidEmailAddress(val),
                'Email kontak wajib kosong atau berformat email valid'
            )
    ),
    headline: makeOptionalStringField('Headline', 300),
    about: makeOptionalStringField('Tentang saya', 2000),
    contacts: z
        .preprocess((val) => (val === null || val === undefined ? [] : val), z.array(portfolioContactSchema).max(10, 'Maksimal 10 kontak publik')),
    projects: z
        .preprocess((val) => (val === null || val === undefined ? [] : val), z.array(portfolioProjectSchema).max(20, 'Maksimal 20 proyek')),
    services: z
        .preprocess((val) => (val === null || val === undefined ? [] : val), z.array(portfolioServiceSchema).max(10, 'Maksimal 10 layanan')),
    skills: z.preprocess(
        (val) => (val === null || val === undefined ? [] : val),
        z
            .array(
                z
                    .string({ error: 'Setiap skill harus berupa teks' })
                    .trim()
                    .min(1, 'Nama skill tidak boleh kosong')
                    .max(80, 'Nama skill maksimal 80 karakter')
            )
            .max(30, 'Maksimal 30 skill')
    ),
});

/**
* Validasi & normalisasi content_json untuk pemakaian di layer service/adapter.
* Melempar AppError 400 dengan detail field yang rapi jika tidak valid.
*/
export function parsePortfolioContentJson(rawContentJson) {
    const parsed = portfolioContentJsonSchema.safeParse(rawContentJson);
    if (!parsed.success) {
        throw new AppError('Struktur content_json portofolio tidak valid', {
            statusCode: 400,
            code: 'VALIDATION_ERROR',
            details: parsed.error.issues.map((issue) => ({
                location: 'content_json',
                field: issue.path.join('.') || 'content_json',
                message: issue.message,
                code: issue.code,
            })),
        });
    }
    return parsed.data;
}