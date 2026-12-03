// Backtest: realized sell haircut (exec price vs previous trade's price on the same pool, <=120s)
// against the CP prediction from the pool's reserve (base side ~ reserve_usd / 2 at the nearest
// snapshot). Aggregates only. Noise floor: the previous trade's own impact and drift between trades.
import { DatabaseSync } from 'node:sqlite';
import { homedir } from 'node:os';
import { writeFileSync } from 'node:fs';
import { sellCp } from '../src/cp.ts';

const MIN_USD = Number(process.env.MIN_USD ?? 200);
const FEE: Record<string, [number, number]> = { raydium: [25, 0], pumpswap: [0, 30] };
const db = new DatabaseSync(`${homedir()}/longtail/data/trades.db`, { readOnly: true });
const snaps = new Map<string, { ts: number; r: number }[]>();
for (const s of db.prepare('SELECT address, ts, reserve_usd r FROM snapshots WHERE reserve_usd > 0').all() as any[])
  (snaps.get(s.address) ?? snaps.set(s.address, []).get(s.address)!).push({ ts: s.ts, r: s.r });
const MAX_AGE = Number(process.env.MAX_SNAP_AGE ?? 900);   // snapshot at most 15 min before the trade
const near = (a: string, ts: number) => (snaps.get(a) ?? []).reduce<any>((b, s) =>
  s.ts <= ts + 60 && ts - s.ts <= MAX_AGE && (!b || s.ts > b.ts) ? s : b, null);

const rows = db.prepare(`SELECT t.pool, t.ts, t.kind, t.from_amt, t.to_amt, t.price_from_usd pf, t.price_to_usd pt, p.dex
  FROM trades t JOIN pools p ON p.address = t.pool WHERE p.dex IN ('raydium','pumpswap') ORDER BY t.pool, t.ts, t.id`).all() as any[];
const res: Record<string, number[]> = {}, bias: Record<string, number[]> = {};
let prev: any = null, used = 0;
for (const t of rows) {
  const basePx = t.kind === 'sell' ? t.pf : t.pt;
  if (t.kind === 'sell' && prev && prev.pool === t.pool && t.ts - prev.ts <= 120 && prev.px > 0) {
    const usdIn = t.from_amt * prev.px;
    const snap = near(t.pool, t.ts);
    const recvUsd = t.to_amt * t.pt;
    if (usdIn >= MIN_USD && snap && recvUsd > 0) {
      const realized = (1 - recvUsd / usdIn) * 100;
      const R = snap.r / 2, [fi, fo] = FEE[t.dex];
      const p = sellCp({ rIn: R, rOut: R, feeInBps: fi, feeOutBps: fo }, usdIn);
      const predicted = (1 - p.out / usdIn) * 100;
      (res[t.dex] ??= []).push(Math.abs(predicted - realized));
      (bias[t.dex] ??= []).push(predicted - realized);
      used++;
    }
  }
  if (basePx > 0) prev = { pool: t.pool, ts: t.ts, px: basePx };
}
const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const out: any = { at: new Date().toISOString(), minUsd: MIN_USD, maxSnapAgeS: MAX_AGE, sells: used, types: {} };
for (const [k, a] of Object.entries(res))
  out.types[k] = { n: a.length, medianAbsErrPp: +q(a, 0.5).toFixed(3), p90AbsErrPp: +q(a, 0.9).toFixed(3), medianBiasPp: +q(bias[k], 0.5).toFixed(3) };
writeFileSync(new URL('./backtest.json', import.meta.url), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out));
