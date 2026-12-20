// Compact tiles for a README that reads in one short scroll.
import * as si from 'simple-icons';
import { ORANGE, TINTS, THEMES, LOUD, esc, fmt, MONTHS, MONTHS_LONG, n2, sq, wrap, fit, fitSize, lines, rollNumber, tile, arrow, rule, measure } from './svg.mjs';
import { streaks, voice } from './cards.mjs';

const W = 900, X = 52, R = W - 52;
const icon = slug => si[`si${slug[0].toUpperCase()}${slug.slice(1)}`];

// One card for everything GitHub: four numbers, the year's heatmap, the language split.
export function stats(p, s) {
  const { longest } = streaks(s);
  const since = new Date(s.createdAt);
  const nums = [
    [fmt(s.totals.all), 'contributions'],
    [fmt(s.totals.lastYear), 'in the last year'],
    [String(longest), 'day longest streak'],
    [fmt(s.repoCount), s.repoCount > s.publicRepos.length ? 'repositories' : 'public repos'],
  ];
  const hide = new Set(['HTML', 'CSS', 'PLpgSQL', 'Dockerfile', 'Makefile', 'Procfile', 'Batchfile', 'SCSS']);
  const list = s.languages.filter(l => !hide.has(l.name));
  const sum = list.reduce((a, l) => a + l.size, 0) || 1;
  const langs = list.slice(0, 3).map(l => ({ name: l.name, pct: (l.size / sum) * 100 }));
  const rest = 100 - langs.reduce((a, l) => a + l.pct, 0);
  if (rest >= 0.5) langs.push({ name: 'Other', pct: rest });
  return {
    key: 'stats', width: 100, themed: true, href: `https://github.com/${p.login}`,
    alt: `${nums.map(([n, l]) => `${n} ${l}`).join(', ')}. Languages: ${langs.map(l => `${l.name} ${Math.round(l.pct)}%`).join(', ')}.`,
    draw: async (th, still) => {
      const t = THEMES[th];
      const gap = 28, colW = (R - X - gap * 3) / 4;
      const cols = nums.map(([n, l], i) => {
        const x = X + i * (colW + gap);
        return rule(x, 100, colW, ORANGE, 100 + i * 100) + rollNumber(n, x, 158, 46, t.num, { id: `s${i}`, delay: 200 + i * 120 }).svg +
          `<text class="r rise" style="animation-delay:${400 + i * 120}ms" x="${x}" y="186" font-size="15" fill="${t.body}">${esc(l)}</text>`;
      }).join('');
      // heatmap
      const flat = s.calendar.flat();
      const nz = flat.map(d => d[1]).filter(Boolean).sort((a, b) => a - b);
      const q = f => nz[Math.floor(nz.length * f)] || 1;
      const st = [q(0.25), q(0.5), q(0.8)];
      const lvl = n => (n === 0 ? 0 : n <= st[0] ? 1 : n <= st[1] ? 2 : n <= st[2] ? 3 : 4);
      const cols2 = s.calendar.length, cs = 12, g = (R - X - cols2 * cs) / (cols2 - 1), y0 = 220;
      let cells = '';
      const months = [];
      s.calendar.forEach((week, ci) => {
        for (const [d, n] of week) {
          const ri = new Date(d).getUTCDay();
          cells += `<rect class="cell" style="animation-delay:${(ci + ri) * 10}ms" x="${n2(X + ci * (cs + g))}" y="${y0 + ri * (cs + 3)}" width="${cs}" height="${cs}" rx="3" fill="${t.heat[lvl(n)]}"/>`;
        }
        const m = new Date(week[0][0]).getUTCMonth();
        if (!months.length || months[months.length - 1].m !== m) {
          if (months.length && ci - months[months.length - 1].ci < 3) months.pop();
          months.push({ m, ci });
        }
      });
      const my = y0 + 7 * (cs + 3) + 16;
      const mlab = months.filter(m => m.ci < cols2 - 2).map(m => `<text class="r" x="${n2(X + m.ci * (cs + g))}" y="${my}" font-size="12" fill="${t.muted}">${MONTHS[m.m]}</text>`).join('');
      // languages: thin bar + inline legend
      const ly = my + 30, bw = R - X - 4 * (langs.length - 1);
      let x = X, legX = X;
      const bar = langs.map((l, i) => {
        const w = Math.max(6, (l.pct / 100) * bw);
        const seg = `<rect class="gx" style="animation-delay:${300 + i * 150}ms" x="${n2(x)}" y="${ly}" width="${n2(w)}" height="12" rx="6" fill="${TINTS[i % 4]}"/>`;
        x += w + 4;
        const label = `${l.name} ${l.pct < 1 ? '<1' : Math.round(l.pct)}%`;
        const leg = `<circle cx="${n2(legX + 5)}" cy="${ly + 35}" r="5" fill="${TINTS[i % 4]}"/><text class="${i ? 'r' : 's'}" x="${n2(legX + 16)}" y="${ly + 40}" font-size="15" fill="${i ? t.body : t.ink}">${esc(label)}</text>`;
        legX += 16 + measure(label, 15, i ? 400 : 600) + 26;
        return seg + leg;
      }).join('');
      const h = ly + 72;
      const body = `<text class="h rise" x="${X}" y="68" font-size="30" letter-spacing="-.75" fill="${t.ink}">My GitHub</text>` +
        `<text class="r fade" x="${R}" y="66" text-anchor="end" font-size="15" fill="${t.muted}">Since ${MONTHS_LONG[since.getUTCMonth()]} ${since.getUTCFullYear()} · updated daily</text>` +
        cols + cells + mlab + bar;
      return tile({ w: W, h, title: 'My GitHub', body, bg: t.bg, stroke: t.rule, radius: 26, still });
    },
  };
}

