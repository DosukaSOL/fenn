'use strict';

const dexscreener = require('./sources/dexscreener');

const HOUR = 3600000;
const CHECKPOINTS = [1, 6, 24];
const KEEP = 600;

/**
 * Fenn's own report card. Every coin he checks by himself is written down with
 * its price, the ones he called clean and the ones he passed on. Later prices
 * are filled in, so anyone can see whether his picks beat his rejects.
 */
class Record {
  constructor(entries = []) {
    this.entries = Array.isArray(entries) ? entries.filter((entry) => entry && entry.mint && entry.price > 0) : [];
  }

  add(report, picked) {
    const { price, liquidity } = report.numbers;
    if (!price || this.entries.some((entry) => entry.mint === report.mint && report.checkedAt - entry.at < 24 * HOUR)) return;
    this.entries.push({ mint: report.mint, symbol: report.symbol, picked, at: report.checkedAt, price, liquidity, later: {} });
    this.entries = this.entries.slice(-KEEP);
  }

  /** Fills in later prices and returns picks that suddenly went bad. */
  async update(client, now = Date.now()) {
    const due = (entry) => CHECKPOINTS.find((h) => entry.later[h] === undefined && now - entry.at >= h * HOUR);
    const open = this.entries.filter((entry) => now - entry.at < 30 * HOUR && (due(entry) || (entry.picked && !entry.alarmed)));
    if (!open.length) return [];
    const markets = await dexscreener.tokens(client, [...new Set(open.map((entry) => entry.mint))]);
    const alarms = [];
    for (const entry of open) {
      const market = markets.get(entry.mint);
      // A coin that vanished from the market is a total loss, not missing data.
      const price = market?.price ?? 0;
      const change = (price / entry.price - 1) * 100;
      for (const h of CHECKPOINTS) {
        // Only fill a slot close to its time, so an app that was closed doesn't invent results.
        const late = now - entry.at - h * HOUR;
        if (entry.later[h] === undefined && late >= 0) entry.later[h] = late < HOUR ? Math.round(change * 10) / 10 : null;
      }
      const drained = entry.liquidity && (market?.liquidity || 0) < entry.liquidity * 0.5;
      if (entry.picked && !entry.alarmed && (change < -50 || drained)) {
        entry.alarmed = true;
        alarms.push({ mint: entry.mint, symbol: entry.symbol, change, drained: Boolean(drained) });
      }
    }
    return alarms;
  }

  summary() {
    const group = (picked) => {
      const mine = this.entries.filter((entry) => entry.picked === picked);
      const at = Object.fromEntries(CHECKPOINTS.map((h) => {
        const values = mine.map((entry) => entry.later[h]).filter((v) => typeof v === 'number').sort((a, b) => a - b);
        const middle = Math.floor(values.length / 2);
        return [h, {
          n: values.length,
          median: values.length ? (values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2) : null,
          up: values.length ? Math.round((values.filter((v) => v > 0).length / values.length) * 100) : null,
        }];
      }));
      return { total: mine.length, at };
    };
    return { picks: group(true), passed: group(false) };
  }
}

module.exports = { Record };
