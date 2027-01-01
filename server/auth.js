import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getSessionSecret, IS_PRODUCTION, PLAN_LIMITS } from './config.js';
import { get } from './db.js';

const COOKIE_NAME = 'ss_session';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const BCRYPT_ROUNDS = 11;

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    plan: row.plan,
    createdAt: row.created_at,
    monthlyLimit: PLAN_LIMITS[row.plan]?.monthlyAnalyses ?? PLAN_LIMITS.free.monthlyAnalyses
  };
}

export function setSessionCookie(res, user) {
  const token = jwt.sign({ sub: user.id, email: user.email }, getSessionSecret(), {
    expiresIn: TOKEN_TTL_SECONDS
  });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PRODUCTION,
    maxAge: TOKEN_TTL_SECONDS * 1000,
    path: '/'
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PRODUCTION,
    path: '/'
  });
}

export function readSessionUser(req) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, getSessionSecret());
    const row = get('SELECT id, email, name, plan, created_at FROM users WHERE id = ?', [payload.sub]);
    return row ? publicUser(row) : null;
  } catch {
    return null;
  }
}

export function attachUser(req, _res, next) {
  req.user = readSessionUser(req);
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }
  next();
}
