'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isAddress, findAddress } = require('../src/core/address');
const { cleanName, age, percent, money } = require('../src/core/text');
const { DataClient, DATA_HOSTS } = require('../src/core/http');
const { Chain } = require('../src/core/sources/chain');
const { read: readRug } = require('../src/core/sources/rugcheck');
const { mergePairs, twins } = require('../src/core/sources/dexscreener');
const { testSale } = require('../src/core/sources/jupiter');
const { inspectTrades } = require('../src/core/volume');
const { Record } = require('../src/core/record');
const { Watchlist } = require('../src/core/watchlist');
const { Scanner, worthALook, PICKINESS } = require('../src/core/scanner');
const { MINT, NOW, HOUR, crowd, washers } = require('./helpers');

const gaps = Object.fromEntries(Object.keys(DATA_HOSTS).map((host) => [host, 0]));
const json = (value, status = 200) => new Response(JSON.stringify(value), { status });

test('addresses: accepts real ones, also inside links, and rejects lookalikes', () => {
  assert.ok(isAddress(MINT));
  assert.ok(isAddress('So11111111111111111111111111111111111111112'));
  assert.equal(findAddress(`https://dexscreener.com/solana/${MINT}?x=1`), MINT);
  for (const bad of ['', 'hello', '0x6982508145454ce325ddbe47a25d4ec3d2311933', MINT.slice(1, 20), `${MINT}0`, null, 42, 'z'.repeat(44)]) assert.equal(isAddress(bad), false, String(bad));
});

test('names from strangers are cleaned', () => {
  assert.equal(cleanName('  Pe\u202Epe\u200B \n Coin '), 'Pe pe Coin');
  assert.equal(Array.from(cleanName('x'.repeat(500))).length, 32);
  assert.equal(cleanName({ evil: 1 }), '');
});

test('numbers read naturally', () => {
  assert.equal(age(90 * 60000), '1 hour');
  assert.equal(age(3 * 24 * HOUR), '3 days');
  assert.equal(percent(0.2), 'under 1%');
  assert.equal(money(1234567), '$1.2M');
});

test('the network layer only talks to listed hosts over https', async () => {
  const client = new DataClient({ gaps, fetchImpl: () => assert.fail('must not be called') });
  for (const url of ['https://evil.example/x', 'http://api.jup.ag/x', 'https://api.jup.ag.evil.example/x']) await assert.rejects(client.get(url), /allowed list/);
});

test('the Jupiter key goes to Jupiter and nowhere else, and never into errors', async () => {
  const seen = [];
  const client = new DataClient({ gaps, jupiterKey: 'SECRET', fetchImpl: async (url, options) => { seen.push([new URL(url).host, options.headers['x-api-key'], options.redirect]); return json({}, 400); } });
  for (const host of Object.keys(DATA_HOSTS)) await assert.rejects(client.get(`https://${host}/x`), (error) => !error.message.includes('SECRET'));
  for (const [host, key, redirect] of seen) {
    assert.equal(key, host === 'api.jup.ag' ? 'SECRET' : undefined);
    assert.equal(redirect, 'error');
  }
});

test('oversized replies are cut off', async () => {
  const fetchImpl = async () => new Response(new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(1024 * 1024)); } }));
  await assert.rejects(new DataClient({ gaps, fetchImpl }).get('https://api.jup.ag/x'), /too large/);
});

test('busy servers get one patient retry', async () => {
  let calls = 0;
  const client = new DataClient({ gaps, fetchImpl: async () => { calls += 1; return calls === 1 ? json({}, 429) : json({ ok: 1 }); } });
  assert.deepEqual(await client.get('https://api.jup.ag/x'), { ok: 1 });
});

