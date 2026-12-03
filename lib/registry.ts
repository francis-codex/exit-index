// Solana Foundation token registry (tokens.xyz), applied at publish time.
// Adds per row: reg (registered or not), rg (registry risk grade), adv (live advisory: hacked, depegged, blocked).
// Fail-soft: any error leaves the index as it was, so a registry outage never blocks the nightly publish.
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import type { Index } from './data.ts';

const API = 'https://api.tokens.xyz/v1/assets';

export function tokensKey(): string | null {
  if (process.env.TOKENS_API_KEY) return process.env.TOKENS_API_KEY;
  try {
    const l = readFileSync(`${homedir()}/.config/longtail/.env`, 'utf8').split('\n').find((x) => x.startsWith('TOKENS_API_KEY='));
    return l ? l.slice('TOKENS_API_KEY='.length).trim() : null;
  } catch { return null; }
}

async function call(path: string, key: string, init: RequestInit = {}): Promise<any> {
  for (let i = 0; ; i++) {
    const r = await fetch(`${API}${path}`, { ...init, headers: { 'x-api-key': key, 'content-type': 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (r.ok) return r.json();
    if ((r.status === 429 || r.status >= 500) && i < 3) { await new Promise((ok) => setTimeout(ok, 500 * 2 ** i + Math.random() * 300)); continue; }
    throw new Error(`tokens ${r.status} ${path.split('?')[0]}`);
  }
}

export async function withRegistry(index: Index, key = tokensKey()): Promise<Index> {
  if (!key) { console.warn('registry: no TOKENS_API_KEY, skipped'); return index; }
  const mints = index.rows.map((r) => r.mint);
  const listed = new Set<string>();
  for (let i = 0; i < mints.length; i += 250) {
    const rows: any[] = await call('/market-snapshots', key, { method: 'POST', body: JSON.stringify({ mints: mints.slice(i, i + 250) }) });
    for (const x of rows) if (x?.token && x.address) listed.add(x.address);
  }
  const risk = new Map<string, any>();
  const queue = [...listed];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let m; (m = queue.shift()); ) { try { risk.set(m, await call(`/risk-summary?mint=${m}`, key)); } catch { /* grade unknown */ } }
  }));
  const rows = index.rows.map((r) => {
    const k = risk.get(r.mint);
    const out = { ...r, reg: (listed.has(r.mint) ? 1 : 0) as 0 | 1 };
    if (['A', 'B', 'C'].includes(k?.grade)) out.rg = k.grade;
    if (['caution', 'compromised', 'blocked'].includes(k?.advisory?.status)) out.adv = k.advisory.status;
    return out;
  });
  const toks = rows.filter((r) => r.cls === 'token');
  return { ...index, rows, headline: { ...index.headline, regChecked: toks.length, regListed: toks.filter((r) => r.reg).length } };
}
