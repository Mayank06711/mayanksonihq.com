import { Hono } from 'hono';
import { cors } from 'hono/cors';
import site from '../../content/site.json';
import ADMIN_HTML from './admin.html';
import { askAssistant, cleanHistory } from './assistant';

type Bindings = {
  DB: D1Database;
  AI: Ai;
  ADMIN_TOKEN: string;
  TURNSTILE_SECRET: string;     // Worker secret, never in git
  TURNSTILE_HOSTNAMES: string;  // comma list; a leading "." allows any subdomain
};

const app = new Hono<{ Bindings: Bindings }>();

// the site runs on pages.dev until mayanks.dev is attached; allow only our origins
const ALLOWED = [/^https:\/\/([a-z0-9-]+\.)?mayanks-dev\.pages\.dev$/, /^https:\/\/(www\.)?mayanksonihq\.com$/, /^http:\/\/localhost(:\d+)?$/];
app.use(
  '/api/*',
  cors({
    origin: (origin) => (origin && ALLOWED.some((re) => re.test(origin)) ? origin : ''),
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['content-type', 'authorization'],
  })
);

/* ------------------------------- helpers ------------------------------- */
const bad = (c: any, msg: string, status = 400) => c.json({ error: msg }, status);

function clean(s: unknown, max: number): string | null {
  if (typeof s !== 'string') return null;
  const t = s.trim();
  if (!t || t.length > max) return null;
  return t;
}

// letters and digits only; spaces, punctuation and symbols don't count
function substantiveLength(s: string): number {
  return (s.match(/[\p{L}\p{N}]/gu) ?? []).length;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Cloudflare Turnstile siteverify. Fails closed on any error.
// Checks success, the expected action, and that the page that ran the
// challenge is one of ours. Cloudflare's testing secret (local dev only)
// returns no action, so the action check is skipped only for that.
async function verifyTurnstile(c: any, token: unknown, action: string): Promise<boolean> {
  const allowed = String(c.env.TURNSTILE_HOSTNAMES ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (typeof token !== 'string' || !token || token.length > 2048 || !allowed.length || !c.env.TURNSTILE_SECRET) {
    return false;
  }
  let r: { success?: boolean; action?: string; hostname?: string; metadata?: { result_with_testing_key?: boolean } };
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        secret: c.env.TURNSTILE_SECRET,
        response: token,
        remoteip: c.req.header('cf-connecting-ip') ?? '',
      }),
    });
    if (!res.ok) return false;
    r = await res.json();
  } catch {
    return false;
  }
  if (r.success !== true) return false;
  if (r.metadata?.result_with_testing_key !== true && r.action !== action) return false;
  const host = (r.hostname ?? '').toLowerCase();
  return allowed.some((h) => (h.startsWith('.') ? host.endsWith(h) : host === h));
}

async function sha256hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// One thumbs up per person: addresses that reach the same inbox count once.
// Drops "+tag" everywhere, and dots too for Gmail (j.ane.doe@gmail.com = janedoe@gmail.com).
function normalizeEmail(email: string): string {
  const [local, domain] = email.trim().toLowerCase().split('@');
  let user = local.split('+')[0];
  let host = domain;
  if (host === 'googlemail.com') host = 'gmail.com';
  if (host === 'gmail.com') user = user.replace(/\./g, '');
  return `${user}@${host}`;
}

async function thumbsCount(db: D1Database): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM thumbsup').first<{ n: number }>();
  return row?.n ?? 0;
}

/* ------------------------------- routes ------------------------------- */

app.post('/api/contact', async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body) return bad(c, 'invalid json');
  const name = clean(body.name, 120);
  const email = clean(body.email, 200);
  const message = clean(body.message, 4000);
  if (!name || !email || !message || !email.includes('@')) return bad(c, 'missing or invalid fields');
  if (substantiveLength(message) < 30) return bad(c, 'message too short: write at least 30 letters');
  await c.env.DB.prepare('INSERT INTO messages (kind, name, email, message) VALUES (?1, ?2, ?3, ?4)')
    .bind(clean(body.kind, 40) ?? 'contact', name, email, message)
    .run();
  return c.json({ ok: true });
});

