'use strict';

const { isAddress } = require('../address');
const { num } = require('../text');

const BASE = 'https://api.geckoterminal.com/api/v2/networks/solana';

/** Latest trades in a pool (up to 300), reduced to what the fake-volume check needs. */
async function trades(client, pool) {
  const reply = await client.get(`${BASE}/pools/${pool}/trades`);
  return (reply?.data || []).map(({ attributes: a = {} }) => ({
    wallet: a.tx_from_address,
    side: a.kind,
    usd: num(a.volume_in_usd),
    at: Date.parse(a.block_timestamp),
  })).filter((trade) => trade.wallet && trade.usd !== null);
}

async function discover(client) {
  const lists = await Promise.all(['trending_pools', 'new_pools'].map((path) => client.get(`${BASE}/${path}`).catch(() => null)));
  return lists.flatMap((list) => list?.data || [])
    .map((pool) => String(pool?.relationships?.base_token?.data?.id || '').replace(/^solana_/, ''))
    .filter(isAddress);
}

module.exports = { trades, discover };
