# CLEV · Personal AI

A J.A.R.V.I.S.-style assistant that runs entirely in your browser. React, TypeScript and Vite, deployed to GitHub Pages.

## What it does

- **Talks and listens.** Tap the core to speak, or turn on **Hands-free** and say "Jarvis, …". Replies are read aloud.
- **Acts.** Timers and reminders, to-do list, long-term memory, quick links, weather, sums, web lookups and opening sites.
- **Shows its state.** The core speeds up while thinking and pulses while listening or speaking. Studio, monochrome AMOLED, neon, gold and cyan themes, with a short start-up screen.

## Setup

On your first visit, CLEV asks for a username, a free [Gemini API key](https://aistudio.google.com/apikey) and, optionally, an ElevenLabs key for a richer voice. You can change them later in **Settings**.

Keys are stored only in your browser and are never built into the site. Without a key, basic commands still work: timers, tasks, weather, sums, time and opening sites.

## Connections

- **Spotify:** create an app in the [developer dashboard](https://developer.spotify.com/dashboard), add your site's address as a Redirect URI (Settings shows the exact value), paste the Client ID into CLEV and press **Connect Spotify**. Playback control needs Premium.
- **Discord:** paste a channel webhook URL in Settings. CLEV can post to that channel after you confirm. It cannot read messages or act as your account.

## Good to know

- Voice input needs Chrome, Edge or Safari. In some browsers, speech is processed by the browser maker's servers.
- Hands-free keeps the microphone on while enabled.
- Timers only ring while the page is open.
- Data is kept in this browser and does not sync between devices.
- Web lookups use Gemini's Google Search grounding, which has its own usage limits.

## Hidden commands

| Say or type | What happens |
|---|---|
| `decode the signal` | A binary message decodes on screen (run it again for the next one) |
| `red pill` / `blue pill` | Enter or leave the falling-binary theme |
| `night city` | Neon skyline theme |
| `encode hello` | Turns text into binary |
| `01101000 01101001` | Turns binary back into text |

## Develop

```bash
cd WEB
npm ci
npm run dev     # http://localhost:5173
npm run build   # type-check and build
```

Pushing to `main` deploys to GitHub Pages.