test('RugCheck: pools are not people, and impossible insider totals are ignored', () => {
  const report = readRug({
    token: { supply: 1000 }, creatorBalance: 0, graphInsidersDetected: 9,
    knownAccounts: { pool1: { name: 'Pool', type: 'AMM' } },
    topHolders: [{ owner: 'pool1', pct: 60 }, { owner: 'a', pct: 8, insider: true }, { owner: 'b', pct: 4 }],
    insiderNetworks: [{ size: 2547, currentHolding: 1341 }],
    markets: [{ marketType: 'pump_amm', lp: { lpLockedPct: 100, baseUSD: 5, quoteUSD: 5 } }],
  });
  assert.equal(report.top10, 12);
  assert.equal(report.insiderPct, 8);
  assert.equal(report.networkPct, null);
  assert.equal(report.linkedWallets, 2547);
  assert.equal(report.lpLocked, 100);
});

test('DexScreener: other coins are ignored and pools are added up', () => {
  const pair = (address, usd) => ({ chainId: 'solana', dexId: 'raydium', pairAddress: `p${usd}`, baseToken: { address }, priceUsd: '1', liquidity: { usd }, volume: { h24: 10 }, txns: { h24: { buys: 1, sells: 2 } }, pairCreatedAt: usd });
  const market = mergePairs(MINT, [pair(MINT, 5), pair(MINT, 50), pair('other', 999)]);
  assert.equal(market.liquidity, 55);
  assert.equal(market.pool, 'p50');
  assert.equal(market.sells24h, 4);
});

test('a twin with a big but dead pool is not mistaken for the original', async () => {
  const pair = (address, usd, h24) => ({ chainId: 'solana', baseToken: { address, symbol: 'Bonk' }, liquidity: { usd }, volume: { h24 } });
  const ask = (pairs) => twins({ get: async () => ({ pairs }) }, MINT, { symbol: 'BONK', liquidity: 200000, volume24h: 500000 });
  assert.deepEqual(await ask([pair('fake', 9e9, 3), pair(MINT, 1, 1)]), { count: 1, biggerExists: false });
  assert.deepEqual(await ask([pair('real', 5e6, 9e6)]), { count: 1, biggerExists: true });
});

test('a test sale measures what is lost by selling', async () => {
  const answers = [100, 4000];
  const client = { get: async () => ({ outAmount: String(answers.shift()) }) };
  const sale = await testSale(client, MINT, { price: 0.01, decimals: 6 });
  assert.equal(sale.sellable, true);
  assert.equal(Math.round(sale.lossPct), 20);
});

test('fake trading looks different from a real crowd', () => {
  assert.ok(inspectTrades(washers()).circularShare > 0.9);
  assert.ok(inspectTrades(crowd()).circularShare < 0.25);
  assert.equal(inspectTrades(crowd(10)), null);
});

test('the launch replay finds bundled wallets, their shared funder and what they hold', async () => {
  const tokenTx = (rows) => ({ meta: { preTokenBalances: [], postTokenBalances: rows.map(([owner, amount], i) => ({ accountIndex: i, mint: MINT, owner, uiTokenAmount: { amount: String(amount) } })) } });
  const history = { [MINT]: [{ signature: 'late', slot: 900 }, { signature: 'buy', slot: 100 }, { signature: 'create', slot: 100 }] };
  for (const wallet of ['w1', 'w2', 'w3']) history[wallet] = [{ signature: 'buy', slot: 100 }, { signature: `fund-${wallet}`, slot: 90 }];
  const replies = {
    getSignaturesForAddress: ([address]) => history[address],
    getTransaction: ([signature]) => {
      if (signature === 'create') return tokenTx([['curve', 1000]]);
      if (signature === 'buy') return tokenTx([['curve', 700], ['w1', 100], ['w2', 100], ['w3', 100]]);
      return { transaction: { message: { instructions: [{ parsed: { info: { source: 'boss', destination: signature.slice(5), lamports: 5 } } }] } }, meta: {} };
    },
    getTokenAccountsByOwner: () => ({ value: [{ account: { data: { parsed: { info: { tokenAmount: { amount: '90' } } } } } }] }),
  };
  const fetchImpl = async (_url, options) => { const { method, params } = JSON.parse(options.body); return json({ result: replies[method](params) }); };
  const launch = await new Chain({ url: 'https://rpc.example', gap: 0, fetchImpl }).launch(MINT);
  assert.deepEqual(launch, { pct: 30, wallets: 3, partial: false, stillHeld: 27, sameFunder: 3 });
});

