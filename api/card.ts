// GET /api/card?mint=<mint> -> 1200x630 PNG for that token. Unknown or missing mint -> index headline card.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { load, isMint, usd, pct, label, type Grade } from '../lib/data.ts';

const FONT = readFileSync(new URL('../assets/Geist-Regular.ttf', import.meta.url));
const h = (type: string, style: Record<string, unknown>, children?: unknown) => ({ type, props: { style, children } });
export const GRADE_COLOR: Record<Grade, string> = { A: '#3ecf8e', B: '#9b8cff', C: '#f5b942', D: '#f2555a' };

export function cardText(mint: string | null) {
  const { index, byMint } = load();
  const r = isMint(mint) ? byMint.get(mint) : undefined;
  const H = index.headline;
  if (!r) return {
    top: `exit-value index · ${H.date}`,
    big: `the median solana long-tail token: only ${pct(H.medianSellableSharePct)} of its listed value sells at ${index.maxImpactPct}% slippage`,
    sub: `${usd(H.sellableUsd)} sellable of ${usd(H.capUsd)} listed, ${H.tokens.toLocaleString('en-US')} tokens`,
    color: '#f2555a',
  };
  const i10 = r.imp[index.sizes.indexOf(10000)] ?? null;
  return {
    top: `${label(r)} · confidence ${r.g} · ${H.date}`,
    big: `${pct(r.share)} of its ${usd(r.cap)} listed value sells at ${index.maxImpactPct}% slippage`,
    sub: `${r.lb ? 'at least ' : ''}${usd(r.sell)} sellable · a $10k sell loses ${pct(i10)}`,
    color: GRADE_COLOR[r.g],
  };
}

export async function renderCard(mint: string | null): Promise<Buffer> {
  const c = cardText(mint);
  const tree = h('div', { width: 1200, height: 630, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
    background: '#0b0c0e', color: '#e8e9ec', padding: '72px 80px', fontSize: 32 }, [
    h('div', { display: 'flex', color: '#8b909a', fontSize: 34 }, c.top),
    h('div', { display: 'flex', flexDirection: 'column' }, [
      h('div', { display: 'flex', fontSize: 64, letterSpacing: '-0.02em', lineHeight: 1.12 }, c.big),
      h('div', { display: 'flex', marginTop: 28, fontSize: 42, color: c.color }, c.sub),
    ]),
    h('div', { display: 'flex', color: '#8b909a', fontSize: 28 }, 'exit-value index · powered by coingecko · quotes: jupiter'),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts: [{ name: 'Geist', data: FONT, weight: 400, style: 'normal' }] });
  return Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng());
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const mint = new URL(req.url ?? '/', 'http://x').searchParams.get('mint');
  try {
    const png = await renderCard(mint);
    res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=3600, s-maxage=3600' });
    res.end(png);
  } catch { res.writeHead(500).end(); }
}
