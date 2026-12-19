import type { FastifyInstance } from 'fastify';
import { buildServer } from '../../app';
import { connectTestDb, clearCollections, closeTestDb } from '../helpers/db';
import { createTestUser } from '../helpers/auth';
import { User } from '../../models/User';

const decodedToken = { email: '', name: 'GitHub User', uid: '', email_verified: false };

jest.mock('../../config/firebase', () => ({
  isFirebaseConfigured: () => true,
  verifyFirebaseToken: async () => decodedToken,
  initializeFirebaseAdmin: () => undefined,
}));

let app: FastifyInstance;

beforeAll(async () => {
  await connectTestDb();
  app = await buildServer();
});

afterEach(async () => {
  await clearCollections();
});

afterAll(async () => {
  await app.close();
  await closeTestDb();
});

// ─── Logout ──────────────────────────────────────────────────────────────────

describe('POST /api/auth/logout', () => {
  it('200 and clears the auth cookie', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/auth/logout' });
    expect(res.statusCode).toBe(200);
    expect(res.json().success).toBe(true);
    const setCookie = String(res.headers['set-cookie'] ?? '');
    // Clearing the cookie means setting it with an expired date
    expect(setCookie).toContain('eb_sid=');
    expect(setCookie).toContain('token=');
    expect(setCookie.toLowerCase()).toContain('expires=');
  });
});

// ─── Me ──────────────────────────────────────────────────────────────────────

describe('GET /api/auth/me', () => {
  it('200 returns user data when a valid cookie is provided', async () => {
    const { cookie } = await createTestUser({ email: 'me@example.com' });
    const res = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: cookie,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.user).toBeDefined();
    expect(body.data.user.password).toBeUndefined();
  });

  it('401 when no cookie is provided', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/auth/me' });
    expect(res.statusCode).toBe(401);
  });

  it('401 when cookie contains an invalid JWT', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie: 'token=this.is.not.valid' },
    });
    expect(res.statusCode).toBe(401);
  });
});

// ─── Federated sign-in (Google + GitHub) ──────────────────────────────────────

describe('POST /api/auth/google', () => {
  afterEach(() => {
    decodedToken.email = '';
    decodedToken.uid = '';
    decodedToken.email_verified = false;
  });

  it('saves the email even when the provider reports it unverified (GitHub)', async () => {
    decodedToken.email = 'gh-user@example.com';
    decodedToken.uid = 'uid-gh-email';

    const res = await app.inject({ method: 'POST', url: '/api/auth/google', payload: { idToken: 'x' } });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.user.email).toBe('gh-user@example.com');

    const stored = await User.findOne({ firebaseUid: 'uid-gh-email' });
    expect(stored?.email).toBe('gh-user@example.com');
  });

  it('merges into an existing account even when the email is unverified, never creating a duplicate', async () => {
    const { user: existing } = await createTestUser({ email: 'taken@example.com' });
    decodedToken.email = 'taken@example.com';
    decodedToken.email_verified = false;
    decodedToken.uid = 'uid-gh-merge-by-email';

    const res = await app.inject({ method: 'POST', url: '/api/auth/google', payload: { idToken: 'x' } });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.user.id).toBe(existing._id.toString());

    const stored = await User.findOne({ email: 'taken@example.com' });
    expect(stored?._id.toString()).toBe(existing._id.toString());
    expect(stored?.firebaseUid).toBe('uid-gh-merge-by-email');
    expect(await User.countDocuments({ email: 'taken@example.com' })).toBe(1);
  });

  it('merges into an existing account via a verified email', async () => {
    const { user: existing } = await createTestUser({ email: 'verified@example.com' });
    decodedToken.email = 'verified@example.com';
    decodedToken.email_verified = true;
    decodedToken.uid = 'uid-verified-merge';

    const res = await app.inject({ method: 'POST', url: '/api/auth/google', payload: { idToken: 'x' } });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.user.id).toBe(existing._id.toString());
  });
});

describe('PUT /api/auth/phone', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/auth/phone',
      payload: { phone: '9876543210' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('rejects empty or invalid phone numbers with 400', async () => {
    const { cookie } = await createTestUser({ email: 'phone-invalid@example.com' });

    const emptyRes = await app.inject({
      method: 'PUT',
      url: '/api/auth/phone',
      headers: { ...cookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ phone: '' }),
    });
    expect(emptyRes.statusCode).toBe(400);

    const badRes = await app.inject({
      method: 'PUT',
      url: '/api/auth/phone',
      headers: { ...cookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ phone: '12345' }),
    });
    expect(badRes.statusCode).toBe(400);
  });

  it('sets and updates phoneNumber on the User document', async () => {
    const { user, cookie } = await createTestUser({ email: 'phone-save@example.com' });

    const setRes = await app.inject({
      method: 'PUT',
      url: '/api/auth/phone',
      headers: { ...cookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ phone: '9876543210' }),
    });
    expect(setRes.statusCode).toBe(200);
    expect(setRes.json().data.phoneNumber).toBe('9876543210');

    const updateRes = await app.inject({
      method: 'PUT',
      url: '/api/auth/phone',
      headers: { ...cookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ phone: '+919876543211' }),
    });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.json().data.phoneNumber).toBe('+919876543211');

    const stored = await User.findById(user._id).lean();
    expect(stored?.phoneNumber).toBe('+919876543211');
  });

  it('rejects with 409 when phoneNumber belongs to another account', async () => {
    const { user: owner } = await createTestUser({ email: 'phone-owner@example.com', firebaseUid: 'fb-owner-phone' });
    await User.updateOne({ _id: owner._id }, { $set: { phoneNumber: '9876500099' } });

    const { cookie } = await createTestUser({ email: 'phone-dup@example.com', firebaseUid: 'fb-dup-phone' });
    const res = await app.inject({
      method: 'PUT',
      url: '/api/auth/phone',
      headers: { ...cookie, 'content-type': 'application/json' },
      payload: JSON.stringify({ phone: '9876500099' }),
    });
    expect(res.statusCode).toBe(409);
  });
});
