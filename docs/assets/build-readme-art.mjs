// Generates the README hero banner and benchmark cards, dark and light:
//   docs/assets/neuroplex-hero-{dark,light}.svg
//   docs/assets/neuroplex-benchmark-{dark,light}.svg
// Pure SVG + CSS keyframes, so GitHub renders them inside an <img>.
// Run: node docs/assets/build-readme-art.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const SANS = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`;
const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;

const THEMES = {
  dark: {
    card: '#0d1117',
    border: '#30363d',
    glow: '#8b5cf6',
    glowOpacity: 0.28,
    edge: '#2b2840',
    node: '#3b3658',
    hot: '#a78bfa',
    bracket: '#8b5cf6',
    text: '#e6edf3',
    muted: '#8b949e',
    pill: '#161b22',
    pillBorder: '#30363d',
    barBase: '#30363d',
    good: '#a78bfa',
    goodStrong: '#8b5cf6',
    logo: 'neuroplex-logo-dark.svg',
  },
  light: {
    card: '#fbfaff',
    border: '#e4defc',
    glow: '#8b5cf6',
    glowOpacity: 0.16,
    edge: '#e4ddfb',
    node: '#d6cbf8',
    hot: '#8b5cf6',
    bracket: '#7c3aed',
    text: '#1f2328',
    muted: '#59636e',
    pill: '#ffffff',
    pillBorder: '#e4defc',
    barBase: '#e6e1f5',
    good: '#8b5cf6',
    goodStrong: '#7c3aed',
    logo: 'neuroplex-logo-light.svg',
  },
};

// ---- hero banner ----------------------------------------------------------------
function hero(t) {
  const W = 1200;
  const H = 360;
  let s = '';
  let css = '';

  // graph backdrop, kept clear in the middle
  let seed = 29;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pts = [];
  let guard = 0;
  while (pts.length < 64 && guard++ < 5000) {
    const x = 20 + rnd() * (W - 40);
    const y = 20 + rnd() * (H - 40);
    if (Math.abs(x - W / 2) < 360 && Math.abs(y - H / 2) < 120) continue;
    if (pts.some((p) => Math.hypot(p.x - x, p.y - y) < 62)) continue;
    pts.push({ x, y });
  }
  const seen = new Set();
  pts.forEach((p, i) => {
    pts
      .map((q, j) => ({ j, d: Math.hypot(q.x - p.x, q.y - p.y) }))
      .filter((o) => o.j !== i && o.d < 150)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
      .forEach(({ j }) => {
        const k = [Math.min(i, j), Math.max(i, j)].join();
        if (seen.has(k)) return;
        seen.add(k);
        s += `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${pts[j].x.toFixed(1)}" y2="${pts[j].y.toFixed(1)}" stroke="${t.edge}" stroke-width="1.4"/>`;
      });
  });
  css += `@keyframes tw{0%,100%{opacity:.15}50%{opacity:1}}`;
  pts.forEach((p, i) => {
    s += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="${t.node}"/>`;
    if (i % 5 === 0) {
      const delay = ((i * 0.37) % 4).toFixed(2);
      s += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.2" fill="${t.hot}" style="animation:tw 4s ease-in-out ${delay}s infinite;opacity:.15"/>`;
    }
  });

  // logo (nested svg from the brand file)
  const logo = readFileSync(here(`./brand/${t.logo}`), 'utf8');
  const [, lw, lh] = logo.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
  const inner = logo.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const LW = 520;
  const LH = (lh / lw) * LW;
  const ly = H / 2 - LH / 2 - 34;
  const logoSvg = `<svg x="${(W - LW) / 2}" y="${ly}" width="${LW}" height="${LH}" viewBox="0 0 ${lw} ${lh}">${inner}</svg>`;

  // tagline + pills
  const tag = `<text x="${W / 2}" y="${ly + LH + 34}" text-anchor="middle" font-family="${SANS}" font-size="24" fill="${t.muted}">A plug-and-play brain for your AI</text>`;
  const pills = ['knowledge graph', 'MCP server', 'any AI assistant', 'free and open source'];
  const pw = pills.map((p) => p.length * 7.6 + 34);
  const gap = 10;
  let px = W / 2 - (pw.reduce((a, b) => a + b, 0) + gap * (pills.length - 1)) / 2;
  const py = ly + LH + 58;
  let pillSvg = '';
  pills.forEach((p, i) => {
    pillSvg += `<rect x="${px}" y="${py}" width="${pw[i]}" height="30" rx="15" fill="${t.pill}" stroke="${t.pillBorder}"/>`;
    pillSvg += `<circle cx="${px + 15}" cy="${py + 15}" r="3.5" fill="${t.hot}"/>`;
    pillSvg += `<text x="${px + 25}" y="${py + 19.5}" font-family="${MONO}" font-size="12.5" fill="${t.text}">${p}</text>`;
    px += pw[i] + gap;
  });

  // corner brackets
  const b = 26;
  const m = 22;
  const br = (x, y, dx, dy) => `<path d="M${x} ${y + dy * b}V${y}H${x + dx * b}" fill="none" stroke="${t.bracket}" stroke-width="2.5" stroke-linecap="round"/>`;
  const brackets = br(m, m, 1, 1) + br(W - m, m, -1, 1) + br(m, H - m, 1, -1) + br(W - m, H - m, -1, -1);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Neuroplex: a plug-and-play brain for your AI">
