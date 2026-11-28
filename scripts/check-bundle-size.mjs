// Bundle budget (PRD §7, RFC §7.5): first playable load under 4 MB.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LIMIT = 4 * 1024 * 1024;
const dir = 'apps/game/dist';

function total(d) {
  return readdirSync(d).reduce((sum, f) => {
    const p = join(d, f);
    const s = statSync(p);
    if (s.isDirectory()) return sum + total(p);
    return f.endsWith('.map') ? sum : sum + s.size;
  }, 0);
}

const size = total(dir);
const mb = (size / 1024 / 1024).toFixed(2);
if (size > LIMIT) {
  console.error(`Game bundle is ${mb} MB, over the 4 MB budget.`);
  process.exit(1);
}
console.log(`Game bundle: ${mb} MB (budget 4 MB)`);
