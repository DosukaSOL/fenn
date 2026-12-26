'use strict';

const { isAddress } = require('../address');
const { num } = require('../text');

const BASE = 'https://api.dexscreener.com';

function readPair(pair) {
  const txns = pair.txns?.h24 || {};
  return {
    pool: pair.pairAddress,
    venue: String(pair.dexId || ''),
    url: pair.url,
    mint: pair.baseToken?.address,
    name: pair.baseToken?.name,
    symbol: pair.baseToken?.symbol,
    price: num(pair.priceUsd),
    liquidity: num(pair.liquidity?.usd),
    marketCap: num(pair.marketCap) ?? num(pair.fdv),
    volume24h: num(pair.volume?.h24),
    volume1h: num(pair.volume?.h1),
    buys24h: num(txns.buys),
    sells24h: num(txns.sells),
    change1h: num(pair.priceChange?.h1),
    change24h: num(pair.priceChange?.h24),
    createdAt: num(pair.pairCreatedAt),
    socials: (pair.info?.websites?.length || 0) + (pair.info?.socials?.length || 0),
  };
}

/** Sums every pool a coin trades in; price-type numbers come from the deepest pool. */
function mergePairs(mint, rawPairs) {
  const pairs = (Array.isArray(rawPairs) ? rawPairs : [])
    .filter((pair) => pair?.chainId === 'solana' && pair.baseToken?.address === mint)
    .map(readPair)
    .sort((a, b) => (b.liquidity || 0) - (a.liquidity || 0) || (b.volume24h || 0) - (a.volume24h || 0));
  if (!pairs.length) return null;
  const sum = (key) => pairs.reduce((total, pair) => total + (pair[key] || 0), 0);
  const known = (key) => pairs.some((pair) => pair[key] !== null);
  const births = pairs.map((pair) => pair.createdAt).filter(Boolean);
  return {
    ...pairs[0],
    liquidity: known('liquidity') ? sum('liquidity') : null,
    volume24h: known('volume24h') ? sum('volume24h') : null,
    volume1h: known('volume1h') ? sum('volume1h') : null,
    buys24h: known('buys24h') ? sum('buys24h') : null,
    sells24h: known('sells24h') ? sum('sells24h') : null,
    createdAt: births.length ? Math.min(...births) : null,
    venues: [...new Set(pairs.map((pair) => pair.venue))],
  };
}

async function tokens(client, mints) {
  const result = new Map();
  for (let i = 0; i < mints.length; i += 30) {
    const batch = mints.slice(i, i + 30);
    const pairs = await client.get(`${BASE}/tokens/v1/solana/${batch.join(',')}`);
    for (const mint of batch) {
      const merged = mergePairs(mint, pairs);
      if (merged) result.set(mint, merged);
    }
  }
  return result;
}

/**
 * Other Solana coins using the same ticker, and whether one is clearly the
 * original. A pool's size is easy to fake, so a bigger twin only counts when
 * people really trade it as well.
 */
async function twins(client, mint, { symbol, liquidity, volume24h }) {
  const wanted = String(symbol || '').trim().toLowerCase();
  if (!wanted || wanted.length > 20) return null;
  const reply = await client.get(`${BASE}/latest/dex/search?q=${encodeURIComponent(wanted)}`);
  const others = new Map();
  for (const pair of reply?.pairs || []) {
    const token = pair?.baseToken;
    if (pair?.chainId !== 'solana' || !token || token.address === mint) continue;
    if (String(token.symbol || '').trim().toLowerCase() !== wanted) continue;
    const twin = others.get(token.address) || { pool: 0, traded: 0 };
    twin.pool += num(pair.liquidity?.usd) || 0;
    twin.traded += num(pair.volume?.h24) || 0;
    others.set(token.address, twin);
  }
  const bigger = [...others.values()].some((twin) => (
    twin.pool > Math.max(20000, (liquidity || 0) * 3) && twin.traded > Math.max(20000, (volume24h || 0) / 2)));
  return { count: others.size, biggerExists: bigger };
}

async function boosted(client) {
  const lists = await Promise.all(['/token-boosts/latest/v1', '/token-boosts/top/v1', '/token-profiles/latest/v1']
    .map((path) => client.get(BASE + path).catch(() => [])));
  return lists.flat().filter((item) => item?.chainId === 'solana' && isAddress(item.tokenAddress)).map((item) => item.tokenAddress);
}

module.exports = { tokens, twins, boosted, mergePairs };
