# TankRush: planned features

Notes for picking the project back up (for example during the sem break). Not linked from the README on purpose.

Last updated: 2026-12-20. The look (purple and yellow, PaySense-style cards, pixel-face logo) is considered settled; the work left is rules, polish and online play.

## Main goal

**Let two people play a fair, fast game of fog-of-war capture-the-flag against each other, online, on any device.** One player's phone, the other's laptop, a room code to join, 10 seconds a turn.

The rules engine, the three screens and the installable web app are already in place. What is missing is the part that makes it a real multiplayer game: a server that holds the true game state, and rules that have been play-tested until they feel balanced.

## Secondary goal

**A good singleplayer mode: an AI opponent with difficulty levels, and a short tutorial.** This is how new players learn tank, scout and wall, and how the game can be played with nobody else around.

It connects to the main goal: a stronger AI is also the quickest way to test whether the rules are balanced, because it plays hundreds of games for free.

## Where things stand

Working now (front-end only, no accounts, nothing saved between visits):

- Mode menu, room code screen and the game screen from the wireframe, in the purple and yellow theme
- All five actions: move, tank, scout, wall (L and I shapes, rotatable) and pass
- Fog of war: the opponent, their walls and the flag only show inside your visible area
- Flag relocates every 6 turns, 10 second turn timer that skips the turn when it runs out
- Singleplayer against a basic AI (walks to the flag when it sees it, explores otherwise, tanks walls that block it)
- Multiplayer between two tabs of the same browser (room codes over `BroadcastChannel`)
- Works at any screen size and installs as an app; plays offline in singleplayer
- 12 engine tests, including AI-vs-AI games that check every move is legal

What it does *not* do yet:

- **Play over the internet.** The two tabs trick only works inside one browser.
- **Hide information for real.** Both clients hold the full game state, so fog of war is cosmetic. Anyone who opens the browser console could see the flag. This is the biggest gap.
- **Feel balanced.** Several rules were left open by the wireframe and are guesses (see the open rules below). The game has never been play-tested with real people.

## How online play should fit together

The server is the referee; the browsers only show what they are told.

1. **Engine stays shared.** `src/game.js` is pure code with no UI. The server imports and runs the same file, so rules are written once. Move any rule change there and the tests cover both sides.
2. **Server holds the true state.** The browser sends an action (`{type: 'wall', ...}`); the server checks it with `applyAction`, updates the game and replies. The browser never decides whether a move was legal.
3. **Per-player views.** After every action the server sends each player only what they may see: their own position, the cells in their visible set, and the walls, devices, opponent and flag inside it. A `viewFor(state, playerId)` function in `src/game.js` is the natural place, and `src/ui.js` should render from that view instead of the full state.
4. **Server-side timer.** The 10 seconds run on the server, which skips the turn on expiry, so a closed laptop cannot stall a game.
5. **Rooms.** The server creates the 6-character code, holds the room until both players have joined, and cleans up empty or finished rooms. The message list already written at the top of `src/net.js` (`join`, `start`, `action`) is the starting point.
6. **Reconnect.** Give each player a token when they join, kept in `sessionStorage`. On refresh the browser sends the token and the server replays the current view, so a dropped connection or a refresh does not end the game.

Open questions to decide when we start:
- Which server and host: a small Node WebSocket server (e.g. `ws`) on Render, Fly.io or Railway is enough. Free tiers sleep, which makes the first connection slow.
- Do we keep the replay-friendly design (seed + action list) so a finished game can be re-watched?
- Do we need a lobby list for the **room server** button, or is code-only enough?
- Cheating beyond fog of war: rate-limiting actions, and what to do when someone disconnects mid-game (forfeit after how long?).

## Rules the wireframe left open

These are marked `ASSUMED` in `src/config.js`. Settle them by playing, then write the answer in the config.

