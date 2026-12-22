/**
 * Flutter / backend auth-token encryption contract.
 * Key is stored in environment config (environment.ts / environment.prod.ts).
 * Algorithm: AES-CBC + PKCS7
 * IV: 16 cryptographically secure random bytes
 * Output: base64(random IV + ciphertext)
 *
 * Uses Web Crypto (no crypto-js dependency).
 */
import { environment } from '../../../environments/environment';

const ENCRYPTION_KEY = environment.encryptionKey;

function getKeyBytes(): Uint8Array {
  return new TextEncoder().encode(ENCRYPTION_KEY.padEnd(32, ' '));
}

function getRandomIv(): Uint8Array {
  const iv = new Uint8Array(16);
  crypto.getRandomValues(iv);
  return iv;
}

/** Fresh ArrayBuffer copy — required for Web Crypto. */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function importAesKey(usage: KeyUsage[]): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    toArrayBuffer(getKeyBytes()),
    { name: 'AES-CBC' },
    false,
    usage,
  );
}

/** AES-CBC encrypt — base64(random IV + ciphertext). */
export async function encryptData(plaintext: string): Promise<string> {
  if (!plaintext) {
    return '';
  }

  const key = await importAesKey(['encrypt']);
  const iv = getRandomIv();
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-CBC', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(new TextEncoder().encode(plaintext)),
  );
  const cipherBytes = new Uint8Array(cipherBuffer);
  const combined = new Uint8Array(iv.length + cipherBytes.length);
  combined.set(iv, 0);
  combined.set(cipherBytes, iv.length);
  return bytesToBase64(combined);
}

export async function decryptData(encryptedBase64: string): Promise<string> {
  if (!encryptedBase64) {
    return '';
  }

  const combined = base64ToBytes(encryptedBase64);
  const iv = combined.slice(0, 16);
  const ciphertext = combined.slice(16);
  const key = await importAesKey(['decrypt']);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-CBC', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ciphertext),
  );
  return new TextDecoder().decode(plainBuffer);
}
