# CLEV · Personal AI

A J.A.R.V.I.S.-style assistant that runs entirely in your browser. React, TypeScript and Vite, deployed to GitHub Pages.

## What it does

- **Talks and listens.** Tap the core to speak, or turn on **Hands-free** and say "Jarvis, …". Replies are read aloud.
- **Acts.** Timers and reminders, to-do list, long-term memory, quick links, weather, sums, web lookups and opening sites.
- **Shows its state.** The core speeds up while thinking and pulses while listening or speaking. Gold and cyan themes.

## Setup

1. Open the site and choose **Settings**.
2. Paste a free [Gemini API key](https://aistudio.google.com/apikey).
3. Optional: add an ElevenLabs key for a richer voice.

Keys are stored only in your browser and are never built into the site. Without a key, basic commands still work: timers, tasks, weather, sums, time and opening sites.

## Good to know

- Voice input needs Chrome, Edge or Safari. In some browsers, speech is processed by the browser maker's servers.
- Hands-free keeps the microphone on while enabled.
- Timers only ring while the page is open.
- Data is kept in this browser and does not sync between devices.
- Web lookups use Gemini's Google Search grounding, which has its own usage limits.

## Develop

```bash
cd WEB
npm ci
npm run dev     # http://localhost:5173
npm run build   # type-check and build
```

Pushing to `main` deploys to GitHub Pages.
