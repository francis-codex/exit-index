// Calibration: local CP maths vs Jupiter quote pinned to the same pool, by pool type.
// Writes aggregates only (no CoinGecko fields) to calib/latest.json.
import { DatabaseSync } from 'node:sqlite';
import { homedir } from 'node:os';
import { writeFileSync } from 'node:fs';
import { readPool, sellOnPool } from '../src/reserves.ts';
import { quote, JUP_DEX } from '../src/jupiter.ts';
import { probeFee } from '../src/index.ts';

const PER_TYPE = Number(process.env.PER_TYPE ?? 15);
const SIZES = [0.001, 0.01, 0.05];
const db = new DatabaseSync(`${homedir()}/longtail/data/trades.db`, { readOnly: true });
const rows = db.prepare(`SELECT address, dex, substr(base, 8) mint FROM pools WHERE dex IN ('raydium','pumpswap','pump-fun') ORDER BY random()`).all() as any[];
const per: Record<string, number> = {}, errs: Record<string, number[]> = {};
let skipped = 0; const worst: string[] = [];
for (const r of rows) {
  if ((per[r.dex] ?? 0) >= PER_TYPE) continue;
  try {
    const s = await probeFee(await readPool(r.address, r.mint));
    if (s.complete || s.flags.some(f => f.startsWith('ext:'))) { skipped++; continue; }
    let used = false;
    for (const frac of SIZES) {
      const amt = s.base * frac;
      const q = await quote(s.baseMint, s.quoteMint, BigInt(Math.floor(amt * 10 ** s.baseDecimals)), { dexes: [JUP_DEX[s.kind]], direct: true });
      if (!q || !q.pools.includes(s.address)) continue;
      const sent = Number(q.inAmount) / 10 ** s.baseDecimals;
      const jup = Number(q.outAmount) / 10 ** s.quoteDecimals;
      const e = Math.abs(sellOnPool(s, sent).out / jup - 1) * 100;
      (errs[s.kind] ??= []).push(e);
      if (e > 0.5) worst.push(`${s.kind} ${s.address} ${(frac * 100).toFixed(1)}% err ${e.toFixed(3)}% fee ${s.feeOutBps.toFixed(1)}bps ${s.flags.join(',')}`);
      used = true;
    }
    if (used) per[r.dex] = (per[r.dex] ?? 0) + 1; else skipped++;
  } catch { skipped++; }
}
const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const out: any = { at: new Date().toISOString(), skipped, types: {} };
for (const [k, a] of Object.entries(errs)) out.types[k] = { n: a.length, medianPct: +q(a, 0.5).toFixed(4), p90Pct: +q(a, 0.9).toFixed(4) };
writeFileSync(new URL('./latest.json', import.meta.url), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out)); for (const w of worst) console.error('WORST', w);
