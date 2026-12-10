# Owlysium

Owly is a tiny, very smart owl living on Elysium. A stylised-realistic 3D owl (Three.js, physically based materials): one seamless skinned body (the head turns without a seam), hand-painted plumage with a heart-shaped facial disc, cream belly with chevrons, rounded barred wings, soft ear tufts, expressive brows, fluffy feet, real eyeballs (fibrous iris, glossy cornea, soft catchlights, eyelids with lashes that follow the gaze), soft shadows, perched on a branch in front of a live golden-hour sky. Expressions and idle motion: blinking, smiling, talking beak, waving, head tilt, feather ruffle. Built entirely from code, no model files.

## Pages

- `index.html`: 3D hero (Owly follows your cursor, blinks, hops and hoots when clicked), about cards, chat and characters teasers, community.
- `chat.html`: full-page chat with Owly. Live 3D Owly reacts while thinking and talking, outfits, suggestions, history saved in the browser.
- `characters.html`: the 8-character flock. 3D studio (drag to spin), gear/feathers/sky customizer, download PFP (1024 px) or transparent sticker, or the whole pack.

## Files

- `owl3d.js`: the 3D owl, island, live stage and PNG renderer
- `site.js`: shared header, footer, links, CA pill
- `chat-core.js`: chat logic (Groq via `/api/chat`, offline fallback)
- `config.js`: CA and links. The header shows "CA: SOON" until `ca` is set; one click copies it.
- `vendor/`: Three.js r170 (MIT)

## Extras

- **Chill music**: a lo-fi loop played live with Web Audio (`music.js`): FM electric piano, room reverb, cassette wobble, brushed drums. Set `musicUrl` in `config.js` to use a real track you own instead. Buttons make a soft click (muted with the music). Speaker button next to the CA in the header; the choice is remembered. Browsers only allow sound after a first click/tap, so it starts then.
- **Loading screen** with a percentage, page-to-page transitions (View Transitions in Chrome/Edge, fade elsewhere) and sections that appear on scroll.
- **Usage gauge (0-100%)** in the chat: each visitor gets `dailyMessages` AI replies per day (default 20). Every answer counts; messages typed while Owly answers are queued, never lost.

## Saving Groq tokens

`api/chat.js` uses `llama-3.1-8b-instant` by default, a short system prompt, only the last 6 messages (280 chars each) and max 110 output tokens. It also caps usage server-side:

- `OWLY_DAILY_PER_IP` (default 20): AI replies per visitor per day
- `OWLY_DAILY_TOTAL` (default 1500): AI replies per day for the whole site (per server instance)
- `GROQ_MODEL`: override the model

## Configuration

Edit `config.js`:

```js
window.OWLY_CONFIG = { ca: '0x…', xUrl: 'https://x.com/…', chatUrl: 'https://…', dailyMessages: 20 };
```

Empty values show "Launching soon" and disable the matching buttons.

## Deploy (Vercel)

1. Import this repo into Vercel (framework: Other, no build step).
2. Add `GROQ_API_KEY` (optional `GROQ_MODEL`) so Owly answers with AI.
3. Deploy.
