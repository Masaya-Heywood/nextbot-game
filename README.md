# Olive Delights

A Three.js browser chase game for one to four stick figures and one very angry olive. The warehouse, PNG pursuer, and synthesized chase music are original to this game.

## Run

Use Node.js 22.12+ and a WebGL 2 browser.

```sh
npm ci
npm run dev
```

Open `http://localhost:5173`. For production, run `npm run build` followed by `npm start`. Set `PORT` to change the port. `npm test` runs the simulation and WebSocket integration tests.

The GitHub Pages site is `https://masaya-heywood.github.io/nextbot-game/`. In the repository Pages settings, set the source to GitHub Actions. After that, a push to `main` builds and publishes the static game. Pages can host solo play. It cannot run the WebSocket server.

**Solo** runs in the browser. **Multiplayer** requires the Node server. Have everyone open the same server address, choose Multiplayer, then create a room and share the four-letter code. The host starts the round once everyone has joined. On a LAN, use the host machine's network address instead of `localhost`. For internet play, forward WebSocket upgrades at `/ws` to the same server as the page. Rooms live in memory on a single server and disappear when everyone leaves.

## Play

Run through six olives to unlock the exit behind the starting position. Follow the detector's green dot to the nearest remaining olive, then back to the exit. A red dot tracks the Nextbot within 20 meters. It starts pursuing after a three-second head start. Every 25 seconds its speed and damage increase, up to level four. Sprint in bursts to conserve stamina.

Pickups are shared, but each runner must reach the exit. Eliminated and extracted players spectate until the last runner is caught or escapes. One escape wins the round for the team. The host can start a rematch.

| Action | Keyboard and mouse | Xbox controller (standard mapping) |
| --- | --- | --- |
| Move | WASD | Left stick |
| Look | Mouse, drag, or left/right arrows | Right stick |
| Sprint | Hold Shift | Hold RT |
| Look back | Hold Space | Hold LB |
| Pause solo / open multiplayer menu | Esc or P | Menu |
| Navigate menus | Tab, Enter, Esc | D-pad, A, B |

Touch devices have a virtual stick, drag-to-look and a sprint toggle. Controller access may require HTTPS or localhost and a button press before the browser detects the pad. This is a browser game, not a native Xbox package.
