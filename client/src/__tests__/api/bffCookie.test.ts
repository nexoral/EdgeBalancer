/**
 * @jest-environment node
 */
import {
  rewriteIncomingCookieHeader,
  rewriteSetCookieHeaders,
  sealCookieValue,
  unsealCookieValue,
} from '@/lib/bffCookie';

const TEST_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('bffCookie', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv, BFF_COOKIE_SECRET: TEST_SECRET };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('seals and unseals a JWT without exposing the plaintext', async () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOiIxMjMifQ.sig';
    const sealed = await sealCookieValue(jwt, TEST_SECRET);

    expect(sealed).not.toContain('eyJ');
    expect(sealed).not.toContain(jwt);
    expect(await unsealCookieValue(sealed, TEST_SECRET)).toBe(jwt);
  });

  it('returns null for tampered or malformed sealed cookies', async () => {
    const sealed = await sealCookieValue('secret-jwt', TEST_SECRET);
    const tampered = `${sealed.slice(0, -2)}AA`;

    expect(await unsealCookieValue(tampered, TEST_SECRET)).toBeNull();
    expect(await unsealCookieValue('not-valid-base64!!!', TEST_SECRET)).toBeNull();
  });

  it('rewrites Set-Cookie token=<jwt> to eb_sid=<opaque> and keeps eb_2fa untouched', async () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.payload.sig';
    const rewritten = await rewriteSetCookieHeaders([
      `token=${jwt}; Path=/; HttpOnly; Secure; SameSite=Strict`,
      'eb_2fa=challenge-val; Path=/; HttpOnly; SameSite=Strict',
    ]);

    expect(rewritten).toHaveLength(2);
    expect(rewritten[0].startsWith('eb_sid=')).toBe(true);
    expect(rewritten[0]).toContain('; Path=/; HttpOnly; Secure; SameSite=Strict');
    expect(rewritten[0]).not.toContain(jwt);
    expect(rewritten[1]).toBe('eb_2fa=challenge-val; Path=/; HttpOnly; SameSite=Strict');
  });

  it('clears both eb_sid and legacy token on logout', async () => {
    const rewritten = await rewriteSetCookieHeaders([
      'token=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; Path=/; HttpOnly; SameSite=Strict',
    ]);

    expect(rewritten).toEqual([
      'eb_sid=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; Path=/; HttpOnly; SameSite=Strict',
      'token=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; Path=/; HttpOnly; SameSite=Strict',
    ]);
  });

  it('translates incoming eb_sid back to token=<jwt> and drops raw client token or invalid eb_sid', async () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.payload.sig';
    const sealed = await sealCookieValue(jwt, TEST_SECRET);

    expect(await rewriteIncomingCookieHeader(`eb_sid=${sealed}; eb_2fa=abc`)).toBe(
      `token=${jwt}; eb_2fa=abc`
    );

    // Raw client-supplied `token` or tampered `eb_sid` must not be forwarded as `token`
    expect(await rewriteIncomingCookieHeader('token=forged; eb_sid=tampered; eb_2fa=abc')).toBe(
      'eb_2fa=abc'
    );
    expect(await rewriteIncomingCookieHeader('eb_sid=tampered')).toBeNull();
  });

  it('fails fast in production if BFF_COOKIE_SECRET is missing or invalid', async () => {
    process.env = { ...originalEnv, NODE_ENV: 'production' };
    delete process.env.BFF_COOKIE_SECRET;
    await expect(rewriteIncomingCookieHeader('eb_sid=abc')).rejects.toThrow(
      /BFF_COOKIE_SECRET must be set/
    );

    process.env.BFF_COOKIE_SECRET = 'too-short';
    await expect(rewriteIncomingCookieHeader('eb_sid=abc')).rejects.toThrow(
      /64 hex characters/
    );
  });
});
