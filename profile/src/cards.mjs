// Every tile on the profile. Each returns { key, href, alt, width, themed, draw(themeName, still) }.
// Themed tiles render -light and -dark variants (warm black vs cream); loud tiles are orange in both.
import * as si from 'simple-icons';
import {
  ORANGE, TINTS, THEMES, LOUD, esc, fmt, MONTHS, MONTHS_LONG, monthYear, n2, sq, wrap, fit, fitSize, lines,
  rng, rollNumber, tile, arrow, star, rule, callout, measure,
} from './svg.mjs';

const W = 900;
const X = 52;              // left margin inside every full-width tile
const R = W - 52;          // right margin
const icon = slug => si[`si${slug[0].toUpperCase()}${slug.slice(1)}`];
const glyph = (slug, x, y, s, color) => {
  const ic = icon(slug);
  return ic ? `<path transform="translate(${x},${y}) scale(${n2(s / 24)})" d="${ic.path}" fill="${color}"/>` : '';
};
const heading = (text, y, t, size = 36) =>
  `<text class="h rise" x="${X}" y="${y}" font-size="${size}" letter-spacing="${-size * 0.025}" fill="${t.ink}">${esc(text)}</text>`;
const sub = (text, y, t, delay = 120) =>
  `<text class="r rise" style="animation-delay:${delay}ms" x="${X}" y="${y}" font-size="17" fill="${t.muted}">${esc(text)}</text>`;

/** Slanted, parallel "voice" bars that keep moving, like someone talking. */
export function voice({ x0, cy, step, bw, heights, color, seed, slant = 0.25, delay = 300 }) {
  const r = rng(seed);
  return heights.map((bh, i) => {
    const xc = x0 + i * step, top = cy - bh / 2, bot = cy + bh / 2;
    const xt = xc + (bh / 2) * slant, xb = xc - (bh / 2) * slant;
    const d = `M${n2(xt - bw / 2)},${n2(top)}H${n2(xt + bw / 2)}L${n2(xb + bw / 2)},${n2(bot)}H${n2(xb - bw / 2)}Z`;
    const sc = (0.3 + r() * 0.45).toFixed(2), dl = (-r() * 1.6).toFixed(2), dur = (1.1 + r() * 0.9).toFixed(2);
    return `<g class="pop" style="animation-delay:${delay + i * 70}ms"><path class="wave" style="--s:${sc};animation-delay:${dl}s;animation-duration:${dur}s" d="${d}" fill="${color}" stroke="${color}" stroke-width="5" stroke-linejoin="round"/></g>`;
  }).join('');
}

