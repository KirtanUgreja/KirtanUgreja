// Three hero designs in the deck's language. Pick one with "heroStyle" in data/profile.json.
//   story  - headline on the left, a looping "meeting -> prototype" scene on the right
//   orange - the deck's loud orange slide: dark headline, dark waveform, three ruled columns
//   name   - the name set huge across the card, an orange rule, a full-width waveform strip
import { ORANGE, TINTS, THEMES, LOUD, esc, n2, sq, wrap, fitSize, lines, rng, tile, rule, measure } from './svg.mjs';
import { voice } from './cards.mjs';

const W = 900, X = 52, R = W - 52;
const avatar = (x, y, p, fill, ink) =>
  `<circle cx="${x + 22}" cy="${y}" r="22" fill="${fill}"/><text class="h" x="${x + 22}" y="${y + 6}" text-anchor="middle" font-size="16" fill="${ink}">${esc(p.initials)}</text>`;
const status = (x, y, text, ink, dot = ORANGE) =>
  `<circle cx="${x + 6}" cy="${y - 5}" r="5" fill="${dot}"/><circle class="pulse" cx="${x + 6}" cy="${y - 5}" r="5" fill="${dot}"/>` +
  `<text class="s" x="${x + 22}" y="${y}" font-size="15" fill="${ink}">${esc(text)}</text>`;

// ---------------- story ----------------
function story(p, th, still) {
  const t = THEMES[th];
  const lw = 400;
  const size = fitSize(p.story.headline, 52, lw);
  const lh = Math.round(size * 1.1), y0 = 182;
  const head = p.story.headline.map((l, i) =>
    `<text class="h rise" style="animation-delay:${120 + i * 130}ms" x="${X}" y="${y0 + i * lh}" font-size="${size}" letter-spacing="${-size * 0.03}" fill="${t.ink}">${esc(l)}</text>`).join('');
  const introY = y0 + (p.story.headline.length - 1) * lh + 50;
  const intro = wrap(p.intro, 17, lw, 3);
  const statusY = introY + (intro.length - 1) * 26 + 56;
  const h = Math.max(statusY + 52, 500);

  // the scene: what someone says -> what gets built, on a loop
  const sx = 488, sy = 52, sw = R - sx, sh = h - 104;
  const d = i => `animation-delay:${(0.3 + i * 0.55).toFixed(2)}s`;
  const bubbleW = 228;
  const quote = p.story.quote;
  const qs = wrap(quote, 15, bubbleW - 36, 2, 600);
  const bh = 26 + qs.length * 21;
  const ax = sx + 24, ay = sy + 32 + bh + 46;            // app mock origin
  const aw = sw - 48, ah = sh - (ay - sy) - 78;
  const scene =
    `<path d="${sq(sx, sy, sw, sh, 20)}" fill="${t.card}" stroke="${t.rule}"/>` +
    // live indicator
    `<g class="fade"><circle cx="${sx + 30}" cy="${sy + 28}" r="5" fill="${ORANGE}"/><circle class="pulse" cx="${sx + 30}" cy="${sy + 28}" r="5" fill="${ORANGE}"/>` +
    `<text class="s" x="${sx + 44}" y="${sy + 33}" font-size="13" fill="${t.muted}">${esc(p.story.liveLabel)}</text></g>` +
    // speech bubble
    `<g class="scene" style="${d(0)}"><path d="${sq(sx + 24, sy + 52, bubbleW, bh, 14)}" fill="${ORANGE}"/>` +
    `<path d="M${sx + 44},${sy + 52 + bh - 1}l0,14l16,-14z" fill="${ORANGE}"/>` +
    lines(qs, sx + 42, sy + 52 + 31, 21, `class="s" font-size="15" fill="#1C1612"`) + `</g>` +
    // small waveform answering the bubble
    `<g class="scene" style="${d(1)}">` + voice({ x0: sx + 24 + bubbleW + 24, cy: sy + 52 + bh / 2, step: 10, bw: 5, heights: [14, 26, 38, 30, 20, 12], color: t.muted, seed: 'story', slant: 0.2, delay: 0 }) + `</g>` +
    // the app being built
    `<g class="scene" style="${d(2)}"><path d="${sq(ax, ay, aw, ah, 12)}" fill="${t.panel}"/></g>` +
    `<g class="scene" style="${d(3)}"><path d="${sq(ax + 12, ay + 12, 52, ah - 24, 8)}" fill="${t.panelInk}"/></g>` +
    [ORANGE, TINTS[2], TINTS[2]].map((c, i) => `<g class="scene" style="${d(4 + i * 0.5)}"><path d="${sq(ax + 76 + i * ((aw - 88) / 3), ay + 12, (aw - 88) / 3 - 10, 40, 8)}" fill="${c}"/></g>`).join('') +
    [0, 1, 2].map(i => `<g class="scene" style="${d(6 + i * 0.6)}"><rect x="${ax + 76}" y="${ay + 66 + i * 18}" width="${[aw - 88, aw - 88, (aw - 88) * 0.6][i]}" height="8" rx="4" fill="${t.panelInk}"/></g>`).join('') +
    // result pill
    `<g class="scene" style="${d(8.4)}"><path d="${sq(sx + 24, sy + sh - 56, measure(p.story.result, 14, 600) + 46, 32, 16)}" fill="${t.peach}"/>` +
    `<path d="M${sx + 40},${sy + sh - 40}l4,4l8,-8" fill="none" stroke="${ORANGE}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<text class="s" x="${sx + 60}" y="${sy + sh - 35}" font-size="14" fill="${t.ink}">${esc(p.story.result)}</text></g>`;

  const body =
    `<g class="fade">${avatar(X, 80, p, ORANGE, '#1C1612')}<text class="s" x="${X + 58}" y="87" font-size="21" fill="${t.ink}">${esc(p.name)}</text></g>` +
    head + `<g class="rise" style="animation-delay:600ms">${lines(intro, X, introY, 26, `class="r" font-size="17" fill="${t.body}"`)}</g>` +
    `<g class="fade" style="animation-delay:900ms">${status(X, statusY, p.status, t.ink)}</g>` + scene;
  return tile({ w: W, h, title: `${p.name}, ${p.role}`, body, bg: t.bg, stroke: t.rule, radius: 26, still });
}

