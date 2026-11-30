const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
// No 0/O/1/I/L to avoid misreads when codes are spoken or typed.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function randomBytes(n: number): Uint8Array {
  const b = new Uint8Array(n);
  globalThis.crypto.getRandomValues(b);
  return b;
}

function pick(alphabet: string, n: number): string {
  // Rejection sampling to avoid modulo bias.
  const out: string[] = [];
  const max = 256 - (256 % alphabet.length);
  while (out.length < n) {
    for (const byte of randomBytes(n * 2)) {
      if (byte < max) out.push(alphabet[byte % alphabet.length]);
      if (out.length === n) break;
    }
  }
  return out.join('');
}

export function newId(prefix: string): string {
  return `${prefix}_${pick(ALPHABET, 16)}`;
}

/** 10 symbols from a 31-char alphabet ≈ 49.5 bits. Formatted XXXXX-XXXXX. */
export function newJoinCode(): string {
  const raw = pick(CODE_ALPHABET, 10);
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}

export function normaliseJoinCode(input: string): string {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (raw.length !== 10) return '';
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}

/** 256-bit guest session token. */
export function newSessionToken(): string {
  return Array.from(randomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Deterministic 32-bit hash for the mock Story Master. */
export function hash32(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