<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs><radialGradient id="glow" cx="50%" cy="46%" r="50%"><stop offset="0" stop-color="${t.glow}" stop-opacity="${t.glowOpacity}"/><stop offset="1" stop-color="${t.glow}" stop-opacity="0"/></radialGradient>
<clipPath id="card"><rect width="${W}" height="${H}" rx="20"/></clipPath></defs>
<g clip-path="url(#card)">
<rect width="${W}" height="${H}" fill="${t.card}"/>
${s}
<rect width="${W}" height="${H}" fill="url(#glow)"/>
</g>
<rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="20" fill="none" stroke="${t.border}" stroke-width="1.5"/>
${brackets}
${logoSvg}
${tag}
${pillSvg}
</svg>
`;
}

// ---- benchmark cards ----------------------------------------------------------------
function benchmark(t) {
  const W = 1200;
  const H = 230;
  const cards = [
    { big: '100%', label: 'answer quality', from: 94, to: 100, note: 'gold facts found, vs 94% without' },
    { big: '2×', label: 'impact accuracy', from: 50, to: 100, note: '"what breaks in the frontend?" 50% → 100%' },
    { big: '−18%', label: 'time to answer', from: 100, to: 82, note: '14.8 s → 12.1 s', lowerIsBetter: true },
    { big: '−21%', label: 'tool turns', from: 100, to: 79, note: '4.5 → 3.6 turns per question', lowerIsBetter: true },
  ];
  const gap = 18;
  const cw = (W - gap * (cards.length - 1)) / cards.length;
  const LOOP = 6;
  let css = '';
  let s = '';
  cards.forEach((c, i) => {
    const x = i * (cw + gap);
    s += `<rect x="${x + 0.75}" y=".75" width="${cw - 1.5}" height="${H - 1.5}" rx="16" fill="${t.card}" stroke="${t.border}" stroke-width="1.5"/>`;
    s += `<text x="${x + 24}" y="76" font-family="${SANS}" font-size="50" font-weight="700" fill="${t.goodStrong}">${c.big}</text>`;
    s += `<text x="${x + 24}" y="106" font-family="${SANS}" font-size="17" font-weight="600" fill="${t.text}">${c.label}</text>`;
    // bars: without brain vs with brain
    const bx = x + 24;
    const bw = cw - 48;
    const rows = [
      { y: 132, label: 'without', v: c.from, color: t.muted, base: true },
      { y: 160, label: 'with brain', v: c.to, color: t.good },
    ];
    rows.forEach((r, k) => {
      const w = (bw - 84) * (r.v / 100);
      s += `<text x="${bx}" y="${r.y + 9}" font-family="${MONO}" font-size="11.5" fill="${t.muted}">${r.label}</text>`;
      s += `<rect x="${bx + 84}" y="${r.y}" width="${bw - 84}" height="10" rx="5" fill="${t.barBase}"/>`;
      const name = `b${i}${k}`;
      const start = (0.2 + i * 0.25 + k * 0.15) / LOOP;
      css += `@keyframes ${name}{0%,${(start * 100).toFixed(1)}%{width:0}${((start + 0.18) * 100).toFixed(1)}%,100%{width:${w.toFixed(1)}px}}`;
      s += `<rect x="${bx + 84}" y="${r.y}" width="${w.toFixed(1)}" height="10" rx="5" fill="${r.base ? t.muted : t.good}" opacity="${r.base ? 0.55 : 1}" style="animation:${name} ${LOOP}s cubic-bezier(.2,.8,.2,1) 1 forwards"/>`;
    });
    s += `<text x="${x + 24}" y="${H - 22}" font-family="${SANS}" font-size="12.5" fill="${t.muted}">${c.note}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Benchmark on fastapi/full-stack-fastapi-template: 100% answer quality versus 94%, impact questions 50% to 100%, 18% faster, 21% fewer tool turns">
<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
${s}
</svg>
`;
}

for (const mode of ['dark', 'light']) {
  for (const [name, fn] of [['hero', hero], ['benchmark', benchmark]]) {
    const out = here(`./neuroplex-${name}-${mode}.svg`);
    const svg = fn(THEMES[mode]);
    writeFileSync(out, svg);
    console.log(`wrote neuroplex-${name}-${mode}.svg (${(svg.length / 1024).toFixed(1)} KB)`);
  }
}
