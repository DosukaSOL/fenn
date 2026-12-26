'use strict';

const { isAddress } = require('../address');
const { num } = require('../text');

const BASE = 'https://api.jup.ag/tokens/v2';

function read(token) {
  const day = token.stats24h || {};
  const sum = (a, b) => (num(a) === null && num(b) === null ? null : (num(a) || 0) + (num(b) || 0));
  const audit = token.audit || {};
  const hour = token.stats1h || {};
  return {
    name: token.name,
    symbol: token.symbol,
    holders: num(token.holderCount),
    marketCap: num(token.mcap) ?? num(token.fdv),
    liquidity: num(token.liquidity),
    volume24h: sum(day.buyVolume, day.sellVolume),
    organicVolume24h: sum(day.buyOrganicVolume, day.sellOrganicVolume),
    traders24h: num(day.numTraders),
    organicBuyers24h: num(day.numOrganicBuyers),
    hour: {
      price: num(hour.priceChange),
      holders: num(hour.holderChange),
      volume: num(hour.volumeChange),
      netBuyers: num(hour.numNetBuyers),
      realBuyers: num(hour.numOrganicBuyers),
    },
    organicScore: num(token.organicScore),
    organicLabel: token.organicScoreLabel || null,
    verified: token.isVerified === true,
    flagged: audit.isSus === true,
    mintDisabled: audit.mintAuthorityDisabled ?? null,
    freezeDisabled: audit.freezeAuthorityDisabled ?? null,
    top10: num(audit.topHoldersPercentage),
    devHolds: num(audit.devBalancePercentage),
    devCoins: num(audit.devMints),
    launchpad: token.launchpad || null,
    createdAt: Date.parse(token.firstPool?.createdAt || token.createdAt) || null,
    tags: Array.isArray(token.tags) ? token.tags : [],
  };
}

async function token(client, mint) {
  const list = await client.get(`${BASE}/search?query=${mint}`);
  const match = (Array.isArray(list) ? list : []).find((item) => item?.id === mint);
  return match ? read(match) : null;
}

const SOL = 'So11111111111111111111111111111111111111112';

/**
 * Asks for a price to sell the coin, twice: a tiny sale and a $500 one. The gap
 * is what a normal person would lose just by selling. This is only a price
 * question: there is no wallet, no signature and no trade.
 */
async function testSale(client, mint, { price, decimals }) {
  if (!price || decimals === null || decimals === undefined) return null;
  const quote = async (usd) => {
    const amount = BigInt(Math.max(1, Math.round((usd / price) * 1e6))) * 10n ** BigInt(decimals) / 1000000n;
    if (amount <= 0n) return null;
    const reply = await client.get(`https://api.jup.ag/swap/v2/order?inputMint=${mint}&outputMint=${SOL}&amount=${amount}`);
    return num(reply?.outAmount);
  };
  let small;
  try {
    small = await quote(10);
  } catch (error) {
    if (error.status === 400 || error.status === 404) return { sellable: false, lossPct: null };
    throw error;
  }
  if (small === null) return null;
  if (small <= 0) return { sellable: false, lossPct: null };
  const large = await quote(500).catch(() => null);
  return { sellable: true, lossPct: large ? Math.max(0, (1 - large / (small * 50)) * 100) : null };
}

async function list(client, paths) {
  const lists = await Promise.all(paths.map((path) => client.get(BASE + path).catch(() => [])));
  return lists.flat().filter((item) => item?.audit?.isSus !== true).map((item) => item?.id).filter(isAddress);
}

/** Coins that real people are buying, by Jupiter's own measure. */
const liked = (client) => list(client, ['/toporganicscore/1h?limit=100', '/toporganicscore/24h?limit=100']);
const trending = (client) => list(client, ['/toptrending/1h?limit=50', '/toptrending/6h?limit=50']);

module.exports = { token, testSale, liked, trending, read };
