# Security

## Report a problem

Please don't open a public issue for a security problem. Use **[Report a vulnerability](https://github.com/DosukaSOL/fenn/security/advisories/new)** instead. If that page isn't available, open an issue that only asks for a private way to get in touch.

Never include a wallet's secret phrase or an API key in a report. Fenn will never ask for a secret phrase, and neither will anyone who works on him.

Only the latest release gets fixes.

## How Fenn is built to be safe

- **No trading code.** Nothing in Fenn can sign or send a transaction.
- **Sealed windows.** They run in a sandbox without Node.js, with a strict content policy, and can't reach the internet.
- **Few doors out.** Market data can only come from a fixed list of hosts and the Solana node you use. Everything goes over HTTPS, except to an AI on your own computer. Redirects are refused and replies are capped in size.
- **Keys go one way.** The windows can save or remove a key but never read one back. A key is only sent to the service it belongs to.
- **Names are hostile.** Coin names are written by strangers. They are cleaned, never shown as HTML, and presented to the AI as labels.
- **The AI has no power.** It can't change a verdict, open a link or start anything. Links and addresses are stripped from its replies.
- **Nothing extra ships.** The app has no third-party runtime packages apart from Electron.
