/* Owlysium — configuration. Tout ce qui est réglable est ici. */
window.ICARUS_CONFIG = {
  NAME: 'Owlysium',
  FEE_OPEN_BPS: 100,      // 1 % du notionnel, prélevé une seule fois à l'ouverture
  FEE_CLOSE_BPS: 0,       // clôture gratuite (mettre 100 pour 1 % aussi à la sortie)
  START_BALANCE: 10000,   // USDC de test crédités à la première connexion
  FAUCET_AMOUNT: 10000,
  STALE_MS: 20000,        // au-delà, le prix est considéré périmé et le trading est suspendu
  HL_REST: 'https://api.hyperliquid.xyz/info',
  HL_WS: 'wss://api.hyperliquid.xyz/ws',
  TV_LOCALE: 'fr',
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
