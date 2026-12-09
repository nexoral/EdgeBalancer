import {
  rewriteIncomingCookieHeader,
  rewriteSetCookieHeaders,
  sealCookieValue,
  unsealCookieValue,
} from '../../middleware/config/opaqueCookie';

describe('opaqueCookie', () => {
  const originalKey = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'a'.repeat(64);
  });

  afterAll(() => {
    process.env.ENCRYPTION_KEY = originalKey;
  });

  it('seals and unseals a token value with ENCRYPTION_KEY', () => {
    const sealed = sealCookieValue('jwt-payload-123');
    expect(sealed).not.toContain('jwt-payload-123');
    expect(unsealCookieValue(sealed)).toBe('jwt-payload-123');
    expect(unsealCookieValue(`${sealed}tampered`)).toBeNull();
  });

  it('rewrites Set-Cookie token=<jwt> to eb_sid=<sealed> and leaves other cookies untouched', () => {
    const rewritten = rewriteSetCookieHeaders([
      'token=jwt.abc.def; Path=/; HttpOnly; SameSite=Strict',
      'eb_2fa=challenge; Path=/; HttpOnly',
    ]);
    expect(rewritten).toHaveLength(2);
    expect(rewritten[0]).toMatch(/^eb_sid=.+; Path=\/; HttpOnly; SameSite=Strict$/);
    expect(rewritten[0]).not.toContain('jwt.abc.def');
    expect(rewritten[1]).toBe('eb_2fa=challenge; Path=/; HttpOnly');
  });

  it('clears both eb_sid and legacy token on logout', () => {
    const rewritten = rewriteSetCookieHeaders([
      'token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    ]);
    expect(rewritten).toEqual([
      'eb_sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
      'token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    ]);
  });

  it('unseals incoming eb_sid into token=<jwt> and drops raw client token cookies', () => {
    const sealed = sealCookieValue('jwt.abc.def');
    expect(rewriteIncomingCookieHeader(`eb_sid=${sealed}; eb_2fa=xyz`)).toBe(
      'token=jwt.abc.def; eb_2fa=xyz'
    );
    expect(rewriteIncomingCookieHeader('token=forged; eb_sid=tampered; eb_2fa=xyz')).toBe(
      'eb_2fa=xyz'
    );
    expect(rewriteIncomingCookieHeader('token=forged')).toBeUndefined();
  });
});