export function streaks(s) {
  let longest = 0, run = 0;
  for (const [, n] of s.days) { run = n > 0 ? run + 1 : 0; longest = Math.max(longest, run); }
  const wk = [0, 0, 0, 0, 0, 0, 0];
  for (const [d, n] of s.days) wk[new Date(d).getUTCDay()] += n;
  const total = wk.reduce((a, b) => a + b, 0) || 1;
  const best = wk.indexOf(Math.max(...wk));
  return { longest, busiest: best, busiestShare: Math.round((wk[best] / total) * 100) };
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// =============== hero ===============
export function hero(p) {
  return {
    key: 'hero', width: 100, themed: true, href: `https://github.com/${p.login}`,
    alt: `${p.name}: ${p.headline.join(' ')} ${p.intro}`,
    draw: async (th, still) => {
      const t = THEMES[th];
      const size = fitSize(p.headline, 62, 520);
      const lh = Math.round(size * 1.1);
      const y0 = 196;
      const head = p.headline.map((l, i) =>
        `<text class="h rise" style="animation-delay:${150 + i * 140}ms" x="${X}" y="${y0 + i * lh}" font-size="${size}" letter-spacing="${-size * 0.03}" fill="${t.ink}">${esc(l)}</text>`).join('');
      const last = p.headline[p.headline.length - 1];
      const caretX = X + measure(last, size, 800, -size * 0.03) + 8;
      const caretY = y0 + (p.headline.length - 1) * lh;
      const caret = `<rect class="blink" x="${n2(caretX)}" y="${n2(caretY - size * 0.74)}" width="${n2(size * 0.09)}" height="${n2(size * 0.84)}" rx="2" fill="${ORANGE}"/>`;
      const introY = caretY + 52;
      const intro = wrap(p.intro, 18, 500, 3);

      const statusY = introY + (intro.length - 1) * 28 + 58;
      const h = statusY + 52;
      const bars = voice({ x0: 618, cy: 262, step: 32, bw: 20, heights: [90, 160, 230, 270, 210, 140, 80], color: ORANGE, seed: 'hero' });

      const body =
        `<g class="fade"><circle cx="${X + 22}" cy="78" r="22" fill="${ORANGE}"/>` +
        `<text class="h" x="${X + 22}" y="84" text-anchor="middle" font-size="16" fill="#1C1612">${esc(p.initials)}</text>` +
        `<text class="s" x="${X + 58}" y="85" font-size="21" fill="${t.ink}">${esc(p.name)}</text></g>` +
        `<text class="r fade" x="${R}" y="85" text-anchor="end" font-size="15" fill="${t.muted}">github.com/${esc(p.login)}</text>` +
        head + caret +
        `<g class="rise" style="animation-delay:650ms">${lines(intro, X, introY, 28, `class="r" font-size="18" fill="${t.body}"`)}</g>` +
        `<g class="fade" style="animation-delay:900ms"><circle cx="${X + 6}" cy="${statusY - 5}" r="5" fill="${ORANGE}"/><circle class="pulse" cx="${X + 6}" cy="${statusY - 5}" r="5" fill="${ORANGE}"/>` +
        `<text class="s" x="${X + 22}" y="${statusY}" font-size="15" fill="${t.ink}">${esc(p.status)}</text></g>` +
        bars;
      return tile({ w: W, h, title: `${p.name}, ${p.role}`, body, bg: t.bg, stroke: t.rule, radius: 26, still });
    },
  };
}

// =============== numbers (deck: big orange stats under thick rules) ===============
export function numbers(p, s) {
  const { longest } = streaks(s);
  const since = new Date(s.createdAt);
  const items = [
    [fmt(s.totals.all), 'contributions since I joined GitHub'],
    [fmt(s.totals.lastYear), 'contributions in the last 12 months'],
    [String(longest), 'days in my longest streak'],
    [fmt(s.repoCount), s.repoCount > s.publicRepos.length ? 'repositories, public and private' : 'public repositories'],
  ];
  return {
    key: 'numbers', width: 100, themed: true, href: `https://github.com/${p.login}`,
    alt: items.map(([n, l]) => `${n} ${l}`).join('; '),
    draw: async (th, still) => {
      const t = THEMES[th], h = 330;
      const gap = 28, colW = (R - X - gap * 3) / 4;
      const cols = items.map(([num, lab], i) => {
        const x = X + i * (colW + gap);
        const n = rollNumber(num, x, 240, 62, t.num, { id: `n${i}`, delay: 300 + i * 150 });
        return rule(x, 160, colW, ORANGE, 150 + i * 120) + n.svg +
          `<g class="rise" style="animation-delay:${500 + i * 150}ms">${lines(wrap(lab, 16, colW, 2), x, 274, 23, `class="r" font-size="16" fill="${t.body}"`)}</g>`;
      }).join('');
      const body = heading('My GitHub, in numbers', 86, t) +
        sub(`Since ${MONTHS_LONG[since.getUTCMonth()]} ${since.getUTCFullYear()}. A GitHub Action refreshes this every day.`, 120, t) + cols;
      return tile({ w: W, h, title: 'My GitHub, in numbers', body, bg: t.bg, stroke: t.rule, radius: 26, still });
    },
  };
}

// =============== heatmap ===============
export function heatmap(p, s) {
  const flat = s.calendar.flat();
  const best = flat.reduce((a, b) => (b[1] > a[1] ? b : a));
  const { busiest, busiestShare } = streaks(s);
  return {
    key: 'heatmap', width: 100, themed: true, href: `https://github.com/${p.login}`,
    alt: `${fmt(s.totals.lastYear)} contributions in the last 12 months. Busiest on ${DAYS[busiest]}s.`,
    draw: async (th, still) => {
      const t = THEMES[th];
      const cs = 12, g = 3, cols = s.calendar.length, gw = cols * (cs + g) - g;
      const x0 = (W - gw) / 2, y0 = 126;
      const nz = flat.map(d => d[1]).filter(Boolean).sort((a, b) => a - b);
      const q = f => nz[Math.floor(nz.length * f)] || 1;
      const st = [q(0.25), q(0.5), q(0.8)];
      const lvl = n => (n === 0 ? 0 : n <= st[0] ? 1 : n <= st[1] ? 2 : n <= st[2] ? 3 : 4);
      let cells = '';
      const months = [];
      s.calendar.forEach((week, ci) => {
        for (const [d, n] of week) {
          const ri = new Date(d).getUTCDay();
          cells += `<rect class="cell" style="animation-delay:${(ci + ri) * 12}ms" x="${n2(x0 + ci * (cs + g))}" y="${y0 + ri * (cs + g)}" width="${cs}" height="${cs}" rx="3" fill="${t.heat[lvl(n)]}"/>`;
        }
        const m = new Date(week[0][0]).getUTCMonth();
        if (!months.length || months[months.length - 1].m !== m) {
          if (months.length && ci - months[months.length - 1].ci < 3) months.pop();
          months.push({ m, ci });
        }
      });
      const mlab = months.filter(m => m.ci < cols - 2).map(m =>
        `<text class="r" x="${n2(x0 + m.ci * (cs + g))}" y="${y0 + 7 * (cs + g) + 20}" font-size="13" fill="${t.muted}">${MONTHS[m.m]}</text>`).join('');
      const bd = new Date(best[0]);
      const cy = y0 + 7 * (cs + g) + 56;
      const c1 = callout(X, cy, `Busiest on ${DAYS[busiest]}s`, `${busiestShare}% of everything I commit lands on a ${DAYS[busiest]}.`, t, 380, 900);
      const c2 = callout(X + 410, cy, 'Best day so far', `${MONTHS_LONG[bd.getUTCMonth()]} ${bd.getUTCDate()}, ${bd.getUTCFullYear()}, with ${best[1]} contributions.`, t, 380, 1000);
      const h = cy + Math.max(c1.h, c2.h) + 44;
      const legend = t.heat.map((c, i) => `<rect x="${R - 5 * 17 + i * 17 + 4}" y="72" width="13" height="13" rx="3" fill="${c}"/>`).join('');
      const body = heading('The last 12 months', 86, t) +
        `<text class="s rise" x="${R - 5 * 17 - 8}" y="84" text-anchor="end" font-size="16" fill="${t.label}">${fmt(s.totals.lastYear)} contributions</text>` + legend +
        cells + mlab + c1.svg + c2.svg;
      return tile({ w: W, h, title: 'Contribution heatmap, last 12 months', body, bg: t.bg, stroke: t.rule, radius: 26, still });
    },
  };
}

// =============== languages (deck: segmented orange allocation bar) ===============
export function languages(p, s) {
  const hide = new Set(['HTML', 'CSS', 'PLpgSQL', 'Dockerfile', 'Makefile', 'Procfile', 'Batchfile', 'SCSS']);
  const list = s.languages.filter(l => !hide.has(l.name));
  const sum = list.reduce((a, l) => a + l.size, 0) || 1;
  const segs = list.slice(0, 3).map(l => ({ name: l.name, pct: (l.size / sum) * 100 }));
  const rest = 100 - segs.reduce((a, l) => a + l.pct, 0);
  if (rest >= 0.5) segs.push({ name: 'Everything else', pct: rest });
  return {
    key: 'languages', width: 100, themed: true, href: `https://github.com/${p.login}?tab=repositories`,
    alt: `Languages: ${segs.map(l => `${l.name} ${Math.round(l.pct)}%`).join(', ')}`,
    draw: async (th, still) => {
      const t = THEMES[th], h = 300;
      const by = 150, bh = 46, gap = 6, bw = R - X - gap * (segs.length - 1);
      const small = segs.filter(l => l.pct < 6);
      let x = X, labX = X;
      const parts = segs.map((l, i) => {
        const sw = Math.max(10, (l.pct / 100) * bw);
        const pct = `${l.pct < 1 ? '<1' : Math.round(l.pct)}%`;
        const labelled = l.pct >= 6;
        const lw = Math.max(measure(pct, 26, 800), measure(l.name, 16, 400));
        let lx = Math.max(x, labX);
        let anchor = 'start';
        if (lx + lw > R) { lx = R; anchor = 'end'; }
        const out = `<rect class="gx" style="animation-delay:${200 + i * 220}ms" x="${n2(x)}" y="${by}" width="${n2(sw)}" height="${bh}" rx="7" fill="${TINTS[i % 4]}"/>` +
          (labelled ? `<g class="rise" style="animation-delay:${500 + i * 220}ms"><text class="h" x="${n2(lx)}" y="${by + bh + 42}" text-anchor="${anchor}" font-size="26" fill="${t.ink}">${pct}</text>` +
          `<text class="r" x="${n2(lx)}" y="${by + bh + 68}" text-anchor="${anchor}" font-size="16" fill="${t.body}">${esc(l.name)}</text></g>` : '');
        if (labelled) labX = lx + lw + 28;
        x += sw + gap;
        return out;
      }).join('');
      const body = heading('Where my code goes', 86, t) + sub(`Share of code across all my repositories, by size.${small.length ? ` ${small.map(l => `${l.name}: ${Math.max(1, Math.round(l.pct))}%`).join(', ')}.` : ''}`, 120, t) + parts;
      return tile({ w: W, h, title: 'Where my code goes', body, bg: t.bg, stroke: t.rule, radius: 26, still });
    },
  };
}

// =============== now (deck: three-phase roadmap) ===============
export function now(p) {
  return {
    key: 'now', width: 100, themed: true, href: p.feature?.href || `https://github.com/${p.login}`,
    alt: `What I'm doing now: ${p.now.map(n => `${n.label}: ${n.title}`).join('; ')}`,
    draw: async (th, still) => {
      const t = THEMES[th];
      const gap = 32, colW = (R - X - gap * 2) / 3;
      let maxY = 0;
      const cols = p.now.slice(0, 3).map((n, i) => {
        const x = X + i * (colW + gap);
        const title = wrap(n.title, 22, colW, 2, 600);
        let y = 198 + (title.length - 1) * 28 + 40;
        let bl = '';
        for (const b of n.bullets) {
          const ls = wrap(b, 16, colW - 18, 3);
          bl += `<circle cx="${x + 4}" cy="${y - 5}" r="2.6" fill="${t.body}"/>` + lines(ls, x + 18, y, 23, `class="r" font-size="16" fill="${t.body}"`);
          y += ls.length * 23 + 10;
        }
        maxY = Math.max(maxY, y);
        return rule(x, 128, colW, i === 0 ? ORANGE : t.rule, 100 + i * 150) +
          `<g class="rise" style="animation-delay:${250 + i * 150}ms"><text class="s" x="${x}" y="166" font-size="15" fill="${t.label}">${esc(n.label)}</text>` +
          lines(title, x, 198, 28, `class="s" font-size="22" fill="${t.ink}"`) + bl + `</g>`;
      }).join('');
      const h = maxY + 30;
      const body = heading("What I'm doing now", 86, t) + cols;
      return tile({ w: W, h, title: "What I'm doing now", body, bg: t.bg, stroke: t.rule, radius: 26, still });
    },
  };
}

// =============== feature: the startup (deck: loud orange slide) ===============
export function feature(p) {
  const f = p.feature;
  return {
    key: 'feature', width: 100, href: f.href,
    alt: `${f.role} at ${f.name}. ${f.headline} ${f.text}`,
    draw: async (_, still) => {
      const t = LOUD;
      const hl = wrap(f.headline, 50, 600, 3, 800);
      const size = fitSize(hl, 50, 600);
      const lh = Math.round(size * 1.08);
      const hy = 158;
      const textY = hy + (hl.length - 1) * lh + 46;
      const txt = wrap(f.text, 18, 620, 2);
      const ry = textY + (txt.length - 1) * 26 + 46;
      const gap = 32, colW = (R - X - gap * 2) / 3;
      let colH = 0;
      const cols = f.steps.slice(0, 3).map((st, i) => {
        const x = X + i * (colW + gap);
        const ls = wrap(st.text, 15, colW, 3);
        colH = Math.max(colH, 64 + ls.length * 22);
        return rule(x, ry, colW, t.rule, 500 + i * 150, 3) +
          `<g class="rise" style="animation-delay:${650 + i * 150}ms"><text class="s" x="${x}" y="${ry + 38}" font-size="19" fill="${t.ink}">${esc(st.title)}</text>` +
          lines(ls, x, ry + 64, 22, `class="r" font-size="15" fill="${t.body}"`) + `</g>`;
      }).join('');
      const h = ry + colH + 30;
      // a dark "listening" waveform beside the headline
      const wave = voice({ x0: 724, cy: hy + lh * (hl.length - 1) / 2 - size * 0.35, step: 22, bw: 11, heights: [50, 90, 130, 100, 70, 40], color: t.ink, seed: 'feature', slant: 0.3, delay: 500 });
      const body =
        `<text class="s fade" x="${X}" y="78" font-size="16" fill="${t.ink}">${esc(f.role)} · ${esc(f.name)}</text>` +
        `<text class="s fade" x="${R - 26}" y="78" text-anchor="end" font-size="16" fill="${t.ink}">${esc(f.url)}</text>` + arrow(R - 14, 66, 12, t.ink) +
        hl.map((l, i) => `<text class="h rise" style="animation-delay:${120 + i * 130}ms" x="${X}" y="${hy + i * lh}" font-size="${size}" letter-spacing="${-size * 0.03}" fill="${t.ink}">${esc(l)}</text>`).join('') +
        `<g class="rise" style="animation-delay:450ms">${lines(txt, X, textY, 26, `class="r" font-size="18" fill="${t.body}"`)}</g>` +
        wave + cols;
      return tile({ w: W, h, title: `${f.name}: ${f.headline}`, body, bg: t.bg, radius: 26, still });
    },
  };
}

// =============== section header ===============
export function section(key, title, subtitle, count, href) {
  return {
    key: `h-${key}`, width: 100, themed: true, href, alt: title,
    draw: async (th, still) => {
      const t = THEMES[th], h = 138;
      const body = heading(title, 74, t) + sub(subtitle, 108, t) +
        (count ? `<text class="h rise" x="${R}" y="74" text-anchor="end" font-size="36" fill="${t.num}">${esc(count)}</text>` : '');
      return tile({ w: W, h, title, body, bg: t.bg, stroke: t.rule, radius: 26, still });
    },
  };
}

// =============== project card (deck: card with a little UI illustration) ===============
const PEACH = TINTS[2];
function art(kind, px, py, pw, ph, t, seed) {
  const r = rng(seed);
  const ln = (x, y, w, c = t.panelInk, d = 0, hh = 8) => `<rect class="gx" style="animation-delay:${d}ms" x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${hh}" rx="${hh / 2}" fill="${c}"/>`;
  const box = (x, y, w, hh, c, d = 0, rr = 8) => `<path class="pop" style="animation-delay:${d}ms" d="${sq(x, y, w, hh, rr)}" fill="${c}"/>`;
  const X0 = px, Y0 = py;
  switch (kind) {
    case 'mail': // an inbox sorting itself
      return [0, 1, 2].map(i => {
        const y = Y0 + 24 + i * 36, c = [ORANGE, TINTS[1], PEACH][i];
        return `<circle class="pop" style="animation-delay:${200 + i * 160}ms" cx="${X0 + 26}" cy="${y + 8}" r="7" fill="${c}"/>` +
          ln(X0 + 44, y + 4, 90 + r() * 30, t.panelInk, 260 + i * 160) +
          box(X0 + pw - 82, y, 60, 17, i === 0 ? ORANGE : PEACH, 420 + i * 160, 8.5);
      }).join('');
    case 'check': // guardrails checklist
      return [0, 1, 2, 3].map(i => {
        const y = Y0 + 20 + i * 27, done = i < 3;
        return `<g class="pop" style="animation-delay:${200 + i * 200}ms"><path d="${sq(X0 + 22, y, 17, 17, 5)}" fill="${done ? ORANGE : 'none'}" stroke="${done ? ORANGE : t.panelInk}" stroke-width="2"/>` +
          (done ? `<path d="M${X0 + 26},${y + 9}l3.5,3.5l6,-7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : '') + `</g>` +
          ln(X0 + 50, y + 5, 80 + r() * 90, t.panelInk, 300 + i * 200);
      }).join('');
    case 'app': // sidebar + cards + rows, like the deck's "It builds"
      return box(X0 + 16, Y0 + 16, 46, ph - 32, t.panelInk, 100) +
        box(X0 + 74, Y0 + 16, 50, 38, ORANGE, 300) + box(X0 + 132, Y0 + 16, 50, 38, PEACH, 420) + box(X0 + 190, Y0 + 16, 42, 38, PEACH, 540) +
        ln(X0 + 74, Y0 + 68, 158, t.panelInk, 650) + ln(X0 + 74, Y0 + 86, 158, t.panelInk, 750) + ln(X0 + 74, Y0 + 104, 116, t.panelInk, 850);
    case 'bell': // a notification that keeps arriving
      return `<g class="loop"><path d="${sq(X0 + 28, Y0 + 34, pw - 56, 72, 16)}" fill="#FFFFFF" stroke="${t.panelInk}"/>` +
        `<circle cx="${X0 + 62}" cy="${Y0 + 70}" r="15" fill="${ORANGE}"/><circle class="pulse" cx="${X0 + 62}" cy="${Y0 + 70}" r="15" fill="${ORANGE}"/>` +
        `<path d="M${X0 + 56},${Y0 + 74}h12M${X0 + 57},${Y0 + 74}v-6a5,5 0 0 1 10,0v6M${X0 + 60},${Y0 + 78}h6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>` +
        `<rect x="${X0 + 90}" y="${Y0 + 58}" width="110" height="8" rx="4" fill="#1C1612" fill-opacity=".8"/><rect x="${X0 + 90}" y="${Y0 + 74}" width="76" height="8" rx="4" fill="${t.panelInk}"/></g>`;
    case 'terminal': // a setup command running
      return `<path class="pop" d="${sq(X0 + 16, Y0 + 16, pw - 32, ph - 32, 12)}" fill="#1C1612"/>` +
        [ORANGE, TINTS[1], PEACH].map((c, i) => `<circle cx="${X0 + 32 + i * 13}" cy="${Y0 + 32}" r="4" fill="${c}"/>`).join('') +
        [0, 1, 2].map(i => `<path class="fade" style="animation-delay:${300 + i * 350}ms" d="M${X0 + 32},${Y0 + 52 + i * 22}l6,5l-6,5" fill="none" stroke="${ORANGE}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
          (i < 2 ? ln(X0 + 46, Y0 + 54 + i * 22, 70 + r() * 90, '#5A4F47', 350 + i * 350, 7) : `<rect class="blink" x="${X0 + 46}" y="${Y0 + 52 + i * 22}" width="9" height="12" fill="${ORANGE}"/>`)).join('');
    case 'chain': // stake, verify, settle
      return [0, 1, 2].map(i => {
        const x = X0 + 26 + i * 76, c = i === 1 ? ORANGE : PEACH;
        return (i < 2 ? `<rect class="gx" style="animation-delay:${450 + i * 250}ms" x="${x + 50}" y="${Y0 + ph / 2 - 2}" width="26" height="4" fill="${t.panelInk}"/>` : '') +
          `<path class="pop" style="animation-delay:${200 + i * 250}ms" d="${sq(x, Y0 + ph / 2 - 25, 50, 50, 13)}" fill="${c}"/>` +
          (i === 1 ? `<circle class="pulse" cx="${x + 25}" cy="${Y0 + ph / 2}" r="7" fill="#fff"/><circle cx="${x + 25}" cy="${Y0 + ph / 2}" r="7" fill="#fff"/>` : '');
      }).join('');
    case 'deck': { // a designed slide, then the deck behind it, then a QA pass
      const sx = X0 + 18, sy = Y0 + 16, sw = pw - 36, sh = 78;
      return `<path class="pop" style="animation-delay:150ms" d="${sq(sx, sy, sw, sh, 8)}" fill="#FFFFFF"/>` +
        ln(sx + 14, sy + 16, 92, ORANGE, 350, 12) +
        `<text class="h fade" style="animation-delay:550ms" x="${sx + 14}" y="${sy + 62}" font-size="26" fill="${ORANGE}">92%</text>` +
        ln(sx + 118, sy + 46, sw - 134, t.panelInk, 600) + ln(sx + 118, sy + 60, (sw - 134) * 0.7, t.panelInk, 700) +
        [0, 1, 2, 3].map(i => `<path class="pop" style="animation-delay:${800 + i * 120}ms" d="${sq(sx + i * ((sw + 8) / 4), sy + sh + 12, (sw + 8) / 4 - 8, 24, 5)}" fill="${[ORANGE, '#1C1612', TINTS[2], TINTS[1]][i]}"/>`).join('') +
        `<g class="pop" style="animation-delay:1400ms"><circle cx="${sx + sw - 4}" cy="${sy + 4}" r="11" fill="#1C1612"/><path d="M${sx + sw - 9},${sy + 4}l3.5,3.5l6,-7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    }
    default: // a document writing itself
      return `<path class="pop" d="${sq(X0 + 40, Y0 + 14, pw - 80, ph - 28, 10)}" fill="#FFFFFF"/>` + ln(X0 + 56, Y0 + 30, 70, ORANGE, 300, 10) +
        [0, 1, 2, 3].map(i => ln(X0 + 56, Y0 + 54 + i * 16, [130, 120, 70, 110][i], t.panelInk, 450 + i * 150)).join('');
  }
}
export function project(pr, i, s) {
  const live = s.publicRepos.find(r => r.name === pr.repo);
  const stars = live?.stars ?? 0;
  return {
    key: `project-${pr.repo.toLowerCase()}`, width: 33.33, themed: true, href: pr.href,
    alt: `${pr.name}: ${pr.text}`,
    draw: async (th, still) => {
      const t = THEMES[th], w = 300, h = 372;
      const px = 26, py = 26, pw = w - 52, ph = 142;
      const desc = wrap(pr.text, 15, pw, 3);
      const fy = h - 36;
      const body =
        `<path d="${sq(px, py, pw, ph, 14)}" fill="${t.panel}"/>` + art(pr.art, px, py, pw, ph, t, pr.repo) +
        `<g class="rise" style="animation-delay:${100 + i * 80}ms"><text class="s" x="${px}" y="${py + ph + 38}" font-size="14" fill="${t.label}">${esc(pr.tag)}</text>` +
        `<text class="s" x="${px}" y="${py + ph + 66}" font-size="22" fill="${t.ink}">${esc(fit(pr.name, 22, pw - 24, 600))}</text>` +
        lines(desc, px, py + ph + 94, 22, `class="r" font-size="15" fill="${t.body}"`) + `</g>` +
        arrow(w - px - 13, py + ph + 52, 13, t.muted, 2) +
        `<rect x="${px}" y="${fy - 24}" width="${pw}" height="1" fill="${t.rule}"/>` +
        `<text class="r" x="${px}" y="${fy}" font-size="14" fill="${t.muted}">${esc(pr.lang)}</text>` +
        (stars ? `${star(w - px - 30, fy - 5, 7, ORANGE)}<text class="s" x="${w - px}" y="${fy}" text-anchor="end" font-size="14" fill="${t.muted}">${stars}</text>` : '');
      return tile({ w, h, title: pr.name, body, bg: t.card, stroke: t.rule, radius: 22, still });
    },
  };
}

// =============== recently shipped (deck: comparison table with a highlighted row) ===============
export function shipped(p, repos) {
  return {
    key: 'shipped', width: 100, themed: true, href: `https://github.com/${p.login}?tab=repositories&sort=updated`,
    alt: `Recently shipped: ${repos.map(r => r.name).join(', ')}`,
    draw: async (th, still) => {
      const t = THEMES[th];
      const c1 = X + 20, c2 = 330, c3 = R - 20, top = 150, rh = 58;
      const rows = repos.map((r, i) => {
        const y = top + i * rh;
        return (i === 0 ? `<rect class="fade" x="${X}" y="${y}" width="${R - X}" height="${rh}" fill="${t.peach}"/>` : '') +
          `<g class="rise" style="animation-delay:${200 + i * 120}ms"><text class="s" x="${c1}" y="${y + 36}" font-size="17" fill="${t.ink}">${esc(fit(r.name, 17, c2 - c1 - 20, 600))}</text>` +
          `<text class="${i === 0 ? 's' : 'r'}" x="${c2}" y="${y + 36}" font-size="16" fill="${i === 0 ? t.ink : t.body}">${esc(fit(r.description || 'New repository, description coming soon.', 16, c3 - c2 - 130, i === 0 ? 600 : 400))}</text>` +
          `<text class="r" x="${c3}" y="${y + 36}" text-anchor="end" font-size="16" fill="${t.muted}">${monthYear(r.pushedAt)}</text></g>` +
          `<rect x="${X}" y="${y + rh}" width="${R - X}" height="1" fill="${t.rule}"/>`;
      }).join('');
      const h = top + repos.length * rh + 44;
      const body = heading('Recently shipped', 86, t) +
        `<text class="r rise" x="${R}" y="84" text-anchor="end" font-size="15" fill="${t.muted}">Picked automatically from my latest pushes</text>` +
        `<rect x="${X}" y="${top - 46}" width="${R - X}" height="1" fill="${t.rule}"/>` +
        `<text class="s" x="${c1}" y="${top - 16}" font-size="15" fill="${t.muted}">Repository</text>` +
        `<text class="s" x="${c2}" y="${top - 16}" font-size="15" fill="${t.muted}">What it is</text>` +
        `<text class="s" x="${c3}" y="${top - 16}" text-anchor="end" font-size="15" fill="${t.muted}">Updated</text>` +
        `<rect x="${X}" y="${top}" width="${R - X}" height="1" fill="${t.rule}"/>` + rows;
      return tile({ w: W, h, title: 'Recently shipped', body, bg: t.bg, stroke: t.rule, radius: 26, still });
    },
  };
}

// =============== tools (deck: table rows, with icon chips) ===============
export function stack(p) {
  // An item is a simple-icons slug, or plain text for tools that have no icon (they get a letter badge).
  const all = p.stack.flatMap(g => g.icons);
  const name = it => p.iconNames?.[it] || (icon(it) ? icon(it).title : it);
  return {
    key: 'stack', width: 100, themed: true, href: `https://github.com/${p.login}?tab=repositories`,
    alt: `Tools I use: ${all.map(name).join(', ')}`,
    draw: async (th, still) => {
      const t = THEMES[th];
      const cx0 = 268, ch = 38, gapX = 10, gapY = 10;
      let y = 140, k = 0, out = '';
      for (const g of p.stack) {
        out += `<rect x="${X}" y="${y}" width="${R - X}" height="1" fill="${t.rule}"/>`;
        let x = cx0, row = 0;
        const chips = g.icons.map(slug => {
          const nm = name(slug);
          const cw = 44 + measure(nm, 15, 400) + 14;
          if (x + cw > R) { x = cx0; row++; }
          const yy = y + 20 + row * (ch + gapY);
          const s = `<g class="pop" style="animation-delay:${150 + k++ * 30}ms"><path d="${sq(x, yy, cw, ch, 11)}" fill="${t.card}" stroke="${t.rule}"/>` +
            (icon(slug) ? glyph(slug, x + 13, yy + 10, 18, t.ink)
              : `<circle cx="${x + 22}" cy="${yy + 19}" r="10" fill="${t.ink}"/><text class="h" x="${x + 22}" y="${yy + 23}" text-anchor="middle" font-size="11" fill="${t.bg}">${esc(nm[0])}</text>`) +
            `<text class="r" x="${x + 42}" y="${yy + 24.5}" font-size="15" fill="${t.body}">${esc(nm)}</text></g>`;
          x += cw + gapX;
          return s;
        }).join('');
        out += `<text class="s" x="${X}" y="${y + 44}" font-size="17" fill="${t.ink}">${esc(g.group)}</text>` + chips;
        y += 20 + (row + 1) * (ch + gapY) + 10;
      }
      const h = y + 36;
      const body = heading('Tools I use', 86, t) + sub('Grouped the way I actually reach for them.', 120, t) + out +
        `<rect x="${X}" y="${y}" width="${R - X}" height="1" fill="${t.rule}"/>`;
      return tile({ w: W, h, title: 'Tools I use', body, bg: t.bg, stroke: t.rule, radius: 26, still });
    },
  };
}

// =============== footer (deck: closing orange slide) + link tiles ===============
export function footer(p) {
  return {
    key: 'footer', width: 100, href: p.links[0]?.href || `https://github.com/${p.login}`, alt: p.closing.join(' '),
    draw: async (_, still) => {
      const t = LOUD;
      const size = fitSize(p.closing, 56, 600);
      const lh = Math.round(size * 1.08);
      const ry = 150 + (p.closing.length - 1) * lh + 64;
      const gap = 32, colW = (R - X - gap * 2) / 3;
      const cols = p.contact.slice(0, 3).map((c, i) => {
        const x = X + i * (colW + gap);
        return rule(x, ry, colW, t.rule, 400 + i * 150, 3) +
          `<g class="rise" style="animation-delay:${550 + i * 150}ms"><text class="s" x="${x}" y="${ry + 40}" font-size="19" fill="${t.ink}">${esc(c.title)}</text>` +
          `<text class="r" x="${x}" y="${ry + 66}" font-size="15" fill="${t.body}">${esc(fit(c.text, 15, colW))}</text></g>`;
      }).join('');
      const h = ry + 100;
      const wave = voice({ x0: 706, cy: 140, step: 26, bw: 13, heights: [60, 110, 150, 120, 80, 50], color: t.ink, seed: 'footer', slant: 0.3, delay: 400 });
      const body = wave +
        `<g class="fade"><circle cx="${X + 20}" cy="72" r="20" fill="${t.ink}"/><text class="h" x="${X + 20}" y="78" text-anchor="middle" font-size="15" fill="${ORANGE}">${esc(p.initials)}</text>` +
        `<text class="s" x="${X + 54}" y="78" font-size="18" fill="${t.ink}">${esc(p.name)}</text></g>` +
        p.closing.map((l, i) => `<text class="h rise" style="animation-delay:${120 + i * 130}ms" x="${X}" y="${150 + i * lh}" font-size="${size}" letter-spacing="${-size * 0.03}" fill="${t.ink}">${esc(l)}</text>`).join('') +
        cols;
      return tile({ w: W, h, title: p.closing.join(' '), body, bg: t.bg, radius: 26, still });
    },
  };
}
export function link(l, i) {
  return {
    key: `link-${l.key}`, width: 33.33, themed: true, href: l.href, alt: l.label,
    draw: async (th, still) => {
      const t = THEMES[th], w = 300, h = 104;
      const body = `<g class="rise" style="animation-delay:${i * 100}ms"><text class="s" x="30" y="50" font-size="18" fill="${t.ink}">${esc(l.label)}</text>` +
        `<text class="r" x="30" y="72" font-size="14" fill="${t.muted}">${esc(fit(l.hint, 14, 190))}</text></g>` +
        `<circle class="pop" style="animation-delay:${200 + i * 100}ms" cx="${w - 52}" cy="52" r="20" fill="${ORANGE}"/>` + arrow(w - 58, 46, 12, '#1C1612', 2.4);
      return tile({ w, h, title: l.label, body, bg: t.card, stroke: t.rule, radius: 22, still });
    },
  };
}
