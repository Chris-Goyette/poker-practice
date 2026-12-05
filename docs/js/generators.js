// Question generators. Each returns one question object:
//   kind    which drill it belongs to (pot, call, size, odds, outs, chips)
//   lines   narration, each {s: street label, t: text without amounts, ta: text with amounts}
//   q       the question
//   answer  the correct number; tol = how far off still counts; unit = '$' or '%'
//   steps   the worked breakdown shown after answering; tip = the mental shortcut
//   table   (Pot and Call only) the overhead table: bets in front of seats, pot in the middle
//   stacks  (Chips only) the stacks to count
//
// Rule: in a table question the chips drawn must add up to the answer.
// tests/drill.test.mjs checks this on thousands of random questions.

import { rand, pick, money, roundTo, sum } from './util.js';

export const MODES = [
  { id: 'mix', label: 'Mix' },
  { id: 'pot', label: 'Pot' },
  { id: 'call', label: 'Call' },
  { id: 'size', label: 'Bet size' },
  { id: 'odds', label: 'Pot odds' },
  { id: 'outs', label: 'Outs' },
  { id: 'chips', label: 'Chips' }
];

export const KIND_LABEL = {
  pot: 'Count the pot', call: 'Amount to call', size: 'Bet sizing',
  odds: 'Pot odds', outs: 'Draw equity', chips: 'Count the chips'
};

// 6-max. Preflop action starts left of the big blind; postflop it starts with the small blind.
const PRE = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
const POST = ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'];

/** A narration line. Give withAmt only when it differs from the plain text. */
const line = (s, plain, withAmt) => ({ s, t: plain, ta: withAmt ?? plain });

