# Square Color

Native Expo (React Native) Square Color game. It runs fully offline — the game logic lives in
`src/`.

| Path | What it is |
| --- | --- |
| `src/index.ts` | Entry point (`main` in `package.json`) |
| `src/App.tsx` | Root: safe area, status bar |
| `src/Game.tsx` | The game screen (UI only) |
| `src/gameState.ts` | Pure game state and reducer: guesses, streaks, bests, timed runs |
| `src/useSquareGame.ts` | Hook around the reducer: persistence, countdown, auto-advance |
| `src/squares.ts` | Square names and colors (a1 is dark) |
| `src/storage.ts` | Saved settings, streaks and bests (`expo-sqlite/kv-store`) |
| `src/components/` | Mini board, segmented controls, stat tiles, restart button |
| `src/theme.ts` | Colors shared with Chess-clock |
| `src/__tests__/` | Jest unit tests (`*-test.ts`) |

The app has no online parts. Its privacy policy lives on
[chessarbiter.info](https://chessarbiter.info/privacy/square-color) and is linked from the store
listing, not from inside the app.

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
npm test
npx expo-doctor
```
