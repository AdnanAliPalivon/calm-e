# Calm-e

One dial for your day: the sky over you, painted from real sun times; your sleep; 25-minute sessions for clinic, study, guitar or a run; the peaks you're working toward; and an evening debrief.

## Run it

```bash
npm install
npm run dev          # http://localhost:3310
npm run build        # dist/, with an offline service worker
npx playwright test  # desktop and iPhone
```

## On an iPhone

Open the site in Safari, tap Share, then Add to Home Screen. It opens full screen and works offline after the first visit.

## Privacy

Everything is stored in the browser on your device. Nothing is sent to a server. Use Settings → Save a backup file to keep a copy.

City data: GeoNames (CC BY 4.0). Sun times: Astronomy Engine (MIT).
