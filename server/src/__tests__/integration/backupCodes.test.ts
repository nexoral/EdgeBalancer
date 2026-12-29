const lockStore = new Map<string, string>();

jest.mock('../../utils/redisClient', () => {
  const slots = new Map<string, number>();

  const client = {
    get: async () => null,
    set: async (key: string, value: string, opts?: { NX?: boolean }) => {
      if (opts?.NX && lockStore.has(key)) return null;
      lockStore.set(key, value);
      return 'OK';
    },
    exists: async () => 0,
    del: async () => 1,
    scriptLoad: async () => 'test-sha',
    eval: async () => 1,
    evalSha: async (_sha: string, opts: { keys: string[]; arguments: string[] }) => {
      const window = Number(opts.arguments[0]);
      const now = Date.now();
      const slotKey = `${opts.keys[0]}:${Math.floor(now / window)}`;
      const current = (slots.get(slotKey) ?? 0) + 1;
      slots.set(slotKey, current);
      return [current, window - (now % window)];
    },
  };

  return { getRedisClient: async () => client, closeRedisClient: async () => undefined };
});

const decodedGoogleToken = { email: '', name: 'Test User', uid: '', email_verified: true };

jest.mock('../../config/firebase', () => ({
  isFirebaseConfigured: () => true,
  verifyFirebaseToken: async () => decodedGoogleToken,
  initializeFirebaseAdmin: () => undefined,
}));

import type { FastifyInstance } from 'fastify';
import { Secret, TOTP } from 'otpauth';
import { buildServer } from '../../app';
import { User } from '../../models/User';
import { connectTestDb, clearCollections, closeTestDb } from '../helpers/db';
import { createTestUser, authCookieHeader } from '../helpers/auth';

let app: FastifyInstance;

beforeAll(async () => {
  await connectTestDb();
  app = await buildServer();
});

afterEach(async () => {
  await clearCollections();
  lockStore.clear();
});

afterAll(async () => {
  await app.close();
  await closeTestDb();
});

const codeFor = (secret: string, offsetMs = 0) =>
  new TOTP({ secret: Secret.fromBase32(secret) }).generate({ timestamp: Date.now() + offsetMs });

const setCookies = (res: { headers: Record<string, unknown> }): string[] => {
  const raw = res.headers['set-cookie'];
  return Array.isArray(raw) ? raw.map(String) : raw ? [String(raw)] : [];
};

const challengeFrom = (res: { headers: Record<string, unknown> }) => {
  const raw = setCookies(res).find((c) => c.startsWith('eb_2fa='))!;
  return raw.split(';')[0].slice('eb_2fa='.length);
};

async function enrolTotp(cookie: Record<string, string>, name = 'Authenticator') {
  const setup = await app.inject({
    method: 'POST',
    url: '/api/auth/2fa/setup',
    headers: cookie,
    payload: { name },
  });
  const { deviceId, secret } = setup.json().data;
  const confirm = await app.inject({
    method: 'POST',
    url: '/api/auth/2fa/confirm',
    headers: cookie,
    payload: { deviceId, code: codeFor(secret, 30_000) },
  });
  expect(confirm.statusCode).toBe(200);
  return { deviceId, secret };
}

async function startChallenge(email: string, uid: string) {
  decodedGoogleToken.email = email;
  decodedGoogleToken.uid = uid;
  return app.inject({ method: 'POST', url: '/api/auth/google', payload: { idToken: 'x' } });
}

describe('backup code generation', () => {
  it('generates 5 unique 8-digit formatted codes and never exposes hashes/salts', async () => {
    const { user, cookie } = await createTestUser({ firebaseUid: 'bk-gen-1' });
    await enrolTotp(cookie);

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/generate',
      headers: cookie,
    });

    expect(res.statusCode).toBe(200);
    const { codes, user: payload } = res.json().data;
    expect(codes).toHaveLength(5);
    expect(new Set(codes).size).toBe(5);
    for (const code of codes) {
      expect(code).toMatch(/^\d{4}-\d{4}$/);
    }
    expect(payload.backupCodesRemaining).toBe(5);
    expect(payload.backupCodesTotal).toBe(5);

    const bodyStr = JSON.stringify(res.json());
    expect(bodyStr).not.toContain('salt');
    expect(bodyStr).not.toContain('"backupCodes"');

    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: cookie });
    const meStr = JSON.stringify(me.json());
    expect(me.json().data.user.backupCodesRemaining).toBe(5);
    expect(me.json().data.user.backupCodesTotal).toBe(5);
    expect(meStr).not.toContain('salt');
    expect(meStr).not.toContain('"backupCodes"');
    for (const code of codes) {
      expect(meStr).not.toContain(code);
      expect(meStr).not.toContain(code.replace('-', ''));
    }

    const stored = await User.findById(user._id);
    expect(stored!.backupCodes).toHaveLength(5);
    for (const entry of stored!.backupCodes) {
      expect(entry.usedAt).toBeNull();
      expect(entry.salt).toMatch(/^[0-9a-f]{32}$/);
      expect(entry.hash).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('regeneration atomically invalidates previous codes', async () => {
    const { user, cookie } = await createTestUser({ firebaseUid: 'bk-regen-1' });
    await enrolTotp(cookie);

    const first = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/generate',
      headers: cookie,
    });
    const oldCode = first.json().data.codes[0];

    const second = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/generate',
      headers: cookie,
    });
    expect(second.json().data.user.backupCodesRemaining).toBe(5);

    const login = await startChallenge(user.email!, 'bk-regen-1');
    const attempt = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/verify',
      headers: { cookie: `eb_2fa=${challengeFrom(login)}` },
      payload: { code: oldCode },
    });

    expect(attempt.statusCode).toBe(401);
    expect(setCookies(attempt).some((c) => c.startsWith('eb_sid='))).toBe(false);
  });

  it('rejects generation with 400 when user has no 2FA factors', async () => {
    const { cookie } = await createTestUser({ firebaseUid: 'bk-no-2fa' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/generate',
      headers: cookie,
    });

    expect(res.statusCode).toBe(400);
  });

  it('rejects generation with 401 when unauthenticated or holding staged token', async () => {
    const anon = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/generate',
    });
    expect(anon.statusCode).toBe(401);

    const { user, cookie } = await createTestUser({ firebaseUid: 'bk-staged' });
    await enrolTotp(cookie);
    const login = await startChallenge(user.email!, 'bk-staged');
    const staged = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/generate',
      headers: authCookieHeader(challengeFrom(login)),
    });
    expect(staged.statusCode).toBe(401);
  });
});

