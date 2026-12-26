'use strict';

const { num, cleanName } = require('../text');

const POOL_TYPES = /AMM|LOCKER|POOL|CURVE|EXCHANGE|BURN/i;
/** Pool designs where liquidity sits in personal positions, so "locked %" says little. */
const POSITION_POOLS = /clmm|dlmm|whirlpool|concentrated|damm|orca/i;

function read(report) {
  const supply = num(report.token?.supply);
  const known = report.knownAccounts || {};
  const isPool = (holder) => [holder.owner, holder.address].some((key) => POOL_TYPES.test(known[key]?.type || ''));
  const poolAccounts = new Set((report.markets || []).flatMap((m) => [m.pubkey, m.liquidityAAccount?.owner, m.liquidityBAccount?.owner, m.liquidityA, m.liquidityB]).filter(Boolean));
  const people = (report.topHolders || [])
    .filter((holder) => !isPool(holder) && !poolAccounts.has(holder.owner) && !poolAccounts.has(holder.address))
    .map((holder) => ({ owner: holder.owner, pct: num(holder.pct) || 0, insider: holder.insider === true }));
  const sum = (list) => list.reduce((total, holder) => total + holder.pct, 0);

  // Networks can count the same coins many times over (their total can exceed the
  // supply), so an impossible number is dropped instead of being shown as fact.
  const held = (report.insiderNetworks || []).reduce((total, group) => total + (num(group.currentHolding) || 0), 0);
  const networkPct = supply && held ? (held / supply) * 100 : null;

  const markets = (report.markets || [])
    .map((m) => ({ type: String(m.marketType || ''), usd: (num(m.lp?.baseUSD) || 0) + (num(m.lp?.quoteUSD) || 0), locked: num(m.lp?.lpLockedPct) }))
    .sort((a, b) => b.usd - a.usd);

  return {
    name: report.tokenMeta?.name,
    symbol: report.tokenMeta?.symbol,
    canMint: Boolean(report.mintAuthority || report.token?.mintAuthority),
    canFreeze: Boolean(report.freezeAuthority || report.token?.freezeAuthority),
    rugged: report.rugged === true,
    transferFee: num(report.transferFee?.pct) || 0,
    holders: num(report.totalHolders),
    top10: people.length ? sum(people.slice(0, 10)) : null,
    biggest: people.length ? people[0].pct : null,
    insiderPct: people.length ? sum(people.filter((holder) => holder.insider)) : null,
    linkedWallets: (report.insiderNetworks || []).reduce((total, group) => total + (num(group.size) || 0), 0),
    networkPct: networkPct !== null && networkPct <= 100 ? networkPct : null,
    devHolds: supply && num(report.creatorBalance) !== null ? (num(report.creatorBalance) / supply) * 100 : null,
    devCoins: Array.isArray(report.creatorTokens) ? report.creatorTokens.length : null,
    lpLocked: markets.length ? markets[0].locked : null,
    lpMeaningful: markets.length ? !POSITION_POOLS.test(markets[0].type) : false,
    onCurve: /pump_fun$|bonding|launch/i.test(markets[0]?.type || ''),
    dangers: (report.risks || []).filter((risk) => risk?.level === 'danger').map((risk) => cleanName(risk.name, 60)).slice(0, 6),
  };
}

async function report(client, mint) {
  const reply = await client.get(`https://api.rugcheck.xyz/v1/tokens/${mint}/report`);
  return reply?.mint === mint ? read(reply) : null;
}

module.exports = { report, read };
