import { exitValueUsd } from '../src/index.ts';
for (const m of process.argv.slice(2)) {
  for (const usd of [1e3, 1e4, 1e5]) {
    try {
      const e = await exitValueUsd(m, usd, { check: true });
      console.log(`${m.slice(0, 6)} $${usd}: net $${e.netUsd.toFixed(0)} haircut ${e.haircutPct.toFixed(2)}% impact ${e.impactPct.toFixed(2)}% ${e.method} ${e.pool?.kind} gap ${e.jupiterGapPct?.toFixed(2) ?? '-'}% grade ${e.grade.grade} (${e.grade.reasons.join('; ')})`);
    } catch (err) { console.log(`${m.slice(0, 6)} $${usd}: ${(err as Error).message}`); }
  }
}
