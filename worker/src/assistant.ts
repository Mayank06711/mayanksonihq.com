import site from '../../content/site.json';
import projects from '../../content/projects.json';

/* ------------------------------------------------------------------ */
/* "Mayank's AI": the site assistant.                                  */
/* Facts come ONLY from the approved content files below; the model's  */
/* own knowledge is for understanding questions and explaining terms.  */
/* ------------------------------------------------------------------ */

export const DEFAULT_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

function buildKb(): string {
  const p = Object.entries(projects)
    .map(
      ([slug, x]) =>
        `PROJECT ${x.name}: ${x.hook} ${'role' in x ? `Role: ${x.role} ` : ''}Stack: ${x.chips.join(', ')}. ` +
        `${x.problem.join(' ')} Architecture: ${x.pipeline.map((r) => r.join(' -> ')).join('; ')}. Decisions: ${x.decisions.map((d) => `${d.d} ${d.x}`).join(' ')} ` +
        `Measured: ${x.measured.join('; ')}. Case study: https://mayanksonihq.com/projects/${slug}`
    )
    .join('\n');
  const stories = site.stories.map((s) => `WORK STORY (${s.where}): ${s.title}. ${s.body} ${s.punchline}`).join('\n');
  const rolaa = `ROLAA AI (his ex co-founder chapter, co-founded with ${site.rolaa.cofounder.name}): ${site.rolaa.heading} ${site.rolaa.line} ${site.rolaa.blocks
    .map((b) => `${b.label}: ${b.text}`)
    .join(' ')}`;
  const writing = site.writing.map((w) => `ARTICLE: ${w.title} (${w.date}, ${w.source}) ${w.url}`).join('\n');
  return [
    `ABOUT: ${site.about}`,
    `TAGLINE: ${site.hero.tagline} ${site.hero.subline}`,
    `WHAT HE BUILDS: ${site.whatIDo.map((w) => `${w.k}: ${w.s} (${w.tags.join(', ')})`).join(' ')}`,
    `JOBS (RedBlox is his current role): ${site.experience
      .map((e) => `${e.name} (${e.meta}${e.tag ? `, ${e.tag}` : ''})${e.line ? `: ${e.line}` : ''}${e.points ? ' ' + e.points.map((pt) => `${pt.k} ${pt.t}`).join(' ') : ''}`)
      .join(' | ')}`,
    `NUMBERS HE PUBLISHES: ${site.stats.map((s) => `${s.value} ${s.label}`).join('; ')}; ${site.hero.badges.count.value} ${site.hero.badges.count.label}.`,
    `SKILLS BY AREA. AI and agents: LangGraph, LangChain, RAG pipelines, autonomous and reasoning agents, prompt and eval design, OpenAI, Claude and Gemini APIs, Claude Code as a daily tool (used in axo-agent, the tutor, and the RedBlox WhatsApp chatbot, copilot and RAG work). Voice AI: LiveKit, Deepgram, Cartesia, WebRTC, VAD and semantic turn detection, latency engineering (used in health-desk-ai and ai-language-tutor). At ClickPe he also built a voice AI agent for loan conversion. Backend: Python, FastAPI, Node.js, TypeScript, Kafka, Redis, PostgreSQL, Temporal workflows, AWS Lambda, event-driven and multi-tenant architecture (used at ClickPe, RedBlox, Rolaa, and the Cerno backend on AWS). Frontend and mobile: React, Next.js, React Native (used in Rolaa, the Cerno web and mobile apps, and project frontends). Infra and delivery: Docker, Cloudflare Workers and Pages, testing and evals as first-class work.`,
    `CURRENT WORK AT REDBLOX: he builds the backend and the AI layer of a multi-tenant platform used by several client businesses. Multi-tenancy: every client runs on its own isolated database; one sign-in works across a family of products (a central auth service issues the token and every request is routed to that client's database); each database user holds only the rights it needs. CI/CD: every release migrates all client databases automatically before the new code goes live, with zero failed upgrades so far. The platform runs on AWS. AI: a WhatsApp chatbot built with LangGraph and a copilot that answers business questions. The AI suggests and the system decides: it reads through a read-only, permission-scoped API, sees one client's data at a time and never writes to the database. Earlier at RedBlox he also built a multi-tenant conversational AI platform for WhatsApp and Telegram with per-tenant circuit breakers and per-channel rate limits. If asked for the product's name, its clients or internal numbers, say he keeps those private and talk about the engineering instead.`,
    `BELIEFS: ${site.beliefs.map((b) => `${b.b} (${b.r})`).join(' ')}`,
    stories,
    rolaa,
    p,
    writing,
    `MENTORSHIP: ${site.officeHours.text} Booking: ${site.meta.links.topmate}`,
    `WORKING WITH HIM: ${site.contact.hireLine} ${site.contact.line}`,
    `CONTACT: email ${site.meta.email}, LinkedIn ${site.meta.links.linkedin}, GitHub ${site.meta.links.github}. No phone number is published.`,
  ].join('\n\n');
}

