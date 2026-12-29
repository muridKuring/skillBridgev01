// backend/tests/dashboardService.test.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDashboardService } from '../src/services/dashboardService.js';
import { savedProjectsQuerySchema } from '../src/validators/dashboardValidator.js';

/**
 * Helper mock query builder yang mendukung chaining Supabase:
 * .select().eq().eq().order().limit() dan dapat langsung di-await (thenable).
 */
function createMockDb(tableResponses, tracker = []) {
  return {
    from: (table) => {
      const state = { table, filters: [], limit: null };

      const builder = {
        select: () => builder,
        eq: (col, val) => {
          state.filters.push([col, val]);
          return builder;
        },
        order: () => builder,
        limit: (n) => {
          state.limit = n;
          return builder;
        },
        then: (resolve, reject) => {
          tracker.push(state);
          const response = tableResponses[table] ?? { data: [], error: null };
          return Promise.resolve(response).then(resolve, reject);
        },
      };

      return builder;
    },
  };
}

describe('dashboardService & validator (Tahap 2.4 — Dashboard & Saved Projects F10)', () => {
  it('mengembalikan progres 0% dan stage skill_profile untuk user baru tanpa data', async () => {
    const mockDb = createMockDb({});
    const mockProfileSvc = {
      getSkillProfileWithSkills: async () => null,
    };

    const service = createDashboardService({ db: mockDb, profileSvc: mockProfileSvc });
    const summary = await service.getDashboardSummary('user-baru');

    assert.equal(summary.profile_summary, null);
    assert.equal(summary.workflow_progress.completion_percentage, 0);
    assert.equal(summary.workflow_progress.completed_steps, 0);
    assert.equal(summary.workflow_progress.current_stage, 'skill_profile');
    assert.equal(summary.counts.pending_approvals, 0);
    assert.equal(summary.latest.current_business_plan, null);
  });

  it('menghitung progres workflow, versi aktif, dan pending approvals secara akurat', async () => {
    const mockProfileSvc = {
      getSkillProfileWithSkills: async () => ({
        id: 'profile-1',
        goal_statement: 'Dapat klien UMKM pertama',
        weekly_available_hours: 12,
        income_target: 1500000,
        skills: [{ id: 's1' }, { id: 's2' }],
      }),
    };

    const mockDb = createMockDb({
      skill_analyses: {
        data: [{ id: 'ana-1', confidence_level: 'high' }],
        error: null,
      },
      opportunities: {
        data: [
          { id: 'opp-1', title: 'Landing Page UMKM', is_selected: true },
          { id: 'opp-2', title: 'Audit UI', is_selected: false },
        ],
        error: null,
      },
      business_plans: {
        data: [
          { id: 'plan-v2', version_number: 2, is_current_version: true, status: 'draft' },
          { id: 'plan-v1', version_number: 1, is_current_version: false, status: 'revision_requested' },
        ],
        error: null,
      },
      business_assets: {
        data: [
          { id: 'asset-1', asset_type: 'portfolio_html', version_number: 1, is_current_version: true },
        ],
        error: null,
      },
      approval_requests: {
        data: [
          { id: 'appr-1', decision: 'pending', approval_level: 3 },
          { id: 'appr-2', decision: 'approved', approval_level: 2 },
        ],
        error: null,
      },
      external_actions: {
        data: [{ id: 'ext-1', execution_status: 'failed' }],
        error: null,
      },
    });

    const service = createDashboardService({ db: mockDb, profileSvc: mockProfileSvc });
    const summary = await service.getDashboardSummary('demo-user');

    // 5 dari 6 step selesai (external_execution belum sukses) => Math.round(5/6 * 100) = 83%
    assert.equal(summary.workflow_progress.completed_steps, 5);
    assert.equal(summary.workflow_progress.completion_percentage, 83);
    assert.equal(summary.workflow_progress.current_stage, 'external_execution');

    // Hitungan versi aktif vs total versi
    assert.equal(summary.counts.skills, 2);
    assert.equal(summary.counts.business_plans_current, 1);
    assert.equal(summary.counts.business_plans_total_versions, 2);
    assert.equal(summary.counts.pending_approvals, 1);
    assert.equal(summary.counts.completed_external_actions, 0);

    // Item terbaru memilih yang aktif/terpilih
    assert.equal(summary.latest.selected_opportunity.id, 'opp-1');
    assert.equal(summary.latest.current_business_plan.id, 'plan-v2');
  });

  it('menerapkan filter is_current_version saat includeAllVersions=false dan mengurutkan checklist', async () => {
    const tracker = [];
    const mockDb = createMockDb(
      {
        business_plans: {
          data: [
            {
              id: 'plan-v2',
              version_number: 2,
              is_current_version: true,
              plan_checklist_items: [
                { id: 'c3', title: 'Langkah 3', sort_order: 3 },
                { id: 'c1', title: 'Langkah 1', sort_order: 1 },
                { id: 'c2', title: 'Langkah 2', sort_order: 2 },
              ],
              service_packages: [{ id: 'pkg-1', tier_name: 'Hemat' }],
            },
          ],
          error: null,
        },
        approval_requests: {
          data: [{ id: 'appr-1', decision: 'approved' }],
          error: null,
        },
      },
      tracker
    );

    const service = createDashboardService({ db: mockDb, profileSvc: {} });
    const result = await service.getSavedProjects('user-1', {
      includeAllVersions: false,
      limit: 20,
    });

    // Pastikan checklist terurut ascending berdasarkan sort_order
    assert.deepEqual(
      result.business_plans[0].plan_checklist_items.map((item) => item.sort_order),
      [1, 2, 3]
    );

    // Pastikan query business_plans & business_assets menambahkan filter is_current_version = true
    const planQuery = tracker.find((q) => q.table === 'business_plans');
    const assetQuery = tracker.find((q) => q.table === 'business_assets');
    const approvalQuery = tracker.find((q) => q.table === 'approval_requests');

    assert.deepEqual(planQuery.filters, [
      ['user_id', 'user-1'],
      ['is_current_version', true],
    ]);
    assert.deepEqual(assetQuery.filters, [
      ['user_id', 'user-1'],
      ['is_current_version', true],
    ]);
    assert.equal(approvalQuery.limit, 20);
  });

  it('memparsing query string include_all_versions="false" menjadi boolean false (bukan true)', () => {
    const parsedFalse = savedProjectsQuerySchema.parse({
      include_all_versions: 'false',
      limit: '25',
    });
    assert.equal(parsedFalse.include_all_versions, false);
    assert.equal(parsedFalse.limit, 25);

    const parsedDefault = savedProjectsQuerySchema.parse({});
    assert.equal(parsedDefault.include_all_versions, true);
    assert.equal(parsedDefault.limit, 50);
  });

  it('melempar AppError 500 jika salah satu query paralel database gagal', async () => {
    const mockDb = createMockDb({
      opportunities: {
        data: null,
        error: new Error('Connection timeout'),
      },
    });
    const mockProfileSvc = {
      getSkillProfileWithSkills: async () => null,
    };

    const service = createDashboardService({ db: mockDb, profileSvc: mockProfileSvc });

    await assert.rejects(
      () => service.getDashboardSummary('user-1'),
      (err) => {
        assert.equal(err.statusCode, 500);
        assert.equal(err.code, 'DASHBOARD_FETCH_ERROR');
        return true;
      }
    );
  });
});