describe('backup code sign-in redemption', () => {
  it('includes backup in login methods only when unused codes exist', async () => {
    const { user, cookie } = await createTestUser({ firebaseUid: 'bk-methods-1' });
    await enrolTotp(cookie);

    const before = await startChallenge(user.email!, 'bk-methods-1');
    expect(before.json().data.methods).toEqual(['totp']);

    await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/generate',
      headers: cookie,
    });

    const after = await startChallenge(user.email!, 'bk-methods-1');
    expect(after.json().data.methods).toEqual(['totp', 'backup']);
  });

  it('accepts an unused code ignoring spaces/hyphens, marks it used, and rejects reuse', async () => {
    const { user, cookie } = await createTestUser({ firebaseUid: 'bk-redeem-1' });
    await enrolTotp(cookie);

    const gen = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/generate',
      headers: cookie,
    });
    const code: string = gen.json().data.codes[0];
    const spacedCode = ` ${code.replace('-', '  ')} `;

    const login = await startChallenge(user.email!, 'bk-redeem-1');
    const verify = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/verify',
      headers: { cookie: `eb_2fa=${challengeFrom(login)}` },
      payload: { code: spacedCode },
    });

    expect(verify.statusCode).toBe(200);
    expect(verify.json().data.user.backupCodesRemaining).toBe(4);
    expect(setCookies(verify).some((c) => c.startsWith('eb_sid='))).toBe(true);

    const login2 = await startChallenge(user.email!, 'bk-redeem-1');
    const reuse = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/verify',
      headers: { cookie: `eb_2fa=${challengeFrom(login2)}` },
      payload: { code },
    });

    expect(reuse.statusCode).toBe(401);
    expect(setCookies(reuse).some((c) => c.startsWith('eb_sid='))).toBe(false);
  });

  it('allows only one winner when redeeming the same backup code concurrently', async () => {
    const { user, cookie } = await createTestUser({ firebaseUid: 'bk-race-1' });
    await enrolTotp(cookie);

    const gen = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/generate',
      headers: cookie,
    });
    const code: string = gen.json().data.codes[0];
    const login = await startChallenge(user.email!, 'bk-race-1');
    const challenge = challengeFrom(login);

    const [a, b] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/auth/2fa/backup-codes/verify',
        headers: { cookie: `eb_2fa=${challenge}` },
        payload: { code },
      }),
      app.inject({
        method: 'POST',
        url: '/api/auth/2fa/backup-codes/verify',
        headers: { cookie: `eb_2fa=${challenge}` },
        payload: { code },
      }),
    ]);

    const statuses = [a.statusCode, b.statusCode].sort();
    expect(statuses).toEqual([200, 401]);
  });

  it('returns 400 on malformed format and 401 on wrong code or missing challenge', async () => {
    const { user, cookie } = await createTestUser({ firebaseUid: 'bk-errors-1' });
    await enrolTotp(cookie);

    await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/generate',
      headers: cookie,
    });
    const login = await startChallenge(user.email!, 'bk-errors-1');
    const challenge = challengeFrom(login);

    const malformed = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/verify',
      headers: { cookie: `eb_2fa=${challenge}` },
      payload: { code: '1234' },
    });
    expect(malformed.statusCode).toBe(400);

    const wrong = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/verify',
      headers: { cookie: `eb_2fa=${challenge}` },
      payload: { code: '0000-0000' },
    });
    expect(wrong.statusCode).toBe(401);

    const missingCookie = await app.inject({
      method: 'POST',
      url: '/api/auth/2fa/backup-codes/verify',
      payload: { code: '1234-5678' },
    });
    expect(missingCookie.statusCode).toBe(401);
  });
});
