# Kopi Town (working name)

A Singapore hangout-city browser game prototype: HDB void decks, a hawker centre, an MRT line,
a parody hatchback (the Zippi) and a kopi-ordering mini-game, all on the real Singapore clock.

## Run it
```
npm install
npm start        # builds, then serves game + multiplayer on http://localhost:2567
npm test         # kopi-code, collision, clock and server-rule tests
```
Friends on the same Wi-Fi open `http://<your-mac-ip>:2567`. Rooms: add `?room=myblock` to the URL
(the Invite button copies that link). Up to 50 players per room.

For development with hot reload, run `npm run server` in one terminal and `npm run dev` in another
(Vite forwards `/ws` to the server).

## Multiplayer
`server/index.js` is a small Node + `ws` server. Each client simulates itself and sends its state 10x
a second; the server caps speed and map bounds, rate-limits chat, and broadcasts snapshots 12x a second.
Clients draw other players 150 ms behind live and interpolate. Chat is preset phrases only (safe for
kids by default). Guests get a random name like "Shiok Kaki 42" and can rename.

## Controls
WASD move/drive · Shift run · Space jump / handbrake · F enter or leave the Zippi · E interact ·
T quick chat · 1/2/3 wave, dance, lepak · drag to look · mouse wheel zoom · [ and ] shift the clock an hour (for testing).
Phones: left thumb joystick, right thumb drag to look, buttons on the right.

## Assets
All models are made in Blender by `blender/build_assets.py` (run it through Blender MCP, or
`blender -b -P blender/build_assets.py`). It writes GLBs to `public/models/` and cleans up after itself.
No third-party models are used yet; list any you add in CREDITS.md.

## Layout
- `src/world.js` district layout, colliders come from model bounding boxes
- `src/avatar.js` player, `src/car.js` Zippi and MRT train
- `src/kopi.js` order grammar (tested), `src/kopiGame.js` stall UI
- `src/sky.js` SGT clock and sun
- `src/net.js` connection, `src/remote.js` other players, name tags, chat bubbles
- `server/` room server and its rules (tested)
- `docs/` design and plan
