#!/usr/bin/env node
'use strict';

/*
 * Checks that every live data service still answers in the shape Fenn expects.
 * Runs on a schedule in GitHub Actions: when a service changes, we hear it first.
 */

const { DataClient } = require('../src/core/http');
const { Chain } = require('../src/core/sources/chain');
const { analyze } = require('../src/core/analyze');
const { Scanner } = require('../src/core/scanner');

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

async function main() {
  const client = new DataClient();
  const chain = new Chain();
  const problems = [];
  const expect = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) problems.push(text); };

  const report = await analyze(BONK, { client, chain });
  console.log(`\n${report.name} (${report.symbol}): ${report.verdict.label}, ${report.verdict.score}/100`);
  for (const check of report.checks) console.log(`  [${check.status}] ${check.question} ${check.answer}`);
  console.log(report.failed.length ? `  no answer from: ${report.failed.join(', ')}\n` : '');
  const status = Object.fromEntries(report.checks.map((check) => [check.id, check.status]));
  expect(/bonk/i.test(report.name), 'the coin is recognised');
  expect(status.print === 'good' && status.freeze === 'good', 'the coin rules are read from Solana');
  expect(report.numbers.liquidity > 10000, 'DexScreener gives a pool size');
  expect(report.numbers.holders > 100000, 'Jupiter gives a holder count');
  expect(status.whales !== 'unknown', 'RugCheck gives the biggest holders');
  expect(!report.failed.includes('GeckoTerminal'), 'GeckoTerminal gives recent trades');
  expect(status.selling !== 'bad' && !report.failed.includes('test sale'), 'a test sale can be priced');

  const scanner = new Scanner({ client, chain, pickiness: 'relaxed', perRound: Number(process.env.COINS) || 3 });
  const seen = [];
  const result = await scanner.round({ onReport: (item) => seen.push(item) });
  console.log(`\nMarket sweep: ${JSON.stringify(result)}`);
  for (const item of seen) {
    console.log(`\n${item.name} (${item.symbol}) ${item.mint}: ${item.verdict.label}, ${item.verdict.score}/100. ${item.verdict.summary}${item.failed.length ? ` (no answer: ${item.failed.join(', ')})` : ''}`);
    for (const check of item.checks) console.log(`  [${check.status}] ${check.question} ${check.answer}`);
  }
  expect(result.sources >= 4, `coins come in from at least 4 of 5 places (${result.sources})`);
  expect(result.looked > 50, 'the sweep hears more than 50 coins');

  expect(status.copycat === 'good', 'the original is not mistaken for a copy');

  if (problems.length) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
