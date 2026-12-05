// The overhead table for Pot and Call questions: six seats around an oval,
// each player's bet as chips in front of their seat, the pot in the middle.
//
// layoutTable() works out where everything goes as plain numbers; tableSVG()
// draws that layout. The rule the layout keeps: no pile of chips touches
// another pile, a seat, the dealer button or the edge (the tests check this).

import { money } from './util.js';
import { breakdown, toStacks, stackGroupSVG, stackHeight, stackDrop, groupWidth, LOOK_TABLE, TABLE_STACK } from './chips.js';

// Seats in clockwise order, the direction the action moves.
const CLOCKWISE = ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'];

// A tall oval: portrait phones have more height than width to spare.
export const W = 340, H = 330;
const CX = 170, CY = 165;
const SEAT = { rx: 148, ry: 145, r: 18 };
const DEALER_R = 8;
const LABEL_H = 15;                 // room under a pile for its label
const CLEAR = 7;                    // gap kept around each pile when placing it

// Chip sizes to try, biggest first. Almost every table fits at the first size;
// a crowded multiway pot steps down until everything fits without touching.
export const CHIP_SIZES = [18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8];

/**
 * t = { bottom, hero, villain, folded: [], bets: {POS: amount}, pot }
 * Returns { r, seats, dealer, piles }, each pile with its bounding box.
 */
export function layoutTable(t, showAmt){
  let L;
  for (const r of CHIP_SIZES){
    L = layoutAt(t, showAmt, r);
    if (!overlaps(L).length) return L;
  }
  return L;
}

function layoutAt(t, showAmt, r){
  const start = CLOCKWISE.indexOf(t.bottom);
  const seats = [], piles = [];
  let dealer = null;

  for (let i = 0; i < 6; i++){
    const name = CLOCKWISE[(start + i) % 6];
    const a = (90 + i * 60) * Math.PI / 180;     // 90 degrees = bottom; increasing = clockwise on screen
    const cos = Math.cos(a), sin = Math.sin(a);
    const x = CX + SEAT.rx * cos, y = CY + SEAT.ry * sin;
    seats.push({ name, x, y, folded: t.folded.includes(name), hero: t.hero === name });
    // Dealer button: beside the seat along the rail, so it never sits on the bet.
    if (name === 'BTN') dealer = { x: x + sin * 31 - cos * 6, y: y - cos * 31 - sin * 6 };
  }

  // Each bet goes as close to its own seat as it fits, which keeps the middle free for the pot.
  for (const seat of seats){
    const amt = t.bets[seat.name];
    if (!amt) continue;
    const dx = CX - seat.x, dy = CY - seat.y, len = Math.hypot(dx, dy);
    let p;
    for (let d = SEAT.r; d < len; d += 1){
      p = pile(seat.name, seat.x + dx / len * d, seat.y + dy / len * d, amt, showAmt ? money(amt) : '', false, r);
      if (!near(p.box, seat.x, seat.y, SEAT.r + CLEAR) && !(dealer && near(p.box, dealer.x, dealer.y, DEALER_R + CLEAR)) &&
          !piles.some(q => boxesNear(p.box, q.box, CLEAR))) break;
    }
    piles.push(p);
  }

  // The pot goes in the middle, or the nearest free spot to it if the bets crowd the centre.
  if (t.pot){
    const lab = showAmt ? `Pot ${money(t.pot)}` : 'POT';
    let best = pile('pot', CX, CY, t.pot, lab, !showAmt, r);
    search:
    for (let ring = 0; ring <= 90; ring += 3){
      const steps = ring ? 24 : 1;
      for (let k = 0; k < steps; k++){
        const a = k / steps * 2 * Math.PI;
        const cand = pile('pot', CX + ring * Math.cos(a), CY + ring * Math.sin(a), t.pot, lab, !showAmt, r);
        if (!piles.some(q => boxesNear(cand.box, q.box, CLEAR))){ best = cand; break search; }
      }
    }
    piles.push(best);
  }
  return { r, seats, dealer, piles };
}

