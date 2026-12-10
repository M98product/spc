# Owlysium

Terminal de perpétuels : long ou short avec levier, 1 % de frais à l'ouverture, connexion wallet, graphique TradingView.

## Lancer

Site statique, sans build. Il doit être servi en http(s) (les wallets ne s'injectent pas sur `file://`) :

    npx serve .          # ou : python3 -m http.server 8000

Puis ouvrir `http://localhost:3000` (accueil) ou `/trade.html` (terminal).
Pour le mettre en ligne : `npx vercel` dans ce dossier, ou glisser le dossier sur Netlify / Cloudflare Pages.

## Ce qui est branché

- **Prix, carnet, transactions, financement, intérêt ouvert** : API publique Hyperliquid (WebSocket, repli REST et reconnexion automatique) — `js/feed.js`
- **Accueil** : profondeur 3D et animations au défilement, aperçu du marché en direct — `js/home.js`
- **Graphique** : widget Advanced Chart de TradingView, symbole par marché — `js/app.js`
- **Wallet** : EIP-6963 + `window.ethereum` (MetaMask, Rabby, Coinbase…), signature gratuite, compte démo — `js/wallet.js`
- **Moteur** : marge isolée, ordres au marché et limites, TP/SL, liquidation, financement horaire, clôture partielle,
  rattrapage sur les bougies réelles au retour sur la page — `js/engine.js`

## Régler

Tout est dans `js/config.js` : frais (`FEE_OPEN_BPS: 100` = 1 %, `FEE_CLOSE_BPS`), marchés et symboles TradingView,
solde de départ, langue du graphique.

## Limite à connaître

C'est un mode test : les USDC sont fictifs, stockés par adresse dans le navigateur, et aucun ordre ne part on-chain.
Passer en argent réel demande un contrat de règlement (dépôts, marge, liquidations) audité, ou un backend qui route
les ordres vers une bourse ; `Engine.place / close / cancel` sont les seuls points à rebrancher.
