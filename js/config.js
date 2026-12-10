/* Owlysium — configuration. Everything adjustable lives here. */
window.ICARUS_CONFIG = {
  NAME: 'Owlysium',
  CA: '',                 // token contract address shown in the header and footer; leave empty until it exists
  REPO: 'https://github.com/M98product/spc',
  FEE_OPEN_BPS: 100,      // 1% of notional, charged once when the position opens
  FEE_CLOSE_BPS: 0,       // closing is free (set 100 to charge 1% on exit too)
  START_BALANCE: 10000,   // test USDC credited on first connection
  FAUCET_AMOUNT: 10000,
  STALE_MS: 20000,        // past this, the price counts as stale and trading pauses
  HL_REST: 'https://api.hyperliquid.xyz/info',
  HL_WS: 'wss://api.hyperliquid.xyz/ws',
  TV_LOCALE: 'en',
  MARKETS: [
    { coin: 'BTC',  name: 'Bitcoin',   tv: 'BINANCE:BTCUSDT.P',  lev: 40 },
    { coin: 'ETH',  name: 'Ethereum',  tv: 'BINANCE:ETHUSDT.P',  lev: 25 },
    { coin: 'SOL',  name: 'Solana',    tv: 'BINANCE:SOLUSDT.P',  lev: 20 },
    { coin: 'HYPE', name: 'Hyperliquid', tv: 'BYBIT:HYPEUSDT.P', lev: 10 },
    { coin: 'XRP',  name: 'XRP',       tv: 'BINANCE:XRPUSDT.P',  lev: 20 },
    { coin: 'DOGE', name: 'Dogecoin',  tv: 'BINANCE:DOGEUSDT.P', lev: 10 },
    { coin: 'BNB',  name: 'BNB',       tv: 'BINANCE:BNBUSDT.P',  lev: 10 },
    { coin: 'AVAX', name: 'Avalanche', tv: 'BINANCE:AVAXUSDT.P', lev: 10 },
    { coin: 'LINK', name: 'Chainlink', tv: 'BINANCE:LINKUSDT.P', lev: 10 },
    { coin: 'SUI',  name: 'Sui',       tv: 'BINANCE:SUIUSDT.P',  lev: 10 }
  ]
};
