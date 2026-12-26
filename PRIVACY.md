# What Fenn sends, and where

Fenn has no account, no analytics, no crash reports and no server of ours. Nobody who works on Fenn can see what you do with him.

To check coins he has to ask public services. Like any website you visit, they can see your internet address and which coin was asked about.

| Service | What it gets | When |
| --- | --- | --- |
| DexScreener, GeckoTerminal, RugCheck | The coin's address, pool or ticker | On every check |
| Jupiter | The coin's address, and your Jupiter key if you added one | On every check |
| DexScreener | The coins he picked and the ones on your list | Regularly, to follow their price |
| Raydium | A request for its busiest pools | While watching the market |
| A Solana node | The coin's address and the wallets that bought it first | On every check |
| The AI you chose | The finished report in words, and any question you type | Only if you set up an AI |

The AI is not sent the coin's address, your name, your files or anything else about you.

## What stays on your computer

- Your settings, his finds, his scorecard and your list, in Fenn's own data folder.
- Your keys, encrypted by Windows, macOS or your Linux keyring. Without a proper key store they are kept in memory and are gone when Fenn closes.

Fenn reads your clipboard only when you choose **Check the address I copied** or press its shortcut, which is off until you switch it on.

To remove everything, uninstall Fenn and delete his data folder:

- Windows: `%APPDATA%\Fenn`
- macOS: `~/Library/Application Support/Fenn`
- Linux: `~/.config/Fenn`
