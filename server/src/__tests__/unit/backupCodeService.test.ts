import {
  BACKUP_CODE_COUNT,
  formatBackupCode,
  generatePlaintextBackupCodes,
  hashBackupCode,
  normalizeBackupCode,
} from '../../services/backupCodeService';

describe('backupCodeService helpers', () => {
  it('normalizes valid 8-digit codes with spaces or hyphens', () => {
    expect(normalizeBackupCode('1234-5678')).toBe('12345678');
    expect(normalizeBackupCode(' 1234 5678 ')).toBe('12345678');
    expect(normalizeBackupCode('00001234')).toBe('00001234');
  });

  it('returns null for malformed codes', () => {
    expect(normalizeBackupCode('1234567')).toBeNull();
    expect(normalizeBackupCode('123456789')).toBeNull();
    expect(normalizeBackupCode('abcd-1234')).toBeNull();
    expect(normalizeBackupCode('')).toBeNull();
  });

  it('formats 8 digits as XXXX-XXXX', () => {
    expect(formatBackupCode('48291037')).toBe('4829-1037');
  });

  it('generates 5 unique 8-digit numeric codes', () => {
    const codes = generatePlaintextBackupCodes();
    expect(codes).toHaveLength(BACKUP_CODE_COUNT);
    expect(new Set(codes).size).toBe(BACKUP_CODE_COUNT);
    for (const code of codes) {
      expect(code).toMatch(/^\d{8}$/);
    }
  });

  it('hashes deterministically with the same salt and uniquely with random salts', async () => {
    const first = await hashBackupCode('12345678');
    const sameSalt = await hashBackupCode('12345678', first.salt);
    const second = await hashBackupCode('12345678');

    expect(first.hash).toBe(sameSalt.hash);
    expect(first.salt).not.toBe(second.salt);
    expect(first.hash).not.toBe(second.hash);
    expect(first.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(first.salt).toMatch(/^[0-9a-f]{32}$/);
  });
});
