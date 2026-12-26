'use strict';

/**
 * Looks for the fingerprints of fake volume in a pool's latest trades.
 * Real crowds are messy: many wallets, odd sizes, people who buy and stay.
 * Volume bots are tidy: few wallets, repeated sizes, buy-sell-buy-sell.
 */
function inspectTrades(trades) {
  if (!Array.isArray(trades) || trades.length < 40) return null;
  const total = trades.reduce((sum, trade) => sum + trade.usd, 0);
  if (total <= 0) return null;

  const wallets = new Map();
  for (const trade of trades) {
    const wallet = wallets.get(trade.wallet) || { buy: 0, sell: 0, n: 0 };
    wallet[trade.side === 'sell' ? 'sell' : 'buy'] += trade.usd;
    wallet.n += 1;
    wallets.set(trade.wallet, wallet);
  }

  const list = [...wallets.values()];
  const volume = (wallet) => wallet.buy + wallet.sell;
  // Going in circles: bought and sold nearly the same amount, several times over.
  const circular = list
    .filter((w) => w.n >= 4 && Math.min(w.buy, w.sell) / Math.max(w.buy, w.sell, 1e-9) > 0.8)
    .reduce((sum, w) => sum + volume(w), 0);
  const busiest = list.map(volume).sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0);

  const sizes = new Map();
  for (const trade of trades) {
    if (trade.usd < 1) continue;
    const key = trade.usd.toPrecision(3);
    sizes.set(key, (sizes.get(key) || 0) + 1);
  }
  const repeated = [...sizes.values()].filter((n) => n >= 5).reduce((a, b) => a + b, 0);

  return {
    trades: trades.length,
    wallets: wallets.size,
    circularShare: circular / total,
    busiestShare: busiest / total,
    repeatedShare: repeated / trades.length,
    walletsPerTrade: wallets.size / trades.length,
  };
}

/** Combines every clue into 0 (looks real) to 100 (looks fake), plus the reasons in plain words. */
function fakeVolume({ jupiter, market, trades }) {
  const clues = [];
  let score = 0;
  let evidence = 0;
  const add = (points, text) => { score += points; if (text) clues.push(text); };

  const pattern = inspectTrades(trades);
  if (pattern) {
    evidence += 2;
    if (pattern.circularShare > 0.5) add(45, 'most recent trading is wallets buying and selling the same amount in circles');
    else if (pattern.circularShare > 0.25) add(22, 'a good part of recent trading goes in circles');
    if (pattern.busiestShare > 0.7) add(28, `just five wallets make up ${Math.round(pattern.busiestShare * 100)}% of recent trading`);
    else if (pattern.busiestShare > 0.5) add(12, `five wallets make up ${Math.round(pattern.busiestShare * 100)}% of recent trading`);
    if (pattern.repeatedShare > 0.5) add(20, 'many trades are exactly the same size, like a bot on a timer');
    if (pattern.walletsPerTrade < 0.08) add(15, 'very few different wallets are trading');
  }

  if (jupiter && jupiter.volume24h > 5000 && jupiter.organicVolume24h !== null) {
    evidence += 1;
    const organic = jupiter.organicVolume24h / jupiter.volume24h;
    if (organic < 0.01) add(22, 'almost none of the volume comes from wallets that behave like real people');
    else if (organic < 0.04) add(10, 'only a small part of the volume comes from wallets that behave like real people');
  }

  if (market && market.volume24h !== null && market.liquidity > 0) {
    evidence += 1;
    const turnover = market.volume24h / market.liquidity;
    if (turnover > 150) add(18, 'the volume is far bigger than a pool this size normally sees');
    const perHolder = jupiter?.holders ? market.volume24h / jupiter.holders : null;
    if (perHolder !== null && perHolder > 5000) add(18, 'there is a huge amount of volume for so few holders');
  }

  return { score: Math.min(100, score), clues, evidence, pattern };
}

module.exports = { inspectTrades, fakeVolume };
