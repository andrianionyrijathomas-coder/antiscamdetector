import path from 'node:path';
import fs from 'node:fs';

export const ROOT_DIR = process.cwd();
export const DATA_DIR = process.env.DATA_DIR || path.join(ROOT_DIR, 'data');
export const DB_PATH = path.join(DATA_DIR, 'scamshield.sqlite');
export const SECRET_PATH = path.join(DATA_DIR, 'session-secret.txt');
export const DIST_DIR = path.join(ROOT_DIR, 'dist');
export const PORT = Number(process.env.PORT || 3000);

fs.mkdirSync(DATA_DIR, { recursive: true });

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/** Free plan monthly allowance; Premium is unlimited. */
export const PLAN_LIMITS = {
  free: { monthlyAnalyses: 10, label: 'Free' },
  premium: { monthlyAnalyses: Infinity, label: 'Premium' }
};

export function getSessionSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16) {
    return process.env.JWT_SECRET;
  }
  try {
    if (fs.existsSync(SECRET_PATH)) {
      const stored = fs.readFileSync(SECRET_PATH, 'utf8').trim();
      if (stored.length >= 32) return stored;
    }
  } catch {
    /* fall through to generation */
  }
  const generated = crypto.getRandomValues(new Uint8Array(32));
  const secret = Buffer.from(generated).toString('hex');
  try {
    fs.writeFileSync(SECRET_PATH, secret, { mode: 0o600 });
  } catch {
    /* ephemeral secret is still usable for this process lifetime */
  }
  return secret;
}
