'use strict';

const dexscreener = require('./sources/dexscreener');
const geckoterminal = require('./sources/geckoterminal');
const jupiter = require('./sources/jupiter');
const rugcheck = require('./sources/rugcheck');
const { isAddress } = require('./address');
const { cleanName } = require('./text');
const { runChecks } = require('./checks');
const { decide } = require('./verdict');
const { buzz } = require('./buzz');

const VENUES = {
  pumpfun: 'Pump.fun', pumpswap: 'PumpSwap', raydium: 'Raydium', meteora: 'Meteora', meteoradbc: 'Meteora',
  orca: 'Orca', launchlab: 'LaunchLab', moonshot: 'Moonshot', fluxbeam: 'FluxBeam', jupiter: 'Jupiter',
};

/** Where a person can look the coin up. Built from the address alone, never from downloaded text. */
function links(mint) {
  return [
    { id: 'dexscreener', label: 'Chart', url: `https://dexscreener.com/solana/${mint}` },
    { id: 'axiom', label: 'Axiom', url: `https://axiom.trade/t/${mint}` },
    { id: 'terminal', label: 'Terminal', url: `https://trade.padre.gg/trade/solana/${mint}` },
    { id: 'jupiter', label: 'Jupiter', url: `https://jup.ag/tokens/${mint}` },
    { id: 'raydium', label: 'Raydium', url: `https://raydium.io/swap/?inputMint=sol&outputMint=${mint}` },
    ...(mint.endsWith('pump') ? [{ id: 'pumpfun', label: 'Pump.fun', url: `https://pump.fun/coin/${mint}` }] : []),
    { id: 'rugcheck', label: 'RugCheck', url: `https://rugcheck.xyz/tokens/${mint}` },
  ];
}

/** Turns raw facts into a finished report. Pure, so it can be tested without a network. */
function buildReport(mint, facts, now = Date.now()) {
  const checks = runChecks({ ...facts, now });
  const { market, jupiter: jup, rug } = facts;
  return {
    mint,
    name: cleanName(market?.name || jup?.name || rug?.name) || 'Unnamed coin',
    symbol: cleanName(market?.symbol || jup?.symbol || rug?.symbol, 14) || '???',
    checkedAt: now,
    verdict: decide(checks),
    checks,
    buzz: buzz(jup),
    numbers: {
      price: market?.price ?? null,
      marketCap: market?.marketCap ?? jup?.marketCap ?? null,
      liquidity: market?.liquidity ?? jup?.liquidity ?? null,
      volume24h: market?.volume24h ?? jup?.volume24h ?? null,
      holders: jup?.holders ?? rug?.holders ?? null,
      change24h: market?.change24h ?? null,
      createdAt: market?.createdAt ?? jup?.createdAt ?? null,
    },
    venues: [...new Set((market?.venues || []).map((id) => VENUES[id] || cleanName(id, 20)))].slice(0, 4),
    links: links(mint),
  };
}

/** Gathers everything Fenn knows how to ask about one coin. A source that fails becomes "unknown". */
async function analyze(mint, { client, chain, known, onStep = () => {} }) {
  if (!isAddress(mint)) {
    const error = new Error('not-an-address');
    error.code = 'NOT_AN_ADDRESS';
    throw error;
  }
  const failed = [];
  const quiet = (label, promise) => promise.catch((error) => {
    if (error.code === 'NOT_A_COIN') throw error;
    failed.push(label);
    return null;
  });

  onStep('Reading the coin itself');
  const rules = await quiet('Solana', chain.mint(mint));

  onStep('Asking the markets');
  const [market, jup, rug] = await Promise.all([
    known ? Promise.resolve(known) : quiet('DexScreener', dexscreener.tokens(client, [mint]).then((map) => map.get(mint) || null)),
    quiet('Jupiter', jupiter.token(client, mint)),
    quiet('RugCheck', rugcheck.report(client, mint)),
  ]);

  onStep('Watching who trades and trying a test sale');
  const [trades, sale, twins] = await Promise.all([
    market?.pool ? quiet('GeckoTerminal', geckoterminal.trades(client, market.pool)) : null,
    market?.price ? quiet('test sale', jupiter.testSale(client, mint, { price: market.price, decimals: rules?.decimals })) : null,
    market?.symbol ? quiet('ticker search', dexscreener.twins(client, mint, market)) : null,
  ]);

  onStep('Replaying the launch');
  const launch = await quiet('launch history', chain.launch(mint));

  const report = buildReport(mint, { chain: rules, market, jupiter: jup, rug, trades, sale, twins, launch });
  report.failed = failed;
  return report;
}

module.exports = { analyze, buildReport, links };
