import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createProfileService } from '../src/services/profileService.js';

describe('profileService (F1 & F2 - Skill Profile & User Skills)', () => {
  it('mengembalikan profil lengkap beserta owner_name dan daftar skills miliknya', async () => {
    const userId = '00000000-0000-4000-a000-000000000001';
    const profileId = '00000000-0000-4000-b000-000000000001';

    const mockDb = {
      from: (table) => {
        if (table === 'skill_profiles') {
          return {
            select: () => ({
              eq: (col, val) => {
                assert.equal(col, 'user_id');
                assert.equal(val, userId);
                return {
                  maybeSingle: async () => ({
                    data: {
                      id: profileId,
                      user_id: userId,
                      goal_statement: 'Mendapatkan klien UMKM lokal pertama',
                      weekly_available_hours: 12,
                      income_target: 1500000,
                      public_email: 'halo@aidil.dev',
                      photo_url: 'https://cdn.example.com/aidil.webp',
                      public_contacts: [
                        { label: 'GitHub', url: 'https://github.com/nuraidils' },
                      ],
                    },
                    error: null,
                  }),
                };
              },
            }),
          };
        }

        if (table === 'user_skills') {
          return {
            select: () => ({
              eq: (col, val) => {
                assert.equal(col, 'skill_profile_id');
                assert.equal(val, profileId);
                return {
                  order: async () => ({
                    data: [
                      {
                        id: 'skill-1',
                        skill_profile_id: profileId,
                        skill_name: 'UI/UX Prototyping (Figma)',
                        proficiency_level: 'intermediate',
                      },
                    ],
                    error: null,
                  }),
                };
              },
            }),
          };
        }

        if (table === 'users') {
          return {
            select: (cols) => {
              assert.equal(cols, 'name');
              return {
                eq: (col, val) => {
                  assert.equal(col, 'id');
                  assert.equal(val, userId);
                  return {
                    maybeSingle: async () => ({
                      data: { name: 'Steven Aidil (Akun Demo)' },
                      error: null,
                    }),
                  };
                },
              };
            },
          };
        }

        throw new Error(`Tabel tidak terduga pada mockDb: ${table}`);
      },
    };

    const service = createProfileService({ db: mockDb });
    const result = await service.getSkillProfileWithSkills(userId);

    assert.equal(result.id, profileId);
    assert.equal(result.owner_name, 'Steven Aidil (Akun Demo)');
    assert.equal(result.skills.length, 1);
    assert.equal(result.skills[0].skill_name, 'UI/UX Prototyping (Figma)');
  });

  it('mengembalikan owner_name null jika baris users tidak punya nama terisi', async () => {
    const userId = '00000000-0000-4000-a000-000000000001';
    const profileId = '00000000-0000-4000-b000-000000000001';

    const mockDb = {
      from: (table) => {
        if (table === 'skill_profiles') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: profileId, user_id: userId },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'user_skills') {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({ data: [], error: null }),
              }),
            }),
          };
        }
        if (table === 'users') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { name: '   ' }, error: null }),
              }),
            }),
          };
        }
      },
    };

    const service = createProfileService({ db: mockDb });
    const result = await service.getSkillProfileWithSkills(userId);
    assert.equal(result.owner_name, null);
  });

  it('melempar 500 PROFILE_OWNER_FETCH_ERROR bila query nama pemilik gagal', async () => {
    const userId = '00000000-0000-4000-a000-000000000001';
    const profileId = '00000000-0000-4000-b000-000000000001';

    const mockDb = {
      from: (table) => {
        if (table === 'skill_profiles') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: profileId, user_id: userId },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'user_skills') {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({ data: [], error: null }),
              }),
            }),
          };
        }
        if (table === 'users') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: { message: 'db down' } }),
              }),
            }),
          };
        }
      },
    };

    const service = createProfileService({ db: mockDb });
    await assert.rejects(
      () => service.getSkillProfileWithSkills(userId),
      (err) => {
        assert.equal(err.statusCode, 500);
        assert.equal(err.code, 'PROFILE_OWNER_FETCH_ERROR');
        return true;
      }
    );
  });

  it('menolak penambahan skill (400 PROFILE_REQUIRED) jika user belum membuat Skill Profile', async () => {
    const mockDb = {
      from: (table) => {
        assert.equal(table, 'skill_profiles');
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        };
      },
    };

    const service = createProfileService({ db: mockDb });

    await assert.rejects(
      () =>
        service.createUserSkill('user-tanpa-profil', {
          skill_name: 'Video Editing',
          category: 'Video Editing',
          proficiency_level: 'beginner',
          interest_level: 'high',
          sample_projects: [],
        }),
      (err) => {
        assert.equal(err.statusCode, 400);
        assert.equal(err.code, 'PROFILE_REQUIRED');
        return true;
      }
    );
  });

  it('menolak update skill (404 SKILL_NOT_FOUND) jika skillId bukan milik profil user (anti-IDOR)', async () => {
    const userId = 'user-A';
    const profileIdA = 'profile-A';
    const otherUserSkillId = 'skill-milik-user-B';
    const eqCalls = [];

    const mockDb = {
      from: (table) => {
        if (table === 'skill_profiles') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: profileIdA, user_id: userId },
                  error: null,
                }),
              }),
            }),
          };
        }

        if (table === 'user_skills') {
          return {
            update: () => ({
              eq: (col1, val1) => {
                eqCalls.push([col1, val1]);
                return {
                  eq: (col2, val2) => {
                    eqCalls.push([col2, val2]);
                    return {
                      select: () => ({
                        maybeSingle: async () => ({ data: null, error: null }),
                      }),
                    };
                  },
                };
              },
            }),
          };
        }
      },
    };

    const service = createProfileService({ db: mockDb });

    await assert.rejects(
      () => service.updateUserSkill(userId, otherUserSkillId, { skill_name: 'Hack' }),
      (err) => {
        assert.equal(err.statusCode, 404);
        assert.equal(err.code, 'SKILL_NOT_FOUND');
        return true;
      }
    );

    assert.deepEqual(eqCalls, [
      ['id', otherUserSkillId],
      ['skill_profile_id', profileIdA],
    ]);
  });

  it('berhasil melakukan upsert profil dengan onConflict user_id dan tidak menimpa field opsional yang undefined', async () => {
    const userId = 'user-123';
    let capturedConflictOption = null;
    let capturedRecord = null;

    const mockDb = {
      from: (table) => {
        assert.equal(table, 'skill_profiles');
        return {
          upsert: (record, options) => {
            capturedRecord = record;
            capturedConflictOption = options;
            return {
              select: () => ({
                single: async () => ({
                  data: { id: 'prof-123', ...record },
                  error: null,
                }),
              }),
            };
          },
        };
      },
    };

    const service = createProfileService({ db: mockDb });
    const saved = await service.upsertSkillProfile(userId, {
      goal_statement: 'Ingin mulai jasa pembuatan landing page UMKM',
      weekly_available_hours: 10,
      income_target: 2000000,
    });

    assert.deepEqual(capturedConflictOption, { onConflict: 'user_id' });
    assert.equal(saved.user_id, userId);
    assert.equal(saved.weekly_available_hours, 10);
    assert.equal(Object.hasOwn(capturedRecord, 'summary_notes'), false);
    assert.equal(Object.hasOwn(capturedRecord, 'public_email'), false);
    assert.equal(Object.hasOwn(capturedRecord, 'photo_url'), false);
    assert.equal(Object.hasOwn(capturedRecord, 'public_contacts'), false);
  });

  it('menyertakan field opsional F2 pada upsert bila dikirim eksplisit (termasuk null dan array kosong)', async () => {
    const userId = 'user-123';
    let capturedRecord = null;

    const mockDb = {
      from: () => ({
        upsert: (record) => {
          capturedRecord = record;
          return {
            select: () => ({
              single: async () => ({
                data: { id: 'prof-123', ...record },
                error: null,
              }),
            }),
          };
        },
      }),
    };

    const service = createProfileService({ db: mockDb });
    await service.upsertSkillProfile(userId, {
      goal_statement: 'Ingin mulai jasa pembuatan landing page UMKM',
      weekly_available_hours: 10,
      income_target: 2000000,
      summary_notes: 'Catatan diperbarui',
      public_email: null,
      photo_url: 'https://cdn.example.com/foto.webp',
      public_contacts: [],
    });

    assert.equal(capturedRecord.summary_notes, 'Catatan diperbarui');
    assert.equal(capturedRecord.public_email, null);
    assert.equal(capturedRecord.photo_url, 'https://cdn.example.com/foto.webp');
    assert.deepEqual(capturedRecord.public_contacts, []);
  });
});