'use strict';

const dexscreener = require('./sources/dexscreener');

const LIMIT = 30;

/**
 * Coins the user asked Fenn to keep an eye on. He speaks up when one drops by a
 * third, doubles, or loses 40% of its pool, and then measures from there again.
 */
class Watchlist {
  constructor(entries = []) {
    this.entries = (Array.isArray(entries) ? entries : []).filter((entry) => entry && entry.mint && entry.price > 0).slice(0, LIMIT);
  }

  has(mint) {
    return this.entries.some((entry) => entry.mint === mint);
  }

  /** Returns a reason when the coin can't be added. */
  add(report, now = Date.now()) {
    if (this.has(report.mint)) return null;
    if (this.entries.length >= LIMIT) return `I can watch ${LIMIT} coins at most. Remove one first.`;
    const { price, liquidity } = report.numbers;
    if (!price) return "I can't see a price for this coin, so I can't watch it.";
    this.entries.unshift({ mint: report.mint, name: report.name, symbol: report.symbol, at: now, start: price, price, mark: price, pool: liquidity || 0, misses: 0 });
    return null;
  }

  remove(mint) {
    this.entries = this.entries.filter((entry) => entry.mint !== mint);
  }

  async update(client) {
    if (!this.entries.length) return [];
    const markets = await dexscreener.tokens(client, this.entries.map((entry) => entry.mint));
    const news = [];
    for (const entry of this.entries) {
      const market = markets.get(entry.mint);
      if (!market?.price) {
        // One empty answer can be a hiccup. Three in a row is news.
        entry.misses = (entry.misses || 0) + 1;
        if (entry.misses === 3) news.push({ mint: entry.mint, symbol: entry.symbol, bad: true, text: 'I can no longer find a market for it.' });
        continue;
      }
      entry.misses = 0;
      entry.price = market.price;
      const pool = market.liquidity || 0;
      const change = (entry.price / entry.mark - 1) * 100;
      let item = null;
      if (entry.pool && pool < entry.pool * 0.6) item = { bad: true, text: `${Math.round((1 - pool / entry.pool) * 100)}% of the money in its pool is gone.` };
      else if (change <= -33) item = { bad: true, text: `It fell ${Math.round(-change)}% since I last checked in with you.` };
      else if (change >= 100) item = { bad: false, text: `It went up ${Math.round(change)}% since I last checked in with you.` };
      if (item) {
        entry.mark = entry.price;
        entry.pool = pool;
        news.push({ mint: entry.mint, symbol: entry.symbol, ...item });
      } else entry.pool = Math.max(entry.pool, pool);
    }
    return news;
  }
}

module.exports = { Watchlist };
