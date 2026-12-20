# TankRush (Project StunRush)

Turn-based capture-the-flag on a fog-of-war grid. Runs in any browser (phone, tablet, desktop)
and can be installed as an app. Designed from `Drafts/Project StunRush.drawio`.

## Run

```
npm start      # http://localhost:5173  (ES modules need http://, not file://)
npm test       # rules-engine tests, Node 18+
```

No dependencies, no build step.

- **Try multiplayer:** click *multiplayer* in one tab, open a second tab, type the room code, *join*.
- **Try on a phone:** same Wi-Fi, open `http://<your-pc-ip>:5173`. Installing as an app needs HTTPS.
- **Publish:** it is all static files, so GitHub Pages / Netlify / Vercel / Cloudflare Pages work.
  Upload `index.html`, `css/`, `src/`, `icons/`, `sw.js`, `manifest.webmanifest`. Not `Drafts/`.

## How to play

Each turn a player does exactly one thing:

| Action | Rule |
| --- | --- |
| Move | One cell up/down/left/right (tap a neighbour, arrow keys or WASD). Walls and the opponent block. |
| Tank | Deploy up to 2 taxicab cells away. Destroys a wall there and grants vision. |
| Scout | Deploy anywhere. Reveals the 3x3 area around it. |
| Wall | L or I shape (rotate with R). At least one block must be in a visible area. Cannot cover a player or the flag. |
| Pass | Skip the turn (also happens automatically when the 10s timer runs out). |

The flag relocates every 6 turns. Reach it to win. You only see the opponent, their walls and
the flag inside your own visible area (fog of war).

## Project layout

| Path | Purpose |
| --- | --- |
| `index.html` | The three screens: mode menu, room code, game |
| `css/styles.css` | Theme: Kahoot-style purple + yellow, PaySense-style cards and press-down buttons |
| `src/config.js` | Every tunable number and the wall shapes |
| `src/game.js` | Pure rules engine: seeded, deterministic, no DOM. Start here for rule changes |
| `src/ai.js` | Placeholder singleplayer opponent |
| `src/net.js` | Room codes + transport (`BroadcastChannel` stub) |
| `src/ui.js` | DOM rendering and fog of war |
| `src/main.js` | Screens, input, turn timer, AI and network glue |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installable / offline support and the pixel-face logo |
| `scripts/serve.js` | Tiny dev server (only serves game files, never `Drafts/` or `.git`) |
| `tests/game.test.js` | `node --test` tests for the engine, including AI-vs-AI fuzzing |

## Design notes

- **Theme:** page `#46178f` (purple), white cards, yellow `#ffc00a` buttons, red for the flag and
  opponent. Colours are CSS variables at the top of `css/styles.css`.
- **Cards and buttons** copy the shape language of Project PaySense (`src/components/ui.tsx` there):
  2px border, hard offset shadow, buttons that press down.
- **Logo:** pixel-art face. Icons in `icons/` were generated from the original 622px image with
  nearest-neighbour scaling. Re-generate them from the source if the logo changes.
- **Deterministic engine:** two clients applying the same actions to the same seed stay in sync.
  This is what makes the multiplayer stub work, and it keeps tests simple.
- **After changing any cached file**, bump `CACHE` in `sw.js` (currently `tankrush-v4`) so installed
  copies update.

## Status

Early development. Singleplayer against a basic AI works. Multiplayer works between two tabs of the
same browser only; real online play, balance testing and polish are not done yet.
