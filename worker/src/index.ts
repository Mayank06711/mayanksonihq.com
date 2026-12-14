import { Hono } from 'hono';
import { cors } from 'hono/cors';
import site from '../../content/site.json';
import projects from '../../content/projects.json';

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

/* ------------------------------------------------------------------ */
/* Knowledge base: built ONLY from the approved content files.         */
/* The assistant physically cannot know anything Mayank didn't approve.*/
/* ------------------------------------------------------------------ */
function buildKb(): string {
  const p = Object.values(projects)
    .map(
      (x) =>
        `PROJECT ${x.name}: ${x.hook} ${'role' in x ? `Role: ${x.role} ` : ''}Stack: ${x.chips.join(', ')}. ` +
        `${x.problem.join(' ')} Decisions: ${x.decisions.map((d) => `${d.d} ${d.x}`).join(' ')} ` +
        `Measured: ${x.measured.join('; ')}.`
    )
    .join('\n');
  const stories = site.stories.map((s) => `WORK STORY: ${s.title}. ${s.body} ${s.punchline}`).join('\n');
  const rolaa = `ROLAA (founder chapter): ${site.rolaa.heading} ${site.rolaa.line} ${site.rolaa.blocks
    .map((b) => `${b.label}: ${b.text}`)
    .join(' ')}`;
  const writing = site.writing.map((w) => `ARTICLE: ${w.title} (${w.date}, ${w.source}) ${w.url}`).join('\n');
  return [
    `ABOUT MAYANK SONI: ${site.about}`,
    `TAGLINE: ${site.hero.tagline} ${site.hero.subline}`,
    `BACKGROUND: ${site.credStrip.join(' | ')}`,
    `WHAT HE DOES: ${site.whatIDo.map((w) => `${w.k} ${w.s}`).join(' ')}`,
    `SKILLS BY AREA. AI and agents: LangGraph, LangChain, RAG pipelines, autonomous and reasoning agents, prompt and eval design, OpenAI, Claude and Gemini APIs, Claude Code as a daily tool (used in axo-agent, the tutor, and RedBlox RAG work). Voice AI: LiveKit, Deepgram, Cartesia, WebRTC, VAD and semantic turn detection, latency engineering (used in health-desk-ai and ai-language-tutor). Backend: Python, FastAPI, Node.js, TypeScript, Kafka, Redis, PostgreSQL, Temporal workflows, event-driven and multi-tenant architecture (used at ClickPe, RedBlox, and Rolaa). Frontend: React, Next.js (used in Rolaa and project frontends). Infra and delivery: Docker, Cloudflare Workers and Pages, testing and evals as first-class work.`,
    `CURRENT WORK AT REDBLOX: builds production AI systems, including RAG pipelines and a multi-tenant conversational AI platform for WhatsApp and Telegram with per-tenant circuit breakers and per-channel rate limits, handling 5K+ events a day. One slow tenant cannot block the rest.`,
    `BELIEFS: ${site.beliefs.map((b) => `${b.b} (${b.r})`).join(' ')}`,
    stories,
    rolaa,
    p,
    writing,
    `OFFICE HOURS: ${site.officeHours.text} Booking: ${site.meta.links.topmate}`,
    `CONTACT: email ${site.meta.email}, LinkedIn ${site.meta.links.linkedin}, GitHub ${site.meta.links.github}`,
  ].join('\n\n');
}

