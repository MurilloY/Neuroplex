// Generates docs/assets/neuroplex-demo.svg: an animated, looping "see it in action" demo
// for the README. Pure SVG + CSS keyframes, so GitHub renders it inside an <img>.
// Run: node docs/assets/build-demo.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const W = 1000;
const H = 470;
const LOOP = 15; // seconds
const BAR = 44; // title bar height
const SPLIT = 420; // x where the graph pane starts

const C = {
  bg: '#0d1117',
  bar: '#161b22',
  border: '#30363d',
  grid: '#21262d',
  dim: '#3a4150',
  text: '#e6edf3',
  soft: '#c9d1d9',
  muted: '#7d8590',
  violet: '#b392f0',
  violetStrong: '#8b5cf6',
  hot: '#f78166',
  green: '#3fb950',
  greenSoft: '#7ee787',
};
const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;
const CH = 7.83; // approx advance of 13px monospace

// ---- keyframe helpers ---------------------------------------------------------
let kfId = 0;
const keyframes = [];
const pct = (sec) => `${((sec / LOOP) * 100).toFixed(2)}%`;
const FADE_OUT = LOOP - 1.1;
const kf = (body) => {
  const name = `k${kfId++}`;
  keyframes.push(`@keyframes ${name}{${body}}`);
  return name;
};
const run = (name, timing = 'linear') => `animation:${name} ${LOOP}s ${timing} infinite`;

/** Hidden until `at`, shown until the loop fades out. */
function appear(at, { from = 'opacity:0', to = 'opacity:1', dur = 0.35, until = FADE_OUT } = {}) {
  return run(kf(`0%,${pct(at)}{${from}}${pct(at + dur)},${pct(until)}{${to}}${pct(Math.min(until + 0.4, LOOP))},100%{opacity:0}`));
}
/** Shown only between `at` and `until` (no fade-out at the end of the loop). */
function between(at, until) {
  return run(kf(`0%,${pct(at)}{opacity:0}${pct(at + 0.05)},${pct(until)}{opacity:1}${pct(until + 0.05)},100%{opacity:0}`));
}

// ---- timeline -------------------------------------------------------------------
const TYPE_AT = 0.7;
const TYPE_DUR = 1.9;
const ENTER = TYPE_AT + TYPE_DUR + 0.15;
const RESULT = ENTER + 0.9; // after "querying the brain…"
const D1 = RESULT + 1.0;
const D2 = D1 + 2.0;
const SUM = D2 + 1.9;

// ---- terminal pane ------------------------------------------------------------------
const tx = 32;
let term = '';
const promptY = BAR + 46;
term += `<text x="${tx}" y="${promptY}" fill="${C.violet}">~/your-project</text>`;
const cmd = 'neuroplex impact validateToken';
const cmdX = tx;
const cmdY = promptY + 22;
const cmdW = cmd.length * CH;
term += `<text x="${cmdX}" y="${cmdY}" fill="${C.green}">❯</text>`;
term += `<clipPath id="typeclip"><rect x="${cmdX + 2 * CH}" y="${cmdY - 14}" height="20" style="${run(
  kf(`0%,${pct(TYPE_AT)}{width:0;animation-timing-function:steps(${cmd.length},end)}${pct(TYPE_AT + TYPE_DUR)},100%{width:${cmdW}px}`),
)}"/></clipPath>`;
term += `<text x="${cmdX + 2 * CH}" y="${cmdY}" fill="${C.text}" clip-path="url(#typeclip)" style="${run(kf(`0%,${pct(FADE_OUT)}{opacity:1}${pct(FADE_OUT + 0.4)},100%{opacity:0}`))}" textLength="${cmdW}" lengthAdjust="spacing">${cmd}</text>`;
keyframes.push(`@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}`);
term += `<g style="${run(
  kf(`0%,${pct(TYPE_AT)}{transform:translateX(0);animation-timing-function:steps(${cmd.length},end)}${pct(TYPE_AT + TYPE_DUR)},100%{transform:translateX(${cmd.length * CH}px)}`),
)}"><g style="${between(0, ENTER)}"><rect x="${cmdX + 2 * CH + 1}" y="${cmdY - 12}" width="8" height="15" fill="${C.violet}" style="animation:blink 1s step-end infinite"/></g></g>`;

