'use strict';

const dexscreener = require('./sources/dexscreener');
const geckoterminal = require('./sources/geckoterminal');
const jupiter = require('./sources/jupiter');
const raydium = require('./sources/raydium');
const { analyze } = require('./analyze');

/** Dollar coins, wrapped assets and big names that are not memecoin finds. */
const IGNORE = new Set([
  'So11111111111111111111111111111111111111112',
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
  'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',
  'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn',
]);

const PICKINESS = {
  relaxed: { minScore: 75, minLiquidity: 12000, minVolume: 20000 },
  normal: { minScore: 82, minLiquidity: 20000, minVolume: 40000 },
  strict: { minScore: 92, minLiquidity: 50000, minVolume: 100000 },
};

const HOUR = 3600000;

/** Cheap first look, so the slow full check is only spent on coins that could pass it. */
function worthALook(market, picky, { minAge = HOUR / 2, minMarketCap = 0, maxMarketCap = 100e6, now = Date.now() } = {}) {
  if (!market) return false;
  const old = market.createdAt ? now - market.createdAt : null;
  return (market.liquidity || 0) >= picky.minLiquidity
    && (market.volume24h || 0) >= picky.minVolume
    && (market.marketCap || Infinity) <= maxMarketCap
    && (market.marketCap || 0) >= minMarketCap
    && (old === null || old >= minAge)
    && (market.change1h === null || (market.change1h > -30 && market.change1h < 200))
    // Turning the whole pool over a hundred times a day is what volume bots do.
    && (market.volume24h || 0) <= (market.liquidity || 0) * 100
    && (market.sells24h || 0) > 20;
}

class Scanner {
  constructor({ client, chain, pickiness = 'normal', perRound = 3, filters = {}, hotOnly = false, skip = [] }) {
    this.client = client;
    this.chain = chain;
    this.picky = PICKINESS[pickiness] || PICKINESS.normal;
    this.perRound = perRound;
    this.filters = filters;
    this.hotOnly = hotOnly;
    // Coins that need no second look for a while, such as today's earlier finds.
    this.seen = new Map(skip.map((mint) => [mint, Date.now() + 24 * HOUR]));
  }

  async candidates() {
    // Boosts are paid advertising and raw volume is easy to fake: both get a coin
    // looked at, but neither ranks it higher. Interest from real buyers does.
    const sources = [[jupiter.liked, 3], [jupiter.trending, 1], [geckoterminal.discover, 1], [dexscreener.boosted, 0], [raydium.discover, 0]];
    const lists = await Promise.all(sources.map(([source]) => source(this.client).catch(() => [])));
    const votes = new Map();
    lists.forEach((list, i) => {
      for (const mint of new Set(list)) if (!IGNORE.has(mint)) votes.set(mint, (votes.get(mint) || 0) + sources[i][1]);
    });
    return { votes, reached: lists.filter((list) => list.length).length };
  }

  /** One sweep of the market. Calls onFind for each coin that passes everything. */
  async round({ onFind = () => {}, onReport = () => {}, shouldStop = () => false } = {}) {
    const now = Date.now();
    for (const [mint, until] of this.seen) if (until < now) this.seen.delete(mint);

    const { votes, reached } = await this.candidates();
    const fresh = [...votes.keys()].filter((mint) => !this.seen.has(mint)).sort((a, b) => votes.get(b) - votes.get(a)).slice(0, 300);
    const markets = await dexscreener.tokens(this.client, fresh);
    const shortlist = fresh
      .filter((mint) => worthALook(markets.get(mint), this.picky, { ...this.filters, now }))
      .sort((a, b) => votes.get(b) - votes.get(a) || markets.get(b).volume24h - markets.get(a).volume24h)
      .slice(0, this.perRound);

    let finds = 0;
    let checked = 0;
    for (const mint of shortlist) {
      if (shouldStop()) break;
      try {
        const report = await analyze(mint, { client: this.client, chain: this.chain, known: markets.get(mint) });
        checked += 1;
        const good = report.verdict.id === 'clean' && report.verdict.score >= this.picky.minScore
          && (!this.hotOnly || report.buzz?.id === 'hot');
        this.seen.set(mint, now + (good ? 24 : 1) * HOUR);
        if (shouldStop()) break;
        onReport(report);
        if (good) { finds += 1; onFind(report); }
      } catch {
        this.seen.set(mint, now + HOUR / 4);
      }
    }
    return { looked: votes.size, checked, finds, sources: reached };
  }
}

module.exports = { Scanner, worthALook, PICKINESS };
