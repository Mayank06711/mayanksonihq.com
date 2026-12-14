// Liquid glass: bends whatever is behind a glass element at its edges, like thick glass,
// and turns small "drops" into lenses that magnify and flip what is behind them.
// It is the technique the React "liquid glass" libraries use (an SVG displacement filter
// inside backdrop-filter), without React. Only Chromium renders SVG filters inside
// backdrop-filter, so Safari and Firefox keep the frosted glass from global.css.
//
// Mark an element with data-liquid to opt in. data-liquid="top" only bends while the
// hero is on screen (the sticky menu), and data-blur sets the frost amount.

const NS = 'http://www.w3.org/2000/svg';
const CHANNELS = [
  '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',
  '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
  '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0',
];
let uid = 0;

export function liquidSupported(): boolean {
  const ua = navigator.userAgent;
  if (!/Chrome\//.test(ua) || /CriOS|EdgiOS/.test(ua)) return false;
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return false;
  if (window.innerWidth < 720) return false; // small screens: keep it light
  return (navigator.hardwareConcurrency || 8) >= 4;
}

/** A displacement map as a data URL. fn returns the red and green values (128 = no shift). */
function mapImage(w: number, h: number, fn: (x: number, y: number) => [number, number]): string {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g] = fn(x + 0.5, y + 0.5);
      const i = (y * w + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = 128;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

/** Rounded box: near the edge, sample from further inside, so the background curves like a lens. */
function edgeMap(w: number, h: number, radius: number, band: number): string {
  const hx = w / 2;
  const hy = h / 2;
  const r = Math.min(radius, hx, hy);
  return mapImage(w, h, (x, y) => {
    const px = x - hx;
    const py = y - hy;
    const qx = Math.abs(px) - (hx - r);
    const qy = Math.abs(py) - (hy - r);
    let sdf: number;
    let nx: number;
    let ny: number;
    if (qx > 0 && qy > 0) {
      const l = Math.hypot(qx, qy);
      sdf = l - r;
      nx = qx / l;
      ny = qy / l;
    } else if (qx > qy) {
      sdf = qx - r;
      nx = 1;
      ny = 0;
    } else {
      sdf = qy - r;
      nx = 0;
      ny = 1;
    }
    nx *= Math.sign(px) || 1;
    ny *= Math.sign(py) || 1;
    const s = Math.pow(Math.max(0, 1 - Math.max(-sdf, 0) / band), 2);
    return [128 - nx * s * 127, 128 - ny * s * 127];
  });
}

/** Drop: magnify and flip what is behind it, like a real water drop. */
function dropMap(w: number, h: number): string {
  return mapImage(w, h, (x, y) => {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - h / 2) / (h / 2);
    return Math.hypot(nx, ny) > 1 ? [128, 128] : [128 - nx * 127, 128 - ny * 127];
  });
}

function setFilter(el: HTMLElement, on: boolean) {
  const v = on && el.dataset.lgId ? `url(#${el.dataset.lgId})` : '';
  el.style.backdropFilter = v;
  el.style.setProperty('-webkit-backdrop-filter', v);
}

/** Builds (or rebuilds after a resize) the filter for one element. */
export function applyLiquid(el: HTMLElement) {
  const defs = document.getElementById('lg-defs');
  if (!defs) return;
  const w = Math.round(el.offsetWidth);
  const h = Math.round(el.offsetHeight);
  if (!w || !h || el.dataset.lgKey === `${w}x${h}`) return;
  el.dataset.lgKey = `${w}x${h}`;
  const id = el.dataset.lgId || (el.dataset.lgId = `lg${++uid}`);
  let f = document.getElementById(id);
  if (!f) {
    f = document.createElementNS(NS, 'filter');
    f.id = id;
    defs.appendChild(f);
  }
  const attrs: Record<string, string | number> = {
    x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB',
  };
  for (const [k, v] of Object.entries(attrs)) f.setAttribute(k, String(v));

  if (el.classList.contains('drop')) {
    f.innerHTML =
      `<feImage href="${dropMap(w, h)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>` +
      `<feDisplacementMap in="SourceGraphic" in2="m" scale="${w * 1.5}" xChannelSelector="R" yChannelSelector="G" result="d"/>` +
      `<feGaussianBlur in="d" stdDeviation=".35" edgeMode="duplicate" result="b"/>` +
      `<feColorMatrix in="b" type="saturate" values="1.7" result="s"/>` +
      `<feComponentTransfer in="s"><feFuncR type="linear" slope="1.08"/><feFuncG type="linear" slope="1.08"/><feFuncB type="linear" slope="1.08"/></feComponentTransfer>`;
  } else {
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20;
    const band = Math.min(h * 0.45, 26);
    const scale = Math.min(60, h * 0.9);
    const blur = Number(el.dataset.blur) || 2.5;
    // three slightly different strengths, one per colour channel: a faint rainbow at the edge
    const disp = (k: number, i: number) =>
      `<feDisplacementMap in="SourceGraphic" in2="m" scale="${(scale * k).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="d${i}"/>` +
      `<feColorMatrix in="d${i}" type="matrix" values="${CHANNELS[i]}" result="c${i}"/>`;
    f.innerHTML =
      `<feImage href="${edgeMap(w, h, radius, band)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>` +
      disp(1, 0) + disp(0.93, 1) + disp(0.86, 2) +
      `<feBlend in="c0" in2="c1" mode="screen" result="rg"/><feBlend in="rg" in2="c2" mode="screen" result="rgb"/>` +
      `<feGaussianBlur in="rgb" stdDeviation="${blur}" edgeMode="duplicate" result="b"/>` +
      `<feColorMatrix in="b" type="saturate" values="1.6"/>`;
  }
  setFilter(el, el.dataset.lgOff !== '1');
}

export function initLiquid() {
  if (!liquidSupported()) return;
  const els = [...document.querySelectorAll<HTMLElement>('[data-liquid]')];
  const ro = new ResizeObserver((entries) => entries.forEach((e) => applyLiquid(e.target as HTMLElement)));
  els.forEach((el) => ro.observe(el));

  // the sticky menu bends only over the hero; over plain panels it would cost repaints for nothing
  const topOnly = els.filter((el) => el.dataset.liquid === 'top');
  const hero = document.getElementById('hero');
  const toggle = (on: boolean) =>
    topOnly.forEach((el) => {
      el.dataset.lgOff = on ? '0' : '1';
      setFilter(el, on);
    });
  if (!hero) toggle(false);
  else new IntersectionObserver((es) => toggle(es[0].isIntersecting), { rootMargin: '-80px 0px 0px 0px' }).observe(hero);
}
