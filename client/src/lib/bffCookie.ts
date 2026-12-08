const OPAQUE_COOKIE_NAME = 'eb_sid';
const UPSTREAM_COOKIE_NAME = 'token';
const IV_LENGTH = 12;
const HEX_64_RE = /^[0-9a-fA-F]{64}$/;

let cachedSecretHex: string | null = null;
let cachedKey: CryptoKey | null = null;

function getSecretHex(): string | null {
  const secret = process.env.BFF_COOKIE_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('BFF_COOKIE_SECRET must be set (64 hex chars) in production');
    }
    return null;
  }
  if (!HEX_64_RE.test(secret)) {
    throw new Error('BFF_COOKIE_SECRET must be exactly 64 hex characters (32 bytes)');
  }
  return secret;
}

async function getAesKey(secretHex: string): Promise<CryptoKey> {
  if (cachedKey && cachedSecretHex === secretHex) {
    return cachedKey;
  }
  const keyBytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    keyBytes[i] = parseInt(secretHex.slice(i * 2, i * 2 + 2), 16);
  }
  cachedKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
  cachedSecretHex = secretHex;
  return cachedKey;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const pad = value.length % 4 === 0 ? '' : '='.repeat(4 - (value.length % 4));
    const b64 = value.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export async function sealCookieValue(plaintext: string, secretHex: string): Promise<string> {
  const key = await getAesKey(secretHex);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = new TextEncoder().encode(plaintext);
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded)
  );
  const combined = new Uint8Array(IV_LENGTH + encrypted.length);
  combined.set(iv, 0);
  combined.set(encrypted, IV_LENGTH);
  return toBase64Url(combined);
}

export async function unsealCookieValue(sealed: string, secretHex: string): Promise<string | null> {
  const combined = fromBase64Url(sealed);
  if (!combined || combined.length <= IV_LENGTH) {
    return null;
  }
  const iv = combined.slice(0, IV_LENGTH);
  const ciphertext = combined.slice(IV_LENGTH);
  try {
    const key = await getAesKey(secretHex);
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    return new TextDecoder().decode(decrypted);
  } catch {
    return null;
  }
}

/**
 * Translates browser `eb_sid` opaque cookie back into `token=<jwt>` for Fastify.
 * Rejects tampered/invalid `eb_sid` values by omitting `token`.
 */
export async function rewriteIncomingCookieHeader(cookieHeader: string | null): Promise<string | null> {
  if (!cookieHeader) return null;
  const secretHex = getSecretHex();
  if (!secretHex) return cookieHeader;

  const parts = cookieHeader.split(';');
  const out: string[] = [];

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;

    const name = part.slice(0, eqIdx).trim();
    const value = part.slice(eqIdx + 1).trim();

    if (name === OPAQUE_COOKIE_NAME) {
      const unsealed = await unsealCookieValue(value, secretHex);
      if (unsealed) {
        out.push(`${UPSTREAM_COOKIE_NAME}=${unsealed}`);
      }
      continue;
    }

    // Never forward a raw client-supplied `token` when opaque mode is active.
    if (name === UPSTREAM_COOKIE_NAME) {
      continue;
    }

    out.push(`${name}=${value}`);
  }

  return out.length > 0 ? out.join('; ') : null;
}

/**
 * Rewrites Fastify `Set-Cookie: token=<jwt>` into `Set-Cookie: eb_sid=<sealed>`
 * so the browser never sees the raw JWT.
 */
export async function rewriteSetCookieHeaders(setCookies: string[]): Promise<string[]> {
  if (setCookies.length === 0) return [];
  const secretHex = getSecretHex();
  if (!secretHex) return setCookies;

  const out: string[] = [];

  for (const header of setCookies) {
    const semiIdx = header.indexOf(';');
    const nameVal = (semiIdx === -1 ? header : header.slice(0, semiIdx)).trim();
    const attrs = semiIdx === -1 ? '' : header.slice(semiIdx);

    const eqIdx = nameVal.indexOf('=');
    if (eqIdx === -1) {
      out.push(header);
      continue;
    }

    const name = nameVal.slice(0, eqIdx).trim();
    const value = nameVal.slice(eqIdx + 1).trim();

    if (name !== UPSTREAM_COOKIE_NAME) {
      out.push(header);
      continue;
    }

    if (value.length > 0) {
      const sealed = await sealCookieValue(value, secretHex);
      out.push(`${OPAQUE_COOKIE_NAME}=${sealed}${attrs}`);
    } else {
      // Logout / clear: clear `eb_sid` and also clear any legacy `token` cookie.
      out.push(`${OPAQUE_COOKIE_NAME}=${attrs}`);
      out.push(header);
    }
  }

  return out;
}
