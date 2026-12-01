// Generates the "The idea" diagram for the README in dark and light variants:
//   docs/assets/neuroplex-idea-dark.svg, docs/assets/neuroplex-idea-light.svg
// Animated with CSS keyframes only, so GitHub renders it inside an <img>.
// Run: node docs/assets/build-idea.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const W = 960;
const H = 290;
const LOOP = 8; // seconds

const THEMES = {
  dark: {
    bg: '#0d1117',
    card: '#151b23',
    cardBorder: '#2a313c',
    text: '#e6edf3',
    muted: '#8b949e',
    faint: '#30363d',
    code: ['#7ee787', '#79c0ff', '#ffa657', '#d2a8ff', '#8b949e'],
    violet: '#a78bfa',
    violetStrong: '#8b5cf6',
    violetSoft: 'rgba(139,92,246,.16)',
    bubbleUser: '#21262d',
    bubbleAi: 'rgba(139,92,246,.18)',
    green: '#3fb950',
  },
  light: {
    bg: '#ffffff',
    card: '#f6f8fa',
    cardBorder: '#d0d7de',
    text: '#1f2328',
    muted: '#59636e',
    faint: '#d0d7de',
    code: ['#1a7f37', '#0969da', '#bc4c00', '#8250df', '#6e7781'],
    violet: '#7c3aed',
    violetStrong: '#7c3aed',
    violetSoft: 'rgba(124,58,237,.10)',
    bubbleUser: '#eaeef2',
    bubbleAi: 'rgba(124,58,237,.12)',
    green: '#1a7f37',
  },
};

