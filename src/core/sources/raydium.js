'use strict';

const { isAddress } = require('../address');

const BASE = 'https://api-v3.raydium.io';

async function discover(client) {
  const reply = await client.get(`${BASE}/pools/info/list?poolType=all&poolSortField=volume24h&sortType=desc&pageSize=100&page=1`);
  return (reply?.data?.data || []).flatMap((pool) => [pool?.mintA?.address, pool?.mintB?.address]).filter(isAddress);
}

module.exports = { discover };
