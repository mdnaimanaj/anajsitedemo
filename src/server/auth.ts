import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { count, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { admins } from '../db/schema.ts';

const RUNTIME_SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface AdminTokenPayload {
  sub: string;
  username: string;
  role: string;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  admin?: AdminTokenPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function signAdminToken(payload: Omit<AdminTokenPayload, 'exp'>): string {
  const fullPayload: AdminTokenPayload = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminTokenString(token: string): AdminTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    if (parsed.role !== 'admin') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

export function hasAnyAdminAccount(): boolean {
  const [{ value }] = db.select({ value: count() }).from(admins).all();
  return value > 0;
}

export function getAuthStatus(req: Request) {
  const envPasscode = getEnvPasscode();
  const hasEnvPasscode = envPasscode.length > 0;
  const hasDbAdmin = hasAnyAdminAccount();
  const needsSetup = !hasEnvPasscode && !hasDbAdmin;

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const verified = verifyAdminTokenString(token);

  return {
    needsSetup,
    hasEnvPasscode,
    authenticated: Boolean(verified),
    username: verified?.username || null,
  };
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'অ্যাডমিন অনুমোদন প্রয়োজন।' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyAdminTokenString(token);
  if (!payload) {
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ বা অবৈধ। অনুগ্রহ করে পুনরায় লগইন করুন।' });
    return;
  }
  req.admin = payload;
  next();
}

export function authenticateAdminCredentials(username: string, password: string): AdminTokenPayload | null {
  const envPasscode = getEnvPasscode();
  if (envPasscode.length > 0) {
    if (timingSafeEqualString(password, envPasscode)) {
      return {
        sub: 'env-admin',
        username: username.trim() || 'admin',
        role: 'admin',
        exp: Date.now() + TOKEN_TTL_MS,
      };
    }
    return null;
  }

  const normalizedUser = username.trim().toLowerCase() || 'admin';
  const adminRow = db
    .select()
    .from(admins)
    .where(eq(admins.username, normalizedUser))
    .get();

  if (!adminRow) return null;
  if (!verifyPassword(password, adminRow.passwordHash)) return null;

  return {
    sub: String(adminRow.id),
    username: adminRow.username,
    role: adminRow.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
}