// The startup, in one short orange card.
export function startup(p) {
  const f = p.feature;
  return {
    key: 'startup', width: 100, href: f.href, alt: `${f.role} at ${f.name}: ${f.headline}`,
    draw: async (_, still) => {
      const t = LOUD;
      const hl = wrap(f.headline, 40, 620, 2, 800);
      const size = fitSize(hl, 40, 620);
      const lh = Math.round(size * 1.1);
      const ty = 126 + (hl.length - 1) * lh + 38;
      const txt = fit(f.text, 17, 640);
      const h = ty + 44;
      const body =
        `<text class="s fade" x="${X}" y="68" font-size="15" fill="${t.ink}">${esc(f.role)} · ${esc(f.name)}</text>` +
        `<text class="s fade" x="${R - 24}" y="68" text-anchor="end" font-size="15" fill="${t.ink}">${esc(f.url)}</text>` + arrow(R - 12, 57, 11, t.ink) +
        hl.map((l, i) => `<text class="h rise" style="animation-delay:${100 + i * 120}ms" x="${X}" y="${126 + i * lh}" font-size="${size}" letter-spacing="${-size * 0.03}" fill="${t.ink}">${esc(l)}</text>`).join('') +
        `<text class="r rise" style="animation-delay:350ms" x="${X}" y="${ty}" font-size="17" fill="${t.body}">${esc(txt)}</text>` +
        voice({ x0: 736, cy: 140, step: 20, bw: 10, heights: [40, 74, 104, 82, 56, 32], color: t.ink, seed: 'startup', slant: 0.3, delay: 300 });
      return tile({ w: W, h, title: `${f.name}: ${f.headline}`, body, bg: t.bg, radius: 26, still });
    },
  };
}

// A slim section title.
export function title(key, text, right, href) {
  return {
    key: `t-${key}`, width: 100, themed: true, href, alt: text,
    draw: async (th, still) => {
      const t = THEMES[th], h = 92;
      const body = `<rect x="${X}" y="40" width="5" height="26" rx="2" fill="${ORANGE}"/>` +
        `<text class="h rise" x="${X + 18}" y="62" font-size="28" letter-spacing="-.7" fill="${t.ink}">${esc(text)}</text>` +
        (right ? `<text class="s fade" x="${R}" y="60" text-anchor="end" font-size="15" fill="${t.muted}">${esc(right)}</text>` : '');
      return tile({ w: W, h, title: text, body, bg: t.bg, stroke: t.rule, radius: 22, still });
    },
  };
}

// A small project card: tag, name, one line.
export function mini(pr, i) {
  return {
    key: `mini-${pr.repo.toLowerCase()}`, width: 33.33, themed: true, href: pr.href, alt: `${pr.name}: ${pr.text}`,
    draw: async (th, still) => {
      const t = THEMES[th], w = 300, h = 140;
      const desc = wrap(pr.text, 14, w - 52, 2);
      const body = `<g class="rise" style="animation-delay:${i * 90}ms"><text class="s" x="26" y="46" font-size="13" fill="${t.label}">${esc(pr.tag)}</text>` +
        `<text class="s" x="26" y="72" font-size="19" fill="${t.ink}">${esc(fit(pr.name, 19, w - 80, 600))}</text>` +
        lines(desc, 26, 97, 20, `class="r" font-size="14" fill="${t.body}"`) + `</g>` + arrow(w - 40, 32, 12, t.muted, 2);
      return tile({ w, h, title: pr.name, body, bg: t.card, stroke: t.rule, radius: 22, still });
    },
  };
}

// One row of the tools used most, as icons.
export function tools(p) {
  const items = p.topTools.filter(icon);
  return {
    key: 'tools', width: 100, themed: true, href: `https://github.com/${p.login}?tab=repositories`,
    alt: `Tools I use most: ${items.map(x => p.iconNames?.[x] || icon(x).title).join(', ')}`,
    draw: async (th, still) => {
      const t = THEMES[th];
      const n = items.length, ts = 46, gap = (R - X - n * ts) / (n - 1);
      const tiles = items.map((slug, i) => {
        const x = X + i * (ts + gap), y = 92;
        return `<g class="pop" style="animation-delay:${150 + i * 45}ms"><path d="${sq(x, y, ts, ts, 13)}" fill="${t.card}" stroke="${t.rule}"/>` +
          `<path transform="translate(${n2(x + 12)},${y + 12}) scale(${22 / 24})" d="${icon(slug).path}" fill="${i === 0 ? ORANGE : t.ink}"/></g>`;
      }).join('');
      const h = 92 + ts + 40;
      const body = `<text class="h rise" x="${X}" y="64" font-size="28" letter-spacing="-.7" fill="${t.ink}">Tools I use most</text>` +
        `<text class="r fade" x="${R}" y="62" text-anchor="end" font-size="15" fill="${t.muted}">Full list in the section below</text>` + tiles;
      return tile({ w: W, h, title: 'Tools I use most', body, bg: t.bg, stroke: t.rule, radius: 26, still });
    },
  };
}