// ---------------- orange ----------------
function orange(p, _th, still) {
  const t = LOUD;
  const size = fitSize(p.headline, 64, 560);
  const lh = Math.round(size * 1.06), y0 = 196;
  const head = p.headline.map((l, i) =>
    `<text class="h rise" style="animation-delay:${120 + i * 130}ms" x="${X}" y="${y0 + i * lh}" font-size="${size}" letter-spacing="${-size * 0.03}" fill="${t.ink}">${esc(l)}</text>`).join('');
  const ry = y0 + (p.headline.length - 1) * lh + 76;
  const gap = 32, colW = (R - X - gap * 2) / 3;
  const cols = p.facts.slice(0, 3).map((f, i) => {
    const x = X + i * (colW + gap);
    return rule(x, ry, colW, t.rule, 400 + i * 150, 3) +
      `<g class="rise" style="animation-delay:${550 + i * 150}ms"><text class="s" x="${x}" y="${ry + 38}" font-size="19" fill="${t.ink}">${esc(f.title)}</text>` +
      `<text class="r" x="${x}" y="${ry + 64}" font-size="15" fill="${t.body}">${esc(f.text)}</text></g>`;
  }).join('');
  const h = ry + 100;
  const body =
    `<g class="fade">${avatar(X, 80, p, t.ink, ORANGE)}<text class="s" x="${X + 58}" y="87" font-size="21" fill="${t.ink}">${esc(p.name)}</text></g>` +
    `<text class="s fade" x="${R}" y="87" text-anchor="end" font-size="15" fill="${t.ink}">github.com/${esc(p.login)}</text>` +
    head +
    voice({ x0: 664, cy: 214, step: 30, bw: 17, heights: [80, 150, 210, 170, 120, 70], color: t.ink, seed: 'orange', slant: 0.28 }) +
    cols;
  return tile({ w: W, h, title: `${p.name}, ${p.role}`, body, bg: t.bg, radius: 26, still });
}

// ---------------- name ----------------
function name(p, th, still) {
  const t = THEMES[th];
  const size = fitSize([p.name], 132, R - X);
  const ny = 120 + size * 0.74;
  const ruleY = ny + 50;
  const intro = wrap(p.intro, 18, 470, 3);
  const iy = ruleY + 56;
  const statusY = iy;
  const stripY = iy + (intro.length - 1) * 27 + 92;
  // full-width waveform strip
  const r = rng('strip');
  const n = 46, step = (R - X - 8) / n;
  const heights = Array.from({ length: n }, (_, i) => Math.round(18 + Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.11 + 1)) * 70 + r() * 14));
  const strip = voice({ x0: X + 10, cy: stripY, step, bw: 6, heights, color: ORANGE, seed: 'stripw', slant: 0.15, delay: 700 });
  const h = stripY + 70;
  const body =
    `<g class="fade">${avatar(X, 80, p, ORANGE, '#1C1612')}<text class="s" x="${X + 58}" y="87" font-size="17" fill="${t.ink}">${esc(p.role)}</text></g>` +
    `<text class="s fade" x="${R}" y="87" text-anchor="end" font-size="15" fill="${t.label}">${esc(p.facts[1]?.title || '')}</text>` +
    `<text class="h rise" style="animation-delay:150ms" x="${X - size * 0.04}" y="${n2(ny)}" font-size="${size}" letter-spacing="${-size * 0.035}" fill="${t.ink}">${esc(p.name)}</text>` +
    rule(X, ruleY, R - X, ORANGE, 350, 5) +
    `<g class="rise" style="animation-delay:600ms">${lines(intro, X, iy, 27, `class="r" font-size="18" fill="${t.body}"`)}</g>` +
    `<g class="fade" style="animation-delay:800ms"><g transform="translate(${R - measure(p.status, 15, 600) - 22 - X},0)">${status(X, statusY, p.status, t.ink)}</g></g>` +
    strip;
  return tile({ w: W, h, title: `${p.name}, ${p.role}`, body, bg: t.bg, stroke: t.rule, radius: 26, still });
}

export function hero(p, style = p.heroStyle || 'story', key = 'hero') {
  const loud = style === 'orange';
  return {
    key, width: 100, themed: !loud, href: `https://github.com/${p.login}`,
    alt: `${p.name}, ${p.role}. ${p.intro}`,
    draw: (th, still) => (style === 'orange' ? orange(p, th, still) : style === 'name' ? name(p, th, still) : story(p, th, still)),
  };
}
