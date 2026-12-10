# Owlysium

Owly is a tiny, very smart owl living on Elysium: a community site with an interactive mascot.

- **Hero**: Owly follows your cursor, blinks, and hoots with a fun fact when you click him.
- **Ask Owly**: a small AI chat (Groq) in Owly's voice, with offline answers if no key is set.
- **PFP builder**: choose gear, feathers and sky, then download a 1000×1000 PNG.

Everything is drawn in SVG (`owl.js`), with no image assets.

## Configuration

Edit `config.js`:

```js
window.OWLY_CONFIG = { ca: '0x…', buyUrl: 'https://…', xUrl: 'https://x.com/…', chatUrl: 'https://…' };
```

Empty values show "Launching soon" and disable the matching buttons.

## Deploy (Vercel)

1. Import this repo into Vercel (framework: Other, no build step).
2. Add the `GROQ_API_KEY` environment variable (optional `GROQ_MODEL`).
3. Deploy.

Run locally with `npx serve .` (the chat then uses offline answers).
