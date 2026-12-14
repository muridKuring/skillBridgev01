// backend/tests/profileService.test.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createProfileService } from '../src/services/profileService.js';

describe('profileService (F1 - Skill Profile & User Skills)', () => {
  it('mengembalikan profil lengkap beserta daftar skills miliknya', async () => {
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
      },
    };

    const service = createProfileService({ db: mockDb });
    const result = await service.getSkillProfileWithSkills(userId);

    assert.equal(result.id, profileId);
    assert.equal(result.skills.length, 1);
    assert.equal(result.skills[0].skill_name, 'UI/UX Prototyping (Figma)');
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

    // Pastikan query benar-benar memfilter id DAN skill_profile_id milik user
    assert.deepEqual(eqCalls, [
      ['id', otherUserSkillId],
      ['skill_profile_id', profileIdA],
    ]);
  });

  it('berhasil melakukan upsert profil dengan onConflict user_id', async () => {
    const userId = 'user-123';
    let capturedConflictOption = null;

    const mockDb = {
      from: (table) => {
        assert.equal(table, 'skill_profiles');
        return {
          upsert: (record, options) => {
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
  });
});
