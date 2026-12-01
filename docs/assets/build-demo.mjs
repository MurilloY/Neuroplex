// Generates docs/assets/neuroplex-demo.svg: an animated, looping "see it in action" demo
// for the README. Pure SVG + CSS keyframes, so GitHub renders it inside an <img>.
// Run: node docs/assets/build-demo.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const W = 960;
const H = 440;
const LOOP = 14; // seconds
const SPLIT = 380; // x where the graph panel starts

// Colours
const C = {
  bg: '#0d1117',
  panel: '#11151c',
  border: '#262c36',
  dim: '#3a4150',
  text: '#c9d1d9',
  muted: '#7d8590',
  accent: '#b392f0',
  accentSoft: '#8b5cf6',
  hot: '#f78166',
  green: '#7ee787',
};

// ---- keyframe helpers -------------------------------------------------------
let kfId = 0;
const keyframes = [];
const pct = (sec) => `${((sec / LOOP) * 100).toFixed(2)}%`;
const FADE_OUT = LOOP - 1.2;

/** Element invisible until `at`, visible until the loop fades out. */
function appear(at, extra = {}) {
  const name = `k${kfId++}`;
  const from = extra.from ?? 'opacity:0';
  const to = extra.to ?? 'opacity:1';
  keyframes.push(
    `@keyframes ${name}{0%,${pct(at)}{${from}}${pct(at + (extra.dur ?? 0.35))},${pct(FADE_OUT)}{${to}}100%{${extra.end ?? 'opacity:0'}}}`,
  );
  return `animation:${name} ${LOOP}s linear infinite`;
}

/** Typing effect: clip width grows in character steps. */
function typing(at, dur, chars, width) {
  const name = `k${kfId++}`;
  keyframes.push(
    `@keyframes ${name}{0%,${pct(at)}{width:0;animation-timing-function:steps(${chars},end)}${pct(at + dur)},${pct(FADE_OUT)}{width:${width}px}100%{width:${width}px}}`,
  );
  return `animation:${name} ${LOOP}s linear infinite`;
}

// ---- terminal ---------------------------------------------------------------
const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;
const CH = 7.83; // approx char width for 13px mono
const tx = 36;
let terminal = '';

const cmd = 'neuroplex impact validateToken';
const cmdX = tx + 2 * CH;
const cmdY = 96;
const typeStart = 0.8;
const typeDur = 2.0;
const cmdWidth = Math.ceil(cmd.length * CH) + 4;
terminal += `<text x="${tx}" y="${cmdY}" fill="${C.green}">$</text>`;
terminal += `<clipPath id="typeclip"><rect x="${cmdX}" y="${cmdY - 14}" height="20" style="${typing(typeStart, typeDur, cmd.length, cmdWidth)}"/></clipPath>`;
terminal += `<text x="${cmdX}" y="${cmdY}" fill="${C.text}" clip-path="url(#typeclip)">${cmd}</text>`;
// blinking cursor that follows the typing, then parks
{
  const name = `k${kfId++}`;
  keyframes.push(
    `@keyframes ${name}{0%,${pct(typeStart)}{transform:translateX(0);animation-timing-function:steps(${cmd.length},end)}${pct(typeStart + typeDur)},100%{transform:translateX(${cmd.length * CH}px)}}`,
  );
  keyframes.push(`@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}`);
  terminal += `<g style="animation:${name} ${LOOP}s linear infinite"><rect x="${cmdX + 1}" y="${cmdY - 12}" width="8" height="15" fill="${C.accent}" opacity=".85" style="animation:blink 1s step-end infinite"/></g>`;
}

const RESULT = typeStart + typeDur + 0.5; // first output line
const D1 = RESULT + 0.9; // depth-1 reveal
const D2 = D1 + 2.0; // depth-2 reveal
const SUM = D2 + 2.0; // summary

const lines = [
  { t: RESULT, y: 128, parts: [['target  ', C.muted], ['fn ', C.accent], ['validateToken', C.text]] },
  { t: RESULT + 0.15, y: 146, parts: [['        src/auth/token.ts:42', C.muted]] },
  { t: D1 - 0.2, y: 178, parts: [['depth 1', C.hot]] },
  { t: D1, y: 198, parts: [['  ← calls  ', C.muted], ['authMiddleware', C.text]] },
  { t: D1 + 0.25, y: 216, parts: [['  ← calls  ', C.muted], ['refreshSession', C.text]] },
  { t: D1 + 0.5, y: 234, parts: [['  ← calls  ', C.muted], ['login', C.text]] },
  { t: D2 - 0.2, y: 266, parts: [['depth 2', C.hot]] },
  { t: D2, y: 286, parts: [['  ← uses   ', C.muted], ['apiRouter', C.text]] },
  { t: D2 + 0.25, y: 304, parts: [['  ← calls  ', C.muted], ['UserController', C.text]] },
  { t: D2 + 0.5, y: 322, parts: [['  ← calls  ', C.muted], ['sessionCron', C.text]] },
  { t: SUM, y: 356, parts: [['✔ ', C.green], ['6 dependents', C.text], [' across ', C.muted], ['5 files', C.text]] },
];
for (const l of lines) {
  const spans = l.parts.map(([s, c]) => `<tspan fill="${c}">${s.replace(/ /g, '&#160;')}</tspan>`).join('');
  terminal += `<text x="${tx}" y="${l.y}" style="${appear(l.t)}">${spans}</text>`;
}

