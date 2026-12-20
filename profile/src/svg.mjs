// Design tokens, SVG primitives, font embedding and motion shared by every tile.
// Visual language: warm black / cream surfaces, one orange accent, Figtree type,
// thick orange rules over big numbers, left-bar callouts, segmented orange bars.
import { readFile } from 'node:fs/promises';
import subsetFont from 'subset-font';
import { measure } from './measure.mjs';

export { measure };

// ---------- tokens ----------
export const ORANGE = '#FF5A1F';
export const TINTS = ['#FF5A1F', '#FF9B73', '#FFC7AE', '#FFE5D9'];
export const THEMES = {
  dark: {
    bg: '#15110E', card: '#231D19', ink: '#FFFFFF', body: '#D6CCC2', muted: '#9C9289', rule: '#3A322C',
    num: '#FF5A1F', label: '#FF6A33', panel: '#FAF8F6', panelInk: '#E3DBD2', peach: '#3B2318',
    heat: ['#2A231E', 'rgba(255,90,31,.32)', 'rgba(255,90,31,.55)', 'rgba(255,90,31,.8)', '#FF5A1F'],
  },
  light: {
    bg: '#F4EFE9', card: '#FBF9F7', ink: '#1C1612', body: '#4A4038', muted: '#7A6E64', rule: '#E2D9CF',
    num: '#C2410C', label: '#C2410C', panel: '#EFE8E0', panelInk: '#DCD2C7', peach: '#FFE4D6',
    heat: ['#E9E1D8', '#FFD3BF', '#FFA57F', '#FF7A45', '#E04812'],
  },
};
export const LOUD = { bg: ORANGE, ink: '#1C1612', body: '#2B1A11', rule: '#1C1612' };

export const PAD = 8; // transparent gutter around every tile -> even 16px gaps between tiles

