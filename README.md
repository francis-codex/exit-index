# Exit-Value Index

How much of each Solana long-tail token you could actually sell, and how much would just disappear into price impact.

Live: https://exit-index.seedlesslabs.xyz

Every night it measures up to 2,000 active Solana tokens. For each one it works out how much USDC you could sell within 5% price impact, compares that with the token's listed market value, and ranks the results. The headline is the median sellable share. Most long-tail "value" can't be sold at the quoted price.

- **Rankings**: sortable and filterable, with a sellable sliver bar for every token
- **Token pages** (`/t/<mint>`): listed value against real exit value, impact at $1k / $10k / $100k, and a shareable OG card
- **Methodology** (`/methodology`): the method, a red-team section and accuracy figures. The calibration is against onchain pool reserves. The backtest covers 3,222 real sells of $200 or more: median error 0.26pp on Raydium and 0.59pp on PumpSwap
- **Grades A to D** show how far to trust a number. They are not a verdict on the token

Quotes come from onchain constant-product pool reserves where they can, and from Jupiter's routed quote otherwise. Token data is [powered by CoinGecko](https://www.coingecko.com/en/api). Each night every coin is also checked against the Solana Foundation token registry ([tokens.xyz](https://www.tokens.xyz/)): registered or not, registry risk grade, and any live advisory. Tonight's split: 9% of coins are registered, and the typical registered coin can sell 5× more of its price tag.

Companion app: [Bag Exit](https://bag-exit.seedlesslabs.xyz) scans a wallet and builds a staged sell plan from the same engine.

## Run

```
npm install
node scripts/publish.ts                  # nightly batch output (~/longtail) -> site data
node scripts/publish.ts --require-today --deploy
node server.ts                           # local preview
npm test
```

`scripts/nightly.sh` runs at 02:45 under launchd, after the 02:00 batch. It deploys only if today's batch finished, and raises a macOS notification on failure.

Not financial advice.