// ---- graph ------------------------------------------------------------------
// Background "brain": deterministic pseudo-random scatter.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const bg = [];
const gx0 = SPLIT + 30;
const gx1 = W - 30;
const gy0 = 50;
const gy1 = H - 30;

// Highlighted nodes (fixed layout)
const N = {
  target: { x: 640, y: 236, label: 'validateToken', d: 0 },
  auth: { x: 760, y: 150, label: 'authMiddleware', d: 1 },
  refresh: { x: 735, y: 330, label: 'refreshSession', d: 1 },
  login: { x: 520, y: 160, label: 'login', d: 1 },
  router: { x: 880, y: 96, label: 'apiRouter', d: 2 },
  user: { x: 880, y: 222, label: 'UserController', d: 2 },
  cron: { x: 830, y: 368, label: 'sessionCron', d: 2 },
};
const hotEdges = [
  ['auth', 'target', 'calls', 1],
  ['refresh', 'target', 'calls', 1],
  ['login', 'target', 'calls', 1],
  ['router', 'auth', 'uses', 2],
  ['user', 'auth', 'calls', 2],
  ['cron', 'refresh', 'calls', 2],
];
const hot = Object.values(N);
const tooClose = (x, y, pad) => hot.some((n) => Math.hypot(n.x - x, n.y - y) < pad);

while (bg.length < 38) {
  const x = gx0 + rnd() * (gx1 - gx0);
  const y = gy0 + rnd() * (gy1 - gy0);
  if (tooClose(x, y, 44) || bg.some((p) => Math.hypot(p.x - x, p.y - y) < 36)) continue;
  bg.push({ x, y });
}
// connect each background node to its 2 nearest neighbours (bg + hot)
const all = [...bg, ...hot];
const bgEdges = new Set();
for (let i = 0; i < bg.length; i++) {
  const near = all
    .map((p, j) => ({ j, d: Math.hypot(p.x - bg[i].x, p.y - bg[i].y) }))
    .filter((o) => o.j !== i)
    .sort((a, b) => a.d - b.d)
    .slice(0, 2);
  for (const o of near) bgEdges.add([Math.min(i, o.j), Math.max(i, o.j)].join('-'));
}

let graph = '';
for (const e of bgEdges) {
  const [a, b] = e.split('-').map(Number);
  graph += `<line x1="${all[a].x.toFixed(1)}" y1="${all[a].y.toFixed(1)}" x2="${all[b].x.toFixed(1)}" y2="${all[b].y.toFixed(1)}" stroke="${C.dim}" stroke-width="1" opacity=".55"/>`;
}
for (const p of bg) graph += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.6" fill="${C.dim}"/>`;
// hot nodes start as dim background nodes
for (const n of hot) graph += `<circle cx="${n.x}" cy="${n.y}" r="3.6" fill="${C.dim}"/>`;

const nodeTime = (d) => (d === 0 ? RESULT : d === 1 ? D1 : D2);

// edges: draw from dependent toward target (pathLength trick)
hotEdges.forEach(([from, to, label, d], i) => {
  const a = N[from];
  const b = N[to];
  const t = nodeTime(d) + (i % 3) * 0.25;
  const name = `k${kfId++}`;
  keyframes.push(
    `@keyframes ${name}{0%,${pct(t)}{stroke-dashoffset:1;opacity:1}${pct(t + 0.6)},${pct(FADE_OUT)}{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}`,
  );
  graph += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" pathLength="1" stroke="${d === 1 ? C.hot : C.accent}" stroke-width="2" stroke-dasharray="1" stroke-dashoffset="1" style="animation:${name} ${LOOP}s ease-out infinite"/>`;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  graph += `<text x="${mx}" y="${my - 6}" text-anchor="middle" font-size="10.5" font-style="italic" fill="${d === 1 ? C.hot : C.accent}" style="${appear(t + 0.45, { to: 'opacity:.75' })}">${label}</text>`;
});