export function genPot(){
  const [sb, bb] = pick([[1, 2], [1, 2], [2, 5]]);
  const oi = rand(0, 3), opener = PRE[oi];
  const open = bb === 2 ? pick([6, 7, 8, 10]) : pick([15, 20, 25]);
  const after = PRE.slice(oi + 1);
  const lines = [line('', `$${sb}/$${bb} game.`)];
  const steps = [];
  const bets = {};          // chips in front of each seat when preflop ends
  let inHand;

  if (Math.random() < 0.25){
    const tb = pick(after);
    const tbAmt = bb === 2 ? open * 3 : roundTo(open * 3, 5);
    lines.push(line('Preflop',
      `${opener} raises. ${tb} 3-bets. Everyone else folds, and ${opener} calls.`,
      `${opener} raises to ${money(open)}. ${tb} 3-bets to ${money(tbAmt)}. Everyone else folds, and ${opener} calls.`));
    bets[opener] = tbAmt; bets[tb] = tbAmt;
    const dn = [];
    if (tb !== 'SB'){ bets.SB = sb; dn.push(`SB ${money(sb)}`); }
    if (tb !== 'BB'){ bets.BB = bb; dn.push(`BB ${money(bb)}`); }
    steps.push(`${money(tbAmt)} × 2 players = ${money(tbAmt * 2)}`);
    steps.push(`Add the dead blinds (${dn.join(', ')}) = ${money(sum(Object.values(bets)))}`);
    inHand = [opener, tb];
  } else {
    const plain = [`${opener} raises.`], amt = [`${opener} raises to ${money(open)}.`];
    const callers = [];
    for (const p of after){
      const pc = p === 'BB' ? .55 : p === 'SB' ? .3 : .35;
      if (Math.random() < pc) callers.push(p);
    }
    if (!callers.length) callers.push('BB');
    bets[opener] = open;
    const dn = [];
    for (const p of after){
      let a = null;
      if (callers.includes(p)){ a = `${p} calls.`; bets[p] = open; }
      else if (p === 'SB'){ a = 'SB folds.'; bets.SB = sb; dn.push(`SB ${money(sb)}`); }
      else if (p === 'BB'){ a = 'BB folds.'; bets.BB = bb; dn.push(`BB ${money(bb)}`); }
      if (a){ plain.push(a); amt.push(a); }
    }
    const n = callers.length + 1;
    lines.push(line('Preflop', plain.join(' '), amt.join(' ')));
    steps.push(`${money(open)} × ${n} players = ${money(open * n)}`);
    if (dn.length) steps.push(`Add the dead blinds (${dn.join(', ')}) = ${money(sum(Object.values(bets)))}`);
    inHand = [opener, ...callers];
  }

  const pot = sum(Object.values(bets));
  const foldedPre = PRE.filter(p => !inHand.includes(p));

  if (Math.random() < 0.5){
    return {
      kind: 'pot', lines, q: 'What’s the pot on the flop?', answer: pot, tol: 0, unit: '$', steps,
      tip: 'Raise × players who put it in, then add any blinds that folded.',
      table: { bottom: 'BTN', hero: null, folded: foldedPre, bets, pot: 0 }
    };
  }

  // Continue to a flop bet. The preflop chips are now the pot in the middle.
  const unit = (bb === 5 || pot >= 60) ? 5 : 1;
  const bet = roundTo(pot * pick([1/3, 1/2, 2/3, 3/4]), unit);
  const post = POST.filter(p => inHand.includes(p));
  const bi = rand(0, post.length - 1), bettor = post[bi];
  const before = post.slice(0, bi), afterB = post.slice(bi + 1);
  const plain = [], amt = [];
  const both = s => { plain.push(s); amt.push(s); };
  if (before.length) both(before.length === 1 ? `${before[0]} checks.` : `${before.join(' and ')} check.`);
  plain.push(`${bettor} bets.`); amt.push(`${bettor} bets ${money(bet)}.`);
  const others = [...afterB, ...before];
  const flopBets = { [bettor]: bet };
  const res = others.map(p => Math.random() < .5);
  if (!res.some(Boolean)) res[0] = true;
  const foldedFlop = [];
  others.forEach((p, i) => {
    if (res[i]){ both(`${p} calls.`); flopBets[p] = bet; }
    else { both(`${p} folds.`); foldedFlop.push(p); }
  });
  const calls = res.filter(Boolean).length;
  const pot2 = pot + bet * (calls + 1);
  lines.push(line('Flop', plain.join(' '), amt.join(' ')));
  steps.push(`Lock in the flop pot: ${money(pot)}`);
  steps.push(`${money(bet)} × ${calls + 1} players = ${money(bet * (calls + 1))}`);
  steps.push(`${money(pot)} + ${money(bet * (calls + 1))} = ${money(pot2)}`);
  return {
    kind: 'pot', lines, q: 'What’s the pot on the turn?', answer: pot2, tol: 0, unit: '$', steps,
    tip: 'Keep a running total. Lock in the number when each street ends, then only add to it.',
    table: { bottom: 'BTN', hero: null, folded: [...foldedPre, ...foldedFlop], bets: flopBets, pot }
  };
}