// "querying the brain…" with dots that fill in
const qY = cmdY + 30;
term += `<g style="${between(ENTER, RESULT - 0.05)}"><text x="${tx}" y="${qY}" fill="${C.muted}">querying the brain${[0, 1, 2].map((i) => `<tspan fill="${C.violet}" style="${between(ENTER + 0.15 + i * 0.2, RESULT - 0.05)}">.</tspan>`).join("")}</text></g>`;

const rowY = (i) => qY + i * 19;
const sp = (s) => s.replace(/ /g, '&#160;');
const line = (t, y, parts) =>
  `<text x="${tx}" y="${y}" style="${appear(t)}">${parts.map(([s, c]) => `<tspan fill="${c}">${sp(s)}</tspan>`).join('')}</text>`;

term += line(RESULT, rowY(0), [['target ', C.muted], ['ƒ ', C.greenSoft], ['validateToken', C.text], ['  token.ts:42', C.muted]]);
term += line(D1 - 0.25, rowY(1.6), [['● ', C.hot], ['direct', C.hot], [' · depth 1', C.muted]]);
const deps1 = [['calls', 'authMiddleware', 'middleware.ts'], ['calls', 'refreshSession', 'session.ts'], ['calls', 'login', 'login.ts']];
deps1.forEach(([rel, name, file], i) =>
  (term += line(D1 + i * 0.25, rowY(2.6 + i), [['  ← ' + rel.padEnd(6), C.muted], [name.padEnd(16), C.text], [file, C.muted]])),
);
term += line(D2 - 0.25, rowY(6), [['● ', C.violet], ['transitive', C.violet], [' · depth 2', C.muted]]);
const deps2 = [['uses', 'apiRouter', 'router.ts'], ['calls', 'UserController', 'users.ts'], ['calls', 'sessionCron', 'session.ts']];
deps2.forEach(([rel, name, file], i) =>
  (term += line(D2 + i * 0.25, rowY(7 + i), [['  ← ' + rel.padEnd(6), C.muted], [name.padEnd(16), C.text], [file, C.muted]])),
);
term += line(SUM, rowY(10.6), [['✔ ', C.green], ['6 dependents', C.text], [' across ', C.muted], ['5 files', C.text]]);
term += line(SUM + 0.3, rowY(11.6), [['  answered from the graph, no files reread', C.muted]]);

// ---- graph pane -----------------------------------------------------------------
// Balanced layout: the changed function in the middle, direct callers around it, transitive ones outside.
const N = {
  target: { x: 706, y: 258, label: 'validateToken', d: 0, side: 'below' },
  login: { x: 556, y: 162, label: 'login', d: 1 },
  auth: { x: 838, y: 176, label: 'authMiddleware', d: 1 },
  refresh: { x: 650, y: 372, label: 'refreshSession', d: 1, side: 'below' },
  router: { x: 930, y: 92, label: 'apiRouter', d: 2 },
  user: { x: 926, y: 300, label: 'UserController', d: 2, side: 'below' },
  cron: { x: 506, y: 360, label: 'sessionCron', d: 2, side: 'below' },
};
// [dependent, dependency, relation, depth, bend]
const hotEdges = [
  ['auth', 'target', 'calls', 1, -0.07],
  ['refresh', 'target', 'calls', 1, 0.07],
  ['login', 'target', 'calls', 1, 0.07],
  ['router', 'auth', 'uses', 2, -0.07],
  ['user', 'auth', 'calls', 2, 0.07],
  ['cron', 'refresh', 'calls', 2, -0.07],
];
const hot = Object.values(N);
const color = (d) => (d === 0 ? C.green : d === 1 ? C.hot : C.violet);

