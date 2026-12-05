// Per-drill stats, kept in this browser's localStorage on the phone.
// Nothing is sent anywhere. Shape: { pot: {n, right, tSum}, call: {...}, ... }
//   n = answered, right = correct, tSum = seconds spent on the correct ones.

const KEY = 'potdrill-stats';

export function loadStats(){
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    return s && typeof s === 'object' ? s : {};
  } catch { return {}; }
}

function save(stats){
  try { localStorage.setItem(KEY, JSON.stringify(stats)); } catch { /* private mode: keep in memory only */ }
}

export function recordAnswer(stats, kind, correct, secs){
  const r = stats[kind] || (stats[kind] = { n: 0, right: 0, tSum: 0 });
  r.n++;
  if (correct){ r.right++; r.tSum += secs; }
  save(stats);
}

export function resetStats(stats){
  for (const k of Object.keys(stats)) delete stats[k];
  save(stats);
}
