import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sellCp, maxSellAtImpact, sellPumpCurve } from '../src/cp.ts';

const close = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test('no fee: selling 10% of the pool moves price 9.09%', () => {
  const s = sellCp({ rIn: 1000, rOut: 1000, feeInBps: 0, feeOutBps: 0 }, 100);
  close(s.out, 1000 * 100 / 1100);
  close(s.impactPct, 100 / 11);
});

test('fee on input (Raydium 25 bps), hand-worked', () => {
  // x' = 100*0.9975 = 99.75; out = 1000*99.75/1099.75
  const s = sellCp({ rIn: 1000, rOut: 1000, feeInBps: 25, feeOutBps: 0 }, 100);
  close(s.out, 99750 / 1099.75);
  close(s.feePct, 0.25);
});

test('fee on output (PumpSwap 30 bps), hand-worked', () => {
  const s = sellCp({ rIn: 1000, rOut: 1000, feeInBps: 0, feeOutBps: 30 }, 100);
  close(s.out, (100000 / 1100) * 0.997);
});

test('k never decreases on a fee-in swap', () => {
  const p = { rIn: 5e6, rOut: 321.5, feeInBps: 25, feeOutBps: 0 };
  const s = sellCp(p, 7e5);
  assert.ok((p.rIn + 7e5) * (p.rOut - s.out) >= p.rIn * p.rOut);
});

test('maxSellAtImpact round-trips', () => {
  const p = { rIn: 2e9, rOut: 50, feeInBps: 0, feeOutBps: 0 as const };
  const x = maxSellAtImpact(p, 5);
  close(sellCp(p, x).impactPct, 5, 1e-9);
});

test('pump curve: tiny sell is near spot minus fee', () => {
  const s = sellPumpCurve(1.073e9, 30, 1);
  close(s.out / (s.spot * 1), 0.9875, 1e-6);
});

test('fees on both sides compound', () => {
  const s = sellCp({ rIn: 1000, rOut: 1000, feeInBps: 25, feeOutBps: 100 }, 100);
  close(s.out, (1000 * 99.75 / 1099.75) * 0.99);
  close(s.feePct, (1 - 0.9975 * 0.99) * 100);
});

test('empty reserves throw', () => {
  assert.throws(() => sellCp({ rIn: 0, rOut: 1, feeInBps: 0, feeOutBps: 0 }, 1));
});