/** Quadratic curve from a to b, bent sideways by `bend` of its length. */
const curve = (a, b, bend) => {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const q = { x: mx - dy * bend, y: my + dx * bend };
  return { d: `M${a.x} ${a.y} Q${q.x.toFixed(1)} ${q.y.toFixed(1)} ${b.x} ${b.y}`, q, mid: { x: (a.x + 2 * q.x + b.x) / 4, y: (a.y + 2 * q.y + b.y) / 4 } };
};

// label pills (used for layout and to keep the background mesh away from them)
const pill = (n) => {
  const r = n.d === 0 ? 9 : 7;
  const w = n.label.length * 7.3 + 16;
  const y = n.side === 'below' ? n.y + r + 10 : n.y - r - 31;
  return { x: n.x - w / 2, y, w, h: 21, r };
};

// background mesh: a jittered grid, linked to near neighbours only, kept clear of the highlighted graph
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const gx0 = SPLIT + 24;
const gx1 = W - 24;
const gy0 = BAR + 36;
const gy1 = H - 44;
const segDist = (p, a, b) => {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(p.x - a.x - t * vx, p.y - a.y - t * vy);
};
const hotSegs = hotEdges.map(([f, t]) => [N[t], N[f]]);
const inPill = (p, pad) => hot.some((n) => { const b = pill(n); return p.x > b.x - pad && p.x < b.x + b.w + pad && p.y > b.y - pad && p.y < b.y + b.h + pad; });
const blocked = (p) => hot.some((n) => Math.hypot(n.x - p.x, n.y - p.y) < 30) || inPill(p, 10) || hotSegs.some(([a, b]) => segDist(p, a, b) < 16);
const bg = [];
const STEP = 46;
for (let y = gy0; y <= gy1; y += STEP * 0.87) {
  const row = Math.round((y - gy0) / (STEP * 0.87));
  for (let x = gx0 + (row % 2) * (STEP / 2); x <= gx1; x += STEP) {
    const p = { x: x + (rnd() - 0.5) * STEP * 0.55, y: y + (rnd() - 0.5) * STEP * 0.5 };
    if (p.x < gx0 || p.x > gx1 || p.y < gy0 || p.y > gy1 || rnd() < 0.1 || blocked(p)) continue;
    bg.push(p);
  }
}
const crosses = (p1, p2, p3, p4) => {
  const o = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  return o(p1, p2, p3) !== o(p1, p2, p4) && o(p3, p4, p1) !== o(p3, p4, p2);
};
const bgEdges = [];
const linkOk = (a, b) => {
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if (blocked(m) || inPill({ x: (a.x * 3 + b.x) / 4, y: (a.y * 3 + b.y) / 4 }, 6) || inPill({ x: (a.x + b.x * 3) / 4, y: (a.y + b.y * 3) / 4 }, 6)) return false;
  if (hotSegs.some(([h1, h2]) => crosses(a, b, h1, h2))) return false;
  return !bgEdges.some(([i, j]) => { const c1 = bg[i], c2 = bg[j]; return c1 !== a && c1 !== b && c2 !== a && c2 !== b && crosses(a, b, c1, c2); });
};
bg.forEach((p, i) => {
  bg.map((q, j) => ({ j, d: Math.hypot(q.x - p.x, q.y - p.y) }))
    .filter((o) => o.j > i && o.d < STEP * 1.45)
    .sort((a, b) => a.d - b.d)
    .slice(0, 2)
    .forEach((o) => { if (rnd() < 0.88 && linkOk(p, bg[o.j])) bgEdges.push([i, o.j]); });
});

