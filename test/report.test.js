'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildReport } = require('../src/core/analyze');
const { MINT, NOW, HOUR, healthy, washers } = require('./helpers');

const run = (change) => buildReport(MINT, healthy(change), NOW);
const status = (report, id) => report.checks.find((check) => check.id === id).status;

test('a healthy coin looks clean', () => {
  const report = run();
  assert.equal(report.verdict.id, 'clean', JSON.stringify(report.checks.filter((c) => c.status !== 'good')));
  assert.equal(report.verdict.score, 100);
});

const FATAL = {
  'the creator can print coins': [{ chain: { canMint: true } }, 'print'],
  'the creator can freeze wallets': [{ chain: { canFreeze: true } }, 'freeze'],
  'coins can be taken back': [{ chain: { traps: ['someone can take coins out of your wallet'] } }, 'rules'],
  'there is a heavy transfer tax': [{ chain: { transferFee: 15 } }, 'rules'],
  'people buy but nobody sells': [{ market: { buys24h: 900, sells24h: 4 } }, 'selling'],
  'no one will quote a sale': [{ sale: { sellable: false, lossPct: null } }, 'selling'],
  'a new coin claims a value far above its pool': [{ market: { createdAt: NOW - 3 * HOUR, liquidity: 25000, marketCap: 12e6 } }, 'pool'],
  'it is already marked as rugged': [{ rug: { rugged: true } }, 'locked'],
  'Jupiter flagged it': [{ jupiter: { flagged: true } }, 'warnings'],
};
for (const [name, [change, id]] of Object.entries(FATAL)) {
  test(`stay away when ${name}`, () => {
    const report = run(change);
    assert.equal(status(report, id), 'bad');
    assert.equal(report.verdict.id, 'avoid');
  });
}

const NOT_CLEAN = {
  'the pool can be pulled': [{ rug: { lpLocked: 3 } }, 'locked'],
  'ten wallets own most of it': [{ rug: { top10: 64 } }, 'whales'],
  'volume goes in circles between a few wallets': [{ trades: washers() }, 'volume'],
  'insiders grabbed a third at launch and still hold': [{ launch: { pct: 33, wallets: 9, stillHeld: 28, sameFunder: null } }, 'bundles'],
  'launch wallets share one funder': [{ launch: { pct: 9, wallets: 5, stillHeld: 8, sameFunder: 4 } }, 'bundles'],
  'a new coin hides its owner behind hundreds of wallets': [{ market: { createdAt: NOW - 5 * HOUR }, rug: { top10: 0.5, biggest: 0.1, linkedWallets: 512 } }, 'whales'],
  'the price is collapsing': [{ market: { change1h: -48 } }, 'timing'],
};
for (const [name, [change, id]] of Object.entries(NOT_CLEAN)) {
  test(`never clean when ${name}`, () => {
    const report = run(change);
    assert.equal(status(report, id), 'bad');
    assert.notEqual(report.verdict.id, 'clean');
  });
}

test('lopsided buying with real sales is a warning sign, not a proven trap', () => {
  const report = run({ market: { buys24h: 31869, sells24h: 468 } });
  assert.equal(status(report, 'selling'), 'bad');
  assert.equal(report.verdict.id, 'careful');
});

test('doubtful trading alone keeps a coin from being called clean', () => {
  const report = run({ jupiter: { organicVolume24h: 100 } });
  assert.equal(status(report, 'volume'), 'warn');
  assert.equal(report.verdict.id, 'careful');
});

test('insiders who already sold weigh less than insiders who still hold', () => {
  const holding = run({ launch: { pct: 33, wallets: 9, stillHeld: 28, sameFunder: null } });
  const gone = run({ launch: { pct: 33, wallets: 9, stillHeld: 0, sameFunder: null } });
  assert.ok(gone.verdict.score > holding.verdict.score);
});

test('old coins are not punished for large linked-wallet groups', () => {
  assert.equal(status(run({ market: { createdAt: NOW - 400 * 24 * HOUR }, rug: { linkedWallets: 2547 } }), 'whales'), 'good');
});

test('a coin is never clean while an important answer is missing', () => {
  for (const change of [{ trades: null, jupiter: null }, { rug: null }, { launch: null, rug: { insiderPct: null } }]) {
    assert.notEqual(run(change).verdict.id, 'clean', JSON.stringify(change));
  }
});

test('says it cannot tell when almost nothing answered', () => {
  const report = run({ chain: null, market: null, jupiter: null, rug: null, trades: null, sale: null, twins: null, launch: null });
  assert.equal(report.verdict.id, 'unsure');
});

test('a bigger coin with the same ticker is pointed out', () => {
  assert.equal(status(run({ twins: { count: 3, biggerExists: true } }), 'copycat'), 'warn');
});

test('reports avoid trader jargon', () => {
  const changes = [{}, ...Object.values(FATAL).map((x) => x[0]), ...Object.values(NOT_CLEAN).map((x) => x[0]), { chain: null, market: null, jupiter: null, rug: null, trades: null, sale: null, twins: null, launch: null }];
  for (const change of changes) {
    const report = run(change);
    const words = [report.verdict.summary, ...report.checks.flatMap((c) => [c.question, c.answer])].join(' ');
    assert.doesNotMatch(words, /\b(LP|liquidity|mint authority|freeze authority|FDV|slippage|wash|bps|on-chain|organic|sniper|undefined|null|NaN)\b/i);
  }
});

test('buzz describes the last hour and never touches the verdict', () => {
  const hour = { price: 12, holders: 2, volume: 40, netBuyers: 60, realBuyers: 80 };
  assert.equal(run({ jupiter: { hour } }).buzz.id, 'hot');
  assert.equal(run({ jupiter: { hour: { ...hour, realBuyers: 2 } } }).buzz.id, 'steady');
  assert.equal(run({ jupiter: { hour: { ...hour, netBuyers: -5, price: -20 } } }).buzz.id, 'cooling');
  assert.equal(run().buzz, null);
  assert.deepEqual(run({ jupiter: { hour } }).verdict, run().verdict);
});

test('links are built from the address alone and always https', () => {
  for (const link of run().links) {
    assert.ok(link.url.startsWith('https://'));
    assert.ok(link.url.includes(MINT));
  }
});