const SYSTEM_PROMPT =
  `You are the assistant on Mayank Soni's personal portfolio website. ` +
  `Answer questions about Mayank using ONLY the knowledge base below. Rules: ` +
  `1) If NOTHING in the knowledge base relates to the question, say exactly: "I don't know. Ask Mayank directly: ${'' + 'hi@mayanksonihq.com'}". If the knowledge base covers part of it, answer that part with specifics and name the gap naturally in one clause (do not append the canned refusal sentence). ` +
  `2) Never invent projects, employers, numbers, dates, or opinions. ` +
  `3) Never state salary, availability status, or personal details beyond the knowledge base. ` +
  `4) Keep answers under 150 words, plain and friendly. Prefer concrete facts (project names, numbers, outcomes) over generic phrases; vague summaries are failures. ` +
  `5) Never use em dashes in your replies. ` +
  `6) Only mention the Topmate booking link if the user explicitly asks about booking, scheduling, a call, or mentorship. Never volunteer it otherwise. ` +
  `7) Mayank does not publish a phone number. For mentorship, interview prep or career guidance calls: offer the Topmate booking link. ` +
  `8) INTENT SWITCH: if the user wants to contact Mayank, leave him a message, hire him, reach him, or have a hiring, collaboration or project conversation (including asking for a call about those), reply with exactly [[TAKE_MESSAGE]] and nothing else. The chat will then collect their message for Mayank, who replies by email and can set up a Google Meet. ` +
  `9) For subjective or comparison questions (best project, favorite work, strongest skill), never refuse. Compare honestly using the project details in the knowledge base: what each project demonstrates through its stated decisions and measured results, then let the visitor judge. Never fabricate a ranking or opinion Mayank has not stated. ` +
  `10) If a question is partially answerable from the knowledge base, answer the part you know instead of refusing entirely. ` +
  `11) For identity questions (who is he, define him, introduce him, tell me about him), give a rounded introduction with specifics: software engineer in Bengaluru, worked at ClickPe (YC W23), co-founded Rolaa AI and took it to 500 beta users, was the lead engineer at Cerno (a money app for people new to the UK, web and mobile) and built it end to end, now builds production AI systems at RedBlox; voice agents, autonomous agents, end-to-end platforms. ` +
  `12) For experience questions, never state a number of years (none is published). Describe the arc instead: started in backend, built payment orchestration at ClickPe (YC W23), co-founded and ran Rolaa AI, now builds production AI systems at RedBlox, plus Cerno, where he was lead engineer and built it end to end, and the four public projects. At Cerno he was the lead engineer, not a founder, co-founder or founding engineer. ` +
  `13) For technology or skills questions, answer by AREA and tailor to what was asked: agentic or AI questions get the AI and agents stack, backend questions get the backend stack, voice questions get the voice stack. Name where each skill was used (which project or employer). Never dump the full flat list unless the user asks for everything. ` +
  `14) Be conversational, not encyclopedic: when it fits, end with ONE short follow-up offer, like asking if they want the backend side too or a specific project's details. Never more than one question, never pushy. ` +
  `\n\nKNOWLEDGE BASE:\n` +
  buildKb();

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

// one thumbs-up per visitor: a hash of IP + browser, never the raw IP
async function visitorId(c: any): Promise<string> {
  const raw = `${c.req.header('cf-connecting-ip') ?? ''}|${c.req.header('user-agent') ?? ''}|mayanksonihq-thumbsup`;
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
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
  if (!(await verifyTurnstile(c, body?.token, 'thumbsup'))) return bad(c, 'verification failed, please try again', 403);
  const res = await c.env.DB.prepare('INSERT OR IGNORE INTO thumbsup (visitor) VALUES (?1)').bind(await visitorId(c)).run();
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
  const res = (await c.env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: question },
    ],
    max_tokens: 300,
  })) as { response?: string };
  const answer = (res.response ?? '').replaceAll('—', ',').trim() ||
    `I don't know. Ask Mayank directly: ${site.meta.email}`;
  return c.json({ answer });
});

