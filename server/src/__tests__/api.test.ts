import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    teamMember: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    organization: {
      findUnique: vi.fn(),
    },
    project: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    task: {
      findMany: vi.fn(),
    },
    activityLog: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('../prisma/client.js', () => ({
  prisma: mockPrisma,
}));

import app from '../app.js';
import { signToken } from '../utils/jwt.js';

describe('WorkSphere API security & regression suite', () => {
  const userToken = signToken({
    id: 'user-1',
    email: 'user1@worksphere.dev',
    name: 'User One',
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 200 on /api/health with helmet security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('enforces CORS allowlist for allowed vs disallowed origins', async () => {
    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://work-spehere-core.vercel.app');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://work-spehere-core.vercel.app'
    );

    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(blocked.status).toBe(500);
    expect(blocked.body).toEqual({ error: 'Internal server error' });
  });

  it('rejects unauthenticated and invalid-token requests with 401', async () => {
    const noAuth = await request(app).get('/api/orgs');
    expect(noAuth.status).toBe(401);

    const badAuth = await request(app)
      .get('/api/orgs')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badAuth.status).toBe(401);
  });

  it('validates register input with Zod and returns 400 on invalid payloads', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'not-an-email',
      password: '123',
      name: '',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('blocks cross-tenant access to org projects with 403', async () => {
    mockPrisma.teamMember.findUnique.mockResolvedValueOnce(null);

    const res = await request(app)
      .get('/api/orgs/other-org-id/projects')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/access denied/i);
  });

  it('blocks cross-tenant access to project tasks with 403', async () => {
    mockPrisma.project.findUnique.mockResolvedValueOnce({
      id: 'proj-99',
      organizationId: 'other-org-id',
      title: 'Secret Project',
    });
    mockPrisma.teamMember.findUnique.mockResolvedValueOnce(null);

    const res = await request(app)
      .get('/api/projects/proj-99/tasks')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/access denied/i);
  });

  it('sanitizes unexpected 500 errors without leaking internal details', async () => {
    mockPrisma.teamMember.findMany.mockRejectedValueOnce(
      new Error('FATAL: password authentication failed for user postgres')
    );

    const res = await request(app)
      .get('/api/orgs')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
  });

  it('forbids non-admin members from updating or removing org members', async () => {
    mockPrisma.teamMember.findUnique.mockResolvedValueOnce({
      userId: 'user-1',
      organizationId: 'org-1',
      role: 'MEMBER',
    });

    const res = await request(app)
      .patch('/api/orgs/org-1/members/user-2')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ role: 'ADMIN' });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/admin privileges required/i);
  });

  it('prevents removing the organization owner', async () => {
    mockPrisma.teamMember.findUnique.mockResolvedValueOnce({
      userId: 'user-1',
      organizationId: 'org-1',
      role: 'ADMIN',
    });
    mockPrisma.organization.findUnique.mockResolvedValueOnce({
      ownerId: 'user-owner',
    });

    const res = await request(app)
      .delete('/api/orgs/org-1/members/user-owner')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/owner/i);
  });
});
