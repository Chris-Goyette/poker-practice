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

// On the table, stacks are cut in 5s: count the full stacks, times 5, plus the short one.
export const TABLE_STACK = 5;

/** Cut each denomination into stacks of at most max chips. */
export function toStacks(parts, max = MAX_STACK){
  const stacks = [];
  for (const { v, n } of parts){
    for (let left = n; left > 0; left -= max) stacks.push({ v, n: Math.min(max, left) });
  }
  return stacks;
}

export const chipTotal = stacks => stacks.reduce((a, s) => a + s.v * s.n, 0);

const f = n => +n.toFixed(2);

// How a stack is drawn, as fractions of the chip radius.
//   thick = how thick one chip looks; gap = the gap after every fifth chip.
// The face is always squashed by FLAT (the viewing angle).
const FLAT = 0.42;
export const LOOK_CHIPS = { thick: 0.3, gap: 0.2 };    // the big Chips-drill stacks
export const LOOK_TABLE = { thick: 0.5, gap: 0.38 };   // table stacks: thick chips so each one is easy to see

/**
 * One stack in a three-quarter view (looking down at the table at an angle),
 * so you can see both the chip faces and how many are stacked.
 * cx = centre, base = where the bottom chip sits, r = chip radius.
 * A gap after every 5 chips is the counting cue.
 */
export function stackSVG(cx, base, v, n, r, look = LOOK_CHIPS){
  const k = CHIPS[v];
  const h = r * look.thick, ry = r * FLAT, gap = r * look.gap;
  const sw = f(Math.max(0.9, r * 0.07));   // the dark line between chips
  let s = '';
  for (let j = 0; j < n; j++){
    const yb = base - j * h - Math.floor(j / 5) * gap;  // this chip's bottom
    const yt = yb - h;                                   // this chip's top
    // Edge band: straight sides with a curved front.
    s += `<path d="M${f(cx - r)} ${f(yt)}V${f(yb)}A${f(r)} ${f(ry)} 0 0 0 ${f(cx + r)} ${f(yb)}V${f(yt)}Z" fill="${k.c}" stroke="${k.s}" stroke-width="${sw}"/>`;
    // Edge inserts visible on the band.
    for (const o of [-0.62, 0, 0.62]){
      const d = ry * Math.sqrt(1 - o * o);
      s += `<rect x="${f(cx + o * r - r * 0.09)}" y="${f(yt + d + h * 0.2)}" width="${f(r * 0.18)}" height="${f(h * 0.6)}" fill="${k.spot}" opacity=".85"/>`;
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

/** Height a stack of n chips reaches above its base (to the top of the face). */
export function stackHeight(n, r, look = LOOK_CHIPS){
  return n * r * look.thick + Math.floor((n - 1) / 5) * r * look.gap + r * FLAT;
}

/** How far the bottom chip's curved front reaches below the base. */
export const stackDrop = r => r * FLAT;

/** Width of a row of stacks side by side. */
export const groupWidth = (count, r, gapX = 3) => count * 2 * r + (count - 1) * gapX;

/** Several stacks side by side, centred on cx, largest denomination on the left. */
export function stackGroupSVG(cx, base, stacks, r, look = LOOK_CHIPS, gapX = 3){
  const sorted = [...stacks].sort((a, b) => b.v - a.v);
  let x = cx - groupWidth(sorted.length, r, gapX) / 2 + r;
  let s = '';
  for (const st of sorted){
    s += stackSVG(x, base, st.v, st.n, r, look);
    x += 2 * r + gapX;
  }
  return s;
}

/**
 * Big stacks, each labelled with its denomination: the Chips drill, and the
 * zoomed-in view when you tap a pile on the table. The height fits the tallest stack.
 */
export function chipStacksSVG(stacks, label = 'Chip stacks to count', look = LOOK_CHIPS){
  const r = 26, col = 80;
  const sorted = [...stacks].sort((a, b) => b.v - a.v);
  const base = 10 + Math.max(...sorted.map(st => stackHeight(st.n, r, look)));
  let s = '';
  sorted.forEach((st, i) => {
    const cx = 20 + r + i * col;
    s += stackSVG(cx, base, st.v, st.n, r, look);
    s += `<text x="${cx}" y="${f(base + r * FLAT + 18)}" text-anchor="middle" class="chiplab">${money(st.v)} chips</text>`;
  });
  const w = 40 + 2 * r + (sorted.length - 1) * col;
  return `<svg class="chips" viewBox="0 0 ${w} ${f(base + 40)}" role="img" aria-label="${label}">${s}</svg>`;
}