export function genCall(){
  const t = rand(0, 2);

  if (t === 0){
    // You're in a blind and the button raises.
    const [sb, bb] = pick([[1, 2], [2, 5]]);
    const seat = pick(['SB', 'BB']);
    const posted = seat === 'SB' ? sb : bb;
    const raise = bb === 2 ? pick([6, 7, 8, 10, 12]) : pick([15, 20, 25, 30]);
    const sbFolds = seat === 'BB';
    return {
      kind: 'call', unit: '$', tol: 0, answer: raise - posted,
      lines: [
        line('', `$${sb}/$${bb} game. You’re in the ${seat}.`, `$${sb}/$${bb} game. You’re in the ${seat} with ${money(posted)} posted.`),
        line('', `Everyone folds to the button, who raises.${sbFolds ? ' The SB folds.' : ''}`,
          `Everyone folds to the button, who raises to ${money(raise)}.${sbFolds ? ' The SB folds.' : ''}`)
      ],
      q: 'How much more do you put in to call?',
      steps: [`${money(raise)} − ${money(posted)} already in = ${money(raise - posted)}`],
      tip: 'Your blind counts toward the call.',
      table: { bottom: seat, hero: seat, villain: 'BTN',
        folded: ['UTG', 'HJ', 'CO', ...(sbFolds ? ['SB'] : [])],
        bets: { SB: sb, BB: bb, BTN: raise }, pot: 0 }
    };
  }

  if (t === 1){
    // You bet the turn and get raised. The pot in the middle is there to ignore.
    const bet = pick([10, 15, 20, 25, 30, 40, 50, 60, 75, 100]);
    const raise = roundTo(bet * pick([2.5, 3, 3.5]), 5);
    const pot = roundTo(bet / pick([1/2, 2/3, 3/4]), 5);
    const hero = pick(PRE);
    const villain = pick(PRE.filter(p => p !== hero));
    return {
      kind: 'call', unit: '$', tol: 0, answer: raise - bet,
      lines: [
        line('Turn', `You bet, and ${villain} raises.`, `You bet ${money(bet)}, and ${villain} raises to ${money(raise)}.`)
      ],
      q: 'How much more to call?',
      steps: [`${money(raise)} − your ${money(bet)} = ${money(raise - bet)}`],
      tip: 'Raises are stated as the total. Subtract what you’ve already bet this street. The pot doesn’t change the answer.',
      table: { bottom: hero, hero, villain, folded: PRE.filter(p => p !== hero && p !== villain),
        bets: { [hero]: bet, [villain]: raise }, pot }
    };
  }

  // You open and the button 3-bets.
  const open = pick([6, 7, 8, 10, 12, 15]);
  const tb = Math.round(open * pick([3, 3.5]));
  const hero = pick(['UTG', 'HJ', 'CO']);
  return {
    kind: 'call', unit: '$', tol: 0, answer: tb - open,
    lines: [
      line('', '$1/$2 game.'),
      line('Preflop', `You raise from ${hero}. The button 3-bets, and the blinds fold.`,
        `You raise to ${money(open)} from ${hero}. The button 3-bets to ${money(tb)}, and the blinds fold.`)
    ],
    q: 'How much more to call?',
    steps: [`${money(tb)} − your ${money(open)} = ${money(tb - open)}`],
    tip: 'The 3-bet amount is the total, so you only add the difference.',
    table: { bottom: hero, hero, villain: 'BTN', folded: PRE.filter(p => p !== hero && p !== 'BTN'),
      bets: { [hero]: open, BTN: tb, SB: 1, BB: 2 }, pot: 0 }
  };
}

export function genSize(){
  const f = pick([{ n: '½', v: 1/2 }, { n: '⅓', v: 1/3 }, { n: '⅔', v: 2/3 }, { n: '¾', v: 3/4 }, { n: 'pot', v: 1 }]);
  const pot = rand(4, 60) * 5;
  const ans = pot * f.v;
  const h = pot / 2, third = pot / 3;
  let steps;
  if (f.n === '½') steps = [`${money(pot)} ÷ 2 = ${money(h)}`];
  else if (f.n === '⅓') steps = [`${money(pot)} ÷ 3 ≈ ${money(third)}`];
  else if (f.n === '⅔') steps = [`A third is about ${money(third)}`, `Double it ≈ ${money(ans)}`];
  else if (f.n === '¾') steps = [`Half is ${money(h)}`, `Plus half of that (${money(h / 2)}) ≈ ${money(ans)}`];
  else steps = [`A pot-sized bet is the pot: ${money(pot)}`];
  return {
    kind: 'size', unit: '$', tol: Math.max(2, ans * .05), answer: Math.round(ans),
    lines: [line('', `The pot is ${money(pot)}.`)],
    q: f.n === 'pot' ? 'You want to bet the pot. How much?' : `You want to bet ${f.n} pot. How much?`,
    steps, tip: 'Close is fine at the table. Round to an amount that’s easy to cut from your chips.'
  };
}