// public feedback: name + email required (email is never shown), bot-checked,
// and nothing is published until approved in /admin
app.post('/api/testimonials', async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body) return bad(c, 'invalid json');
  const name = clean(body.name, 120);
  const email = clean(body.email, 200);
  const quote = clean(body.quote, 1200);
  if (!name) return bad(c, 'name is required');
  if (!email || !EMAIL_RE.test(email)) return bad(c, 'a valid email is required');
  if (!quote) return bad(c, 'feedback is required');
  if (substantiveLength(quote) < 20) return bad(c, 'feedback too short: write at least 20 letters');
  const linkedin = clean(body.linkedin, 300);
  if (linkedin && !/^https:\/\/([a-z0-9-]+\.)?linkedin\.com\//i.test(linkedin)) return bad(c, 'linkedin must be a linkedin.com link');
  if (!(await verifyTurnstile(c, body.token, 'feedback'))) return bad(c, 'verification failed, please try again', 403);
  await c.env.DB.prepare(
    'INSERT INTO testimonials (name, email, role, company, linkedin, relationship, quote) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)'
  )
    .bind(name, email, clean(body.role, 120), clean(body.company, 120), linkedin, clean(body.relationship, 120), quote)
    .run();
  return c.json({ ok: true, note: 'submitted for review, publishes only after approval' });
});

app.get('/api/thumbsup', async (c) => c.json({ count: await thumbsCount(c.env.DB) }));

app.post('/api/thumbsup', async (c) => {
  const body = await c.req.json().catch(() => null);
  const email = clean(body?.email, 200)?.toLowerCase();
  if (!email || !EMAIL_RE.test(email)) return bad(c, 'please add a valid email. it stays private');
  if (!(await verifyTurnstile(c, body?.token, 'thumbsup'))) return bad(c, 'verification failed, please try again', 403);
  const key = `email:${await sha256hex(normalizeEmail(email))}`;
  const res = await c.env.DB.prepare('INSERT OR IGNORE INTO thumbsup (visitor, email) VALUES (?1, ?2)').bind(key, email).run();
  return c.json({ ok: true, counted: (res.meta?.changes ?? 0) > 0, count: await thumbsCount(c.env.DB) });
});

app.get('/api/testimonials', async (c) => {
  const rows = await c.env.DB.prepare(
    'SELECT name, role, company, relationship, linkedin, quote FROM testimonials WHERE status = ?1 ORDER BY created_at DESC'
  )
    .bind('approved')
    .all();
  return c.json(rows.results ?? []);
});

app.post('/api/assistant', async (c) => {
  const body = await c.req.json().catch(() => null);
  const question = clean(body?.question, 500);
  if (!question) return bad(c, 'question is required');
  let reply = { answer: '', followups: [] as string[] };
  try {
    reply = await askAssistant(c.env.AI, question, cleanHistory(body?.history));
  } catch {}
  if (!reply.answer) {
    return c.json({ answer: `Sorry, I couldn't think that one through just now. Try again in a moment, or email Mayank: ${site.meta.email}`, followups: [] });
  }
  return c.json(reply);
});

/* --------------------------- admin page (UI) --------------------------- */
// The admin page lives in admin.html (bundled as text by Wrangler's default rules).

app.get('/admin', (c) => c.html(ADMIN_HTML));

/* ------------------------------- admin ------------------------------- */
app.use('/api/admin/*', async (c, next) => {
  const auth = c.req.header('authorization') ?? '';
  if (auth !== `Bearer ${c.env.ADMIN_TOKEN}`) return bad(c, 'unauthorized', 401);
  await next();
});

app.get('/api/admin/testimonials', async (c) => {
  const status = c.req.query('status') ?? 'pending';
  const rows = await c.env.DB.prepare('SELECT * FROM testimonials WHERE status = ?1 ORDER BY created_at DESC')
    .bind(status)
    .all();
  return c.json(rows.results ?? []);
});

app.post('/api/admin/testimonials/:id/:action', async (c) => {
  const id = Number(c.req.param('id'));
  const action = c.req.param('action');
  if (!Number.isInteger(id) || !['approve', 'reject'].includes(action)) return bad(c, 'invalid request');
  await c.env.DB.prepare('UPDATE testimonials SET status = ?1 WHERE id = ?2')
    .bind(action === 'approve' ? 'approved' : 'rejected', id)
    .run();
  return c.json({ ok: true });
});

app.get('/api/admin/thumbsup', async (c) => {
  const rows = await c.env.DB.prepare('SELECT id, email, created_at FROM thumbsup ORDER BY created_at DESC, id DESC LIMIT 500').all();
  return c.json(rows.results ?? []);
});

app.get('/api/admin/messages', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM messages ORDER BY created_at DESC LIMIT 100').all();
  return c.json(rows.results ?? []);
});

export default app;
