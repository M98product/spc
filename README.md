# Owlysium

A perpetuals terminal on Hyperliquid: go long or short with leverage from your own wallet, chart on TradingView.
Wallets trade live with real USDC; a demo account trades play money on the same live prices.

## Run

Static site, no build step. Serve it over http(s) (wallets do not inject on `file://`):

    npx serve .          # or: python3 -m http.server 8000

Then open `/` (landing page) or `/trade.html` (terminal). To publish: `npx vercel`, Netlify or Cloudflare Pages.

## How live trading works

- Orders are executed on **Hyperliquid**, from the user's own account there. Owlysium never holds funds.
- On the first order the wallet signs two approvals: a **trading key** generated and kept in the browser (it can place and
  cancel orders, never withdraw), and **Owlysium's fee**.
- Every later order is signed by the trading key, so there is no wallet pop-up per trade.
- Users deposit and withdraw USDC on Hyperliquid itself.

## Fees

- `BUILDER` in `js/config.js` is the **0x address** that receives Owlysium's fee through Hyperliquid builder codes.
  It must hold at least 100 USDC in its Hyperliquid perps account. While it is empty, orders carry **no Owlysium fee**.
- `OWL_FEE_BPS: 10` is 0.1% of position size on opening orders, the maximum Hyperliquid allows on perps. Closing orders,
  take-profits and stop-losses are sent without it.
- Hyperliquid charges its own fee on every fill, on top.

## Files

- `js/feed.js` — prices, order book, trades, funding (public Hyperliquid API, WebSocket with REST fallback)
- `js/live.js` — live engine: approvals, orders, stops, account reading; also the switch between live and demo
- `js/engine.js` — demo engine: simulated margin, fees, liquidation, ledger, the Argus rules
- `js/vendor/hyperliquid.js` — bundled `@nktkas/hyperliquid` 0.33.3 and `viem` 2.58 (signing and API client)
- `js/app.js`, `js/views.js`, `js/tour.js` — terminal screens, sections and guided tour
- `js/wallet.js` — EIP-6963 wallet connection and demo account
- `js/home.js`, `js/site.js` — landing page and shared header/footer

## Before announcing it

The live path was verified against a simulated exchange (payload shapes and signatures), not against Hyperliquid itself.
Place a small real order first: open, set a stop, close, and check the fills on Hyperliquid.
