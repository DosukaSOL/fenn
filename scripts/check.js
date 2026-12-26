#!/usr/bin/env node
'use strict';

/* Check one coin from the command line: npm run check -- <address> */

const { DataClient } = require('../src/core/http');
const { Chain, DEFAULT_RPC } = require('../src/core/sources/chain');
const { analyze } = require('../src/core/analyze');
const { findAddress } = require('../src/core/address');

const MARK = { good: '+', warn: '!', bad: 'x', unknown: '?' };

async function main() {
  const mint = findAddress(process.argv[2] || '');
  if (!mint) {
    console.error('Usage: npm run check -- <coin address>');
    process.exitCode = 2;
    return;
  }
  const report = await analyze(mint, {
    client: new DataClient({ jupiterKey: process.env.JUPITER_KEY }),
    chain: new Chain({ url: process.env.SOLANA_RPC || DEFAULT_RPC }),
    onStep: (step) => console.error(`  ${step}...`),
  });
  console.log(`\n${report.name} (${report.symbol})\n${report.verdict.label.toUpperCase()}, ${report.verdict.score}/100. ${report.verdict.summary}\n`);
  for (const check of report.checks) console.log(` [${MARK[check.status]}] ${check.question}\n     ${check.answer}`);
  if (report.failed.length) console.log(`\nNo answer from: ${report.failed.join(', ')}`);
}

main().catch((error) => {
  console.error(error.code === 'NOT_A_COIN' ? 'That address is not a coin.' : error.message);
  process.exitCode = 1;
});
