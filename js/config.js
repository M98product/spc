/* Owlysium — configuration. Everything adjustable lives here. */
window.ICARUS_CONFIG = {
  NAME: 'Owlysium',
  CA: '0x4cc4ed0d874ab907795a83e5ab01ff17509c1283',                 // token contract address shown in the header and footer; leave empty until it exists
  REPO: 'https://github.com/M98product/spc',
  // Live trading goes through Hyperliquid. BUILDER is the 0x address that receives Owlysium's fee; it must hold at least
  // 100 USDC in its Hyperliquid perps account. Leave it empty and orders are sent with no Owlysium fee.
  BUILDER: '',
  OWL_FEE_BPS: 10,        // Owlysium's fee on opening orders: 0.1% of position size, the most Hyperliquid allows on perps
  EXCH_FEE_BPS: 4.5,      // Hyperliquid's own taker fee at the base tier, used for demo accounts and estimates
  SLIPPAGE: 0.01,         // a market order is sent as an immediate-or-cancel limit this far through the book
  HL_APP: 'https://app.hyperliquid.xyz/trade',
  FEE_OPEN_BPS: 14.5,     // demo accounts: Owlysium fee + exchange fee on open
  FEE_CLOSE_BPS: 4.5,     // demo accounts: exchange fee on close
  START_BALANCE: 10000,   // play USDC credited to a new demo account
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
