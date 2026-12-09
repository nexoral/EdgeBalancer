import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';

const OPAQUE_COOKIE_NAME = 'eb_sid';
const UPSTREAM_COOKIE_NAME = 'token';
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const HEX_64_RE = /^[0-9a-fA-F]{64}$/;

const getKey = (): Buffer => {
  const key = process.env.ENCRYPTION_KEY?.trim();
  if (!key || !HEX_64_RE.test(key)) {
    throw new Error('ENCRYPTION_KEY must be a 32-byte hex string (64 characters)');
  }
  return Buffer.from(key, 'hex');
};

export const sealCookieValue = (plaintext: string): string => {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
};

export const unsealCookieValue = (sealed: string): string | null => {
  try {
    const raw = Buffer.from(sealed, 'base64url');
    if (raw.length <= IV_LENGTH + TAG_LENGTH) return null;
    const iv = raw.subarray(0, IV_LENGTH);
    const tag = raw.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
    const ciphertext = raw.subarray(IV_LENGTH + TAG_LENGTH);
    const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
};

export const rewriteIncomingCookieHeader = (cookieHeader?: string): string | undefined => {
  if (!cookieHeader) return undefined;

  const out: string[] = [];
  for (const rawPart of cookieHeader.split(';')) {
    const part = rawPart.trim();
    if (!part) continue;
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;

    const name = part.slice(0, eqIdx).trim();
    const value = part.slice(eqIdx + 1).trim();

    if (name === OPAQUE_COOKIE_NAME) {
      const unsealed = unsealCookieValue(value);
      if (unsealed) out.push(`${UPSTREAM_COOKIE_NAME}=${unsealed}`);
      continue;
    }

    // Reject raw client-supplied `token` cookies so opaque mode cannot be bypassed.
    if (name === UPSTREAM_COOKIE_NAME) continue;

    out.push(`${name}=${value}`);
  }

  return out.length > 0 ? out.join('; ') : undefined;
};

export const rewriteSetCookieHeaders = (setCookies: string[]): string[] => {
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
      out.push(`${OPAQUE_COOKIE_NAME}=${sealCookieValue(value)}${attrs}`);
    } else {
      out.push(`${OPAQUE_COOKIE_NAME}=${attrs}`);
      out.push(header);
    }
  }

  return out;
};

export const registerOpaqueCookie = (app: FastifyInstance): void => {
  app.addHook('onRequest', async (request) => {
    const rewritten = rewriteIncomingCookieHeader(request.headers.cookie);
    if (rewritten) {
      request.headers.cookie = rewritten;
    } else {
      delete request.headers.cookie;
    }
  });

  app.addHook('onSend', async (_request, reply) => {
    if (reply.raw.headersSent) return;
    const existing = reply.getHeader('set-cookie');
    if (!existing) return;

    const list = Array.isArray(existing) ? existing.map(String) : [String(existing)];
    const rewritten = rewriteSetCookieHeaders(list);
    reply.removeHeader('set-cookie');
    reply.header('set-cookie', rewritten);
  });
};
