// Build every tile and the root README.
//   node src/index.mjs            fetch live data (GH_TOKEN), render tiles, write ../README.md
//   node src/index.mjs --offline  render from the cached data/stats.json
//   --static                      no motion (used for the local preview screenshot)
import { readFile, writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { fetchStats } from './fetch.mjs';
import * as C from './cards.mjs';
import { hero } from './heroes.mjs';
import * as K from './compact.mjs';

const root = new URL('../', import.meta.url);
const repoRoot = new URL('../../', import.meta.url);
const OUT = new URL('dist/cards/', root);
const STATS = new URL('data/stats.json', root);
const args = new Set(process.argv.slice(2));
const still = args.has('--static');

const p = JSON.parse(await readFile(new URL('data/profile.json', root), 'utf8'));

let s;
const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
if (!args.has('--offline') && token) {
  try {
    s = await fetchStats(token, p.login);
    await writeFile(STATS, JSON.stringify(s, null, 1) + '\n');
    console.log(`fetched: ${s.totals.all} contributions, ${s.publicRepos.length} public repos`);
  } catch (e) {
    console.warn(`fetch failed, using cached stats: ${e.message}`);
  }
}
s ??= JSON.parse(await readFile(STATS, 'utf8'));

// ---------- tiles, in README order ----------
const featured = new Set(p.projects.map(x => x.repo));
const skip = new Set(p.shippedExclude || []);
const recent = s.publicRepos.filter(r => !featured.has(r.name) && !skip.has(r.name)).slice(0, 4)
  .map(r => ({ ...r, description: p.descriptions?.[r.name] || r.description }));

const big = p.projects.slice(0, 3), small = p.projects.slice(3, 6);
const rows = [
  [hero(p)],
  'VIEWS',
  [K.stats(p, s)],
  ...(p.feature ? [[K.startup(p)]] : []),
  [K.title('projects', "Things I've built", `${p.projects.length} projects · click to open`, `https://github.com/${p.login}?tab=repositories`)],
  big.map((pr, i) => C.project(pr, i, s)),
  small.map((pr, i) => K.mini(pr, i)),
  [K.tools(p)],
  p.links.map((l, i) => C.link(l, i)),
  'ABOUT',
  { summary: 'All the tools I use, and what I shipped recently', rows: [[C.stack(p)], ...(recent.length ? [[C.shipped(p, recent)]] : [])] },
  'MORE',
];

// ---------- render ----------
await mkdir(OUT, { recursive: true });
const written = new Set();
const tiles = rows.flatMap(r => (Array.isArray(r) ? r : r.rows ? r.rows.flat() : []));
for (const t of tiles) {
  for (const th of t.themed ? ['light', 'dark'] : [null]) {
    const file = th ? `${t.key}-${th}.svg` : `${t.key}.svg`;
    const svg = await t.draw(th || 'dark', still);
    for (const tag of svg.match(/<[a-zA-Z][^>]*>/g)) {
      const names = [...tag.matchAll(/\s([a-zA-Z:-]+)="/g)].map(m => m[1]);
      if (new Set(names).size !== names.length) throw new Error(`${file}: duplicate attribute in ${tag.slice(0, 80)}`);
    }
    if (/<script|<foreignObject|<image|href="http/i.test(svg)) throw new Error(`${file}: unsafe content`);
    await writeFile(new URL(file, OUT), svg);
    written.add(file);
  }
}
for (const f of await readdir(OUT)) if (!written.has(f)) await unlink(new URL(f, OUT)); // drop stale tiles
console.log(`rendered ${written.size} svg files`);

// ---------- README ----------
const ea = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const src = (t, th) => `profile/dist/cards/${t.key}${th ? `-${th}` : ''}.svg`;
const img = t => t.themed
  ? `<picture><source media="(prefers-color-scheme: dark)" srcset="${src(t, 'dark')}"><img src="${src(t, 'light')}" width="${t.width}%" alt="${ea(t.alt)}"></picture>`
  : `<img src="${src(t)}" width="${t.width}%" alt="${ea(t.alt)}">`;
const link = t => (t.href ? `<a href="${ea(t.href)}">${img(t)}</a>` : img(t));

const views = `<p align="center"><a href="https://github.com/${p.login}"><img src="https://komarev.com/ghpvc/?username=${p.login}&label=PROFILE%20VIEWS&color=FF5A1F&labelColor=15110E&style=flat-square" alt="Profile views"></a></p>`;
const about = `<details>
<summary><b>More about me</b> (click to open)</summary>
<br>

${p.about.map(a => `- ${a}`).join('\n')}

</details>`;
const more = `<details>
<summary><b>Watch the snake eat my contribution graph</b> (click to open)</summary>
<br>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/${p.login}/${p.login}/output/snake-dark.svg">
  <img src="https://raw.githubusercontent.com/${p.login}/${p.login}/output/snake.svg" alt="Snake eating the contribution grid" width="100%">
</picture>
</details>`;

const parts = [];
let block = [];
const flush = () => { if (block.length) parts.push(`<div align="center">${block.join('')}</div>`); block = []; };
for (const r of rows) {
  if (r === 'VIEWS') { flush(); parts.push(views); continue; }
  if (r === 'MORE') { flush(); parts.push(more); continue; }
  if (r === 'ABOUT') { flush(); parts.push(about); continue; }
  if (r.summary) { flush(); parts.push(`<details>\n<summary><b>${r.summary}</b> (click to open)</summary>\n<br>\n<div align="center">${r.rows.flat().map(link).join('')}</div>\n</details>`); continue; }
  block.push(...r.map(link)); // tiles on one line: whitespace between <a> tags would add gaps
}
flush();
const readme = `<!-- GENERATED by profile/src/index.mjs from profile/data/profile.json. Edit those, not this file. -->\n\n${parts.join('\n\n')}\n`;
await writeFile(new URL('README.md', repoRoot), readme);

// ---------- local preview (both GitHub themes side by side) ----------
const pv = th => rows.flatMap(r => (Array.isArray(r) ? [r] : r.rows || [])).map(r => r.map(t => `<img src="profile/dist/cards/${t.key}${t.themed ? `-${th}` : ''}.svg" style="width:${t.width}%">`).join('')).join('');
await writeFile(new URL('preview.html', repoRoot), `<!doctype html><meta charset="utf-8"><title>Profile preview</title>
<style>body{margin:0;display:flex;gap:24px;padding:24px;background:#888;font:14px system-ui}section{width:920px;padding:10px;border-radius:12px}section img{display:inline-block;vertical-align:top}h2{margin:4px 8px 12px;font-size:13px}</style>
<section style="background:#0d1117;color:#e6edf3"><h2>Dark theme</h2>${pv('dark')}</section>
<section style="background:#fff;color:#1f2328"><h2>Light theme</h2>${pv('light')}</section>`);
if (args.has('--heroes')) {
  const opts = ['story', 'orange', 'name'];
  for (const o of opts) {
    const t = hero(p, o, `hero-option-${o}`);
    for (const th of t.themed ? ['light', 'dark'] : [null]) await writeFile(new URL(`hero-option-${o}${th ? `-${th}` : ''}.svg`, OUT), await t.draw(th || 'dark', still));
  }
  const col = th => opts.map(o => `<h3>${o}</h3><img src="profile/dist/cards/hero-option-${o}${o === 'orange' ? '' : `-${th}`}.svg" style="width:100%">`).join('');
  await writeFile(new URL('heroes.html', repoRoot), `<!doctype html><meta charset="utf-8"><title>Hero options</title><style>body{margin:0;display:flex;gap:24px;padding:24px;background:#888;font:14px system-ui}section{width:920px;padding:10px;border-radius:12px}h3{margin:14px 8px 6px;text-transform:uppercase;font-size:12px;letter-spacing:.1em}</style><section style="background:#0d1117;color:#e6edf3">${col('dark')}</section><section style="background:#fff;color:#1f2328">${col('light')}</section>`);
}
console.log('wrote README.md and preview.html');