// the highlighted nodes are part of the same mesh: link each one to its nearest background points
const hotLinks = [];
const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const angDiff = (x, y) => { const d = Math.abs(x - y) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
Object.entries(N).forEach(([key, n]) => {
  const own = hotSegs.filter(([a, b]) => a === n || b === n).map(([a, b]) => angle(n, a === n ? b : a));
  const others = hotSegs.filter(([a, b]) => a !== n && b !== n);
  bg.map((q, j) => ({ j, d: Math.hypot(q.x - n.x, q.y - n.y) }))
    .filter((o) => o.d < STEP * 1.7)
    .sort((a, b) => a.d - b.d)
    .filter((o) => {
      const q = bg[o.j];
      if (own.some((a) => angDiff(a, angle(n, q)) < 0.5)) return false;
      if (inPill({ x: (n.x + q.x) / 2, y: (n.y + q.y) / 2 }, 4) || inPill({ x: (n.x + 3 * q.x) / 4, y: (n.y + 3 * q.y) / 4 }, 4)) return false;
      if (others.some(([h1, h2]) => crosses(n, q, h1, h2))) return false;
      if (hotLinks.some(([, , k]) => k === o.j && false)) return false;
      return !bgEdges.some(([i, j]) => { const c1 = bg[i], c2 = bg[j]; return c1 !== q && c2 !== q && crosses(n, q, c1, c2); });
    })
    .slice(0, n.d === 0 ? 4 : 3)
    .forEach((o) => hotLinks.push([key, n, o.j]));
});

let graph = '';
// glow behind the graph
graph += `<rect x="${SPLIT}" y="${BAR}" width="${W - SPLIT}" height="${H - BAR}" fill="url(#glow)" style="${appear(RESULT, { from: 'opacity:0', to: 'opacity:1', dur: 1.2 })}"/>`;
for (const [a, b] of bgEdges) {
  graph += `<line x1="${bg[a].x.toFixed(1)}" y1="${bg[a].y.toFixed(1)}" x2="${bg[b].x.toFixed(1)}" y2="${bg[b].y.toFixed(1)}" stroke="${C.dim}" stroke-width="1" opacity=".42"/>`;
}
for (const [, n, j] of hotLinks) graph += `<line x1="${n.x}" y1="${n.y}" x2="${bg[j].x.toFixed(1)}" y2="${bg[j].y.toFixed(1)}" stroke="${C.dim}" stroke-width="1" opacity=".42"/>`;
keyframes.push(`@keyframes tw{0%,100%{opacity:.2}50%{opacity:.85}}`);
bg.forEach((p, i) => {
  graph += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.6" fill="${C.dim}"/>`;
  if (i % 7 === 0) {
    graph += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.6" fill="#8b93a5" style="animation:tw 3.4s ease-in-out ${((i * 0.41) % 3).toFixed(2)}s infinite;opacity:.2"/>`;
  }
});
// the highlighted graph, faint before the query runs
for (const [from, to, , , bend] of hotEdges) graph += `<path d="${curve(N[to], N[from], bend).d}" fill="none" stroke="${C.dim}" stroke-width="1.2" opacity=".55"/>`;
for (const n of hot) graph += `<circle cx="${n.x}" cy="${n.y}" r="3.6" fill="${C.dim}"/>`;

// shockwaves radiating from the target at each depth
const wave = (t, col) => {
  const name = kf(`0%,${pct(t)}{transform:scale(1);opacity:0}${pct(t + 0.05)}{opacity:.5}${pct(t + 1.3)},100%{transform:scale(24);opacity:0}`);
  return `<circle cx="${N.target.x}" cy="${N.target.y}" r="10" fill="none" stroke="${col}" stroke-width="1.5" vector-effect="non-scaling-stroke" style="${run(name, 'cubic-bezier(.2,.7,.3,1)')};transform-box:fill-box;transform-origin:center"/>`;
};
graph += wave(RESULT, C.green) + wave(D1 - 0.1, C.hot) + wave(D2 - 0.1, C.violet);

const nodeAt = (key) => {
  const n = N[key];
  if (n.d === 0) return RESULT;
  const idx = hotEdges.findIndex(([f]) => f === key);
  return (n.d === 1 ? D1 : D2) + (idx % 3) * 0.25 + 0.35;
};

// edges grow outward from what changed to what depends on it, then carry signals
hotEdges.forEach(([from, to, label, d, bend], i) => {
  const a = N[to]; // dependency (start)
  const b = N[from]; // dependent (end)
  const t = (d === 1 ? D1 : D2) + (i % 3) * 0.25;
  const col = color(d);
  const cv = curve(a, b, bend);
  graph += `<path id="he${i}" d="${cv.d}" fill="none" pathLength="1" stroke="${col}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1" style="${run(
    kf(`0%,${pct(t)}{stroke-dashoffset:1;opacity:1}${pct(t + 0.55)},${pct(FADE_OUT)}{stroke-dashoffset:0;opacity:1}${pct(FADE_OUT + 0.4)},100%{stroke-dashoffset:0;opacity:0}`),
    'ease-out',
  )}"/>`;
  // travelling signal along the curve
  graph += `<g style="${appear(t + 0.6)}"><circle r="2.6" fill="#fff"><animateMotion dur="1.6s" begin="${(i * 0.23).toFixed(2)}s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="linear"><mpath href="#he${i}"/></animateMotion></circle></g>`;
  // relation label on a small chip at the middle of the curve
  const lw = label.length * 6.6 + 10;
  graph += `<g style="${appear(t + 0.45)}"><rect x="${(cv.mid.x - lw / 2).toFixed(1)}" y="${(cv.mid.y - 8.5).toFixed(1)}" width="${lw.toFixed(1)}" height="17" rx="8.5" fill="${C.bg}" stroke="${col}" stroke-opacity=".35"/><text x="${cv.mid.x.toFixed(1)}" y="${(cv.mid.y + 3.8).toFixed(1)}" text-anchor="middle" font-size="10.5" font-style="italic" fill="${col}">${label}</text></g>`;
});

// nodes: halo + core + label pill
Object.entries(N).forEach(([key, n]) => {
  const t = nodeAt(key);
  const col = color(n.d);
  const p = pill(n);
  graph += `<g style="${appear(t, { from: 'opacity:0;transform:scale(.2)', to: 'opacity:1;transform:scale(1)', dur: 0.45 })};transform-origin:${n.x}px ${n.y}px">`;
  graph += `<circle cx="${n.x}" cy="${n.y}" r="${p.r * 2.7}" fill="url(#halo-${n.d})"/>`;
  graph += `<circle cx="${n.x}" cy="${n.y}" r="${p.r}" fill="${col}"/>`;
  graph += `<circle cx="${n.x}" cy="${n.y}" r="${p.r * 0.4}" fill="#fff" opacity=".85"/>`;
  graph += `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="10.5" fill="${C.bar}" stroke="${col}" stroke-opacity=".45"/>`;
  graph += `<text x="${n.x}" y="${p.y + 14.5}" text-anchor="middle" font-size="12" font-weight="600" fill="${C.text}">${n.label}</text>`;
  graph += `</g>`;
});
// the mesh around each lit node takes its colour
for (const [key, n, j] of hotLinks) graph += `<line x1="${n.x}" y1="${n.y}" x2="${bg[j].x.toFixed(1)}" y2="${bg[j].y.toFixed(1)}" stroke="${color(n.d)}" stroke-width="1" style="${appear(nodeAt(key) + 0.2, { to: 'opacity:.35', dur: 0.6 })}"/>`;
// steady pulse on the target
keyframes.push(`@keyframes pulse{0%{transform:scale(1);opacity:.7}100%{transform:scale(3.4);opacity:0}}`);
graph += `<g style="${appear(RESULT)}"><circle cx="${N.target.x}" cy="${N.target.y}" r="9" fill="none" stroke="${C.green}" stroke-width="1.5" vector-effect="non-scaling-stroke" style="animation:pulse 1.8s ease-out infinite;transform-box:fill-box;transform-origin:center"/></g>`;

// legend
const lgY = H - 22;
graph += `<g font-size="11" fill="${C.muted}" style="${appear(SUM)}">`;
[['changed', C.green, 0], ['direct', C.hot, 80], ['transitive', C.violet, 150]].forEach(([label, col, dx]) => {
  graph += `<circle cx="${SPLIT + 26 + dx}" cy="${lgY - 4}" r="4" fill="${col}"/><text x="${SPLIT + 36 + dx}" y="${lgY}">${label}</text>`;
});
graph += `</g>`;

// watermark: Neuroplex icon, bottom-right
{
  const size = 22;
  const x = W - 22 - size;
  const y = H - 16 - size;
  const k = size / 64;
  graph += `<g opacity=".9"><text x="${x - 8}" y="${y + 15}" text-anchor="end" font-size="12" font-weight="600" fill="${C.muted}">neuroplex</text>`;
  graph += `<g transform="translate(${x} ${y}) scale(${k.toFixed(4)})"><rect width="64" height="64" rx="15" fill="url(#nxbg)"/><path d="M17 47L17 17L32 32L47 47L47 17" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  graph += `<circle cx="32" cy="32" r="7" fill="#fff"/>${[[17, 47], [17, 17], [47, 47], [47, 17]].map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="5.5" fill="#fff"/>`).join('')}</g></g>`;
}

// ---- frame ------------------------------------------------------------------------
const halo = (d) =>
  `<radialGradient id="halo-${d}"><stop offset="0" stop-color="${color(d)}" stop-opacity=".45"/><stop offset="1" stop-color="${color(d)}" stop-opacity="0"/></radialGradient>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Neuroplex demo: neuroplex impact validateToken lights up every dependent of the function in the knowledge graph">
<style>
text{font-family:${MONO};font-size:13px}
${keyframes.join('\n')}
@media (prefers-reduced-motion:reduce){*{animation-duration:0s!important;animation-delay:0s!important}}
</style>
<defs>
<clipPath id="win"><rect width="${W}" height="${H}" rx="14"/></clipPath>
<pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.1" fill="${C.grid}"/></pattern>
<radialGradient id="glow" cx="${((N.target.x - SPLIT) / (W - SPLIT)).toFixed(3)}" cy="${((N.target.y - BAR) / (H - BAR)).toFixed(3)}" r=".75"><stop offset="0" stop-color="${C.violetStrong}" stop-opacity=".16"/><stop offset="1" stop-color="${C.violetStrong}" stop-opacity="0"/></radialGradient>
<linearGradient id="nxbg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#A47BFA"/><stop offset="1" stop-color="#6D28D9"/></linearGradient>
${halo(0)}${halo(1)}${halo(2)}
</defs>
<g clip-path="url(#win)">
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect x="${SPLIT}" y="${BAR}" width="${W - SPLIT}" height="${H - BAR}" fill="url(#dots)"/>
<rect width="${W}" height="${BAR}" fill="${C.bar}"/>
<line x1="0" y1="${BAR}" x2="${W}" y2="${BAR}" stroke="${C.border}"/>
<line x1="${SPLIT}" y1="${BAR}" x2="${SPLIT}" y2="${H}" stroke="${C.border}"/>
<g>${term}</g>
<g>${graph}</g>
</g>
<circle cx="24" cy="${BAR / 2}" r="6" fill="#ff5f57"/><circle cx="44" cy="${BAR / 2}" r="6" fill="#febc2e"/><circle cx="64" cy="${BAR / 2}" r="6" fill="#28c840"/>
<text x="${W / 2}" y="${BAR / 2 + 4.5}" text-anchor="middle" font-size="12.5" fill="${C.muted}">neuroplex <tspan fill="${C.dim}">—</tspan> your-project-brain</text>
<text x="${tx}" y="${BAR + 22}" font-size="11" fill="${C.dim}">TERMINAL</text>
<text x="${SPLIT + 26}" y="${BAR + 22}" font-size="11" fill="${C.dim}">KNOWLEDGE GRAPH</text>
<rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="14" fill="none" stroke="${C.border}" stroke-width="1.5"/>
</svg>
`;

const out = fileURLToPath(new URL('./neuroplex-demo.svg', import.meta.url));
writeFileSync(out, svg);
console.log(`wrote ${out} (${(svg.length / 1024).toFixed(1)} KB)`);