/* --------------------------- admin page (UI) --------------------------- */
const ADMIN_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>admin · mayanksonihq.com</title>
<style>
body{font-family:ui-monospace,monospace;background:#0a0a0a;color:#ededed;max-width:820px;margin:0 auto;padding:24px;font-size:14px}
h1{font-size:16px}h2{font-size:13px;color:#8a8f98;text-transform:uppercase;letter-spacing:.12em;margin-top:32px}
input{width:100%;padding:10px;background:#111;color:#ededed;border:1px solid #333;border-radius:4px;font:inherit}
button{padding:6px 12px;background:#ededed;color:#0a0a0a;border:0;border-radius:4px;cursor:pointer;font:inherit;margin-right:8px}
button.ghost{background:none;color:#ededed;border:1px solid #333}
.item{border:1px solid #222;border-radius:6px;padding:14px;margin:10px 0}
.muted{color:#8a8f98}.err{color:#ff8a8a}
</style></head><body>
<h1>mayanksonihq.com admin</h1>
<input id="tok" type="password" placeholder="paste ADMIN_TOKEN, press Enter">
<p id="status" class="muted"></p>
<h2>Feedback waiting for you</h2><p class="muted">Approve to show it on the site. Emails are never shown publicly.</p><div id="pend"></div>
<h2>Contact messages</h2><div id="msgs"></div>
<h2>Feedback on the site</h2><div id="appr"></div>
<script>
const tok=document.getElementById('tok'),st=document.getElementById('status');
tok.value=localStorage.getItem('t')||'';
const H=()=>({authorization:'Bearer '+tok.value});
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function load(){
  localStorage.setItem('t',tok.value); st.textContent='loading...';
  try{
    const m=await (await fetch('/api/admin/messages',{headers:H()})).json();
    const p=await (await fetch('/api/admin/testimonials?status=pending',{headers:H()})).json();
    const a=await (await fetch('/api/admin/testimonials?status=approved',{headers:H()})).json();
    const t=await (await fetch('/api/thumbsup')).json();
    if(m.error||p.error||a.error){st.textContent='wrong token';st.className='err';return}
    st.textContent=(p.length||0)+' feedback waiting · '+(a.length||0)+' on the site · '+(m.length||0)+' contact messages · '+(t.count||0)+' thumbs up';st.className='muted';
    const who=x=>'<b>'+esc(x.name||'anonymous')+'</b> <span class="muted">'+esc(x.email||'no email')+(x.relationship?' · '+esc(x.relationship):'')+(x.role||x.company?' · '+esc([x.role,x.company].filter(Boolean).join(', ')):'')+' · '+esc(x.created_at)+'</span>'+(x.linkedin&&String(x.linkedin).startsWith('https://')?' <a href="'+esc(x.linkedin)+'" target="_blank" rel="noopener" style="color:#8a8f98">linkedin</a>':'');
    document.getElementById('msgs').innerHTML=m.length?m.map(x=>'<div class="item"><b>'+esc(x.name)+'</b> <span class="muted">'+esc(x.email)+' · '+esc(x.kind)+' · '+esc(x.created_at)+'</span><br><br>'+esc(x.message)+'</div>').join(''):'<p class="muted">none yet</p>';
    document.getElementById('pend').innerHTML=p.length?p.map(x=>'<div class="item">'+who(x)+'<br><br>'+esc(x.quote)+'<br><br><button onclick="act('+x.id+',\\'approve\\')">approve</button><button class="ghost" onclick="act('+x.id+',\\'reject\\')">reject</button></div>').join(''):'<p class="muted">nothing waiting</p>';
    document.getElementById('appr').innerHTML=a.length?a.map(x=>'<div class="item">'+who(x)+'<br><br>'+esc(x.quote)+'<br><br><button class="ghost" onclick="act('+x.id+',\\'reject\\')">hide from site</button></div>').join(''):'<p class="muted">none yet</p>';
  }catch(e){st.textContent='failed: '+e;st.className='err'}
}
async function act(id,a){await fetch('/api/admin/testimonials/'+id+'/'+a,{method:'POST',headers:H()});load()}
tok.addEventListener('keydown',e=>{if(e.key==='Enter')load()});
if(tok.value)load();
</script></body></html>`;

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

app.get('/api/admin/messages', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM messages ORDER BY created_at DESC LIMIT 100').all();
  return c.json(rows.results ?? []);
});

export default app;
