// backend/tests/hashUtil.test.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeContentHash, canonicalStringify } from '../src/services/hashUtil.js';

describe('hashUtil (Deterministic SHA-256 via node:crypto)', () => {
  it('menghasilkan hash identik meski urutan key objek dan nested object berbeda', () => {
    const payloadA = {
      service_description: 'Jasa Desain UI/UX',
      meta: { confidence: 'high', version: 1 },
      tags: ['figma', 'web'],
    };

    const payloadB = {
      tags: ['figma', 'web'],
      meta: { version: 1, confidence: 'high' },
      service_description: 'Jasa Desain UI/UX',
    };

    assert.equal(computeContentHash(payloadA), computeContentHash(payloadB));
    assert.equal(computeContentHash(payloadA).length, 64); // SHA-256 hex = 64 karakter
  });

  it('menghasilkan hash berbeda jika isi atau urutan array berubah', () => {
    const original = { steps: ['Riset', 'Desain'] };
    const reordered = { steps: ['Desain', 'Riset'] };

    assert.notEqual(computeContentHash(original), computeContentHash(reordered));
  });

  it('mengabaikan properti bernilai undefined agar konsisten dengan JSON DB', () => {
    const withUndefined = { title: 'Proposal', notes: undefined };
    const withoutUndefined = { title: 'Proposal' };

    assert.equal(canonicalStringify(withUndefined), canonicalStringify(withoutUndefined));
    assert.equal(computeContentHash(withUndefined), computeContentHash(withoutUndefined));
  });
});
