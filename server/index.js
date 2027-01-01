import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { DIST_DIR, IS_PRODUCTION, PLAN_LIMITS, PORT } from './config.js';
import { all, get, run } from './db.js';
import {
  attachUser,
  clearSessionCookie,
  hashPassword,
  publicUser,
  requireAuth,
  setSessionCookie,
  verifyPassword
} from './auth.js';
import { analyzeContent, providerSummary } from './analyzer.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false,
    hsts: IS_PRODUCTION ? { maxAge: 15552000, includeSubDomains: true } : false
  })
);

app.use(express.json({ limit: '200kb' }));
app.use(cookieParser());
app.use(attachUser);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' }
});

const analyzeLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many analyses in a short time. Please slow down and try again shortly.' }
});

const registerSchema = z.object({
  name: z.string().trim().max(80).optional().default(''),
  email: z.string().trim().toLowerCase().min(5).max(254).email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.')
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(5).max(254).email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.').max(128)
});

const analyzeSchema = z.object({
  text: z
    .string()
    .trim()
    .min(5, 'Paste at least a few words of the suspicious message or link.')
    .max(6000, 'Please keep the pasted content under 6000 characters.'),
  contentType: z.enum(['auto', 'sms', 'email', 'message', 'url']).optional().default('auto')
});

const upgradeSchema = z.object({
  plan: z.literal('premium'),
  note: z.string().trim().max(500).optional().default('')
});

function monthStartIso() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

function usageFor(user) {
  const plan = PLAN_LIMITS[user.plan] ? user.plan : 'free';
  const limit = PLAN_LIMITS[plan].monthlyAnalyses;
  const used = get(
    'SELECT COUNT(*) AS c FROM analyses WHERE user_id = ? AND created_at >= ?',
    [user.id, monthStartIso()]
  ).c;
  return {
    plan,
    used,
    limit: limit === Infinity ? null : limit,
    unlimited: limit === Infinity
  };
}

function mapAnalysis(row) {
  return {
    id: row.id,
    contentType: row.content_type,
    preview: row.content_preview,
    riskLevel: row.risk_level,
    riskScore: row.risk_score,
    summary: row.summary,
    reasons: JSON.parse(row.reasons || '[]'),
    recommendations: JSON.parse(row.recommendations || '[]'),
    redFlags: JSON.parse(row.red_flags || '[]'),
    category: row.category,
    engine: row.engine,
    provider: row.provider,
    createdAt: row.created_at
  };
}

function validate(schema, body, res) {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  const first = parsed.error.issues[0];
  res.status(400).json({ error: first?.message || 'Invalid request.', field: first?.path?.join('.') });
  return null;
}

/* ---------------------------------- API ---------------------------------- */

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'SCAM SHIELD AI',
    ai: providerSummary(),
    disclaimer:
      'SCAM SHIELD AI provides risk guidance only and never guarantees 100% scam detection accuracy.'
  });
});

app.post('/api/auth/register', authLimiter, async (req, res) => {
  const data = validate(registerSchema, req.body, res);
  if (!data) return;

  const existing = get('SELECT id FROM users WHERE email = ?', [data.email]);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
  }

  const passwordHash = await hashPassword(data.password);
  const createdAt = new Date().toISOString();
  const { lastInsertRowid } = run(
    'INSERT INTO users (email, password_hash, name, plan, created_at) VALUES (?, ?, ?, ?, ?)',
    [data.email, passwordHash, data.name || '', 'free', createdAt]
  );

  const user = publicUser(
    get('SELECT id, email, name, plan, created_at FROM users WHERE id = ?', [lastInsertRowid])
  );
  setSessionCookie(res, user);
  res.status(201).json({ user, usage: usageFor(user) });
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const data = validate(loginSchema, req.body, res);
  if (!data) return;

  const row = get('SELECT * FROM users WHERE email = ?', [data.email]);
  const ok = row ? await verifyPassword(data.password, row.password_hash) : false;
  if (!row || !ok) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }

  const user = publicUser(row);
  setSessionCookie(res, user);
  res.json({ user, usage: usageFor(user) });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not signed in.' });
  res.json({ user: req.user, usage: usageFor(req.user) });
});

