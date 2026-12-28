import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApprovalService } from '../src/services/approvalService.js';
import {
  buildBusinessAssetHashPayload,
  computeCanonicalHash,
} from '../src/services/agentToolAdapter.js';

describe('Approval Center Workflow & Clone-on-Revision (Tahap 4.3)', () => {
  const userId = 'user-demo-123';
  const planId = '11111111-1111-4111-8111-111111111111';
  const assetId = '22222222-2222-4222-8222-222222222222';
  const approvalId = '33333333-3333-4333-8333-333333333333';

  const samplePitchAsset = {
    id: assetId,
    business_plan_id: planId,
    user_id: userId,
    asset_type: 'pitch_draft',
    title: 'Email Penawaran UMKM Kuliner',
    version_number: 1,
    is_current_version: true,
    status: 'draft',
    content_body: 'Halo Kak, kami membantu kedai kopi memiliki katalog digital praktis...',
  };
  samplePitchAsset.content_hash = computeCanonicalHash(
    buildBusinessAssetHashPayload(samplePitchAsset)
  );

  it('menolak kombinasi polimorfik yang tidak valid (400 INVALID_ACTION_TARGET / INVALID_ASSET_TYPE_FOR_ACTION)', async () => {
    const service = createApprovalService({
      db: {},
      planSvc: {},
      assetSvc: {
        getAssetById: async () => samplePitchAsset,
      },
    });

    // 1. publish_portfolio pada business_plan harus ditolak
    await assert.rejects(
      () =>
        service.createApprovalRequest(userId, {
          target_entity_type: 'business_plan',
          target_entity_id: planId,
          action_type: 'publish_portfolio',
        }),
      (err) => {
        assert.equal(err.statusCode, 400);
        assert.equal(err.code, 'INVALID_ACTION_TARGET');
        return true;
      }
    );

    // 2. publish_portfolio pada asset bertipe pitch_draft harus ditolak
    await assert.rejects(
      () =>
        service.createApprovalRequest(userId, {
          target_entity_type: 'business_asset',
          target_entity_id: assetId,
          action_type: 'publish_portfolio',
        }),
      (err) => {
        assert.equal(err.statusCode, 400);
        assert.equal(err.code, 'INVALID_ASSET_TYPE_FOR_ACTION');
        return true;
      }
    );
  });

  it('createApprovalRequest membekukan payload_snapshot, payload_hash, dan menetapkan approval_level = 3 untuk send_pitch_email', async () => {
    let targetUpdatedTo = null;
    let insertedApproval = null;

    const mockDb = {
      from(table) {
        const builder = {
          select() { return builder; },
          eq() { return builder; },
          update(payload) {
            if (table === 'business_assets') {
              targetUpdatedTo = payload;
            }
            return builder;
          },
          insert(payload) {
            if (table === 'approval_requests') {
              insertedApproval = payload;
            }
            return builder;
          },
          maybeSingle() {
            return Promise.resolve({ data: null, error: null });
          },
          single() {
            return Promise.resolve({
              data: { id: approvalId, ...insertedApproval },
              error: null,
            });
          },
          then(resolve) {
            resolve({ data: null, error: null });
          },
        };
        return builder;
      },
    };

    const service = createApprovalService({
      db: mockDb,
      planSvc: {},
      assetSvc: {
        getAssetById: async () => samplePitchAsset,
      },
    });

    const created = await service.createApprovalRequest(userId, {
      target_entity_type: 'business_asset',
      target_entity_id: assetId,
      action_type: 'send_pitch_email',
      action_metadata: {
        recipient_email: 'owner@kopilokal.id',
        email_subject: 'Penawaran Pembuatan Website Katalog',
      },
    });

    assert.equal(created.approval_level, 3);
    assert.equal(created.decision, 'pending');
    assert.equal(created.payload_hash, samplePitchAsset.content_hash);
    assert.equal(
      created.payload_snapshot.action_metadata.recipient_email,
      'owner@kopilokal.id'
    );
    assert.equal(targetUpdatedTo.status, 'pending_approval');
  });

  it('decideApproval menolak dengan 409 CONTENT_HASH_MISMATCH jika draf sempat diubah saat pending', async () => {
    const pendingApproval = {
      id: approvalId,
      user_id: userId,
      target_entity_type: 'business_asset',
      target_entity_id: assetId,
      approval_level: 3,
      action_type: 'send_pitch_email',
      payload_hash: 'f'.repeat(64), // hash lama sebelum diedit
      decision: 'pending',
    };

    const mockDb = {
      from() {
        const builder = {
          select() { return builder; },
          eq() { return builder; },
          maybeSingle() {
            return Promise.resolve({ data: pendingApproval, error: null });
          },
        };
        return builder;
      },
    };

    const service = createApprovalService({
      db: mockDb,
      planSvc: {},
      assetSvc: {
        getAssetById: async () => samplePitchAsset,
      },
    });

    await assert.rejects(
      () =>
        service.decideApprovalRequest(userId, approvalId, {
          decision: 'approved',
        }),
      (err) => {
        assert.equal(err.statusCode, 409);
        assert.equal(err.code, 'CONTENT_HASH_MISMATCH');
        return true;
      }
    );
  });

  it('decideApproval dengan revision_requested pada business_asset menandai status tanpa clone (Opsi B)', async () => {
    const pendingApproval = {
      id: approvalId,
      user_id: userId,
      target_entity_type: 'business_asset',
      target_entity_id: assetId,
      approval_level: 3,
      action_type: 'send_pitch_email',
      payload_hash: samplePitchAsset.content_hash,
      decision: 'pending',
    };

    let assetRevisionCalled = false;
    let updatedAssetPayload = null;

    const mockDb = {
      from(table) {
        let updatePayload = null;
        const builder = {
          select() { return builder; },
          eq() { return builder; },
          update(payload) {
            updatePayload = payload;
            if (table === 'business_assets') {
              updatedAssetPayload = payload;
            }
            return builder;
          },
          maybeSingle() {
            return Promise.resolve({ data: pendingApproval, error: null });
          },
          single() {
            return Promise.resolve({
              data: { ...pendingApproval, ...updatePayload },
              error: null,
            });
          },
          then(resolve) {
            resolve({ data: null, error: null });
          },
        };
        return builder;
      },
    };

    const service = createApprovalService({
      db: mockDb,
      planSvc: {},
      assetSvc: {
        getAssetById: async () => samplePitchAsset,
        createAssetRevision: async () => {
          assetRevisionCalled = true;
          throw new Error('Tidak boleh dipanggil untuk business_asset');
        },
      },
    });

    const result = await service.decideApprovalRequest(userId, approvalId, {
      decision: 'revision_requested',
      revision_notes: 'Tolong perhalus kalimat pembuka agar lebih ramah untuk pemilik UMKM.',
    });

    assert.equal(assetRevisionCalled, false);
    assert.equal(result.approval_request.decision, 'revision_requested');
    assert.equal(result.target_status, 'revision_requested');
    assert.equal(result.revision, undefined);
    assert.deepEqual(updatedAssetPayload, { status: 'revision_requested' });
  });

  it('decideApproval dengan revision_requested pada business_plan tetap memakai Clone-on-Revision', async () => {
    const samplePlan = {
      id: planId,
      opportunity_id: '44444444-4444-4444-8444-444444444444',
      user_id: userId,
      service_description: 'Jasa Landing Page UMKM',
      target_client: 'Kedai kopi lokal',
      scope_of_work: '1 halaman web responsif',
      assumptions_and_estimates: [],
      checklist_items: [],
      service_packages: [],
    };
    const pendingPlanApproval = {
      id: approvalId,
      user_id: userId,
      target_entity_type: 'business_plan',
      target_entity_id: planId,
      approval_level: 2,
      action_type: 'finalize_version',
      payload_hash: 'e'.repeat(64),
      decision: 'pending',
    };

    let planRevisionArgs = null;

    const mockDb = {
      from() {
        let updatePayload = null;
        const builder = {
          select() { return builder; },
          eq() { return builder; },
          update(payload) {
            updatePayload = payload;
            return builder;
          },
          maybeSingle() {
            return Promise.resolve({ data: pendingPlanApproval, error: null });
          },
          single() {
            return Promise.resolve({
              data: { ...pendingPlanApproval, ...updatePayload },
              error: null,
            });
          },
        };
        return builder;
      },
    };

    const service = createApprovalService({
      db: mockDb,
      planSvc: {
        getPlanById: async () => samplePlan,
        createPlanRevision: async (uid, targetId, opts) => {
          planRevisionArgs = { uid, targetId, opts };
          return {
            previous_version_id: planId,
            new_version: {
              ...samplePlan,
              id: '55555555-5555-4555-8555-555555555555',
              version_number: 2,
              is_current_version: true,
              status: 'draft',
            },
          };
        },
      },
      assetSvc: {},
    });

    const result = await service.decideApprovalRequest(userId, approvalId, {
      decision: 'revision_requested',
      revision_notes: 'Tambahkan estimasi waktu pengerjaan pada paket standar.',
    });

    assert.equal(result.target_status, 'revision_requested');
    assert.equal(result.revision.new_version.version_number, 2);
    assert.deepEqual(planRevisionArgs, {
      uid: userId,
      targetId: planId,
      opts: { markSourceStatus: 'revision_requested' },
    });
  });

  it('menolak 409 ASSET_VERSION_OUTDATED saat membuat/memutuskan aset lama, tetapi rejected tetap aman tanpa menimpa status published', async () => {
    const outdatedAsset = {
      ...samplePitchAsset,
      is_current_version: false,
      status: 'published',
    };
    const pendingReq = {
      id: approvalId,
      user_id: userId,
      target_entity_type: 'business_asset',
      target_entity_id: assetId,
      approval_level: 3,
      action_type: 'send_pitch_email',
      payload_hash: outdatedAsset.content_hash,
      decision: 'pending',
    };

    let approvalUpdated = false;
    let assetUpdated = false;

    const mockDb = {
      from(table) {
        let updatePayload = null;
        const builder = {
          select() { return builder; },
          eq() { return builder; },
          update(payload) {
            updatePayload = payload;
            if (table === 'approval_requests') approvalUpdated = true;
            if (table === 'business_assets') assetUpdated = true;
            return builder;
          },
          maybeSingle() {
            return Promise.resolve({ data: pendingReq, error: null });
          },
          single() {
            return Promise.resolve({
              data: { ...pendingReq, ...updatePayload },
              error: null,
            });
          },
          then(resolve) {
            resolve({ data: null, error: null });
          },
        };
        return builder;
      },
    };

    const service = createApprovalService({
      db: mockDb,
      planSvc: {},
      assetSvc: { getAssetById: async () => outdatedAsset },
    });

    await assert.rejects(
      () =>
        service.createApprovalRequest(userId, {
          target_entity_type: 'business_asset',
          target_entity_id: assetId,
          action_type: 'send_pitch_email',
          action_metadata: { recipient_email: 'owner@kopilokal.id' },
        }),
      (err) => err.statusCode === 409 && err.code === 'ASSET_VERSION_OUTDATED'
    );

    await assert.rejects(
      () => service.decideApprovalRequest(userId, approvalId, { decision: 'approved' }),
      (err) => err.statusCode === 409 && err.code === 'ASSET_VERSION_OUTDATED'
    );

    await assert.rejects(
      () =>
        service.decideApprovalRequest(userId, approvalId, {
          decision: 'revision_requested',
          revision_notes: 'Coba revisi versi lama ini ya.',
        }),
      (err) => err.statusCode === 409 && err.code === 'ASSET_VERSION_OUTDATED'
    );
    assert.equal(approvalUpdated, false);

    const rejectedRes = await service.decideApprovalRequest(userId, approvalId, {
      decision: 'rejected',
    });
    assert.equal(rejectedRes.approval_request.decision, 'rejected');
    assert.equal(rejectedRes.target_status, 'published');
    assert.equal(assetUpdated, false);
  });

  it('listApprovalRequests default (includeIntegrity=false) tidak memanggil lookup target', async () => {
    const rows = [
      {
        id: 'req-1',
        user_id: userId,
        target_entity_type: 'business_asset',
        target_entity_id: assetId,
        approval_level: 3,
        action_type: 'send_pitch_email',
        payload_hash: samplePitchAsset.content_hash,
        decision: 'pending',
      },
    ];
    let lookupCount = 0;

    const mockDb = {
      from() {
        const builder = {
          select() { return builder; },
          eq() { return builder; },
          order() { return builder; },
          then(resolve) {
            resolve({ data: rows, error: null });
          },
        };
        return builder;
      },
    };

    const service = createApprovalService({
      db: mockDb,
      planSvc: {},
      assetSvc: {
        getAssetById: async () => {
          lookupCount += 1;
          return samplePitchAsset;
        },
      },
    });

    const result = await service.listApprovalRequests(userId);
    assert.equal(lookupCount, 0);
    assert.equal(result.length, 1);
    assert.equal(result[0].integrity, undefined);
  });

  it('listApprovalRequests dengan includeIntegrity=true menduplikasi query target, menyertakan is_current_version, dan memeriksa revision_requested khusus business_asset', async () => {
    const missingAssetId = '55555555-5555-4555-8555-555555555555';
    const revAssetId = '66666666-6666-4666-8666-666666666666';
    const revAsset = {
      ...samplePitchAsset,
      id: revAssetId,
      status: 'revision_requested',
      is_current_version: true,
    };
    revAsset.content_hash = computeCanonicalHash(
      buildBusinessAssetHashPayload(revAsset)
    );

    const rows = [
      {
        id: 'req-fresh',
        user_id: userId,
        target_entity_type: 'business_asset',
        target_entity_id: assetId,
        approval_level: 3,
        action_type: 'publish_portfolio',
        payload_hash: samplePitchAsset.content_hash,
        decision: 'pending',
      },
      {
        id: 'req-stale',
        user_id: userId,
        target_entity_type: 'business_asset',
        target_entity_id: assetId,
        approval_level: 2,
        action_type: 'export_asset_file',
        payload_hash: '0'.repeat(64),
        decision: 'pending',
      },
      {
        id: 'req-approved-finalize',
        user_id: userId,
        target_entity_type: 'business_asset',
        target_entity_id: 'other-id',
        approval_level: 2,
        action_type: 'finalize_version',
        payload_hash: 'a'.repeat(64),
        decision: 'approved',
      },
      {
        id: 'req-rejected',
        user_id: userId,
        target_entity_type: 'business_asset',
        target_entity_id: 'old-id',
        approval_level: 3,
        action_type: 'send_pitch_email',
        payload_hash: 'b'.repeat(64),
        decision: 'rejected',
      },
      {
        id: 'req-missing',
        user_id: userId,
        target_entity_type: 'business_asset',
        target_entity_id: missingAssetId,
        approval_level: 3,
        action_type: 'send_pitch_email',
        payload_hash: 'c'.repeat(64),
        decision: 'approved',
      },
      {
        id: 'req-rev-asset',
        user_id: userId,
        target_entity_type: 'business_asset',
        target_entity_id: revAssetId,
        approval_level: 3,
        action_type: 'send_pitch_email',
        payload_hash: revAsset.content_hash,
        decision: 'revision_requested',
      },
      {
        id: 'req-rev-plan',
        user_id: userId,
        target_entity_type: 'business_plan',
        target_entity_id: planId,
        approval_level: 2,
        action_type: 'finalize_version',
        payload_hash: 'd'.repeat(64),
        decision: 'revision_requested',
      },
    ];
    let lookupCount = 0;

    const mockDb = {
      from() {
        const builder = {
          select() { return builder; },
          eq() { return builder; },
          order() { return builder; },
          then(resolve) {
            resolve({ data: rows, error: null });
          },
        };
        return builder;
      },
    };

    const service = createApprovalService({
      db: mockDb,
      planSvc: {},
      assetSvc: {
        getAssetById: async (_uid, id) => {
          lookupCount += 1;
          if (id === missingAssetId) {
            throw new Error('Not found');
          }
          if (id === revAssetId) {
            return revAsset;
          }
          return samplePitchAsset;
        },
      },
    });

    const result = await service.listApprovalRequests(userId, {
      includeIntegrity: true,
    });

    assert.equal(lookupCount, 3);
    assert.deepEqual(result[0].integrity, {
      is_hash_valid: true,
      target_exists: true,
      current_target_status: 'draft',
      is_current_version: true,
    });
    assert.deepEqual(result[1].integrity, {
      is_hash_valid: false,
      target_exists: true,
      current_target_status: 'draft',
      is_current_version: true,
    });
    assert.equal(result[2].integrity, undefined);
    assert.equal(result[3].integrity, undefined);
    assert.deepEqual(result[4].integrity, {
      is_hash_valid: false,
      target_exists: false,
      current_target_status: null,
      is_current_version: null,
    });
    assert.deepEqual(result[5].integrity, {
      is_hash_valid: true,
      target_exists: true,
      current_target_status: 'revision_requested',
      is_current_version: true,
    });
    assert.equal(result[6].integrity, undefined);
  });
});