// ---------- helpers ----------
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const fmt = n => n.toLocaleString('en-US');
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthYear = iso => { const d = new Date(iso); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
export const n2 = v => +(+v).toFixed(2);

/** Continuous-curvature rounded rectangle path. */
export function sq(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  const p = Math.min(r * 1.28, w / 2, h / 2), k = p * 0.42, R = x + w, B = y + h, n = n2;
  return `M${n(x + p)},${n(y)}H${n(R - p)}C${n(R - k)},${n(y)} ${n(R)},${n(y + k)} ${n(R)},${n(y + p)}` +
    `V${n(B - p)}C${n(R)},${n(B - k)} ${n(R - k)},${n(B)} ${n(R - p)},${n(B)}` +
    `H${n(x + p)}C${n(x + k)},${n(B)} ${n(x)},${n(B - k)} ${n(x)},${n(B - p)}` +
    `V${n(y + p)}C${n(x)},${n(y + k)} ${n(x + k)},${n(y)} ${n(x + p)},${n(y)}Z`;
}

/** Greedy word wrap using real font metrics. */
export function wrap(text, size, maxW, maxLines = 99, wght = 400) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const out = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (measure(t, size, wght) > maxW && cur) { out.push(cur); cur = w; } else cur = t;
  }
  if (cur) out.push(cur);
  if (out.length <= maxLines) return out;
  const kept = out.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (measure(last + '…', size, wght) > maxW && last.includes(' ')) last = last.replace(/\s*\S+$/, '');
  kept[maxLines - 1] = last.replace(/[,.;:]$/, '') + '…';
  return kept;
}
/** Truncate one line to a width. */
export function fit(text, size, maxW, wght = 400) {
  if (measure(text, size, wght) <= maxW) return text;
  let t = text;
  while (t.length > 1 && measure(t + '…', size, wght) > maxW) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
/** Largest font size (<= max) at which every line fits maxW. */
export function fitSize(linesArr, max, maxW, wght = 800) {
  let s = max;
  while (s > 12 && linesArr.some(l => measure(l, s, wght) > maxW)) s -= 1;
  return s;
}

/** Multi-line <text>. */
export function lines(arr, x, y, lh, attrs = '') {
  return `<text x="${x}" y="${y}" ${attrs}>${arr.map((l, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${esc(l)}</tspan>`).join('')}</text>`;
}

/** Seeded PRNG so decoration stays put between builds (no noisy diffs). */
export function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507), h = Math.imul(h ^ (h >>> 13), 3266489909), (h ^= h >>> 16) >>> 0) / 4294967296);
}

export function luminance(hex) {
  const [r, g, b] = hex.replace('#', '').match(/../g).map(v => {
    const c = parseInt(v, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// ---------- odometer number ----------
/**
 * Digits roll into place. The resting position is a transform attribute, so with motion
 * off (prefers-reduced-motion, or the --static preview) the number simply reads correctly.
 */
export function rollNumber(str, x, y, size, fill, { delay = 0, id }) {
  const lh = size * 1.15;
  let cx = x, out = '', i = 0;
  for (const ch of str) {
    const cw = measure(ch, size, 800);
    if (/[0-9]/.test(ch)) {
      const d = +ch;
      const col = Array.from({ length: 10 }, (_, k) => `<tspan x="${n2(cx + cw / 2)}" y="${n2(y + k * lh)}">${k}</tspan>`).join('');
      out += `<text class="h roll" transform="translate(0 ${n2(-d * lh)})" style="--y:${n2(-d * lh)}px;animation-delay:${delay + i * 80}ms" text-anchor="middle" font-size="${size}" fill="${fill}">${col}</text>`;
      i++;
    } else {
      out += `<text class="h fade" style="animation-delay:${delay}ms" x="${n2(cx + cw / 2)}" y="${y}" text-anchor="middle" font-size="${size}" fill="${fill}">${esc(ch)}</text>`;
    }
    cx += cw;
  }
  const clip = `<clipPath id="${id}"><rect x="${x - 6}" y="${n2(y - size * 0.86)}" width="${n2(cx - x + 12)}" height="${n2(size * 1.06)}"/></clipPath>`;
  return { svg: `${clip}<g clip-path="url(#${id})">${out}</g>`, width: cx - x };
}

// ---------- fonts ----------
const FONT_FILE = new URL('../assets/fonts/Figtree.ttf', import.meta.url);
const WEIGHTS = { r: 400, s: 600, h: 800 };
let fontBuf;
const cache = new Map();
async function face(wght, text) {
  const key = `${wght}|${text}`;
  if (!cache.has(key)) {
    fontBuf ??= await readFile(FONT_FILE);
    const woff2 = await subsetFont(fontBuf, text, { targetFormat: 'woff2', variationAxes: { wght } });
    cache.set(key, `@font-face{font-family:F;font-weight:${wght};src:url(data:font/woff2;base64,${woff2.toString('base64')}) format('woff2')}`);
  }
  return cache.get(key);
}
/** Embed only the glyphs this tile uses, only in the weights it uses. */
export async function fontCss(body) {
  const used = new Set([...body.matchAll(/class="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/)));
  const text = [...new Set(body.replace(/<title>.*?<\/title>/g, '').replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&') + '0123456789')].sort().join('');
  const out = [];
  for (const [cls, w] of Object.entries(WEIGHTS)) if (used.has(cls)) out.push(await face(w, text));
  return out.join('');
}

// ---------- motion (CSS only; nothing runs when the reader prefers reduced motion) ----------
const MOTION = `@media (prefers-reduced-motion:no-preference){
.roll{transform:translateY(var(--y));animation:roll 1.5s cubic-bezier(.2,.9,.1,1) both}
@keyframes roll{from{transform:translateY(0)}to{transform:translateY(var(--y))}}
.rise{animation:rise .8s cubic-bezier(.2,.8,.2,1) both}
@keyframes rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.fade{animation:fade .9s ease both}
@keyframes fade{from{opacity:0}to{opacity:1}}
.pop{transform-box:fill-box;transform-origin:center;animation:pop .55s cubic-bezier(.3,1.4,.5,1) both}
@keyframes pop{from{opacity:0;transform:scale(.5)}to{opacity:1;transform:none}}
.gx{transform-box:fill-box;transform-origin:0 50%;animation:gx 1s cubic-bezier(.65,0,.35,1) both}
@keyframes gx{from{transform:scaleX(0)}to{transform:none}}
.gy{transform-box:fill-box;transform-origin:50% 100%;animation:gy .9s cubic-bezier(.2,.8,.2,1) both}
@keyframes gy{from{transform:scaleY(0)}to{transform:none}}
.cell{transform-box:fill-box;transform-origin:center;animation:pop .45s ease both}
.wave{transform-box:fill-box;transform-origin:center;animation:wave 1.6s ease-in-out infinite alternate}
@keyframes wave{from{transform:scaleY(1)}to{transform:scaleY(var(--s,.35))}}
.blink{animation:blink 1.1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
.pulse{transform-box:fill-box;transform-origin:center;animation:pulse 2.2s ease-out infinite}
@keyframes pulse{from{opacity:.7;transform:scale(1)}to{opacity:0;transform:scale(3.2)}}
.scene{animation:scene 9s cubic-bezier(.2,.8,.2,1) infinite both}
@keyframes scene{0%{opacity:0;transform:translateY(10px)}7%,86%{opacity:1;transform:none}94%,100%{opacity:0;transform:none}}
.loop{animation:loop 7s ease-in-out infinite}
@keyframes loop{0%,8%{opacity:0;transform:translateY(5px)}16%,88%{opacity:1;transform:none}100%{opacity:0}}
}`;

/** Wrap a body into a standalone tile SVG (visible card inside an 8px transparent gutter). */
export async function tile({ w, h, title, body, bg, stroke, radius = 22, defs = '', still = false }) {
  const x = PAD, y = PAD, iw = w - PAD * 2, ih = h - PAD * 2;
  const shape = sq(x, y, iw, ih, radius);
  const fonts = await fontCss(body);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t">` +
    `<title id="t">${esc(title)}</title>` +
    `<style>${fonts}text{font-family:F,'Segoe UI',-apple-system,sans-serif;font-kerning:normal}.r{font-weight:400}.s{font-weight:600}.h{font-weight:800}${still ? '' : MOTION}</style>` +
    `<defs><clipPath id="card"><path d="${shape}"/></clipPath>${defs}</defs>` +
    `<path d="${shape}" fill="${bg}"/>` +
    `<g clip-path="url(#card)">${body}</g>` +
    (stroke ? `<path d="${shape}" fill="none" stroke="${stroke}"/>` : '') +
    `</svg>`;
}

