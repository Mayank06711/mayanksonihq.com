import { TURNSTILE_SITEKEY } from './api';

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  execute: (el: HTMLElement) => void;
  reset: (id: string) => void;
};

let loading: Promise<Turnstile> | null = null;

/** Loads Cloudflare's Turnstile script once, in explicit-render mode. */
export function loadTurnstile(): Promise<Turnstile> {
  const w = window as Window & { turnstile?: Turnstile };
  if (w.turnstile) return Promise.resolve(w.turnstile);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = () => (w.turnstile ? resolve(w.turnstile) : reject(new Error('turnstile missing')));
      s.onerror = () => {
        loading = null;
        s.remove();
        reject(new Error('turnstile failed to load'));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/**
 * One widget per protected action, rendered into `slot`. Each call returns a fresh
 * single-use token. The widget stays invisible unless Cloudflare needs the visitor
 * to click; then it appears in `slot` and `onInteractive` runs (to tell the visitor).
 */
export function challenger(slot: HTMLElement, action: string, onInteractive?: () => void): () => Promise<string> {
  let id: string | undefined;
  let waiting: { resolve: (t: string) => void; reject: (e: Error) => void } | null = null;
  const settle = (ok: string | null, err?: string) => {
    const w = waiting;
    waiting = null;
    if (!w) return;
    if (ok) w.resolve(ok);
    else w.reject(new Error(err ?? 'challenge failed'));
  };
  return async () => {
    const ts = await loadTurnstile();
    settle(null, 'superseded');
    const token = new Promise<string>((resolve, reject) => (waiting = { resolve, reject }));
    if (id === undefined) {
      id = ts.render(slot, {
        sitekey: TURNSTILE_SITEKEY,
        action,
        execution: 'execute',
        appearance: 'interaction-only',
        theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
        callback: (t: string) => settle(t),
        'before-interactive-callback': () => onInteractive?.(),
        'error-callback': () => {
          settle(null, 'challenge failed');
          return true;
        },
        'timeout-callback': () => settle(null, 'challenge timed out'),
      });
    } else {
      ts.reset(id);
    }
    ts.execute(slot);
    return token;
  };
}
