// backend/src/services/hashUtil.js
import { createHash } from 'node:crypto';

/**
 * Mengurutkan seluruh key objek secara rekursif agar representasi JSON
 * selalu deterministik (identik) meskipun urutan properti awal berbeda.
 */
export function canonicalize(value) {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  // Tangani objek yang punya .toJSON() (seperti Date) agar tidak berubah jadi {}
  if (typeof value.toJSON === 'function') {
    return canonicalize(value.toJSON());
  }

  // Untuk Array, urutan elemen BERMAKNA (jangan di-sort), cukup kanonikalisasi isinya
  if (Array.isArray(value)) {
    return value.map((item) => (item === undefined ? null : canonicalize(item)));
  }

  const sortedKeys = Object.keys(value).sort();
  const result = {};

  for (const key of sortedKeys) {
    const val = value[key];
    // Abaikan properti undefined agar konsisten dengan perilaku standar JSON.stringify
    if (val !== undefined) {
      result[key] = canonicalize(val);
    }
  }

  return result;
}

/**
 * Mengubah payload menjadi string JSON kanonikal.
 */
export function canonicalStringify(payload) {
  return JSON.stringify(canonicalize(payload));
}

/**
 * Menghasilkan hash SHA-256 (format hex 64 karakter) dari payload apa pun.
 * Digunakan untuk menghitung business_plans.content_hash,
 * business_assets.content_hash, dan approval_requests.payload_hash.
 */
export function computeContentHash(payload) {
  const canonicalJson = canonicalStringify(payload);
  return createHash('sha256').update(canonicalJson, 'utf8').digest('hex');
}
