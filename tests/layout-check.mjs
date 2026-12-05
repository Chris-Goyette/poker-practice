// See how the table layout behaves across many random questions:
//   node tests/layout-check.mjs
// Prints how many tables needed smaller chips to fit, and any overlaps left.
// (drill.test.mjs runs the same check as a pass/fail test.)

import { GEN } from '../docs/js/generators.js';
import { layoutTable, overlaps, CHIP_SIZES } from '../docs/js/table.js';

const sizes = {}, bad = {};
let tables = 0;
for (let i = 0; i < 20000; i++){
  for (const q of [GEN.pot(), GEN.call()]){
    for (const amt of [false, true]){
      tables++;
      const L = layoutTable(q.table, amt);
      sizes[L.r] = (sizes[L.r] || 0) + 1;
      for (const o of overlaps(L)) bad[o] = (bad[o] || 0) + 1;
    }
  }
}
console.log(`${tables} tables checked. Chip size used (biggest is ${CHIP_SIZES[0]}):`);
for (const r of CHIP_SIZES) if (sizes[r]) console.log(`  ${r}: ${(sizes[r] / tables * 100).toFixed(2)}%`);
console.log(Object.keys(bad).length ? bad : 'no overlaps');