test('a wallet address is recognised as not a coin', async () => {
  const fetchImpl = async () => json({ result: { value: { owner: '11111111111111111111111111111111', data: ['', 'base64'] } } });
  await assert.rejects(new Chain({ url: 'https://rpc.example', gap: 0, fetchImpl }).mint(MINT), { code: 'NOT_A_COIN' });
});

test('the scorecard fills in results, treats vanished coins as total losses and raises alarms', async () => {
  const record = new Record();
  const report = { mint: MINT, symbol: 'X', checkedAt: NOW, numbers: { price: 1, liquidity: 50000 } };
  record.add(report, true);
  record.add(report, true);
  assert.equal(record.entries.length, 1);
  const alarms = await record.update({ get: async () => [] }, NOW + HOUR);
  assert.equal(alarms.length, 1);
  assert.equal(record.summary().picks.at[1].median, -100);
  assert.equal((await record.update({ get: async () => [] }, NOW + HOUR + 1)).length, 0);
});

test('the first look skips coins that could not pass', () => {
  const coin = { liquidity: 60000, volume24h: 200000, marketCap: 2e6, createdAt: NOW - 5 * HOUR, change1h: 4, sells24h: 900 };
  const look = (change) => worthALook({ ...coin, ...change }, PICKINESS.normal, { now: NOW });
  assert.equal(look({}), true);
  for (const change of [{ liquidity: 900 }, { volume24h: 10 }, { marketCap: 5e9 }, { createdAt: NOW - 60000 }, { change1h: 900 }, { sells24h: 0 }, { volume24h: 50e6 }]) assert.equal(look(change), false, JSON.stringify(change));
});

test('the user\'s own filters are respected', () => {
  const coin = { liquidity: 60000, volume24h: 200000, marketCap: 2e6, createdAt: NOW - 10 * 60000, change1h: 4, sells24h: 900 };
  const look = (filters) => worthALook(coin, PICKINESS.normal, { ...filters, now: NOW });
  assert.equal(look({}), false);
  assert.equal(look({ minAge: 5 * 60000 }), true);
  assert.equal(look({ minAge: 5 * 60000, minMarketCap: 3e6 }), false);
  assert.equal(look({ minAge: 5 * 60000, maxMarketCap: 1e6 }), false);
  assert.equal(look({ minAge: 5 * 60000, maxMarketCap: Infinity }), true);
});

test('earlier finds are not brought up twice', () => {
  assert.ok(new Scanner({ skip: [MINT] }).seen.get(MINT) > Date.now());
});

test('the watchlist speaks up once per event and forgives a hiccup', async () => {
  const list = new Watchlist();
  assert.equal(list.add({ mint: MINT, name: 'A', symbol: 'A', numbers: { price: 1, liquidity: 1000 } }), null);
  assert.match(list.add({ mint: 'x', numbers: { price: null } }), /can't see a price/);
  const at = (price, usd) => list.update({ get: async () => (price ? [{ chainId: 'solana', baseToken: { address: MINT }, priceUsd: String(price), liquidity: { usd } }] : []) });
  assert.equal((await at(0.9, 1000)).length, 0);
  assert.equal((await at(0.6, 1000))[0].bad, true);
  assert.equal((await at(0.6, 1000)).length, 0);
  assert.equal((await at(1.3, 1000))[0].bad, false);
  assert.match((await at(1.3, 300))[0].text, /70% of the money/);
  assert.equal((await at(null)).length + (await at(null)).length, 0);
  assert.equal((await at(null)).length, 1);
  assert.equal((await at(null)).length, 0);
  list.remove(MINT);
  assert.equal(list.entries.length, 0);
});
