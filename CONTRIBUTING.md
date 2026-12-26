# Contributing

Thanks for helping Fenn hear better.

```bash
npm install
npm start      # open the app
npm test       # run the tests
npm run live   # try the real data services
npm run site   # update the website and README after changing the character
```

## Where things are

| Folder | What's in it |
| --- | --- |
| `src/core` | Data sources, checks, verdicts, the market scanner and the AI client. Runs without the app. |
| `src/main` | The desktop app: windows, menus, settings and keys |
| `src/renderer` | What you see: Fenn, his bubble and the panel |
| `docs` | The website |
| `test` | Tests, none of which need the internet |

## House rules

- **Plain words.** If your aunt wouldn't understand a sentence, rewrite it. A test catches the usual jargon.
- **Unknown is not good.** When a source fails, the answer is "I couldn't check this".
- **One fatal problem is enough.** No amount of good signs may outweigh it.
- **No trading, no wallets.** Pull requests that add either will be closed.
- **No new runtime packages** without a very good reason.
- **Bring evidence.** If you change a threshold, show coins it gets right and coins it gets wrong.
