'use strict';

const MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const NOW = Date.UTC(2026, 11, 26);
const HOUR = 3600000;

/** Facts for a healthy coin. Tests change one thing at a time. */
function healthy(change = {}) {
  const facts = {
    chain: { canMint: false, canFreeze: false, transferFee: 0, transferFeeCanChange: false, traps: [], supply: 1e15, decimals: 6 },
    market: {
      name: 'Good Dog', symbol: 'GDOG', price: 0.004, liquidity: 180000, marketCap: 4e6, volume24h: 900000, volume1h: 40000,
      buys24h: 5200, sells24h: 4100, change1h: 3, change24h: 18, createdAt: NOW - 72 * HOUR, pool: 'pool', venues: ['pumpswap'],
    },
    jupiter: {
      holders: 6200, marketCap: 4e6, liquidity: 180000, volume24h: 900000, organicVolume24h: 120000, top10: 17, devHolds: 0, devCoins: 1,
      mintDisabled: true, freezeDisabled: true, flagged: false, verified: false, createdAt: null,
    },
    rug: {
      canMint: false, canFreeze: false, rugged: false, transferFee: 0, holders: 6200, top10: 16, biggest: 3, insiderPct: 0.4, networkPct: null,
      linkedWallets: 0, devHolds: 0, devCoins: null, lpLocked: 100, lpMeaningful: true, onCurve: false, dangers: [],
    },
    trades: crowd(),
    sale: { sellable: true, lossPct: 1.2 },
    twins: { count: 1, biggerExists: false },
    launch: { pct: 2.1, wallets: 1, partial: false, stillHeld: null, sameFunder: null },
  };
  for (const [key, value] of Object.entries(change)) facts[key] = value === null ? null : Array.isArray(value) ? value : { ...facts[key], ...value };
  return facts;
}

/** Messy, human-looking trades. */
function crowd(n = 300) {
  return Array.from({ length: n }, (_, i) => ({ wallet: `w${(i * 7) % 190}`, side: i % 5 < 3 ? 'buy' : 'sell', usd: 12 + ((i * 137) % 911) * 1.37, at: NOW - i * 9000 }));
}

/** A handful of wallets passing the same amounts round and round. */
function washers(n = 300) {
  return Array.from({ length: n }, (_, i) => ({ wallet: `bot${i % 6}`, side: Math.floor(i / 6) % 2 ? 'sell' : 'buy', usd: 250, at: NOW - i * 2000 }));
}

module.exports = { MINT, NOW, HOUR, healthy, crowd, washers };
