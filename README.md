# Owlysium

Owly is a tiny, very smart owl living on Elysium. A VRM-style chibi 3D avatar (Three.js, toon shading, thin ink outlines) with a head rig, anime eyes, expressions (blink, smile, talk) and idle motion (breathing, waving, head tilt, look-at). Built entirely from code, no model files.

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

## Configuration

Edit `config.js`:

```js
window.OWLY_CONFIG = { ca: '0x…', buyUrl: 'https://…', xUrl: 'https://x.com/…', chatUrl: 'https://…' };
```

Empty values show "Launching soon" and disable the matching buttons.

## Deploy (Vercel)

1. Import this repo into Vercel (framework: Other, no build step).
2. Add `GROQ_API_KEY` (optional `GROQ_MODEL`) so Owly answers with AI.
3. Deploy.
