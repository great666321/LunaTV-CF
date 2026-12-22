import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'crypto';
const SALT_LENGTH = 16;
const KEY_LENGTH = 64;
const ITERATIONS = 100000;
export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_LENGTH).toString('hex');
  const hash = pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, 'sha256').toString('hex');
  return `${salt}:${hash}`;
}
export function verifyPassword(password: string, storedValue: string): boolean {
  const parts = storedValue.split(':');
  if (parts.length === 2 && parts[0].length === SALT_LENGTH * 2 && parts[1].length === KEY_LENGTH * 2) {
    const hash = pbkdf2Sync(password, parts[0], ITERATIONS, KEY_LENGTH, 'sha256');
    const stored = Buffer.from(parts[1], 'hex');
    return hash.length === stored.length && timingSafeEqual(hash, stored);
  }
  const a = Buffer.from(password);
  const b = Buffer.from(storedValue);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function isHashed(storedValue: string): boolean {
  const parts = storedValue.split(':');
  return parts.length === 2 && parts[0].length === SALT_LENGTH * 2 && parts[1].length === KEY_LENGTH * 2;
}