app.post('/api/analyze', analyzeLimiter, async (req, res) => {
  const data = validate(analyzeSchema, req.body, res);
  if (!data) return;

  const user = req.user;
  let usage = null;
  if (user) {
    usage = usageFor(user);
    if (!usage.unlimited && usage.used >= usage.limit) {
      return res.status(402).json({
        error: `You have reached the ${usage.limit} analyses included in the Free plan this month. Upgrade to Premium for unlimited analyses.`,
        code: 'quota_exceeded',
        usage
      });
    }
  }

  const result = await analyzeContent(data.text, data.contentType);
  const createdAt = new Date().toISOString();
  const preview = data.text.slice(0, 280);
  const contentHash = crypto.createHash('sha256').update(data.text).digest('hex');

  let savedId = null;
  if (user) {
    const { lastInsertRowid } = run(
      `INSERT INTO analyses
        (user_id, content_type, content_preview, content_hash, risk_level, risk_score, summary,
         reasons, recommendations, red_flags, category, engine, provider, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id,
        result.contentType,
        preview,
        contentHash,
        result.riskLevel,
        result.riskScore,
        result.summary,
        JSON.stringify(result.reasons),
        JSON.stringify(result.recommendations),
        JSON.stringify(result.redFlags),
        result.category,
        result.engine,
        result.provider === 'rule-engine' ? 'rule-engine' : `${result.provider}:${result.model}`,
        createdAt
      ]
    );
    savedId = lastInsertRowid;
    usage = usageFor(user);
  }

  res.json({
    analysis: {
      id: savedId,
      contentType: result.contentType,
      preview,
      riskLevel: result.riskLevel,
      riskScore: result.riskScore,
      summary: result.summary,
      reasons: result.reasons,
      recommendations: result.recommendations,
      redFlags: result.redFlags,
      category: result.category,
      engine: result.engine,
      provider: result.provider === 'rule-engine' ? 'rule-engine' : `${result.provider} · ${result.model}`,
      createdAt
    },
    saved: Boolean(savedId),
    usage,
    disclaimer:
      'This assessment is risk guidance, not a guarantee. SCAM SHIELD AI never guarantees 100% scam detection accuracy.'
  });
});

app.get('/api/analyses', requireAuth, (req, res) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
  const risk = String(req.query.risk || '').toUpperCase();
  const search = String(req.query.q || '').trim().toLowerCase();

  const rows = all(
    'SELECT * FROM analyses WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 200',
    [req.user.id]
  );

  const filtered = rows
    .filter((row) => (['LOW', 'MEDIUM', 'HIGH'].includes(risk) ? row.risk_level === risk : true))
    .filter((row) =>
      search
        ? row.content_preview.toLowerCase().includes(search) ||
          row.summary.toLowerCase().includes(search) ||
          row.category.toLowerCase().includes(search)
        : true
    )
    .slice(0, limit)
    .map(mapAnalysis);

  res.json({ items: filtered, total: rows.length, usage: usageFor(req.user) });
});

app.get('/api/analyses/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = Number.isInteger(id)
    ? get('SELECT * FROM analyses WHERE id = ? AND user_id = ?', [id, req.user.id])
    : null;
  if (!row) return res.status(404).json({ error: 'Analysis not found.' });
  res.json({ analysis: mapAnalysis(row) });
});

app.delete('/api/analyses/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid analysis id.' });
  const row = get('SELECT id FROM analyses WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!row) return res.status(404).json({ error: 'Analysis not found.' });
  run('DELETE FROM analyses WHERE id = ? AND user_id = ?', [id, req.user.id]);
  res.json({ ok: true, usage: usageFor(req.user) });
});

app.get('/api/dashboard', requireAuth, (req, res) => {
  const user = req.user;
  const totals = get('SELECT COUNT(*) AS total FROM analyses WHERE user_id = ?', [user.id]);
  const riskRows = all(
    'SELECT risk_level AS level, COUNT(*) AS count FROM analyses WHERE user_id = ? GROUP BY risk_level',
    [user.id]
  );
  const byRisk = { LOW: 0, MEDIUM: 0, HIGH: 0 };
  riskRows.forEach((row) => {
    if (row.level in byRisk) byRisk[row.level] = row.count;
  });

  const categoryRows = all(
    `SELECT category, COUNT(*) AS count FROM analyses WHERE user_id = ?
     GROUP BY category ORDER BY count DESC LIMIT 5`,
    [user.id]
  );

  const since = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
  since.setUTCHours(0, 0, 0, 0);
  const dayRows = all(
    `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count FROM analyses
     WHERE user_id = ? AND created_at >= ? GROUP BY day`,
    [user.id, since.toISOString()]
  );
  const dayMap = new Map(dayRows.map((row) => [row.day, row.count]));
  const last7Days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    last7Days.push({ day: date, count: dayMap.get(date) || 0 });
  }

  const recent = all(
    'SELECT * FROM analyses WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 5',
    [user.id]
  ).map(mapAnalysis);

  const request = get(
    'SELECT id, plan, status, created_at FROM upgrade_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
    [user.id]
  );

  res.json({
    user,
    usage: usageFor(user),
    stats: {
      total: totals.total,
      byRisk,
      last7Days,
      recent,
      topCategories: categoryRows.map((row) => ({ category: row.category, count: row.count }))
    },
    upgradeRequest: request
      ? { id: request.id, plan: request.plan, status: request.status, createdAt: request.created_at }
      : null
  });
});

app.post('/api/billing/upgrade-request', requireAuth, (req, res) => {
  const data = validate(upgradeSchema, req.body, res);
  if (!data) return;

  if (req.user.plan === 'premium') {
    return res.json({ message: 'Your account already has Premium features enabled.', status: 'active' });
  }

  const existing = get(
    'SELECT id, plan, status, created_at FROM upgrade_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
    [req.user.id]
  );
  if (existing) {
    return res.json({
      status: existing.status,
      request: {
        id: existing.id,
        plan: existing.plan,
        status: existing.status,
        createdAt: existing.created_at
      },
      message:
        'Your Premium upgrade request is already saved. Online payment is not connected on this deployment yet, so our team will contact you by email to activate Premium.'
    });
  }

  const createdAt = new Date().toISOString();
  const { lastInsertRowid } = run(
    'INSERT INTO upgrade_requests (user_id, email, plan, note, status, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [req.user.id, req.user.email, data.plan, data.note, 'pending', createdAt]
  );

  res.status(201).json({
    status: 'pending',
    request: { id: lastInsertRowid, plan: data.plan, status: 'pending', createdAt },
    message:
      'Your Premium upgrade request is saved. Online card payment is not connected on this deployment yet, so our team will contact you by email to activate Premium.'
  });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

/* ------------------------------ Static client ----------------------------- */

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res
      .status(200)
      .type('text/plain')
      .send('SCAM SHIELD AI API is running. Build the client with "npm run build".');
  });
}

app.use((err, _req, res, _next) => {
  console.error('[error]', err?.message || err);
  if (res.headersSent) return;
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`SCAM SHIELD AI listening on http://0.0.0.0:${PORT}`);
});

process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('SIGINT', () => server.close(() => process.exit(0)));

export default app;
