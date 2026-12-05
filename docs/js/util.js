// Small helpers shared by every other module. No DOM access here, so the
// question generators that use them can also run under Node for the tests.

/** Random whole number from a to b, both included. */
export const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

/** One random item from an array. Repeating an item weights it. */
export const pick = a => a[Math.floor(Math.random() * a.length)];

/** 1234 -> "$1,234" */
export const money = n => '$' + Math.round(n).toLocaleString('en-US');

/** Round to the nearest multiple of u, never below u. */
export const roundTo = (v, u) => Math.max(u, Math.round(v / u) * u);

export const sum = a => a.reduce((x, y) => x + y, 0);
