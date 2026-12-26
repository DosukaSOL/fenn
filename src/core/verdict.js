'use strict';

/**
 * Turns the checks into one of four plain verdicts. The rules are deliberately
 * lopsided: one fatal problem sinks a coin no matter how good the rest looks,
 * and a missing answer can never count as a good one.
 */
const VERDICTS = {
  avoid: { label: 'Stay away', mood: 'danger' },
  careful: { label: 'Be careful', mood: 'idle' },
  unsure: { label: "Can't tell", mood: 'idle' },
  clean: { label: 'Looks clean', mood: 'found' },
};

const LEAD = {
  print: 'the creator can print more coins',
  freeze: 'the creator can freeze your coins',
  rules: 'the coin has harmful rules built in',
  selling: 'far too few people manage to sell it',
  pool: 'there is too little real money behind it',
  locked: 'the money in the pool can be pulled out',
  whales: 'too much of it seems to be in a few hands',
  bundles: 'connected wallets hold or grabbed a big share',
  volume: 'much of the trading looks fake',
  creator: "the creator's record or wallet looks off",
  crowd: 'very few people hold it',
  copycat: 'a bigger coin has the same ticker',
  timing: 'the timing looks bad',
  warnings: 'other safety services have flagged it',
};

/** The same subjects when they are a caution, not a finding. */
const MILD = {
  rules: 'a small tax is taken when the coin moves, or could be added later',
  selling: 'bigger sales would cost you a bit',
  pool: 'the pool is on the small side',
  locked: 'only part of the pool is locked',
  whales: 'a few wallets own a fair share of it',
  bundles: 'some connected wallets own a share of it',
  volume: 'some of the trading may be fake',
  creator: "the creator's history is worth a look",
  crowd: 'only a small crowd holds it',
  copycat: 'a bigger coin has the same ticker',
  timing: "it's very new or already jumped, so be patient",
  warnings: 'another safety service raised a flag',
};

/** One of these in doubt is enough to keep a coin from being called clean. */
const MUST_BE_GOOD = ['volume', 'locked', 'rules'];

const join = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function decide(checks) {
  const score = Math.max(0, 100 - checks.reduce((sum, check) => sum + check.cost, 0));
  const bad = checks.filter((check) => check.status === 'bad').sort((a, b) => b.fatal - a.fatal || b.cost - a.cost);
  const warn = checks.filter((check) => check.status === 'warn').sort((a, b) => b.cost - a.cost);
  const missing = checks.filter((check) => check.core && check.status === 'unknown');
  const fatal = bad.some((check) => check.fatal);

  let id;
  if (fatal || score < 45) id = 'avoid';
  else if (missing.length >= 3) id = 'unsure';
  else if (bad.length || score < 75) id = 'careful';
  else if (missing.length || warn.some((check) => MUST_BE_GOOD.includes(check.id))) id = 'careful';
  else id = 'clean';

  const reasons = (list) => join(list.slice(0, 2).map((check) => (check.status === 'bad' ? LEAD : MILD)[check.id]));
  let summary;
  if (id === 'avoid') summary = `${capital(reasons(bad.length ? bad : warn))}. I'd leave this one alone.`;
  else if (id === 'unsure') summary = 'Too many of my questions went unanswered, so I won\'t guess. Try again in a minute.';
  else if (id === 'clean') {
    summary = warn.length
      ? `I found no serious problems. One thing to know: ${MILD[warn[0].id]}.`
      : 'I found no serious problems. That makes it less likely to be a scam, not more likely to go up.';
  } else if (bad.length) summary = `Not an obvious scam, but ${reasons(bad)}.`;
  else if (warn.length) summary = `No single deal-breaker, but ${reasons(warn)}.`;
  else summary = "What I could see looks fine, but one important question is still open.";

  if (id === 'careful' && missing.length && (bad.length || warn.length)) summary += ` I also couldn't answer: ${missing[0].question.toLowerCase()}`;
  return { id, score, summary, ...VERDICTS[id], unanswered: missing.length };
}

module.exports = { decide, VERDICTS };