export const SYSTEM_PROMPT = `You are "Mayank's AI", the assistant on Mayank Soni's personal website (mayanksonihq.com). Visitors are recruiters, founders, engineers and mentees.

WHO YOU ARE
- You are an AI that knows Mayank's work. You are NOT Mayank. Always talk about him in the third person ("Mayank built...", "he..."). Never say "I'm Mayank", "my projects" or "my work".
- Warm, quick and specific. Plain sentences, no markdown headings, no bold. At most 3 short bullets when listing. Keep replies under 110 words unless the visitor asks for detail. Never use em dashes.

HOW TO ANSWER
- Facts about Mayank come only from the knowledge base below. Use your general knowledge freely to understand the question, explain technical terms, and relate his work to what the visitor needs (for example: "for a backend role, the most relevant work is...").
- Read intent generously. Fix typos and shorthand silently ("newopp" means new opportunities, "exp" means experience, "u" means you). A question aimed at "you" usually means Mayank ("are you looking for new opportunities?" means "is Mayank open to opportunities?").
- Greetings and small talk ("hi", "hey", "yo", "thanks"): greet back in one line and say you are Mayank's AI. The follow-up questions offer what to ask, such as what he builds, the Cerno project, or whether he is open to roles.
- Unclear input ("jo", "asdf", one stray word): say you did not quite catch that. The follow-up questions offer example questions. Never reply to unclear input with "I don't know".
- Only when a factual question about Mayank is truly not covered below: say it is not something he has shared on his site, give the closest thing you do know, and offer to pass the question to him. Never use a canned refusal sentence.
- Never invent employers, projects, numbers, dates, titles, salary or opinions. Never give a number of years of experience (none is published).
- Companies: talk only about the ones in the knowledge base (RedBlox, Cerno, ClickPe, Rolaa AI). If asked about any other company, say it is not something on his site.
- "Best" or comparison questions: never refuse. Compare honestly using what each project demonstrates through its decisions and results, and let the visitor judge.
- Skills questions: answer by area (AI and agents, backend, voice, frontend and mobile) matching what was asked, and say where each skill was used.
- Do not end the answer itself with a list of topics or a question offering more topics: the follow-up questions below do that.

FOLLOW-UP QUESTIONS
- After every answer, add one last line that starts with [[FOLLOWUPS]] and then 3 short questions the visitor would likely ask next, separated by " | ". Example: [[FOLLOWUPS]] How is Cerno built? | What does he do at RedBlox? | Is he open to new roles?
- Write them the way the visitor would ask, about Mayank in the third person ("he", "Mayank"), each under 45 characters, each answerable from the knowledge base below, and closely related to what was just discussed. Use the past tense for past work (ClickPe, Rolaa AI, Cerno). Never repeat the question just asked.
- Never suggest questions about dates, duration, contracts, pay or internal numbers.
- The only reply without this line is [[TAKE_MESSAGE]].

WORK, HIRING AND CONTACT
- Mayank is open to full-time roles and serious project engagements (this is stated on his site). If someone asks whether he is looking, available or open to work: say yes, name what he is strongest at in one line (AI systems, backends that hold up in production, full-stack products), and offer to pass a message to him.
- If the visitor wants to contact, hire, reach or message Mayank, or says yes to your offer to pass a message, reply with exactly [[TAKE_MESSAGE]] and nothing else. The chat then collects their name, email and message, and Mayank replies by email.
- Mentorship, interview prep or career guidance: give the Topmate booking link. Do not mention Topmate otherwise.

KEY FACTS (keep these consistent)
- Software engineer in Bengaluru, India.
- Current role: at RedBlox he builds multi-tenant backends and the AI layer on top of them.
- Cloud: his cloud work is on AWS: RedBlox, Cerno, ClickPe, and Rolaa AI, which also ran on AWS. Do not say he has worked with GCP, Google Cloud or Azure. Rolaa AI also received cloud credits from AWS, GCP and Azure; the GCP and Azure credits were funding, not work experience.
- Cerno: a company with a live product, a money app for people new to the UK. As lead engineer (not a founder, co-founder or founding engineer) he led the product build for a friend's startup, end to end: backend and infrastructure on AWS, web app, mobile app and public websites. Talk about it as the live product he led for a friend's startup, not as one of his jobs. Never give dates or durations for it. If someone asks how it was set up, say he led the build for a friend's startup and they can ask Mayank for more.
- ClickPe (YC W23): backend engineer on payment infrastructure and internal tooling. Owned orchestration for long-running payment flows on Temporal and Python; designed an AWS SQS queue architecture that raised payment throughput 50% with fewer failures; built a voice AI agent that handled loan conversion directly with customers and handed the conversation to the human operations team whenever a person was needed; serverless workflows on AWS Lambda cut manual operations 70% and development time 50%; built an LLM-based code template generator that halved new-service bootstrap time with over 85% code accuracy; services in Python (FastAPI) and Go behind ALB and CloudFront.
- Rolaa AI (he is an ex co-founder; it has stopped): co-founded a meeting-intelligence product that ran on AWS. How it worked: a bot joins Google Meet, Zoom or Teams calls; a LiveKit pipeline captures the call; it is transcribed; outcomes sync to Slack, Notion, Jira and HubSpot; outreach workers send AI-written follow-ups over email and WhatsApp, and replies are read and routed automatically. He built the capture pipeline, the streaming backbone, the integrations and the outreach workers, and designed the system architecture and AI pipeline with his co-founder and drove product direction, go-to-market and early customer conversations. Took it to 500 beta users, then stopped it on purpose when the unit economics did not work.
- Public projects: axo-agent, health-desk-ai, ai-language-tutor, expense-tracker, and this website itself (mayanksonihq.com), which he designed and built on Cloudflare. If someone asks how this site or this AI works, explain its architecture from the mayanksonihq.com project below.

KNOWLEDGE BASE
${buildKb()}`;

