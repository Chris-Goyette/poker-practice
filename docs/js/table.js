// The overhead table for Pot and Call questions: six seats around an oval,
// each player's bet as chips in front of their seat, the pot in the middle.

import { money } from './util.js';
import { breakdown, toStacks, stackGroupSVG, stackHeight } from './chips.js';

// Seats in clockwise order, the direction the action moves.
const CLOCKWISE = ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'];

const W = 340, H = 284, CX = 170, CY = 142;
const SEAT = { rx: 140, ry: 118, r: 21 };
const BET = { rx: 94, ry: 74 };    // where bets sit, between seat and pot
const CHIP_R = 14;

/**
 * t = { bottom, hero, villain, folded: [], bets: {POS: amount}, pot }
 * bottom = which seat is drawn at the bottom (you, when there is a "you").
 * showAmt = label the chips with dollar amounts (the beginner toggle).
 */
export function tableSVG(t, showAmt){
  const start = CLOCKWISE.indexOf(t.bottom);
  let seats = '', chips = '';

  for (let i = 0; i < 6; i++){
    const name = CLOCKWISE[(start + i) % 6];
    const a = (90 + i * 60) * Math.PI / 180;     // 90 degrees = bottom; increasing = clockwise on screen
    const cos = Math.cos(a), sin = Math.sin(a);
    const sx = CX + SEAT.rx * cos, sy = CY + SEAT.ry * sin;
    const folded = t.folded.includes(name), hero = t.hero === name;

    seats += `<g class="tl-seat${folded ? ' folded' : ''}${hero ? ' hero' : ''}">` +
      `<circle cx="${r1(sx)}" cy="${r1(sy)}" r="${SEAT.r}"/>` +
      `<text x="${r1(sx)}" y="${r1(sy + (hero ? 1 : 4))}" class="tl-pos">${name}</text>` +
      (hero ? `<text x="${r1(sx)}" y="${r1(sy + 11)}" class="tl-you">YOU</text>` : '') +
      `</g>`;

    if (name === 'BTN'){
      // Dealer button: beside the seat along the rail, so it never sits on the bet.
      const dx = sx + sin * 33 - cos * 8, dy = sy - cos * 33 - sin * 8;
      seats += `<g class="tl-dealer"><circle cx="${r1(dx)}" cy="${r1(dy)}" r="8"/><text x="${r1(dx)}" y="${r1(dy + 3.2)}">D</text></g>`;
    }

    const amt = t.bets[name];
    if (amt) chips += chipPile(CX + BET.rx * cos, CY + BET.ry * sin, amt, showAmt ? money(amt) : '');
  }

  if (t.pot) chips += chipPile(CX, CY - 2, t.pot, showAmt ? `Pot ${money(t.pot)}` : 'POT', !showAmt);

  const label = 'Poker table seen from above. The chips in front of each seat are that player’s bet' +
    (t.pot ? '; the stacks in the middle are the pot.' : '.');
  return `<svg class="tablesvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">` +
    `<ellipse cx="${CX}" cy="${CY}" rx="116" ry="94" class="tl-line"/>${seats}${chips}</svg>`;
}

/** Chips for one amount, centred on (x, y), with an optional label underneath. */
function chipPile(x, y, amount, label, quiet){
  const stacks = toStacks(breakdown(amount));
  // Sit the pile so its middle, not its base, lands on the spot.
  const tallest = Math.max(...stacks.map(s => stackHeight(s.n, CHIP_R)));
  const base = y + tallest / 2;
  let s = stackGroupSVG(x, base, stacks, CHIP_R);
  if (label) s += `<text x="${r1(x)}" y="${r1(base + 15)}" class="${quiet ? 'tl-potlab' : 'tl-amt'}">${label}</text>`;
  return s;
}

const r1 = n => +n.toFixed(1);