- Player vision radius (now 3x3) and tank vision (now 3x3).
- How long tanks (now 2 of their owner's turns) and scouts (now 3) stay on the board. Permanent?
- Is movement really one cell per turn?
- Does the opponent's cell block movement? Do tanks and scouts block it?
- "Viewable areas by both players": each player's own view (current) or only the overlap?
- Does "6 moves" count both players' turns, or only moves (not walls, scouts or passes)? Now: every turn.
- Can a wall seal a player in completely? Forbid it, or let the tank answer it?
- Wall limits: a maximum on the board, or a cooldown, so spamming walls is not the best plan.
- Tank and scout limits: how many at once, a cooldown, or a cost.
- A draw condition if nobody can reach the flag (for example a turn limit).
- Who starts, and whether the start corners stay fair when the flag is placed at random.

## Planned, in a suggested order

### 1. Play-test and settle the rules
- Play 10+ games with a friend in two tabs; write down what felt unfair or boring.
- Settle the open rules above in `config.js`; add a test for each decision.
- Tune the turn timer (10s may be too short for placing walls) and the flag interval.
- Try a few board sizes and start positions; maybe a handful of map layouts.
- Use the AI-vs-AI test as a balance tool: count wins for Player A vs B over many seeds. If A wins much more often, moving first is too strong.

### 2. Gameplay polish
- **Touch wall placement:** the preview is hover-only, so phones place walls blind. Use tap to preview, then a confirm button.
- Highlight the legal cells for the selected tool (tank range, cells where a wall may go).
- Animations: move, deploy, wall break, the flag teleporting.
- Sound effects and a mute switch (Kahoot-style feedback), plus a short countdown tick for the last 3 seconds.
- A turn log ("A placed a wall", "B scouted") that respects fog, so it never leaks what you cannot see.
- A win / lose screen with a rematch button and a short summary (turns played, walls placed).
- Remembered areas: grey out cells you saw earlier but cannot see now, so you can plan around old information.

### 3. Real online multiplayer (the main goal)
- Node WebSocket server that runs `src/game.js` (see "How online play should fit together").
- `viewFor(state, id)` and a UI that renders from the view instead of the full state.
- Replace `openRoom` in `src/net.js` with a WebSocket client that keeps the same `send` / `onmessage` / `close` shape, so `src/main.js` barely changes.
- Server-side turn timer, forfeit on long disconnect, reconnect with a token.
- Wire up the **room server** button (create, browse, join).
- Deploy the server and point the client at it with a config value; add a "connecting..." and an error state to the UI.
- Tests for the server: two fake clients play a full game, and a check that no hidden cell ever appears in the other player's view.

### 4. Singleplayer (the secondary goal)
- AI difficulty: easy (random moves), normal (the current AI), hard (plans walls and scouts on purpose).
- Teach the AI to place walls in a corridor ahead of the player, use scouts to find the flag, and guess where the flag might be after it relocates.
- A tutorial mode that introduces tank, scout and wall one at a time on a tiny board.
- Idea: let the AI search by simulating moves with the engine (it is fast and deterministic), the same way a chess engine would.

### 5. Quality and reach
- Accessibility: keyboard play for every tool, a screen-reader label on every cell, and markers that do not rely on colour alone (the flag and the opponent are both red today).
- Browser tests (Playwright) for the three screens and a full game against the AI.
- Lint and format setup, and CI that runs `npm test` on every push.
- A settings screen: board size, timer length, sound.
- Publish the static client (GitHub Pages or similar) and put the link in the README.
- Bundle the fonts (Montserrat) so the look is the same everywhere; right now it falls back to a system font.

### 6. Nice to have, later
- Accounts, win and loss stats, a friends list.
- Spectators and replays (the engine is deterministic, so a seed plus the action list is a complete replay).
- More helpers or terrain: mines, decoy flags, one-way walls, power-ups.
- Seasonal or unlockable themes.
- Native wrappers (Capacitor) if app-store releases ever matter.

## Things to remember

- **Rule changes go in `src/game.js` and `src/config.js` only.** The UI and AI read the engine; keep it free of DOM code so the server can import it unchanged.
- **The engine is deterministic.** It uses a seeded random generator (`mulberry32`), so the same seed and the same actions always give the same game. Do not call `Math.random()` inside the engine; the AI is allowed to, because it lives outside the shared game.
- **Bump the cache name when you change cached files.** `CACHE` in `sw.js` (now `tankrush-v4`) must change or installed copies keep the old version. Add any new file to its `SHELL` list so it works offline.
- **The dev server only serves the game.** `scripts/serve.js` has an allow-list (`index.html`, `sw.js`, `manifest.webmanifest`, `css`, `src`, `icons`). A new top-level file or folder needs to be added there or it returns 404. `Drafts/` and `.git` must stay off the list.
- **The logo is a pasted pixel-art image.** Icons in `icons/` were made from the original 622px image with nearest-neighbour scaling (multiples of 8 so the pixels stay sharp). Check that you are allowed to use the image before a public release, and re-generate every size if it changes.
- **PaySense is the style reference.** The card and button shape (2px border, hard offset shadow, press-down) were copied from `Project PaySense` (`src/components/ui.tsx`), with the banana theme swapped for purple (`#46178f`) and yellow (`#ffc00a`) from Kahoot's palette. Colours are CSS variables at the top of `css/styles.css`.
- **Before pushing to GitHub:** there is no `.gitignore` yet (add `node_modules/`, `.env*`, logs), no license, and commits carry your git email unless you switch to GitHub's no-reply address. Keep any server secrets in environment variables, never in the repo.
- **Commands:** `npm start` (http://localhost:5173), `npm test`.
