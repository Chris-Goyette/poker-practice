// Chips: how an amount becomes chips, and how a stack of chips is drawn.
// Everything here returns plain data or SVG text, never touches the page.

import { money } from './util.js';

// Casino standard: $1 white, $5 red, $25 green, $100 black.
// c = face colour, s = edge/outline, spot = the edge inserts.
export const CHIPS = {
  1:   { c: '#EFEEE7', s: '#8C9893', spot: '#2E5EA6' },
  5:   { c: '#C8352B', s: '#7A1E18', spot: '#F6F2F0' },
  25:  { c: '#2E8A56', s: '#184F31', spot: '#F6F2F0' },
  100: { c: '#262626', s: '#050505', spot: '#F6F2F0' }
};

// Live tables cut stacks in 20s, so no drawn stack is ever taller.
export const MAX_STACK = 20;

/**
 * Split an amount into chips the way a player would push it out:
 * greens only from $50 up and blacks only from $200 up, so smaller bets
 * stay in reds and whites and give you something to count.
 * Returns [{v: denomination, n: count}], largest denomination first.
 */
export function breakdown(amount){
  const denoms = [100, 25, 5, 1].filter(v =>
    v <= 5 || (v === 25 && amount >= 50) || (v === 100 && amount >= 200));
  let left = Math.round(amount);
  const out = [];
  for (const v of denoms){
    const n = Math.floor(left / v);
    if (n){ out.push({ v, n }); left -= n * v; }
  }
  return out;
}

/** Cut each denomination into stacks of at most MAX_STACK chips. */
export function toStacks(parts){
  const stacks = [];
  for (const { v, n } of parts){
    for (let left = n; left > 0; left -= MAX_STACK) stacks.push({ v, n: Math.min(MAX_STACK, left) });
  }
  return stacks;
}

export const chipTotal = stacks => stacks.reduce((a, s) => a + s.v * s.n, 0);

const f = n => +n.toFixed(2);

// Chip proportions, as fractions of the chip radius.
const THICK = 0.3;   // how thick one chip looks
const FLAT = 0.42;   // how squashed the face looks (the viewing angle)
const GAP5 = 0.2;    // the gap after every fifth chip

/**
 * One stack in a three-quarter view (looking down at the table at an angle),
 * so you can see both the chip faces and how many are stacked.
 * cx = centre, base = where the bottom chip sits, r = chip radius.
 * A small gap after every 5 chips is the counting cue.
 */
export function stackSVG(cx, base, v, n, r){
  const k = CHIPS[v];
  const h = r * THICK, ry = r * FLAT, gap = r * GAP5;
  const sw = f(Math.max(0.6, r * 0.05));
  let s = '';
  for (let j = 0; j < n; j++){
    const yb = base - j * h - Math.floor(j / 5) * gap;  // this chip's bottom
    const yt = yb - h;                                   // this chip's top
    // Edge band: straight sides with a curved front.
    s += `<path d="M${f(cx - r)} ${f(yt)}V${f(yb)}A${f(r)} ${f(ry)} 0 0 0 ${f(cx + r)} ${f(yb)}V${f(yt)}Z" fill="${k.c}" stroke="${k.s}" stroke-width="${sw}"/>`;
    // Edge inserts visible on the band.
    for (const o of [-0.62, 0, 0.62]){
      const d = ry * Math.sqrt(1 - o * o);
      s += `<rect x="${f(cx + o * r - r * 0.09)}" y="${f(yt + d + h * 0.18)}" width="${f(r * 0.18)}" height="${f(h * 0.64)}" fill="${k.spot}" opacity=".85"/>`;
    }
    // Face. Every chip gets one; the next chip up paints over it, so only
    // the top chip's face (and a sliver at each 5-chip gap) stays visible.
    s += `<ellipse cx="${f(cx)}" cy="${f(yt)}" rx="${f(r)}" ry="${f(ry)}" fill="${k.c}" stroke="${k.s}" stroke-width="${sw}"/>`;
    if (j === n - 1){
      s += `<ellipse cx="${f(cx)}" cy="${f(yt)}" rx="${f(r * 0.84)}" ry="${f(ry * 0.84)}" fill="none" stroke="${k.spot}" stroke-width="${f(r * 0.16)}" pathLength="60" stroke-dasharray="5 5" opacity=".9"/>`;
      s += `<ellipse cx="${f(cx)}" cy="${f(yt)}" rx="${f(r * 0.56)}" ry="${f(ry * 0.56)}" fill="none" stroke="${k.spot}" stroke-width="${f(r * 0.06)}" opacity=".7"/>`;
    }
  }
  return s;
}

/** Height a stack of n chips reaches above its base, for layout. */
export function stackHeight(n, r){
  return n * r * THICK + Math.floor((n - 1) / 5) * r * GAP5 + r * FLAT;
}

/** Several stacks side by side, centred on cx, largest denomination on the left. */
export function stackGroupSVG(cx, base, stacks, r, gapX = 3){
  const sorted = [...stacks].sort((a, b) => b.v - a.v);
  const width = sorted.length * 2 * r + (sorted.length - 1) * gapX;
  let x = cx - width / 2 + r;
  let s = '';
  for (const st of sorted){
    s += stackSVG(x, base, st.v, st.n, r);
    x += 2 * r + gapX;
  }
  return s;
}

/** The big stacks for the Chips drill, each labelled with its denomination. */
export function chipStacksSVG(stacks){
  const r = 26, col = 80, base = 178;
  let s = '';
  stacks.forEach((st, i) => {
    const cx = 20 + r + i * col;
    s += stackSVG(cx, base, st.v, st.n, r);
    s += `<text x="${cx}" y="${base + r * FLAT + 18}" text-anchor="middle" class="chiplab">${money(st.v)} chips</text>`;
  });
  const w = 40 + 2 * r + (stacks.length - 1) * col;
  return `<svg class="chips" viewBox="0 0 ${w} ${base + 40}" role="img" aria-label="Chip stacks to count">${s}</svg>`;
}