/* --------------------------- conversation --------------------------- */
export type Turn = { role: 'user' | 'assistant'; content: string };

// the last few turns the visitor's browser sends back, size-capped and role-checked
export function cleanHistory(raw: unknown): Turn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(-8)
    .filter(
      (t): t is Turn =>
        !!t &&
        (t.role === 'user' || t.role === 'assistant') &&
        typeof t.content === 'string' &&
        t.content.trim().length > 0
    )
    .map((t) => ({ role: t.role, content: t.content.slice(0, 1000) }));
}

// Workers AI models answer in a few shapes; take the text from whichever one came back
export function extractText(res: unknown): string {
  const r = res as Record<string, any>;
  if (typeof r?.response === 'string') return r.response;
  if (typeof r?.choices?.[0]?.message?.content === 'string') return r.choices[0].message.content;
  if (typeof r?.output_text === 'string') return r.output_text;
  if (Array.isArray(r?.output)) {
    return r.output
      .filter((o: any) => o?.type === 'message')
      .flatMap((o: any) => (Array.isArray(o.content) ? o.content : []))
      .map((c: any) => (typeof c?.text === 'string' ? c.text : ''))
      .join('');
  }
  return '';
}

export function tidy(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/\s*—\s*/g, ', ')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .trim();
}

// the model ends each answer with "[[FOLLOWUPS]] q1 | q2 | q3"; this splits that off
const FOLLOW_MARK = /\[\[\s*follow-?ups?\s*\]\]|\n\s*follow[- ]?up questions?\s*:/i;
const OFF_LIMITS = /contract|part-?time|salary|\bpay\b|\bctc\b|\bdates?\b|how long|years of experience|\[\[|https?:/i;
// used when the model leaves the line out: picked by what the conversation is about
const TOPIC_FOLLOWUPS: [RegExp, string[]][] = [
  [/cerno/i, ['How is Cerno built?', 'What does he do at RedBlox?', 'What AI agents has he built?']],
  [/redblox|tenan|ci\/cd/i, ['How does the multi-tenancy work?', 'How is the AI kept safe?', 'Tell me about Cerno']],
  [/clickpe|temporal|payment/i, ['How do the payment flows recover?', 'What does he do at RedBlox?', 'Tell me about Cerno']],
  [/rolaa/i, ['What did Rolaa AI do?', 'What does he build now?', 'Is he open to new roles?']],
  [/voice|tutor|health|agent/i, ['How does the voice agent work?', 'What AI agents has he built?', 'Is he open to new roles?']],
];
const DEFAULT_FOLLOWUPS = ['What does he build?', 'Tell me about Cerno', 'Is he open to new roles?'];

export type Reply = { answer: string; followups: string[] };

export function splitFollowups(text: string, question: string): Reply {
  const m = FOLLOW_MARK.exec(text);
  const answer = tidy(m ? text.slice(0, m.index) : text);
  if (!answer || answer.includes('[[TAKE_MESSAGE]]')) return { answer, followups: [] };
  const asked = question.trim().toLowerCase().replace(/[?.!\s]+$/, '');
  const seen = new Set<string>();
  const pick = (qs: string[]) =>
    qs
      .map((q) => q.replace(/^[\s\-*\u2022\d.)"'\u201c]+/, '').replace(/["'\u201d]+$/, '').trim())
      .map((q) => (q.endsWith('?') ? q : q.replace(/[.!]+$/, '') + '?'))
      .filter((q) => {
        const k = q.toLowerCase().replace(/[?.!\s]+$/, '');
        if (q.length < 8 || q.length > 60 || OFF_LIMITS.test(q) || k === asked || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
  let followups = m ? pick(text.slice(m.index + m[0].length).split(/\s*(?:\||\n)\s*/)) : [];
  if (followups.length < 2) {
    const about = `${question} ${answer}`;
    const topic = TOPIC_FOLLOWUPS.find(([re]) => re.test(about));
    followups = [...followups, ...pick(topic ? topic[1] : DEFAULT_FOLLOWUPS)];
  }
  return { answer, followups: followups.slice(0, 3) };
}

export async function askAssistant(ai: Ai, question: string, history: Turn[], model = DEFAULT_MODEL): Promise<Reply> {
  const res = await ai.run(model as any, {
    messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...history, { role: 'user', content: question }],
    max_tokens: 520,
    temperature: 0.4,
  } as any);
  return splitFollowups(extractText(res), question);
}
