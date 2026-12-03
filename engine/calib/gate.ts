// CI gate: fail if any pool type's median error rose more than 0.5pp over the baseline,
// or if a constant-product type's median breaks the 2% target.
import { readFileSync, existsSync, copyFileSync } from 'node:fs';
const dir = new URL('./', import.meta.url);
const latest = JSON.parse(readFileSync(new URL('latest.json', dir), 'utf8'));
const basePath = new URL('baseline.json', dir);
if (process.argv.includes('--set-baseline') || !existsSync(basePath)) {
  copyFileSync(new URL('latest.json', dir), basePath); console.log('baseline set'); process.exit(0);
}
const base = JSON.parse(readFileSync(basePath, 'utf8'));
let fail = false;
for (const [k, v] of Object.entries<any>(latest.types)) {
  const b = base.types[k]; const d = b ? v.medianPct - b.medianPct : 0;
  const bad = d > 0.5 || v.medianPct > 2;
  if (bad) fail = true;
  console.log(`${bad ? 'FAIL' : 'ok  '} ${k}: median ${v.medianPct}% (base ${b?.medianPct ?? '-'}%, Δ ${d.toFixed(3)}pp) p90 ${v.p90Pct}% n=${v.n}`);
}
process.exit(fail ? 1 : 0);
