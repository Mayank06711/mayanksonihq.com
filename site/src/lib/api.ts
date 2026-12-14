// Where the site's API (the Cloudflare Worker in /worker) lives.
// Defaults to the deployed Worker so a plain `npm run build` works with no env setup.
// Override at build time with PUBLIC_API_BASE, e.g. PUBLIC_API_BASE=http://localhost:8787
// for a local `wrangler dev`, or PUBLIC_API_BASE="" once the Worker is routed on the
// site's own domain (mayanksonihq.com/api/*).
export const API_BASE: string =
  import.meta.env.PUBLIC_API_BASE ?? 'https://mayanks-dev-api.rolaa-ai12345.workers.dev';

// Cloudflare Turnstile (bot check) site key. Public by design; the secret lives only
// in the Worker. For local dev use Cloudflare's test key 1x00000000000000000000AA.
export const TURNSTILE_SITEKEY: string =
  import.meta.env.PUBLIC_TURNSTILE_SITEKEY ?? '0x4AAAAAAGu0tDvVD8Q_vlkH';
