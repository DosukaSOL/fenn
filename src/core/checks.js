'use strict';

const { money, percent, count, age } = require('./text');
const { fakeVolume } = require('./volume');

/**
 * Every check answers one question a normal person would ask, and returns:
 *   status  good | warn | bad | unknown
 *   cost    points taken off a perfect 100
 *   fatal   true when this alone means "stay away"
 *   core    true when Fenn may not call a coin clean without knowing the answer
 */
const make = (id, question, core = false) => (status, answer, cost = 0, fatal = false) => ({ id, question, status, answer, cost, fatal, core });

const first = (...values) => values.find((value) => value !== null && value !== undefined) ?? null;
const DAY = 86400000;
/** How long the coin has been trading, or null when nobody knows. */
const ageOf = ({ market, jupiter, now = Date.now() }) => {
  const born = first(market?.createdAt, jupiter?.createdAt);
  return born ? now - born : null;
};
const highest = (...values) => {
  const known = values.filter((value) => typeof value === 'number' && Number.isFinite(value));
  return known.length ? Math.max(...known) : null;
};

const CHECKS = [
  function printMore({ chain, rug, jupiter }) {
    const say = make('print', 'Can they print more coins?', true);
    const can = first(chain?.canMint, rug?.canMint, jupiter?.mintDisabled === null || !jupiter ? null : !jupiter.mintDisabled);
    if (can === null) return say('unknown', "I couldn't check this.");
    return can
      ? say('bad', 'Yes. The creator can make unlimited new coins and crash the price whenever they like.', 45, true)
      : say('good', 'No. The supply is fixed for good.');
  },

  function freeze({ chain, rug, jupiter }) {
    const say = make('freeze', 'Can they freeze your coins?', true);
    const can = first(chain?.canFreeze, rug?.canFreeze, jupiter?.freezeDisabled === null || !jupiter ? null : !jupiter.freezeDisabled);
    if (can === null) return say('unknown', "I couldn't check this.");
    return can
      ? say('bad', 'Yes. The creator can lock your wallet so you can never sell.', 45, true)
      : say('good', 'No. Nobody can lock you out of selling.');
  },

  function hiddenRules({ chain, rug }) {
    const say = make('rules', 'Any nasty rules hidden inside?', true);
    if (!chain && !rug) return say('unknown', "I couldn't check this.");
    if (chain?.traps.length) return say('bad', `Yes: ${chain.traps.join(', and ')}.`, 50, true);
    const fee = highest(chain?.transferFee, rug?.transferFee) || 0;
    if (fee >= 10) return say('bad', `Yes. ${percent(fee)} is taken every time the coin moves.`, 40, true);
    if (fee > 0) return say('warn', `${percent(fee)} is taken every time the coin moves.`, 12);
    if (chain?.transferFeeCanChange) return say('warn', 'There is no fee now, but the creator can switch one on later.', 15);
    if (!chain) return say('good', "None that I know of, though I couldn't read the coin itself to be sure.");
    return say('good', "None. It's a plain, normal coin.");
  },

  function selling({ market, sale }) {
    const say = make('selling', 'Can you actually sell it?', true);
    const buys = market?.buys24h ?? null;
    const sells = market?.sells24h ?? null;
    if (buys !== null && buys >= 50 && sells !== null && sells < buys * 0.03) {
      // Hundreds of real sales plus a working quote point to buying bots, not a locked door.
      if (sells >= 100 && sale?.sellable) {
        return say('bad', `Some people can. But ${count(buys)} buys against only ${count(sells)} sales isn't natural. Bots are probably faking the buying.`, 28);
      }
      return say('bad', `Probably not. ${count(buys)} buys but only ${count(sells)} ${sells === 1 ? 'sale' : 'sales'}. That is what a trap looks like.`, 60, true);
    }
    if (sale && !sale.sellable) return say('bad', 'I asked for a price to sell it and nobody would take it.', 45, true);
    if (sale && sale.lossPct !== null) {
      if (sale.lossPct > 15) return say('bad', `Not without pain. Selling $500 would lose about ${percent(sale.lossPct)} just by selling.`, 25);
      if (sale.lossPct > 5) return say('warn', `Yes, but selling $500 would lose about ${percent(sale.lossPct)} just by selling.`, 10);
      return say('good', `Yes. I asked for a price on a $500 sale and it would lose ${sale.lossPct < 1 ? 'less than 1%' : `about ${percent(sale.lossPct)}`}.`);
    }
    if (sale) return say('warn', 'Small sales work, but nobody would quote me a price for $500.', 12);
    if (sells !== null && sells >= 50) return say('good', `Yes. People sold it ${count(sells)} times in the last day.`);
    return say('unknown', "I couldn't test a sale.");
  },

  function pool(facts) {
    const { market, jupiter } = facts;
    const say = make('pool', 'Is there enough money in the pool?', true);
    const usd = first(market?.liquidity, jupiter?.liquidity);
    if (usd === null) return say('unknown', "I couldn't see how much money is in the pool.");
    const cap = first(market?.marketCap, jupiter?.marketCap);
    const share = cap ? (usd / cap) * 100 : null;
    const old = ageOf(facts);
    if (usd < 5000) return say('bad', `Hardly. Only ${money(usd)} is in it, so even a small sale would move the price a lot.`, 30);
    if (share !== null && share < 1 && (old === null || old < DAY)) {
      return say('bad', `No. A brand new coin "worth" ${money(cap)} has just ${money(usd)} behind it. That value isn't real.`, 45, true);
    }
    if (usd < 20000) return say('warn', `A little. ${money(usd)} is in it, so bigger sales will hurt the price.`, 12);
    if (share !== null && share < 1.5) return say('warn', `${money(usd)} is in it, but that is tiny next to the coin's ${money(cap)} total value. The price can fall fast.`, 12);
    return say('good', `Yes. There is ${money(usd)} in it.`);
  },

  function locked({ rug }) {
    const say = make('locked', 'Can they pull the money out?', true);
    if (!rug) return say('unknown', "I couldn't check this.");
    if (rug.rugged) return say('bad', 'They already did. This coin has been marked as rugged.', 100, true);
    if (rug.onCurve) return say('good', "No. It's still on its launchpad, which holds the money itself.");
    if (rug.lpLocked === null || (!rug.lpMeaningful && rug.lpLocked < 50)) {
      return say('unknown', 'I can\'t tell. This kind of pool doesn\'t show clearly who can take the money out.');
    }
    if (rug.lpLocked >= 90) return say('good', `No. ${percent(rug.lpLocked)} of the pool is locked or gone for good.`);
    if (rug.lpLocked >= 50) return say('warn', `Partly. Only ${percent(rug.lpLocked)} of the pool is locked.`, 14);
    if (rug.lpLocked < 1) return say('bad', 'Yes. None of the pool is locked, so all of it could vanish at any moment.', 32);
    return say('bad', `Yes. Only ${percent(rug.lpLocked)} of the pool is locked. The rest could vanish at any moment.`, 32);
  },

  function whales(facts) {
    const { rug, jupiter } = facts;
    const say = make('whales', 'Do a few wallets own too much?', true);
    // Pools are already left out of RugCheck's list here, so prefer that number.
    const top = first(rug?.top10, jupiter?.top10);
    if (top === null) return say('unknown', "I couldn't see who holds it.");
    const old = ageOf(facts);
    // A known trick: split the supply over hundreds of wallets so the top 10 looks harmless.
    if (rug?.linkedWallets >= 100 && old !== null && old < 7 * DAY) {
      return say('bad', `I don't trust the numbers. ${count(rug.linkedWallets)} wallets passed coins between each other. That is often one big owner dressed up as a crowd.`, 34);
    }
    if (top > 50) return say('bad', `Yes. The 10 biggest wallets own ${percent(top)}. If they sell, it's over.`, 32);
    if (top > 30) return say('warn', `Somewhat. The 10 biggest wallets own ${percent(top)}.`, 14);
    if (rug?.biggest > 12) return say('warn', `One wallet alone owns ${percent(rug.biggest)}.`, 10);
    return say('good', `No. The 10 biggest wallets own ${percent(top)} together.`);
  },

  function bundles({ launch, rug }) {
    const say = make('bundles', 'Was it grabbed by insiders at launch?', true);
    const linked = highest(rug?.insiderPct, rug?.networkPct);
    if (!launch && linked === null) return say('unknown', "I couldn't look back at the launch.");
    const parts = [];
    let level = 0;
    if (launch) {
      const { pct, wallets, stillHeld, sameFunder } = launch;
      if (pct > 25) level = 2;
      else if (pct > 10) level = 1;
      const gone = stillHeld !== null && stillHeld < 1;
      // Sold already: the damage is done and no longer hangs over the price.
      if (gone && level) level -= 1;
      if (sameFunder >= 3 && pct > 5 && !gone) level = 2;
      parts.push(wallets
        ? `${wallets === 1 ? 'One wallet' : `${wallets} wallets`} bought ${launch.partial ? 'at least ' : ''}${percent(pct)} in the very first moment.`
        : 'Nobody grabbed a pile in the first moment.');
      if (sameFunder >= 2) parts.push(`${sameFunder} of them got their money from the same place, so they are probably one person.`);
      if (stillHeld !== null) parts.push(gone ? 'They have sold it since.' : `They still hold ${percent(stillHeld)}.`);
    }
    if (linked !== null && linked >= 1) {
      if (linked > 20) level = 2;
      else if (linked > 8) level = Math.max(level, 1);
      parts.push(`Wallets that look connected hold ${percent(linked)}.`);
    } else if (linked !== null && !launch) parts.push('No connected wallets hold a large share now.');
    if (!launch) parts.push('The coin has too much history for me to replay its launch.');
    const text = parts.join(' ');
    if (level === 2) return say('bad', `Yes. ${text}`, 32);
    if (level === 1) return say('warn', `A bit. ${text}`, 14);
    return say('good', launch ? `It doesn't look like it. ${text}` : text);
  },

  function volume({ jupiter, market, trades }) {
    const say = make('volume', 'Is the trading real?', true);
    const result = fakeVolume({ jupiter, market, trades });
    if (!result.evidence) return say('unknown', "I couldn't see enough trades to tell.");
    const why = result.clues.slice(0, 2).join(', and ');
    if (result.score >= 45) return say('bad', `Probably not: ${why}.`, 34);
    if (result.score >= 20) return say('warn', `Not all of it: ${why}.`, 15);
    if (result.evidence < 2) return say('unknown', "Nothing odd so far, but I couldn't see enough trades to be sure.");
    return say('good', result.pattern
      ? `It looks real. The last ${count(result.pattern.trades)} trades came from ${count(result.pattern.wallets)} different wallets.`
      : 'It looks real. Nothing about the volume stands out.');
  },

  function creator({ rug, jupiter }) {
    const say = make('creator', 'What about the creator?');
    const holds = first(rug?.devHolds, jupiter?.devHolds);
    const made = first(jupiter?.devCoins, rug?.devCoins);
    if (holds === null && made === null) return say('unknown', "I couldn't find anything on the creator.");
    const parts = [];
    let cost = 0;
    let status = 'good';
    if (holds !== null) {
      if (holds > 10) { status = 'bad'; cost += 20; } else if (holds > 4) { status = 'warn'; cost += 8; }
      parts.push(holds < 0.1 ? 'Their creator wallet holds none of it.' : `Their creator wallet still holds ${percent(holds)}.`);
    }
    if (made !== null && made > 1) {
      if (made > 20) { cost += 14; if (status === 'good') status = 'warn'; }
      parts.push(made > 20 ? `They have launched ${count(made)} coins, which is a factory, not a project.` : `They have launched ${count(made)} coins in total.`);
    }
    return say(status, parts.join(' '), cost);
  },

  function crowd({ jupiter, rug }) {
    const say = make('crowd', 'How many people hold it?');
    const holders = first(jupiter?.holders, rug?.holders);
    if (holders === null) return say('unknown', "I couldn't count the holders.");
    if (holders < 100) return say('bad', `Only ${count(holders)} wallets. That is almost nobody.`, 16);
    if (holders < 400) return say('warn', `${count(holders)} wallets. Still a small crowd.`, 7);
    return say('good', `${count(holders)} wallets.`);
  },

  function copycat({ twins }) {
    const say = make('copycat', 'Is it a copy of another coin?');
    if (!twins) return say('unknown', "I couldn't compare it with other coins.");
    if (twins.biggerExists) return say('warn', 'Maybe. A much bigger Solana coin uses the same ticker. Make sure this is the one you mean.', 14);
    if (twins.count >= 5) return say('good', `It's the biggest of ${count(twins.count + 1)} coins with this ticker. Always check the address, not the name.`);
    return say('good', "Not that I can see.");
  },

  function timing(facts) {
    const { market } = facts;
    const say = make('timing', 'Is it a bad moment?');
    if (!market) return say('unknown', "I couldn't see the price.");
    const old = ageOf(facts);
    const hour = market.change1h;
    const day = market.change24h;
    if (hour !== null && hour <= -35) return say('bad', `The price fell ${percent(-hour)} in the last hour. It may be collapsing.`, 22);
    if (day !== null && day <= -60) return say('bad', `The price fell ${percent(-day)} in a day.`, 18);
    if (hour !== null && hour >= 150) return say('warn', `It already jumped ${percent(hour)} in the last hour. Buying after a jump is how people get stuck at the top.`, 12);
    if (old !== null && old < 3600000) return say('warn', `It's only ${age(old)} old. Almost anything can still happen.`, 12);
    if (old !== null && old < DAY) return say('warn', `It's only ${age(old)} old, so there isn't much history to judge.`, 4);
    return say('good', old !== null ? `Nothing alarming. It has been trading for ${age(old)}.` : 'Nothing alarming in the price.');
  },

  function warnings({ rug, jupiter }) {
    const say = make('warnings', 'Has anyone else raised a flag?');
    if (!rug && !jupiter) return say('unknown', "I couldn't ask around.");
    if (jupiter?.flagged) return say('bad', 'Yes. Jupiter has marked it as suspicious.', 40, true);
    if (rug?.dangers.length) return say('warn', `RugCheck warns: ${rug.dangers.slice(0, 3).join('; ')}.`, Math.min(12, rug.dangers.length * 5));
    return say('good', jupiter?.verified ? 'No, and Jupiter lists it as verified.' : 'No warnings from the safety services I asked.');
  },
];

const runChecks = (facts) => CHECKS.map((check) => check(facts));

module.exports = { runChecks };