// nodes: glow + core + label
Object.entries(N).forEach(([key, n]) => {
  const idx = hotEdges.findIndex(([f]) => f === key);
  const t = n.d === 0 ? RESULT : nodeTime(n.d) + (idx % 3) * 0.25 + 0.35;
  const color = n.d === 0 ? C.green : n.d === 1 ? C.hot : C.accent;
  const r = n.d === 0 ? 9 : 7;
  graph += `<g style="${appear(t, { from: 'opacity:0;transform:scale(.3)', to: 'opacity:1;transform:scale(1)', dur: 0.4 })};transform-origin:${n.x}px ${n.y}px">`;
  graph += `<circle cx="${n.x}" cy="${n.y}" r="${r * 2.6}" fill="${color}" opacity=".16"/>`;
  graph += `<circle cx="${n.x}" cy="${n.y}" r="${r}" fill="${color}"/>`;
  const below = n.y < 120;
  const ly = below ? n.y + r + 18 : n.y - r - 10;
  graph += `<text x="${n.x}" y="${ly}" text-anchor="middle" font-size="12" font-weight="600" fill="#e6edf3">${n.label}</text>`;
  graph += `</g>`;
});
// pulsing ring on the target
keyframes.push(`@keyframes pulse{0%{r:9;opacity:.7}100%{r:34;opacity:0}}`);
graph += `<g style="${appear(RESULT)}"><circle cx="${N.target.x}" cy="${N.target.y}" r="9" fill="none" stroke="${C.green}" stroke-width="1.5" style="animation:pulse 1.6s ease-out infinite"/></g>`;

// legend
graph += `<g font-size="11" fill="${C.muted}" style="${appear(SUM)}">`;
graph += `<circle cx="${SPLIT + 30}" cy="${H - 22}" r="4" fill="${C.green}"/><text x="${SPLIT + 40}" y="${H - 18}">changed</text>`;
graph += `<circle cx="${SPLIT + 108}" cy="${H - 22}" r="4" fill="${C.hot}"/><text x="${SPLIT + 118}" y="${H - 18}">direct</text>`;
graph += `<circle cx="${SPLIT + 176}" cy="${H - 22}" r="4" fill="${C.accent}"/><text x="${SPLIT + 186}" y="${H - 18}">transitive</text>`;
graph += `</g>`;

// ---- watermark: Neuroplex icon, bottom-right -----------------------------------
{
  const size = 22;
  const x = W - 24 - size;
  const y = H - 20 - size;
  const k = size / 64;
  const N = [[17, 47], [17, 17], [32, 32], [47, 47], [47, 17]];
  graph += `<g opacity=".9"><text x="${x - 8}" y="${y + 15}" text-anchor="end" font-size="12" font-weight="600" fill="${C.muted}">neuroplex</text>`;
  graph += `<g transform="translate(${x} ${y}) scale(${k.toFixed(4)})"><defs><linearGradient id="nxbg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#A47BFA"/><stop offset="1" stop-color="#6D28D9"/></linearGradient></defs>`;
  graph += `<rect width="64" height="64" rx="15" fill="url(#nxbg)"/><path d="M17 47L17 17L32 32L47 47L47 17" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  graph += `<circle cx="32" cy="32" r="7" fill="#fff"/>${N.filter((_, i) => i !== 2).map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="5.5" fill="#fff"/>`).join("")}</g></g>`;
}

// ---- frame ------------------------------------------------------------------
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Neuroplex demo: neuroplex impact validateToken lights up every dependent of the function in the knowledge graph">
<style>
text{font-family:${MONO};font-size:13px}
${keyframes.join('\n')}
@media (prefers-reduced-motion:reduce){*{animation-duration:0s!important;animation-delay:0s!important}}
</style>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.border}"/>
<circle cx="28" cy="30" r="6" fill="#ff5f57"/><circle cx="48" cy="30" r="6" fill="#febc2e"/><circle cx="68" cy="30" r="6" fill="#28c840"/>
<text x="${SPLIT - 24}" y="34" text-anchor="end" font-size="12" fill="${C.muted}">neuroplex</text>
<text x="${W - 24}" y="34" text-anchor="end" font-size="12" fill="${C.muted}">your-project-brain</text>
<line x1="${SPLIT}" y1="20" x2="${SPLIT}" y2="${H - 20}" stroke="${C.border}"/>
<g>${terminal}</g>
<g>${graph}</g>
</svg>
`;

const out = fileURLToPath(new URL('./neuroplex-demo.svg', import.meta.url));
writeFileSync(out, svg);
console.log(`wrote ${out} (${(svg.length / 1024).toFixed(1)} KB)`);