// ---------- small glyphs as paths (no font needed) ----------
export const arrow = (x, y, s, color, sw = 2.2) =>
  `<path d="M${x},${y + s}L${x + s},${y}M${x + s * 0.28},${y}H${x + s}V${y + s * 0.72}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const star = (x, y, s, color) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * 0.45 : s;
    pts.push(`${n2(x + r * Math.cos(a))},${n2(y + r * Math.sin(a))}`);
  }
  return `<path d="M${pts.join('L')}Z" fill="${color}"/>`;
};
/** Thick rule like the deck's: draws in from the left. */
export const rule = (x, y, w, color, delay = 0, h = 4) =>
  `<rect class="gx" style="animation-delay:${delay}ms" x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
/** Left-bar callout: orange bar, bold heading, body line(s). Returns { svg, h }. */
export function callout(x, y, heading, text, t, maxW, delay = 0) {
  const body = wrap(text, 15, maxW - 24, 2);
  const h = 26 + body.length * 22;
  return {
    h,
    svg: `<g class="rise" style="animation-delay:${delay}ms"><rect x="${x}" y="${y}" width="4" height="${h}" fill="${ORANGE}"/>` +
      `<text class="s" x="${x + 24}" y="${y + 20}" font-size="18" fill="${t.ink}">${esc(heading)}</text>` +
      lines(body, x + 24, y + 44, 22, `class="r" font-size="15" fill="${t.body}"`) + `</g>`,
  };
}