const SANS = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`;
const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;
const pct = (s) => `${((s / LOOP) * 100).toFixed(2)}%`;

function build(t) {
  let kf = [];
  let n = 0;
  const anim = (frames, timing = 'linear') => {
    const name = `a${n++}`;
    kf.push(`@keyframes ${name}{${frames}}`);
    return `animation:${name} ${LOOP}s ${timing} infinite`;
  };
  /** visible from `at` until `until`, invisible otherwise */
  const show = (at, until = LOOP - 0.5, fade = 0.3) =>
    anim(`0%,${pct(at)}{opacity:0}${pct(at + fade)},${pct(until)}{opacity:1}${pct(until + 0.3)},100%{opacity:0}`);

  let s = '';
  const card = (x, y, w, h, highlight) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${t.card}" stroke="${highlight ? t.violetStrong : t.cardBorder}" stroke-width="${highlight ? 1.5 : 1}"/>`;
  const title = (x, y, text, mono = true) =>
    `<text x="${x}" y="${y}" font-family="${mono ? MONO : SANS}" font-size="15" font-weight="600" fill="${t.text}">${text}</text>`;
  const sub = (x, y, text) => `<text x="${x}" y="${y}" font-family="${SANS}" font-size="12.5" fill="${t.muted}">${text}</text>`;

  // ---- card 1: your project ---------------------------------------------------
  const c1 = { x: 16, y: 52, w: 236, h: 190 };
  s += card(c1.x, c1.y, c1.w, c1.h);
  // folder icon
  s += `<path d="M${c1.x + 20} ${c1.y + 22}h10l4 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-28a2 2 0 0 1-2-2v-16a2 2 0 0 1 2-2z" fill="none" stroke="${t.muted}" stroke-width="1.6" stroke-linejoin="round"/>`;
  s += title(c1.x + 60, c1.y + 34, 'your-project');
  s += sub(c1.x + 60, c1.y + 52, 'source code');
  // code lines: each lights up when "read"
  const lines = [
    [0, 70, 0], [1, 110, 1], [1, 84, 2], [2, 120, 3], [2, 60, 1], [1, 96, 0], [0, 40, 4],
  ];
  lines.forEach(([indent, w, ci], i) => {
    const y = c1.y + 78 + i * 14;
    const x = c1.x + 22 + indent * 14;
    s += `<rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="${t.faint}"/>`;
    const at = 0.2 + i * 0.25;
    s += `<rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="${t.code[ci]}" style="${show(at, LOOP - 0.5, 0.25)}"/>`;
  });

  // ---- arrow 1: /neuroplex ------------------------------------------------------
  const a1 = { x1: c1.x + c1.w + 10, x2: 346 - 12, y: c1.y + c1.h / 2 };
  s += `<line x1="${a1.x1}" y1="${a1.y}" x2="${a1.x2}" y2="${a1.y}" stroke="${t.faint}" stroke-width="2"/>`;
  s += `<path d="M${a1.x2 - 7} ${a1.y - 5}L${a1.x2} ${a1.y}L${a1.x2 - 7} ${a1.y + 5}" fill="none" stroke="${t.muted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<text x="${(a1.x1 + a1.x2) / 2}" y="${a1.y - 14}" text-anchor="middle" font-family="${MONO}" font-size="13" font-weight="600" fill="${t.violet}">/neuroplex</text>`;
  s += `<text x="${(a1.x1 + a1.x2) / 2}" y="${a1.y + 24}" text-anchor="middle" font-family="${SANS}" font-size="12" fill="${t.muted}">reads &amp; maps</text>`;
  // particles: code-coloured dots travelling into the brain
  for (let i = 0; i < 4; i++) {
    const start = 0.3 + i * 0.45;
    const dur = 0.9;
    const name = `a${n++}`;
    kf.push(
      `@keyframes ${name}{0%,${pct(start)}{transform:translateX(0);opacity:0}${pct(start + 0.1)}{opacity:1}${pct(start + dur - 0.1)}{opacity:1}${pct(start + dur)},100%{transform:translateX(${a1.x2 - a1.x1 - 10}px);opacity:0}}`,
    );
    s += `<circle cx="${a1.x1 + 4}" cy="${a1.y}" r="3.5" fill="${t.code[i % 4]}" style="animation:${name} ${LOOP}s linear infinite"/>`;
  }

  // ---- card 2: the brain -------------------------------------------------------
  const c2 = { x: 346, y: 28, w: 248, h: 238 };
  s += `<rect x="${c2.x - 6}" y="${c2.y - 6}" width="${c2.w + 12}" height="${c2.h + 12}" rx="18" fill="${t.violetSoft}"/>`;
  s += card(c2.x, c2.y, c2.w, c2.h, true);
  // neuroplex mark
  {
    const k = 30 / 64;
    const ox = c2.x + 18;
    const oy = c2.y + 16;
    s += `<g transform="translate(${ox} ${oy}) scale(${k})"><rect width="64" height="64" rx="15" fill="${t.violetStrong}"/><path d="M17 47L17 17L32 32L47 47L47 17" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="7" fill="#fff"/><circle cx="17" cy="47" r="5.5" fill="#fff"/><circle cx="17" cy="17" r="5.5" fill="#fff"/><circle cx="47" cy="47" r="5.5" fill="#fff"/><circle cx="47" cy="17" r="5.5" fill="#fff"/></g>`;
  }
  s += title(c2.x + 60, c2.y + 30, 'your-project-brain');
  s += sub(c2.x + 60, c2.y + 48, 'knowledge graph');
  // mini graph
  const G = [
    [c2.x + 40, c2.y + 100], [c2.x + 92, c2.y + 82], [c2.x + 150, c2.y + 104], [c2.x + 210, c2.y + 84],
    [c2.x + 64, c2.y + 152], [c2.x + 124, c2.y + 140], [c2.x + 186, c2.y + 156], [c2.x + 226, c2.y + 128],
  ];
  const E = [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [1, 5], [5, 2], [5, 6], [2, 6], [3, 7], [6, 7]];
  E.forEach(([a, b], i) => {
    s += `<line x1="${G[a][0]}" y1="${G[a][1]}" x2="${G[b][0]}" y2="${G[b][1]}" stroke="${t.faint}" stroke-width="1.5"/>`;
    s += `<line x1="${G[a][0]}" y1="${G[a][1]}" x2="${G[b][0]}" y2="${G[b][1]}" stroke="${t.violet}" stroke-width="1.5" opacity=".7" style="${show(0.9 + i * 0.12)}"/>`;
  });
  // query highlight: node 5 is "validateToken", 1, 2, 6, 4 its dependents
  const QUERY_AT = 2.4;
  G.forEach(([x, y], i) => {
    s += `<circle cx="${x}" cy="${y}" r="4.5" fill="${t.faint}"/>`;
    s += `<circle cx="${x}" cy="${y}" r="4.5" fill="${t.violet}" style="${show(0.8 + i * 0.15)}"/>`;
  });
  [5, 1, 2, 4, 6].forEach((i, k) => {
    const [x, y] = G[i];
    const r = i === 5 ? 13 : 9;
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${i === 5 ? t.green : t.violet}" opacity=".28" style="${show(QUERY_AT + k * 0.12, 5.6, 0.2)}"/>`;
    if (i === 5) s += `<circle cx="${x}" cy="${y}" r="5.5" fill="${t.green}" style="${show(QUERY_AT, 5.6, 0.2)}"/>`;
  });
  // MCP pill
  {
    const px = c2.x + 18;
    const py = c2.y + c2.h - 46;
    const pw = c2.w - 36;
    s += `<rect x="${px}" y="${py}" width="${pw}" height="28" rx="14" fill="none" stroke="${t.cardBorder}"/>`;
    kf.push(`@keyframes live{0%,100%{opacity:1}50%{opacity:.35}}`);
    s += `<circle cx="${px + 16}" cy="${py + 14}" r="4" fill="${t.green}" style="animation:live 1.6s ease-in-out infinite"/>`;
    s += `<text x="${px + 28}" y="${py + 18.5}" font-family="${MONO}" font-size="12" fill="${t.text}">MCP server <tspan fill="${t.muted}">· live</tspan></text>`;
  }

  // ---- arrow 2: MCP queries / answers ----------------------------------------------
  const a2 = { x1: c2.x + c2.w + 12, x2: 712 - 10, y: c2.y + c2.h / 2 };
  const qy = a2.y - 9;
  const ay = a2.y + 9;
  s += `<line x1="${a2.x1 + 6}" y1="${qy}" x2="${a2.x2}" y2="${qy}" stroke="${t.faint}" stroke-width="2"/>`;
  s += `<path d="M${a2.x1 + 7} ${qy - 5}L${a2.x1} ${qy}L${a2.x1 + 7} ${qy + 5}" fill="none" stroke="${t.muted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<line x1="${a2.x1}" y1="${ay}" x2="${a2.x2 - 6}" y2="${ay}" stroke="${t.faint}" stroke-width="2"/>`;
  s += `<path d="M${a2.x2 - 7} ${ay - 5}L${a2.x2} ${ay}L${a2.x2 - 7} ${ay + 5}" fill="none" stroke="${t.muted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<text x="${(a2.x1 + a2.x2) / 2}" y="${qy - 16}" text-anchor="middle" font-family="${MONO}" font-size="13" font-weight="600" fill="${t.violet}">MCP</text>`;
  s += `<text x="${(a2.x1 + a2.x2) / 2}" y="${ay + 26}" text-anchor="middle" font-family="${SANS}" font-size="12" fill="${t.muted}">ask ⇄ answer</text>`;
  const span = a2.x2 - a2.x1 - 14;
  // query dot (right -> left)
  {
    const st = 1.4;
    const name = `a${n++}`;
    kf.push(`@keyframes ${name}{0%,${pct(st)}{transform:translateX(0);opacity:0}${pct(st + 0.1)}{opacity:1}${pct(st + 0.8)}{opacity:1}${pct(st + 0.9)},100%{transform:translateX(-${span}px);opacity:0}}`);
    s += `<circle cx="${a2.x2 - 6}" cy="${qy}" r="4" fill="${t.muted}" style="animation:${name} ${LOOP}s linear infinite"/>`;
  }
  // answer dots (left -> right)
  for (let i = 0; i < 3; i++) {
    const st = 3.2 + i * 0.18;
    const name = `a${n++}`;
    kf.push(`@keyframes ${name}{0%,${pct(st)}{transform:translateX(0);opacity:0}${pct(st + 0.1)}{opacity:1}${pct(st + 0.7)}{opacity:1}${pct(st + 0.8)},100%{transform:translateX(${span}px);opacity:0}}`);
    s += `<circle cx="${a2.x1 + 6}" cy="${ay}" r="3.5" fill="${t.violet}" style="animation:${name} ${LOOP}s linear infinite"/>`;
  }

  // ---- card 3: your AI ---------------------------------------------------------
  const c3 = { x: 712, y: 52, w: 232, h: 190 };
  s += card(c3.x, c3.y, c3.w, c3.h);
  // sparkle icon
  s += `<path d="M${c3.x + 34} ${c3.y + 18}l3.2 8.3 8.3 3.2-8.3 3.2-3.2 8.3-3.2-8.3-8.3-3.2 8.3-3.2z" fill="none" stroke="${t.muted}" stroke-width="1.6" stroke-linejoin="round"/>`;
  s += title(c3.x + 60, c3.y + 34, 'Your AI', false);
  s += sub(c3.x + 60, c3.y + 52, 'Claude, Cursor, Copilot…');
  // user bubble
  const ux = c3.x + 46;
  const uw = c3.w - 62;
  s += `<g style="${show(0.9)}"><rect x="${ux}" y="${c3.y + 72}" width="${uw}" height="44" rx="10" fill="${t.bubbleUser}"/>`;
  s += `<text x="${ux + 12}" y="${c3.y + 90}" font-family="${SANS}" font-size="12" fill="${t.text}">What breaks if I change</text>`;
  s += `<text x="${ux + 12}" y="${c3.y + 106}" font-family="${MONO}" font-size="12" fill="${t.text}">validateToken?</text></g>`;
  // AI reply
  const rx = c3.x + 16;
  const rw = c3.w - 62;
  s += `<g style="${show(4.1)}"><rect x="${rx}" y="${c3.y + 126}" width="${rw}" height="44" rx="10" fill="${t.bubbleAi}"/>`;
  s += `<text x="${rx + 12}" y="${c3.y + 144}" font-family="${SANS}" font-size="12" font-weight="600" fill="${t.violet}">6 dependents, 5 files</text>`;
  s += `<text x="${rx + 12}" y="${c3.y + 160}" font-family="${SANS}" font-size="12" fill="${t.muted}">without rereading the repo</text></g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Your AI runs /neuroplex to read and map your project into a separate brain repository with a knowledge graph and MCP server, then queries it over MCP instead of rereading the code">
<style>
${kf.join('\n')}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
${s}
</svg>
`;
}

for (const mode of ['dark', 'light']) {
  const out = fileURLToPath(new URL(`./neuroplex-idea-${mode}.svg`, import.meta.url));
  const svg = build(THEMES[mode]);
  writeFileSync(out, svg);
  console.log(`wrote ${out} (${(svg.length / 1024).toFixed(1)} KB)`);
}
