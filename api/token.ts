// GET /t/<mint> (rewritten to /api/token?mint=) -> server-rendered token page with its own OG card.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { load, isMint, usd, pct, esc, label, type Row, type Index } from '../lib/data.ts';

const NAV = `<nav><a class="brand" href="/">exit-value index</a><a href="/#rankings">rankings</a><a href="/methodology">methodology</a><a href="/methodology#accuracy">accuracy</a></nav>`;
const FOOT = `<footer><span>Powered by <a href="https://www.coingecko.com/en/api" rel="noopener">CoinGecko</a></span><span>quotes: Jupiter</span><span>not financial advice</span></footer>`;

function page(title: string, desc: string, og: string, url: string, body: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(og)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(og)}">
<link rel="stylesheet" href="/style.css"></head><body><main>${NAV}${body}${FOOT}</main></body></html>`;
}

export function tokenHtml(r: Row, index: Index, origin: string): string {
  const H = index.headline;
  const name = label(r);
  const flags = [r.lp && 'LP pulled', r.ma && 'mint authority live', r.fa && 'freeze authority live'].filter(Boolean) as string[];
  const exits = index.sizes.map((size, i) => {
    const imp = r.imp[i];
    const net = imp === null ? null : size * (1 - imp / 100);
    return `<tr><td>sell ${usd(size)}</td><td>${net === null ? '–' : usd(net)}</td><td class="${imp !== null && imp > index.maxImpactPct ? 'big' : ''}">${pct(imp)}</td></tr>`;
  }).join('');
  const desc = `${pct(r.share)} of ${name}'s ${usd(r.cap)} listed value can be sold at ${index.maxImpactPct}% slippage. Grade ${r.g}.`;
  const body = `
<p class="dim mono">${esc(r.mint)}</p>
<h1>${esc(name)}${r.name ? ` <span class="dim" style="font-weight:400">${esc(r.name)}</span>` : ''} <span class="g g${r.g}">${r.g}</span></h1>
<p class="sub"><span class="big">${pct(r.share)}</span> of its listed value can actually be sold at ${index.maxImpactPct}% slippage.${r.cls !== 'token' ? ` (${r.cls === 'lst' ? 'liquid staking token' : 'stablecoin'}, shown for reference, not in the median)` : ''}</p>
<div class="stats">
  <div class="stat"><b>${usd(r.cap)}</b><span>listed value</span></div>
  <div class="stat"><b>${r.lb ? '≥ ' : ''}${usd(r.sell)}</b><span>sellable at ${index.maxImpactPct}% impact</span></div>
  <div class="stat"><b>${usd(Math.max(0, r.cap - r.sell))}</b><span>listed but not sellable</span></div>
  <div class="stat"><b>${r.score}/100</b><span>confidence score</span></div>
</div>
${flags.length ? `<p>${flags.map((f) => `<span class="flag">${esc(f)}</span>`).join(' ')}</p>` : ''}
<h2>what a sell gets you today</h2>
<div class="panel scroll"><table><thead><tr><th>size</th><th>you receive</th><th>price impact</th></tr></thead><tbody>${exits}</tbody></table></div>
<h2>why grade ${r.g} <span class="dim" style="font-weight:400;font-size:14px">(confidence in this number, not token quality)</span></h2>
<ul class="why">${r.why.map((w) => `<li>${esc(w)}</li>`).join('') || '<li>no caveats found</li>'}</ul>
<p class="dim">${r.meth === 'quote' ? 'Priced from a live routed Jupiter quote.' : `Modelled from on-chain reserves of the deepest ${esc(r.pool)} pool.`} Snapshot ${esc(H.date)}. <a href="/methodology">How this is measured</a>.</p>
<p><a href="https://bag-exit.vercel.app" rel="noopener">Holding it? Check your whole bag on Bag Exit →</a></p>`;
  return page(`${name}: ${pct(r.share)} sellable · exit-value index`, desc, `${origin}/api/card?mint=${r.mint}`, `${origin}/t/${r.mint}`, body);
}

export function notFoundHtml(mint: string, origin: string): string {
  return page('not in the index · exit-value index', 'This token is not in tonight’s Exit-Value Index.', `${origin}/api/card`, origin,
    `<h1>not in tonight’s index</h1><p class="sub mono">${esc(mint)}</p><p>The index covers the 2,000 most liquid active Solana tokens by pool reserve. This one is not among them, or it had no price tonight. <a href="/">Back to rankings</a>.</p>`);
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const u = new URL(req.url ?? '/', 'http://x');
  const mint = u.searchParams.get('mint') ?? u.pathname.split('/').pop() ?? '';
  const proto = String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0];
  const origin = `${proto}://${req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost'}`;
  const { index, byMint } = load();
  const r = isMint(mint) ? byMint.get(mint) : undefined;
  res.writeHead(r ? 200 : 404, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300, s-maxage=3600' });
  res.end(r ? tokenHtml(r, index, origin) : notFoundHtml(mint, origin));
}
