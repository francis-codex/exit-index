// GET /t/<mint> (rewritten to /api/token?mint=) -> server-rendered token page with its own OG card.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { load, isMint, usd, pct, esc, label, type Row, type Index } from '../lib/data.ts';

const NAV = `<nav aria-label="site"><a class="brand" href="/" aria-label="exit-value index home"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="currentColor"/><rect x="8" y="8" width="7" height="7" rx="1.5" style="fill:var(--hot)"/><g style="fill:var(--bg)" opacity=".4"><rect x="17" y="8" width="7" height="7" rx="1.5"/><rect x="8" y="17" width="7" height="7" rx="1.5"/><rect x="17" y="17" width="7" height="7" rx="1.5"/></g></svg>exit-value <i>index</i></a><span class="tag">solana · nightly</span><a href="/#rankings">rankings</a><a href="/methodology">methodology</a><a href="/methodology#accuracy">accuracy</a><button class="theme-t" id="theme-t" type="button" aria-label="switch to dark mode" title="light / dark"><svg class="i-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.3A8.5 8.5 0 0 1 9.7 3.5a8.5 8.5 0 1 0 10.8 10.8z"/></svg><svg class="i-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg></button></nav>`;
const FOOT = `<footer><span>Powered by <a href="https://www.coingecko.com/en/api" rel="noopener">CoinGecko</a></span><span>quotes: Jupiter</span><a href="https://bag-exit.seedlesslabs.xyz" rel="noopener">check your own wallet on bag exit</a><a href="https://github.com/seedless-labs/exit-index" rel="noopener">source on github</a><span>not financial advice</span></footer>`;

function page(title: string, desc: string, og: string, url: string, body: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(og)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(og)}">
<script>(function(){var d=document.documentElement,t;try{t=localStorage.getItem("theme")}catch(e){}if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";d.dataset.theme=t})()</script><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="color-scheme" content="light dark"><meta name="theme-color" content="#fafaf9" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0b0b0a" media="(prefers-color-scheme: dark)"><link rel="canonical" href="${esc(url)}"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap"><link rel="stylesheet" href="/style.css"></head><body><main>${NAV}${body}${FOOT}</main><script>(function(){var b=document.getElementById("theme-t"),d=document.documentElement,m=document.querySelector('meta[name="theme-color"]');function s(t){d.dataset.theme=t;b.setAttribute("aria-label",t==="dark"?"switch to light mode":"switch to dark mode");b.setAttribute("aria-pressed",t==="dark");if(m)m.setAttribute("content",t==="dark"?"#0b0b0a":"#fafaf9")}s(d.dataset.theme);b.addEventListener("click",function(){var t=d.dataset.theme==="dark"?"light":"dark";s(t);try{localStorage.setItem("theme",t)}catch(e){}})})()</script></body></html>`;
}

export function tokenHtml(r: Row, index: Index, origin: string): string {
  const H = index.headline;
  const name = label(r);
  const flags = [r.adv && `registry: ${r.adv}`, r.lp && 'LP pulled', r.ma && 'mint authority live', r.fa && 'freeze authority live'].filter(Boolean) as string[];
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
${r.reg == null ? '' : `<p class="note" style="margin:18px 0 0">${r.reg ? `listed in the solana foundation's token registry (<a href="https://www.tokens.xyz/" rel="noopener">tokens.xyz</a>)${r.rg ? `, registry risk grade ${r.rg}` : ''}.` : `not in the solana foundation's token registry (<a href="https://www.tokens.xyz/" rel="noopener">tokens.xyz</a>). not proof of a scam, but no one has vouched for it.`}</p>`}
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
<a class="cta" href="https://bag-exit.seedlesslabs.xyz" rel="noopener">holding it? check your whole bag on Bag Exit →</a></section>`;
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
