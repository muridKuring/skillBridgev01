// backend/tests/authMiddleware.test.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createAuthMiddleware } from '../src/middlewares/authMiddleware.js';

function createMockReq(authorization) {
  return {
    headers: authorization ? { authorization } : {},
  };
}

describe('authMiddleware (Supabase JWT Verification)', () => {
  it('menolak request dengan 401 jika header Authorization tidak ada', async () => {
    const middleware = createAuthMiddleware({
      authClient: {},
      adminClient: {},
    });

    const req = createMockReq(null);
    let capturedErr = null;

    await middleware(req, {}, (err) => {
      capturedErr = err;
    });

    assert.equal(capturedErr?.statusCode, 401);
    assert.equal(capturedErr?.code, 'UNAUTHORIZED');
  });

  it('menolak request dengan 401 jika Supabase Auth menyatakan token tidak valid', async () => {
    const mockAuthClient = {
      auth: {
        getUser: async () => ({
          data: { user: null },
          error: new Error('Invalid JWT'),
        }),
      },
    };

    const middleware = createAuthMiddleware({
      authClient: mockAuthClient,
      adminClient: {},
    });

    const req = createMockReq('Bearer token-palsu-123');
    let capturedErr = null;

    await middleware(req, {}, (err) => {
      capturedErr = err;
    });

    assert.equal(capturedErr?.statusCode, 401);
    assert.equal(capturedErr?.code, 'INVALID_TOKEN');
  });

  it('menempelkan req.user (termasuk is_demo dan daily_email_limit) jika token valid', async () => {
    const demoId = '00000000-0000-4000-a000-000000000001';

    const mockAuthClient = {
      auth: {
        getUser: async (token) => {
          assert.equal(token, 'valid-demo-jwt');
          return {
            data: { user: { id: demoId, email: 'demo@skillbridge.id' } },
            error: null,
          };
        },
      },
    };

    const mockAdminClient = {
      from: (table) => {
        assert.equal(table, 'users');
        return {
          select: () => ({
            eq: (col, val) => {
              assert.equal(col, 'id');
              assert.equal(val, demoId);
              return {
                maybeSingle: async () => ({
                  data: {
                    id: demoId,
                    name: 'Steven Aidil (Akun Demo)',
                    email: 'demo@skillbridge.id',
                    role_or_segment: 'Pelajar SMK - Rekayasa Perangkat Lunak',
                    is_demo: true,
                    daily_email_limit: 5,
                  },
                  error: null,
                }),
              };
            },
          }),
        };
      },
    };

    const middleware = createAuthMiddleware({
      authClient: mockAuthClient,
      adminClient: mockAdminClient,
    });

    const req = createMockReq('Bearer valid-demo-jwt');
    let nextCalledWithErr = 'NOT_CALLED';

    await middleware(req, {}, (err) => {
      nextCalledWithErr = err ?? null;
    });

    assert.equal(nextCalledWithErr, null);
    assert.equal(req.user.id, demoId);
    assert.equal(req.user.is_demo, true);
    assert.equal(req.user.daily_email_limit, 5);
  });
});
