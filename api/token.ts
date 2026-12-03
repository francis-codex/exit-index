// GET /t/<mint> (rewritten to /api/token?mint=) -> server-rendered token page with its own OG card.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { load, isMint, usd, pct, esc, label, type Row, type Index } from '../lib/data.ts';

const NAV = `<nav><a class="brand" href="/">exit-value <i>index</i></a><span class="tag">solana · nightly</span><a href="/#rankings">rankings</a><a href="/methodology">methodology</a><a href="/methodology#accuracy">accuracy</a></nav>`;
const FOOT = `<footer><span>Powered by <a href="https://www.coingecko.com/en/api" rel="noopener">CoinGecko</a></span><span>quotes: Jupiter</span><span>not financial advice</span></footer>`;

function page(title: string, desc: string, og: string, url: string, body: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(og)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(og)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap"><link rel="stylesheet" href="/style.css"></head><body><main>${NAV}${body}${FOOT}</main></body></html>`;
}

export function tokenHtml(r: Row, index: Index, origin: string): string {
  const H = index.headline;
  const name = label(r);
  const flags = [r.lp && 'LP pulled', r.ma && 'mint authority live', r.fa && 'freeze authority live'].filter(Boolean) as string[];
  const exits = index.sizes.map((size, i) => {
    const imp = r.imp[i];
    const net = imp === null ? null : size * (1 - imp / 100);
    const over = imp !== null && imp > index.maxImpactPct;
    const bar = imp === null ? '' : `<span class="m" aria-hidden="true"><i class="${over ? 'over' : ''}" style="width:${Math.min(100, (imp / (4 * index.maxImpactPct)) * 100).toFixed(2)}%"></i><s style="left:25%"></s></span>`;
    return `<tr><td class="l">sell ${usd(size)}</td><td>${net === null ? '–' : usd(net)}</td><td><div class="imp">${bar}<span class="v${over ? ' hot' : ''}">${pct(imp)}</span></div></td></tr>`;
  }).join('');
  const desc = `${pct(r.share)} of ${name}'s ${usd(r.cap)} listed value can be sold at ${index.maxImpactPct}% slippage. Grade ${r.g}.`;
  const sp = pct(r.share);
  const w = Math.max(0, Math.min(100, r.share));
  const body = `
<section class="hero" style="grid-template-columns:1fr;gap:0;padding-bottom:28px">
<p class="eyebrow"><span class="dot"></span>${r.cls === 'token' ? 'long-tail token' : r.cls === 'lst' ? 'liquid staking token, not in the median' : 'stablecoin, not in the median'} · snapshot ${esc(H.date)} · <span class="faint">${esc(r.mint)}</span></p>
<h1>${esc(name)}${r.name ? ` <span class="dim">${esc(r.name)}</span>` : ''}<span class="g g${r.g}" title="confidence in this number, not token quality">${r.g}</span></h1>
<p class="fig">${r.lb ? '<small>≥</small>' : ''}${esc(sp.replace('%', ''))}<small>%</small></p>
<p class="lede" style="max-width:30ch">of its listed value can actually be sold at ${index.maxImpactPct}% slippage.</p>
<div class="paper"><div class="bar" role="img" aria-label="${esc(sp)} of listed value sellable"><i style="width:${w}%"></i></div>
<div class="ends"><span class="hot">sellable ${r.lb ? '≥ ' : ''}${usd(r.sell)}</span><span>listed ${usd(r.cap)}</span></div></div>
${flags.length ? `<p style="margin:18px 0 0">${flags.map((f) => `<span class="flag">${esc(f)}</span>`).join(' ')}</p>` : ''}
</section>
<div class="strip">
  <div><b>${usd(r.cap)}</b><span>listed value</span></div>
  <div><b>${r.lb ? '≥ ' : ''}${usd(r.sell)}</b><span>sellable at ${index.maxImpactPct}%</span></div>
  <div><b>${usd(Math.max(0, r.cap - r.sell))}</b><span>paper only</span></div>
  <div><b>${r.score}/100</b><span>confidence score</span></div>
</div>
<section class="sec"><div class="label"><span>01 · exits</span><span>bar 0–${4 * index.maxImpactPct}% · tick = ${index.maxImpactPct}% line</span></div>
<h2>what a sell gets you today</h2>
<div class="panel scroll"><table><thead><tr><th class="l">size</th><th>you receive</th><th>price impact</th></tr></thead><tbody>${exits}</tbody></table></div></section>
<section class="sec"><div class="label"><span>02 · confidence</span><span>grade ${r.g} · ${r.score}/100</span></div>
<h2>why grade ${r.g}</h2>
<p class="note">Confidence in this number, not token quality.</p>
<ul class="why">${r.why.map((w) => `<li>${esc(w)}</li>`).join('') || '<li>no caveats found</li>'}</ul>
<p class="note" style="margin-top:18px">${r.meth === 'quote' ? 'Priced from a live routed Jupiter quote.' : `Modelled from on-chain reserves of the deepest ${esc(r.pool)} pool.`} <a href="/methodology">How this is measured</a>.</p>
<a class="cta" href="https://bag-exit.vercel.app" rel="noopener">holding it? check your whole bag on Bag Exit →</a></section>`;
  return page(`${name}: ${pct(r.share)} sellable · exit-value index`, desc, `${origin}/api/card?mint=${r.mint}`, `${origin}/t/${r.mint}`, body);
}

export function notFoundHtml(mint: string, origin: string): string {
  return page('not in the index · exit-value index', 'This token is not in tonight’s Exit-Value Index.', `${origin}/api/card`, origin,
    `<section class="hero" style="grid-template-columns:1fr"><div><p class="eyebrow"><span class="dot"></span>${esc(mint)}</p><h1>not in tonight’s index</h1><p>The index covers the 2,000 most liquid active Solana tokens by pool reserve. This one is not among them, or it had no price tonight. <a href="/">Back to rankings</a>.</p></div></section>`);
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