export function genOdds(){
  const f = pick([{ n: '⅓ pot', v: 1/3 }, { n: '½ pot', v: 1/2 }, { n: '⅔ pot', v: 2/3 }, { n: '¾ pot', v: 3/4 }, { n: 'pot', v: 1 }, { n: '2× pot', v: 2 }]);
  const pot = rand(6, 40) * 5;
  const bet = Math.round(pot * f.v);
  const final = pot + bet * 2;
  const need = bet / final * 100;
  return {
    kind: 'odds', unit: '%', tol: 3, answer: Math.round(need),
    lines: [line('', `The pot is ${money(pot)}.`), line('', `Villain bets ${money(bet)}, about ${f.n}.`)],
    q: 'What equity do you need to call?',
    steps: [`You call ${money(bet)} to end up with a ${money(final)} pot`, `${money(bet)} ÷ ${money(final)} ≈ ${Math.round(need)}%`],
    tip: 'Memorize the chart instead: ⅓ pot 20%, ½ pot 25%, ⅔ pot 29%, pot 33%, 2× pot 40%.'
  };
}

export function genOuts(){
  const d = pick([
    { n: 'a flush draw', o: 9, why: '13 cards of your suit, minus the 4 you can see' },
    { n: 'an open-ended straight draw', o: 8, why: '4 cards on each end' },
    { n: 'a gutshot straight draw', o: 4, why: '4 cards fill the middle' },
    { n: 'two overcards', o: 6, why: '3 cards to pair each one' },
    { n: 'a flush draw plus an open-ended straight draw', o: 15, why: '9 flush outs + 8 straight outs, minus 2 counted twice' },
    { n: 'a flush draw plus a gutshot', o: 12, why: '9 flush outs + 4 gutshot outs, minus 1 counted twice' }
  ]);
  const flop = Math.random() < .6;
  const mult = flop ? 4 : 2;
  const ans = d.o * mult;
  return {
    kind: 'outs', unit: '%', tol: 4, answer: ans,
    lines: [line('', `You have ${d.n} on the ${flop ? 'flop' : 'turn'}.`)],
    q: flop ? 'Roughly what’s your equity by the river?' : 'Roughly what’s your equity on the river card?',
    steps: [`${d.o} outs (${d.why})`, `${d.o} × ${mult} ≈ ${ans}%`],
    tip: flop && d.o > 8 ? 'With lots of outs, the ×4 rule runs a few points high. Good enough at the table.'
      : (flop ? 'Two cards to come, so ×4.' : 'One card to come, so ×2.')
  };
}

export function genChips(){
  const set = pick([[1, 5], [1, 5], [5, 25], [1, 5, 25], [5, 25, 100]]);
  const stacks = set.map(v => ({ v, n: rand(2, 20) }));
  const total = stacks.reduce((a, s) => a + s.v * s.n, 0);
  return {
    kind: 'chips', unit: '$', tol: 0, answer: total, stacks, lines: [],
    q: 'How much is here?',
    steps: [...stacks.map(s => `${s.n} × ${money(s.v)} = ${money(s.n * s.v)}`), `Together: ${money(total)}`],
    tip: 'Count tall stacks in fives using the gaps. At a live table, stacks are usually cut in 20s.'
  };
}

export const GEN = { pot: genPot, call: genCall, size: genSize, odds: genOdds, outs: genOuts, chips: genChips };
const MIX_POOL = ['pot', 'pot', 'call', 'size', 'size', 'odds', 'outs', 'chips'];

/** A fresh question for a drill; 'mix' picks a weighted random drill. */
export function nextQuestion(mode){
  return GEN[mode === 'mix' ? pick(MIX_POOL) : mode]();
}
