import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db, ensureDatabaseSchema } from '../db/index.ts';
import { users } from '../db/schema.ts';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_FALLBACK_SECRET;
}

export const SESSION_COOKIE_NAME = 'cadify_session';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

interface TokenPayload {
  uid: number;
  email: string;
  exp: number;
}

export function signSessionToken(userId: number, email: string): string {
  const payload: TokenPayload = {
    uid: userId,
    email,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.uid || !payload.exp || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(TOKEN_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export interface SafeUser {
  id: number;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export interface AuthRequest extends Request {
  authUser?: SafeUser;
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await ensureDatabaseSchema();

    const authHeader = req.headers.authorization;
    let token: string | undefined;
    let usingCookie = false;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.cookies?.[SESSION_COOKIE_NAME]) {
      token = req.cookies[SESSION_COOKIE_NAME];
      usingCookie = true;
    }

    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    // CSRF protection for cookie-authenticated state-changing routes
    if (usingCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
      const origin = req.headers.origin;
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      const hasCustomHeader = Boolean(req.headers['x-requested-with']);
      if (origin && host) {
        try {
          const originHost = new URL(origin).host;
          if (originHost !== host && !hasCustomHeader) {
            res.status(403).json({ error: 'Cross-origin request rejected' });
            return;
          }
        } catch {
          if (!hasCustomHeader) {
            res.status(403).json({ error: 'Invalid origin header' });
            return;
          }
        }
      }
    }

    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Session expired or invalid' });
      return;
    }

    const found = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(eq(users.id, payload.uid))
      .limit(1);

    if (!found.length) {
      res.status(401).json({ error: 'User account not found' });
      return;
    }

    req.authUser = found[0];
    next();
  } catch (err) {
    console.error('Auth middleware failure:', err);
    res.status(500).json({ error: 'Authentication verification failed' });
  }
}