/** One pile of chips centred on (x, y): its stacks, where its base sits, and its box. */
function pile(key, x, y, amount, label, quiet, r){
  const stacks = toStacks(breakdown(amount), TABLE_STACK);
  const w = groupWidth(stacks.length, r);
  const h = Math.max(...stacks.map(s => stackHeight(s.n, r, LOOK_TABLE)));
  const drop = stackDrop(r) + (label ? LABEL_H : 0);
  const base = y + (h - drop) / 2;     // centre the whole pile, label included, on the spot
  return { key, amount, stacks, x, base, label, quiet,
    box: { left: x - w / 2, right: x + w / 2, top: base - h, bottom: base + drop } };
}

/** Every overlap in a layout, as readable strings. Empty means the table is clean. */
export function overlaps(L, margin = 2){
  const out = [];
  L.piles.forEach((p, i) => {
    const b = p.box;
    if (b.left < 0 || b.top < 0 || b.right > W || b.bottom > H) out.push(`${p.key} off the table`);
    for (const q of L.piles.slice(i + 1)) if (boxesNear(b, q.box, margin)) out.push(`${p.key} touches ${q.key}`);
    for (const s of L.seats) if (near(b, s.x, s.y, SEAT.r + margin)) out.push(`${p.key} touches seat ${s.name}`);
    if (L.dealer && near(b, L.dealer.x, L.dealer.y, DEALER_R + margin)) out.push(`${p.key} touches the dealer button`);
  });
  return out;
}

const boxesNear = (a, b, m) => a.left < b.right + m && b.left < a.right + m && a.top < b.bottom + m && b.top < a.bottom + m;

/** Does a box come within d of a point? (Exact box-to-circle distance.) */
function near(b, x, y, d){
  const nx = Math.max(b.left, Math.min(x, b.right)), ny = Math.max(b.top, Math.min(y, b.bottom));
  return Math.hypot(x - nx, y - ny) < d;
}

/** The table as SVG text. Each pile is a tap target with data-pile="SEAT" or "pot". */
export function tableSVG(t, showAmt){
  const L = layoutTable(t, showAmt);
  let s = `<ellipse cx="${CX}" cy="${CY}" rx="120" ry="118" class="tl-line"/>`;

  for (const seat of L.seats){
    s += `<g class="tl-seat${seat.folded ? ' folded' : ''}${seat.hero ? ' hero' : ''}">` +
      `<circle cx="${r1(seat.x)}" cy="${r1(seat.y)}" r="${SEAT.r}"/>` +
      `<text x="${r1(seat.x)}" y="${r1(seat.y + (seat.hero ? 1 : 4))}" class="tl-pos">${seat.name}</text>` +
      (seat.hero ? `<text x="${r1(seat.x)}" y="${r1(seat.y + 10.5)}" class="tl-you">YOU</text>` : '') +
      `</g>`;
  }
  const d = L.dealer;
  if (d) s += `<g class="tl-dealer"><circle cx="${r1(d.x)}" cy="${r1(d.y)}" r="${DEALER_R}"/><text x="${r1(d.x)}" y="${r1(d.y + 3.2)}">D</text></g>`;

  for (const p of L.piles){
    const b = p.box, pad = 6;
    s += `<g class="pile" data-pile="${p.key}" role="button" aria-label="Zoom in on ${p.key === 'pot' ? 'the pot' : p.key + '’s chips'}">` +
      // An invisible rectangle a little bigger than the chips, so they're easy to tap.
      `<rect x="${r1(b.left - pad)}" y="${r1(b.top - pad)}" width="${r1(b.right - b.left + 2 * pad)}" height="${r1(b.bottom - b.top + 2 * pad)}" fill="transparent"/>` +
      stackGroupSVG(p.x, p.base, p.stacks, L.r, LOOK_TABLE) +
      (p.label ? `<text x="${r1(p.x)}" y="${r1(p.base + stackDrop(L.r) + 11)}" class="${p.quiet ? 'tl-potlab' : 'tl-amt'}">${p.label}</text>` : '') +
      `</g>`;
  }
  s += `<text x="4" y="${H - 4}" class="tl-hint">Tap chips to zoom</text>`;

  const label = 'Poker table seen from above. The chips in front of each seat are that player’s bet' +
    (t.pot ? '; the stacks in the middle are the pot.' : '.') + ' Tap a pile to zoom in.';
  return `<svg class="tablesvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${s}</svg>`;
}

const r1 = n => +n.toFixed(1);
