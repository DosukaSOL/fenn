<div align="center">

<img src="docs/fenn.svg" width="230" alt="Fenn, a small fennec fox with very large ears, listening">

# Fenn

**A desktop fox that checks Solana memecoins and explains the risks in plain words.**

[Website](https://dosukasol.github.io/fenn/) · [Download](https://github.com/DosukaSOL/fenn/releases/latest) · [How he decides](docs/how-it-works.md) · [Privacy](PRIVACY.md)

[![Tests](https://github.com/DosukaSOL/fenn/actions/workflows/tests.yml/badge.svg)](https://github.com/DosukaSOL/fenn/actions/workflows/tests.yml)
[![Release](https://img.shields.io/github/v/release/DosukaSOL/fenn?color=e6ba89&label=release)](https://github.com/DosukaSOL/fenn/releases/latest)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-10243c)](LICENSE)

</div>

![Two example reports, one bad and one clean, with Fenn looking worried beside them](docs/shots/app.png)

<p align="center"><sub>Example reports with made-up coins.</sub></p>

Fenn sits on your screen and listens to the market. When a coin passes all his checks he pops up and tells you. When you give him an address, he looks it up and says what he found, without the trader slang.

He has no wallet and can't trade. He helps you spot traps. He can't tell you what will go up.

## What he does

- **Watches the whole market**, from non-stop to every half hour, or only checks the addresses you give him.
- **Stays as present as you like:** always on screen, only when he has news, or off.
- **Tells you your way:** a small note with an address to copy, a speech bubble, or the full report.
- **Gives one of four verdicts:** Looks clean, Be careful, Stay away, or Can't tell.
- **Shows whether interest is growing** in the last hour, separate from the safety verdict.
- **Keeps an eye on your own list** and speaks up when a coin drops by a third, doubles or loses its pool.
- **Warns you** if a coin he liked goes bad within the next day.
- **Keeps a scorecard** of the coins he liked next to the ones he turned down, so you can judge him.
- **Works without AI**, or with any AI you like, including free ones.

## What he checks

| Question | How he finds out |
| --- | --- |
| Can you actually sell it? | Prices a pretend $500 sale and looks at whether others managed to sell |
| Is the trading real? | Reads the last 300 trades for money going in circles |
| Was it grabbed by insiders at launch? | Replays the first moments, then checks who funded those wallets and what they still hold |
| Can they pull the money out? | Checks how much of the pool is locked |
| Do a few wallets own too much? | Adds up the biggest holders, and catches bags split over hundreds of wallets |
| Can they print more coins, or freeze yours? | Reads the coin's own rules from Solana |
| Any nasty rules hidden inside? | Looks for transfer taxes and other built-in traps |
| Is there real money behind the price? | Compares the pool with the coin's total value |

He also looks at the creator's history, the number of holders, copies of bigger coins, bad timing, and warnings from other safety services. The exact rules are in [How he decides](docs/how-it-works.md).

## Install

Download the file for your computer from the [latest release](https://github.com/DosukaSOL/fenn/releases/latest).

| System | File | First start |
| --- | --- | --- |
| Windows | `.exe` | Windows may show a blue warning. Click **More info**, then **Run anyway**. |
| macOS | `.dmg` (`arm64` for Apple chips, `x64` for Intel) | Drag Fenn to Applications and open him once. Then go to **System Settings → Privacy & Security** and click **Open Anyway**. |
| Ubuntu, Debian, Mint | `.deb` | Open it with your software installer. |
| Other Linux | `.AppImage` | Make it executable, then open it. Some systems need the `libfuse2` package first. |

The warnings appear because the installers aren't signed with a paid developer certificate. If you'd rather not click past them, run Fenn from the source code instead.

### Run it from the source

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/DosukaSOL/fenn.git
cd fenn
npm install
npm start
```

You can also check one coin without opening the app:

```bash
npm run check -- <coin address>
```

## Use

- **Click** Fenn to check a coin. **Drag** him to move him. **Right-click** him for the menu.
- He also has an icon in your menu bar or system tray. If he's hidden, find him there.
- Copied an address? Right-click him and choose **Check the address I copied**.

## Make him yours

Everything is in **Settings**. The most useful ones are also in his right-click menu.

| Setting | Choices |
| --- | --- |
| Show Fenn | Always, only when he has news, or off |
| How he tells you | Small note with the CA, speech bubble, or the full report |
| How often he sweeps | Non-stop, or every 1, 3, 10 or 30 minutes |
| Coins checked closely per sweep | 1, 3, 5 or 10 |
| How picky he is | Relaxed, normal or strict |
| Which coins he may bring you | Youngest age, smallest and biggest total value, only coins heating up |
| Extras | His size, always on top, a soft chime, how long messages stay, a keyboard shortcut for a copied address, start with your computer |

Non-stop is as fast as the free data services allow. Adding your own Solana connection makes his checks faster.

## Give him an AI

This is optional. An AI can put a report in its own words, argue against the coin, and answer your questions. It never changes the verdict.

1. Open **Settings** and choose an AI.
2. Add a key if it needs one.
3. Pick a model.

| AI | Cost | Key |
| --- | --- | --- |
| [Ollama](https://ollama.com), [LM Studio](https://lmstudio.ai) | Free, runs on your computer | No |
| [OpenRouter](https://openrouter.ai) | Has free models | Yes |
| [Groq](https://groq.com), [Google Gemini](https://aistudio.google.com) | Have a free tier | Yes |
| Claude, OpenAI, xAI Grok, DeepSeek, Mistral | Paid | Yes |
| Anything that speaks the OpenAI format | Depends | Depends |

## Where the coins come from

Fenn reads public data from DexScreener, GeckoTerminal, Jupiter, Raydium, RugCheck and Solana itself. Together they cover coins from Pump.fun, Raydium, Meteora, Orca and other places on Solana.

Fenn doesn't read the screens of Axiom or Terminal, because they have no public feed he could use. They show the same public coins and pools, and every report links to the coin on both.

## Safety

- There is no code in Fenn that can sign or send a transaction. A test makes sure it stays that way.
- API keys are encrypted by your computer's own key store. If it has none, Fenn forgets your keys when he closes.
- There is no account, no analytics and no server of ours. [PRIVACY.md](PRIVACY.md) lists everything he sends, and to whom.

Found a security problem? Please follow [SECURITY.md](SECURITY.md).

## Please read this

Fenn is not financial advice. **Looks clean** means he found no trap. It doesn't mean the price will rise. New tricks appear all the time and some will get past him. Most memecoins lose nearly all their value, so never put in money you need.

## Contributing

Ideas and fixes are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Fenn's first design was made with [Higgsfield](https://higgsfield.ai), then redrawn as animated vector art. The font is [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) (SIL Open Font License). Fenn is not connected to any of the services named above.

Released under the [MIT licence](LICENSE).
