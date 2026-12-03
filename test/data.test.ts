import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slim, usd, pct, isMint, load } from '../lib/data.ts';
import { tokenHtml, notFoundHtml } from '../api/token.ts';
import { renderCard, cardText } from '../api/card.ts';

const RAW = { mint: 'tSATdGGSLYBVCrm3pXiib8NmzKcB1iUdjRRseNGssxu', symbol: 'tSAT', name: '', icon: 'https://x/y.png', cls: 'token',
  priceUsd: 0.00059, capUsd: 12444348964.08, sellableUsd: 3661.9, sellableSharePct: 2.94265e-5, sellableLowerBound: false,
  exits: [{ usd: 1000, netUsd: 993, impactPct: 0.685 }, { usd: 10000, netUsd: 9931, impactPct: 0.6829 }, { usd: 100000, netUsd: 41029, impactPct: 58.97 }],
  method: 'routed-quote', poolKind: 'raydium-clmm', grade: 'B', score: 70, reasons: ['routed quote, not simulated'],
  lpRemoved: false, mintAuthority: true, freezeAuthority: false, futureField: 'x' };

test('slim keeps derived fields only', () => {
  const r = slim(RAW, [1000, 10000, 100000]);
  const s = JSON.stringify(r);
  for (const k of ['priceUsd', 'icon', 'netUsd', 'futureField', 'capUsd']) assert.ok(!s.includes(k), k);
  assert.deepEqual(r.imp, [0.685, 0.6829, 58.97]);
  assert.equal(r.meth, 'quote');
  assert.equal(r.cap, 12444348964);
  assert.equal(r.ma, true);
});

test('published data has no raw upstream fields', () => {
  const s = readFileSync(new URL('../public/data/rankings.json', import.meta.url), 'utf8');
  for (const k of ['"priceUsd"', '"icon"', '"exits"', '"netUsd"', '"reasons"']) assert.ok(!s.includes(k), k);
});

test('formatters', () => {
  assert.equal(usd(52501925100), '$53B');
  assert.equal(usd(193571124), '$194M');
  assert.equal(usd(3661.9), '$3.7k');
  assert.equal(pct(1.1639), '1.2%');
  assert.equal(pct(0.00003), '<0.01%');
  assert.equal(pct(null), '–');
  assert.ok(isMint(RAW.mint));
  assert.ok(!isMint('../etc/passwd'));
});

test('token page renders and escapes', () => {
  const { index } = load();
  const r = { ...index.rows[0], sym: '<script>x' };
  const html = tokenHtml(r, index, 'https://e.x');
  assert.ok(html.includes(`og:image" content="https://e.x/api/card?mint=${r.mint}"`));
  assert.ok(!html.includes('<script>x'));
  assert.ok(html.includes('Powered by'));
  assert.ok(notFoundHtml('nope', 'https://e.x').includes('not in tonight'));
});

test('card renders a png, generic and per token', async () => {
  const { index } = load();
  assert.match(cardText(null).eyebrow, /median/);
  assert.match(cardText(index.rows[0].mint).eyebrow, /confidence/);
  const png = await renderCard(index.rows[0].mint);
  assert.deepEqual([...png.subarray(1, 4)], [0x50, 0x4e, 0x47]);
});
