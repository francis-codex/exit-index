// Live check: local constant-product maths vs Jupiter restricted to the same pool. Needs SOLANA_RPC.
import { readPool, sellOnPool } from '../src/reserves.ts';
import { quote, JUP_DEX } from '../src/jupiter.ts';

const pools = process.argv.slice(2);
for (const addr of pools) {
  try {
    const s = await readPool(addr);
    for (const frac of [0.001, 0.01, 0.05]) {
      const tokens = s.base * frac;
      const local = sellOnPool(s, tokens);
      const atoms = BigInt(Math.floor(tokens * 10 ** s.baseDecimals));
      const q = await quote(s.baseMint, s.quoteMint, atoms, { dexes: [JUP_DEX[s.kind]], direct: true });
      const jup = q ? Number(q.outAmount) / 10 ** s.quoteDecimals : NaN;
      const same = q?.pools.includes(addr) ? 'same pool' : `other pool ${q?.pools[0]?.slice(0, 6)}`;
      console.log(`${s.kind} ${addr.slice(0, 6)} sell ${(frac * 100).toFixed(1)}% of reserve: impact ${local.impactPct.toFixed(2)}%, local ${local.out.toPrecision(6)} jup ${jup.toPrecision(6)} err ${((local.out / jup - 1) * 100).toFixed(3)}% (${same})${s.flags.length ? " [" + s.flags.join(",") + "]" : ""}`);
    }
  } catch (e) { console.log(`${addr.slice(0, 6)}: ${(e as Error).message}`); }
}
