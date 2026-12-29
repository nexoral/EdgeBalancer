import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { User, type IUser } from '../models/User';

const scrypt = promisify(crypto.scrypt) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

const SALT_BYTES = 16;
const KEY_BYTES = 32;
const BACKUP_CODE_DIGITS_RE = /^\d{8}$/;

export const BACKUP_CODE_COUNT = 5;

export const normalizeBackupCode = (raw: string): string | null => {
  const digits = raw.replace(/[\s-]/g, '');
  return BACKUP_CODE_DIGITS_RE.test(digits) ? digits : null;
};

export const formatBackupCode = (digits: string): string =>
  `${digits.slice(0, 4)}-${digits.slice(4)}`;

export const generatePlaintextBackupCodes = (): string[] => {
  const codes = new Set<string>();
  while (codes.size < BACKUP_CODE_COUNT) {
    codes.add(crypto.randomInt(0, 100_000_000).toString().padStart(8, '0'));
  }
  return Array.from(codes);
};

export const hashBackupCode = async (
  digits: string,
  saltHex = crypto.randomBytes(SALT_BYTES).toString('hex'),
): Promise<{ hash: string; salt: string }> => {
  const derived = await scrypt(digits, saltHex, KEY_BYTES);
  return { hash: derived.toString('hex'), salt: saltHex };
};

export const replaceBackupCodes = async (
  userId: string,
): Promise<{ codes: string[]; user: IUser }> => {
  const rawCodes = generatePlaintextBackupCodes();
  const entries = await Promise.all(
    rawCodes.map(async (digits) => {
      const { hash, salt } = await hashBackupCode(digits);
      return { hash, salt, usedAt: null };
    }),
  );

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { backupCodes: entries } },
    { new: true },
  ).populate('paymentId');

  if (!user) {
    throw new Error('User not found');
  }

  return { codes: rawCodes.map(formatBackupCode), user };
};

export const consumeBackupCode = async (
  userId: string,
  rawCode: string,
): Promise<IUser | null> => {
  const digits = normalizeBackupCode(rawCode);
  if (!digits) return null;

  const user = await User.findById(userId).select('backupCodes');
  if (!user) return null;

  const unused = (user.backupCodes ?? []).filter((entry) => entry.usedAt == null);
  let matchedId: (typeof unused)[number]['_id'] | null = null;

  for (const entry of unused) {
    const derived = await scrypt(digits, entry.salt, KEY_BYTES);
    const stored = Buffer.from(entry.hash, 'hex');
    if (derived.length === stored.length && crypto.timingSafeEqual(derived, stored)) {
      matchedId = entry._id;
      break;
    }
  }

  if (!matchedId) return null;

  const updated = await User.findOneAndUpdate(
    { _id: userId, backupCodes: { $elemMatch: { _id: matchedId, usedAt: null } } },
    { $set: { 'backupCodes.$.usedAt': new Date() } },
    { new: true },
  ).populate('paymentId');

  return updated ?? null;
};
