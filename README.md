# Owlysium

A perpetuals terminal: go long or short with leverage, pay a 1% fee when you open, connect a wallet, chart on TradingView.

## Run

Static site, no build step. Serve it over http(s) (wallets do not inject on `file://`):

    npx serve .          # or: python3 -m http.server 8000

Then open `/` (landing page) or `/trade.html` (terminal). To publish: `npx vercel`, Netlify or Cloudflare Pages.

## What is wired up

- **Prices, order book, trades, funding, open interest**: public Hyperliquid API (WebSocket, REST fallback, automatic reconnect) — `js/feed.js`
- **Chart**: TradingView Advanced Chart widget, one symbol per market — `js/app.js`
- **Wallet**: EIP-6963 + `window.ethereum` (MetaMask, Rabby, Phantom, Coinbase…), free signature, demo account — `js/wallet.js`
- **Engine**: isolated margin, market and limit orders, TP/SL, liquidation, hourly funding, partial close,
  catch-up on real candles when you return to the page — `js/engine.js`
- **Landing page**: temple backdrop, paintings with scroll parallax, 3D live market plate — `js/home.js`, `art/`

## Settings

Everything is in `js/config.js`: fees (`FEE_OPEN_BPS: 100` = 1%, `FEE_CLOSE_BPS`), markets and TradingView symbols,
starting balance, chart language.

## Known limit

This is test mode: the USDC is play money stored per address in the browser, and no order is sent on-chain.
Going live needs an audited settlement contract (deposits, margin, liquidations) or a backend that routes orders
to an exchange; `Engine.place / close / cancel` are the only points to rewire.
