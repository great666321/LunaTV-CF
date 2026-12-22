import CryptoJS from 'crypto-js';
const SALT_HEX_LENGTH = 32;
const HASH_HEX_LENGTH = 64;
function derive(password: string, salt: string): string {
  return CryptoJS.PBKDF2(password, salt, { keySize: 8, iterations: 10000, hasher: CryptoJS.algo.SHA256 }).toString();
}
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export function hashPassword(password: string): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  const salt = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${salt}:${derive(password, salt)}`;
}
export function isHashed(storedValue: string): boolean {
  const parts = storedValue.split(':');
  return parts.length === 2 && parts[0].length === SALT_HEX_LENGTH && parts[1].length === HASH_HEX_LENGTH;
}
export function verifyPassword(password: string, storedValue: string): boolean {
  if (isHashed(storedValue)) {
    const [salt, hash] = storedValue.split(':');
    return safeEqual(derive(password, salt), hash);
  }
  return safeEqual(password, storedValue);
}
