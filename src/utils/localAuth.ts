import { getTodayQuotaDate } from '../catalog/plans';
import { AuthUser } from '../types/chess';

const LOCAL_ACCOUNTS_KEY = 'caissa_local_accounts_v1';
const LOCAL_SESSION_KEY = 'caissa_local_session_v1';

interface StoredLocalAccount {
  id: string;
  username: string;
  usernameLower: string;
  saltHex: string;
  hashHex: string;
  rating: number;
  createdAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hashLocalPassword(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const keyMaterial = await window.crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const saltCopy = new Uint8Array(hexToBytes(saltHex));
      const bits = await window.crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltCopy,
          iterations: 50_000,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      return bytesToHex(new Uint8Array(bits));
    } catch {
      // Fall back to SHA-256 below if PBKDF2 is unavailable
    }
  }
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest(
      'SHA-256',
      enc.encode(`${saltHex}:${password}`)
    );
    return bytesToHex(new Uint8Array(digest));
  }
  // Minimal deterministic fallback only if Web Crypto is completely unavailable
  let acc = 2166136261;
  const input = `${saltHex}:${password}`;
  for (let i = 0; i < input.length; i++) {
    acc ^= input.charCodeAt(i);
    acc = Math.imul(acc, 16777619);
  }
  return (acc >>> 0).toString(16).padStart(8, '0');
}

function loadLocalAccounts(): StoredLocalAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: StoredLocalAccount[]): void {
  localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
}

function buildPublicUser(acc: StoredLocalAccount): AuthUser {
  return {
    id: acc.id,
    username: acc.username,
    rating: acc.rating,
    createdAt: acc.createdAt,
    plan: 'free',
    quota: { date: getTodayQuotaDate(), analysisUsed: 0, puzzlesUsed: 0 },
    isBot: false,
  };
}

function createLocalToken(userId: string): string {
  const randBytes = new Uint8Array(16);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(randBytes);
  }
  return `local-${userId}-${bytesToHex(randBytes)}`;
}

export function isLocalAuthToken(token?: string | null): boolean {
  return Boolean(token && token.startsWith('local-'));
}

export function isStaticHostAuthResponse(resp: Response, rawText: string): boolean {
  const ct = (resp.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('application/json')) {
    return false;
  }
  const trimmed = rawText.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return false;
  }
  if (resp.status === 403 || resp.status === 404 || resp.status === 405 || resp.status === 501) {
    return true;
  }
  if (resp.ok && (ct.includes('text/html') || /^<!doctype\s+html|^<html/i.test(trimmed))) {
    return true;
  }
  return false;
}

export function saveLocalSession(token: string, user: AuthUser): void {
  try {
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify({ token, user }));
  } catch {
    // ignore storage errors
  }
}

export function loadLocalSession(): { token: string; user: AuthUser } | null {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; user?: AuthUser };
    if (parsed?.token && isLocalAuthToken(parsed.token) && parsed.user?.username) {
      return { token: parsed.token, user: parsed.user };
    }
  } catch {
    // ignore
  }
  return null;
}

export function clearLocalSession(): void {
  try {
    localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function registerLocalAccount(
  username: string,
  password: string,
  claimedBlitz?: number
): Promise<{ ok: true; token: string; user: AuthUser } | { ok: false; error: string }> {
  const lower = username.toLowerCase();
  const accounts = loadLocalAccounts();
  if (accounts.some((u) => u.usernameLower === lower)) {
    return { ok: false, error: 'That username is already registered on this browser.' };
  }

  const saltBytes = new Uint8Array(16);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(saltBytes);
  }
  const saltHex = bytesToHex(saltBytes);
  const hashHex = await hashLocalPassword(password, saltHex);

  const rating =
    typeof claimedBlitz === 'number' &&
    Number.isFinite(claimedBlitz) &&
    claimedBlitz >= 400 &&
    claimedBlitz <= 3500
      ? Math.round(claimedBlitz)
      : 1620;

  const account: StoredLocalAccount = {
    id: `local-usr-${Date.now().toString(36)}-${bytesToHex(saltBytes.slice(0, 4))}`,
    username,
    usernameLower: lower,
    saltHex,
    hashHex,
    rating,
    createdAt: new Date().toISOString(),
  };

  try {
    saveLocalAccounts([...accounts, account]);
  } catch {
    return { ok: false, error: 'Browser storage is unavailable. Allow site storage and try again.' };
  }

  const user = buildPublicUser(account);
  const token = createLocalToken(account.id);
  saveLocalSession(token, user);
  return { ok: true, token, user };
}

export async function loginLocalAccount(
  username: string,
  password: string
): Promise<{ ok: true; token: string; user: AuthUser } | { ok: false; error: string }> {
  const lower = username.toLowerCase();
  const accounts = loadLocalAccounts();
  const account = accounts.find((u) => u.usernameLower === lower);
  if (!account) {
    return { ok: false, error: 'Invalid username or password.' };
  }
  const candidateHash = await hashLocalPassword(password, account.saltHex);
  if (!constantTimeEqualHex(candidateHash, account.hashHex)) {
    return { ok: false, error: 'Invalid username or password.' };
  }
  const user = buildPublicUser(account);
  const token = createLocalToken(account.id);
  saveLocalSession(token, user);
  return { ok: true, token, user };
}
