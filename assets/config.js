// Spacexium configuration — edit these values, commit, and Vercel redeploys.
window.SPX_CONFIG = {
  // $SPACEXIUM contract address. Leave empty until launch: the nav shows "CA soon".
  // Once set, the nav shows the live price (DexScreener) and a copy button.
  tokenCA: '',
  tokenSymbol: 'SPACEXIUM',

  // SpacexiumFactory address on Elysium. Deploy it once from /app/ (button "Deploy the factory"),
  // then paste the address here so every visitor shares the same agent registry.
  factory: '',

  links: {
    x: 'https://x.com/',
    github: 'https://github.com/M98product/spc'
  }
};
