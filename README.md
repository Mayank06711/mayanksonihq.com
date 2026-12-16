# mayanksonihq.com

The personal site of Mayank Soni, software engineer. **Live at [mayanksonihq.com](https://mayanksonihq.com).**

It shows the work, answers questions about it through an AI assistant, and takes messages. It runs entirely on Cloudflare, with no server to look after.

<p>
  <img src="docs/readme/live-desktop.jpg" alt="The homepage on desktop: the hero with the animated search bar, name, buttons and photo" width="74%">
  <img src="docs/readme/live-phone.jpg" alt="The homepage hero on a phone" width="24%">
</p>

## What it does

- **Case studies** for each project, with the architecture, the decisions behind it and the numbers measured.
- **Ask my AI:** an assistant that answers from the site's own content. It suggests three follow-up questions after every answer and switches to taking a message when someone wants to get in touch.
- **Feedback and thumbs-up** from visitors, shown only after approval.
- **Four colour themes**, page transitions and liquid glass, all turned off for people who prefer reduced motion.
- **Readable by AI agents**, through `llms.txt` and `agents.json`.

## Architecture

```mermaid
flowchart LR
  V([Visitor]) --> P["Cloudflare Pages<br/>static Astro site"]
  P -- "fetch /api/*" --> W["Worker API<br/>Hono"]
  W --> D[("D1 (SQLite)<br/>messages · testimonials · thumbs-up")]
  W --> AI["Workers AI<br/>Llama 3.3 70B"]
  W --> T["Turnstile<br/>siteverify"]
  C[/"content/*.json"/] --> P
  C --> W
  G["git push to main"] --> GA["GitHub Actions"]
  GA --> P
  GA --> W
```

- **Static first.** Astro builds every page ahead of time, and Cloudflare Pages serves them from the edge. The whole site ships about 25 KB of JavaScript (9 KB gzipped).
- **One small API.** A [Hono](https://hono.dev) app on Cloudflare Workers handles the assistant, the contact form, feedback, thumbs-up and a small admin page. The bundle is 38 KB gzipped.
- **One source of truth.** `content/site.json` and `content/projects.json` build the pages and are bundled into the Worker as the assistant's knowledge. When the content changes, the AI changes with it.
- **Bots out, humans in.** Feedback and thumbs-up use Cloudflare Turnstile, verified on the server. Feedback waits in D1 until it is approved.
- **Deploys on push.** Every push to `main` that touches `site/`, `content/` or `worker/` builds the site and deploys the site and the Worker.

### How a question to the assistant flows

1. The browser sends the question and the last 8 turns of the chat to `POST /api/assistant`.
2. The Worker builds a system prompt from the content files: jobs, projects, architecture, stories and rules.
3. Workers AI answers. The last line of the reply holds three follow-up questions, which the Worker splits off and cleans up. If they are missing, it falls back to questions picked by topic.
4. The browser shows the answer and the follow-ups as buttons. If the visitor wants to get in touch, the chat collects a name, email and message and sends them to `POST /api/contact`.

### API

| Route | What it does |
|---|---|
| `POST /api/assistant` | Answers a question, returns `{ answer, followups }` |
| `POST /api/contact` | Saves a message for Mayank |
| `GET / POST /api/testimonials` | Lists approved feedback / submits new feedback (Turnstile-checked) |
| `GET / POST /api/thumbsup` | Counts / adds a thumbs-up (Turnstile-checked) |
| `GET /admin` and `/api/admin/*` | The moderation page; its API needs a bearer token |

### Repository layout

```
content/            site.json and projects.json: every word on the site, and the AI's knowledge
site/               the Astro site
  src/pages/        the homepage and /projects/[slug] case studies
  src/layouts/      the shared layout: nav, themes, the assistant, motion
  src/styles/       design tokens (global.css) and page styles
  src/lib/          liquid glass (liquid.ts) and the API base URL
  public/           llms.txt, agents.json, images and videos
worker/             the Hono API
  src/index.ts      routes
  src/assistant.ts  the assistant's prompt, knowledge and follow-up parsing
  migrations/       D1 schema
.github/workflows/  deploy.yml
```

### Run it locally

```sh
# API: needs worker/.dev.vars with Cloudflare's test Turnstile keys and a local ADMIN_TOKEN
cd worker && npm ci && npm run db:migrate:local && npx wrangler dev

# Site, pointed at the local API
cd site && npm ci && PUBLIC_API_BASE=http://localhost:8787 PUBLIC_TURNSTILE_SITEKEY=1x00000000000000000000AA npm run dev
```

## Design language

**Principles**

- Colour and glass live only in the hero. Below it, calm white panels carry the content, with the accent on small things: labels, icons and chips.
- One set of tokens, four themes. No purple anywhere.
- Motion should be felt, not noticed, and it all switches off for reduced motion.
- Every interactive element has a visible keyboard focus ring, and buttons are at least 46 px tall.

### Colour

All colours are CSS custom properties in [`site/src/styles/global.css`](site/src/styles/global.css). A theme only changes their values, set on `html[data-theme]` before the first paint and saved in `localStorage`.

![The four colour themes, Sunrise, Night, Water and Teal, with their accent, ink, body, muted, button, page and card colours](docs/readme/colours.png)

### Typography

![The type scale: display, H2, H3, lede, body, label and mono, with sizes and weights](docs/readme/typography.png)

| Role | Font | Size / weight | Notes |
|---|---|---|---|
| Display | Plus Jakarta Sans | 42 to 78 px fluid / 800 | line-height 1.02, tracking -0.02em |
| H2 | Plus Jakarta Sans | 28 to 38 px fluid / 800 | tracking -0.02em |
| H3 | Plus Jakarta Sans | 19 px / 700 | tracking -0.01em |
| Lede | Plus Jakarta Sans | 18 to 22 px fluid / 500 | line-height 1.45 |
| Body | Plus Jakarta Sans | 16 px / 400 | line-height 1.6, colour `--body` |
| Label | Plus Jakarta Sans | 12.5 px / 700 | uppercase, tracking 0.14em, colour `--accent-ink` |
| Mono | JetBrains Mono | 13 px / 400 | pipelines, code and measured numbers |

### Layout and shape

| Token | Value |
|---|---|
| Content width | `--maxw` 1240 px, gutter `clamp(14px, 3vw, 24px)` |
| Panel | radius 32 px, padding `clamp(26px, 4.4vw, 52px)`, 1 px `--line` border, soft shadow |
| Card | radius 22 px, padding 24 px, `--card` background |
| Buttons and chips | fully round (999 px) |
| Inputs | radius 14 px |
| Nav height | 66 px |

### Components and states

Every state below is rendered from the site's own CSS.

![Buttons, inputs, chips, tags and cards in their default, hover, keyboard focus and disabled states, Sunrise theme](docs/readme/components-sunrise.png)

![The same components in the Night theme](docs/readme/components-night.png)

| Component | Default | Hover | Keyboard focus | Disabled |
|---|---|---|---|---|
| Solid button | `--btn-bg` on `--btn-ink`, soft shadow | lifts 1 px, deeper shadow | 2 px `--accent` ring, 3 px offset | 60% opacity |
| Ghost button | translucent panel, `--line` border | border moves toward the accent | same ring | 60% opacity |
| Accent button | `--accent` on `--on-accent` | lifts 1 px | same ring | 60% opacity |
| Text input | `--line` border | | accent border and a 4 px accent glow at 18% | |
| Chip | accent at 10% behind `--accent-ink` text | chat chips darken to 22% and lift 1 px | same ring | |
| Card | `--card`, `--line` border | lifts 4 px, accent-tinted border, shadow | | |

### Glass and surfaces

![Glass pills on the hero background next to a panel and a card](docs/readme/glass.png)

The liquid glass uses an SVG displacement filter inside `backdrop-filter` in Chromium ([`site/src/lib/liquid.ts`](site/src/lib/liquid.ts), opt in with `data-liquid`). Safari and Firefox get frosted glass instead.

### Motion

| What | How |
|---|---|
| Buttons and inputs | 0.2 s ease |
| Cards | 0.25 s ease |
| Chat bubble and follow-ups | 0.35 to 0.45 s, a small spring on entry |
| Opening a case study | cross-document View Transitions; the project title flies into the page heading over 0.8 s |
| Greeting | the assistant's hand waves while its bubble is on screen |
| Reduced motion | every animation, transition and view transition is turned off |

## How the design was made

The design started in Figma, before any code.

**1. Components first.** An icon set and the two button styles, the solid one and the glass one.

![Figma draft: the icon set and the solid and glass button pair](docs/readme/figma-components.png)

**2. Three colour directions.** A: the teal and sky light around the photo. B: water blue, from the liquid search bar. C: Sunrise, warm orange light behind white glass with navy buttons.

![Figma draft: three colour options, A Photo light, B Water and C Sunrise, each with its palette](docs/readme/figma-colours.jpg)

**3. The same homepage in all three.** Seeing them side by side made the choice: **Sunrise became the default**. Water and Teal stayed on as themes, and a dark Night theme was added in code.

![Figma drafts: the homepage hero in teal, water and sunrise](docs/readme/figma-options.jpg)

**4. The opening animation, as a storyboard.** Water drops fall in, the address types itself and the page fades up. The live site opens the same way, with the address typing itself into the water search bar.

![Figma storyboard: four steps of the search bar opening animation](docs/readme/figma-search.jpg)

**5. Into code.** The chosen direction became the tokens in `global.css`, and the drafts became Astro components.
