# Square Color — mobile

Native Expo (React Native) version of the Square Color game. It runs fully offline and does
not depend on the [web app](../web) — the game logic lives in `src/`.

| Path | What it is |
| --- | --- |
| `App.tsx` | Root: safe area, status bar |
| `src/Game.tsx` | The game screen: board modes, game time, streaks and bests |
| `src/squares.ts` | Square names and colors (same rules as the web app) |
| `src/storage.ts` | Saved settings, streaks and bests (`expo-sqlite/kv-store`) |
| `src/components/` | Mini board, segmented controls, stat tiles |
| `src/theme.ts` | Colors shared with Chess-clock and the web app |

The only online part is the "Privacy" link, which opens the policy page of the web app.

## Run in Expo Go

```bash
npm install
npm start
```

Scan the QR code with Expo Go.

## Checks

```bash
npx tsc --noEmit
npm run lint
npx expo-doctor
```
