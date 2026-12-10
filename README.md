# Spacexium

Equity-powered execution layer for the agent economy — an independent EVM L3 on Elysium.

## Pages
| Path | What |
|---|---|
| `/` | Home: 3D hero, live Elysium ticker, concepts |
| `/technology/` | Lifecycle, architecture, status, live gas & blocks |
| `/developers/` | First RPC call, chain config, ABIs, code samples |
| `/docs/` | Full documentation |
| `/explorer/` | Live Elysium explorer (blocks, txs, addresses, vault decoding) |
| `/app/` | Agent vaults app — real contracts on Elysium |

## Contracts (`contracts/`)
- `AgentVault.sol` — one vault per agent: ERC-20 equity shares, invest/redeem, session key with daily cap, expiry and target allow-list, pause/revoke, on-chain receipts.
- `SpacexiumFactory.sol` — deploys vaults and keeps the public agent registry.
Compiled artifacts: `assets/contracts.js` (solc 0.8.24, optimizer 200, EVM paris).

## Configuration — `assets/config.js`
- `tokenCA`: $SPACEXIUM contract address → shows the live price (DexScreener) and the CA pill in the nav.
- `factory`: SpacexiumFactory address on Elysium. Deploy it once from `/app/` ("Deploy the factory"), paste it here, push.

## Deploy
Import the repo in Vercel (preset: Other). `api/rpc.js` is a read-only proxy to the Elysium RPC.
