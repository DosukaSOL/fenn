# How Fenn decides

Everything here is plain code in [`src/core`](../src/core). There is no hidden model.

## From a coin to a verdict

1. **Collect.** Fenn asks each source for facts. If one doesn't answer, its part becomes "unknown".
2. **Check.** Fourteen questions each come back as good, careful, bad or unknown. Problems cost points from a score of 100.
3. **Decide.**

| Verdict | When |
| --- | --- |
| **Stay away** | One fatal problem, or a score under 45 |
| **Can't tell** | Three or more important questions have no answer |
| **Be careful** | Anything bad, a score under 75, one important question unanswered, or any doubt about fake trading, the locked pool or hidden rules |
| **Looks clean** | None of the above |

These problems are fatal by themselves: the creator can print or freeze coins, a transfer tax of 10% or more, other built-in traps, a coin people buy but can't sell, a new coin with almost nothing behind its value, a coin already marked as rugged, or one Jupiter has flagged.

## Fake trading

Fenn reads up to 300 recent trades from the coin's biggest pool and looks for:

- wallets that buy and sell nearly the same amount, over and over
- five wallets making up most of the trading
- many trades of exactly the same size
- very few different wallets

He adds Jupiter's estimate of how much volume comes from real people, and checks whether the volume makes sense for the pool and the number of holders.

## Bundles

A bundle is one person buying with many wallets in the instant a coin launches. Fenn walks the coin's history back to its first moment and adds up what was bought right then. If that is 5% or more, he also checks:

- **Who paid for the wallets.** Three or more funded by one source count as one person.
- **What they still hold.** Insiders who already sold are less dangerous than insiders who are waiting.

Busy coins often have too much history to walk back over the free public connection. Adding your own in Settings lets him go much further. Otherwise he relies on RugCheck's map of connected wallets and says so.

## Hidden owners

Some creators split their coins over hundreds of wallets so that the top 10 looks harmless. If a coin is less than a week old and 100 or more of its wallets passed coins to each other, Fenn treats the owner as hidden. Older coins are left alone, because large groups there are often exchanges or giveaways.

## Watching the market

On the schedule you set, he gathers coins from DexScreener, GeckoTerminal, Jupiter and Raydium. Interest from real buyers, as Jupiter measures it, puts a coin near the front. Paid promotion and raw volume get a coin looked at but never rank it higher, because both can be bought. A quick filter drops coins that are too small, too new, already spiking or crashing, or trading far more than their pool allows. The best ones get the full check, three per sweep unless you choose another number. Your own limits for age and total value apply here too.

| Setting | Lowest score | Money in pool | Traded in a day |
| --- | --- | --- | --- |
| Relaxed | 75 | $12K | $20K |
| Normal | 82 | $20K | $40K |
| Strict | 92 | $50K | $100K |

A coin must also get the verdict **Looks clean**.

## Heating up

Next to the verdict, a report says whether interest is **heating up**, **steady** or **cooling down**. It uses Jupiter's figures for the last hour: real-looking buyers, whether more people bought than sold, the price and the volume. All of them must point up, with at least 15 real-looking buyers, before he says a coin is heating up.

This describes what just happened. It isn't a prediction and never changes the verdict.

## Your own list

Coins you ask him to watch are checked every minute, even when he isn't sweeping the market. He speaks up when one falls by 33%, doubles, loses 40% of its pool, or has no market three checks in a row. After a message he measures from that point again.

## The scorecard

Every coin he checks by himself is written down with its price. He looks again after 1, 6 and 24 hours, for the coins he liked and the ones he turned down. A coin that has vanished counts as a 100% loss. Results he missed because he was closed are left out, not guessed.

## What we learned from others

- [Arrow Algo](https://arrowalgo.com/solana-memecoin-trading/) followed 1,411 launches. No strategy made money, and coins that people could buy but not sell slipped past the usual safety check. That is why Fenn looks at sales and doesn't trade.
- [A two-day paper test](https://dev.to/timothymycompc/i-paper-tested-an-ai-memecoin-trading-bot-for-2-days-heres-what-the-safety-checks-caught-and-1oe2) was caught by a creator who split the supply, and by a coin worth far more than its pool. Both are now checks.
- [Meme Coin Factories](https://arxiv.org/abs/2609.10246) measured wash trading on Pump.fun, and found that a small share of creators make most of the coins.
- [This write-up](https://dev.to/autocatsol/detecting-a-bundled-solana-launch-with-two-free-rpc-calls-2eel) describes finding shared funders with free tools, and why an unknown funder must not count as innocent.
- [grok-trading-desk](https://github.com/zostaff/grok-trading-desk) uses agents whose only job is to argue against a trade. Fenn asks your AI to do the same.

## What he can't see

- Deals made in private chats, and insiders who used unconnected wallets.
- Whether people will still care tomorrow.
- Tricks nobody has seen yet.
