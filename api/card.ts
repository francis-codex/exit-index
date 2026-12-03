// GET /api/card?mint=<mint> -> 1200x630 PNG for that token. Unknown or missing mint -> index headline card.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { load, isMint, usd, pct, label } from '../lib/data.ts';

const FONT = readFileSync(new URL('../assets/Geist-Regular.ttf', import.meta.url));
const SERIF = readFileSync(new URL('../assets/InstrumentSerif-Regular.ttf', import.meta.url));
const h = (type: string, style: Record<string, unknown>, children?: unknown) => ({ type, props: { style, children } });
const HOT = '#ff5a36';

export function cardText(mint: string | null) {
  const { index, byMint } = load();
  const r = isMint(mint) ? byMint.get(mint) : undefined;
  const H = index.headline;
  if (!r) return {
    top: `exit-value index · ${H.date}`,
    eyebrow: 'the median solana long-tail token',
    fig: pct(H.medianSellableSharePct), share: H.medianSellableSharePct,
    big: `of its listed value sells at ${index.maxImpactPct}% slippage`,
    sub: `${usd(H.sellableUsd)} sellable of ${usd(H.capUsd)} listed · ${H.tokens.toLocaleString('en-US')} tokens`,
  };
  const i10 = r.imp[index.sizes.indexOf(10000)] ?? null;
  return {
    top: `exit-value index · ${H.date}`,
    eyebrow: `${label(r)} · confidence ${r.g}`,
    fig: (r.lb ? '≥' : '') + pct(r.share), share: r.share,
    big: `of its ${usd(r.cap)} listed value sells at ${index.maxImpactPct}% slippage`,
    sub: `${r.lb ? 'at least ' : ''}${usd(r.sell)} sellable · a $10k sell loses ${pct(i10)}`,
  };
}

export async function renderCard(mint: string | null): Promise<Buffer> {
  const c = cardText(mint);
  const w = Math.max(0.3, Math.min(100, c.share));
  const tree = h('div', { width: 1200, height: 630, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
    background: '#0e0d0b', color: '#ece8e1', padding: '60px 72px', fontFamily: 'Geist', fontSize: 26 }, [
    h('div', { display: 'flex', justifyContent: 'space-between', color: '#9a948a', fontSize: 24, borderBottom: '1px solid #2a2823', paddingBottom: 18 }, [
      h('div', { display: 'flex', fontFamily: 'Serif', fontSize: 38, color: '#ece8e1' }, ['exit-value ', h('span', { color: HOT, marginLeft: 10 }, 'index')]),
      h('div', { display: 'flex' }, c.top.split(' · ').pop()),
    ]),
    h('div', { display: 'flex', flexDirection: 'column' }, [
      h('div', { display: 'flex', color: '#9a948a', fontSize: 26, textTransform: 'uppercase', letterSpacing: '0.06em' }, c.eyebrow),
      h('div', { display: 'flex', alignItems: 'flex-end' }, [
        h('div', { display: 'flex', fontFamily: 'Serif', fontSize: 210, lineHeight: 1, letterSpacing: '-0.04em', color: HOT }, c.fig),
        h('div', { display: 'flex', fontFamily: 'Serif', fontSize: 50, lineHeight: 1.1, marginLeft: 36, marginBottom: 34, maxWidth: 560 }, c.big),
      ]),
      h('div', { display: 'flex', width: 1056, height: 26, border: '1px solid #3a3730', marginTop: 18 }, [h('div', { display: 'flex', width: `${w}%`, height: '100%', background: HOT })]),
      h('div', { display: 'flex', marginTop: 16, fontSize: 26, color: '#9a948a' }, c.sub),
    ]),
    h('div', { display: 'flex', color: '#615c53', fontSize: 22 }, 'exit-value index · powered by coingecko · quotes: jupiter'),
  ]);
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts: [{ name: 'Geist', data: FONT, weight: 400, style: 'normal' }, { name: 'Serif', data: SERIF, weight: 400, style: 'normal' }] });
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
