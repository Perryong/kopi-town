# Kopi Town (working name): first playable slice

## Why
Perry wants a Singapore "hangout city" browser game in the same genre as Malaysia's Lepak City.
Source research: `research/Singapore hangout city game design.md` (project files).
It must be original: own name, map, art, UI and parody brands. No Lepak City assets, copy or look.

## Goals (this slice)
- One compact district (~240 m square): HDB blocks with void decks, a hawker centre, an elevated MRT station, roads, trees, bus stop, lamp posts.
- Third-person chunky avatar: walk, run (Shift, stamina), jump, mouse-orbit camera.
- One parody vehicle (the "Zippi" hatchback): F to enter/exit, WASD drive, Space handbrake.
- Welcome quest: find your Zippi, then go order a kopi.
- Real SGT clock drives sun, sky, street lights.
- Kopi-code mini-game at the hawker centre's drinks stall (E to interact).
- HUD: clock, dollars, stamina, prompt, minimap.
- Mobile: on-screen joystick + buttons.

## Non-goals
Multiplayer, accounts, economy backend, homes, pets, more districts (later phases).

## Approaches
1. Three.js + Vite, plain JS, simple custom collision (boxes) — chosen. Smallest thing that plays well; Rapier can come with multiplayer/physics needs.
2. Three.js + Rapier physics — heavier, adds WASM, not needed for a walk/drive slice.
3. Phaser 2D isometric — gives up the 3D open-world hook Perry asked for.

## Assets
Sketchfab library is off in the Blender MCP add-on, so buildings, props and the vehicle are modelled in Blender by script and exported as GLB into `public/models/`. Avatar is built in code so it can animate. If Sketchfab is enabled later, models can be swapped in by filename; keep `CREDITS.md`.

## Plan
1. Scaffold Vite project, docs.
2. Blender script: build + export hdb_block, hawker_centre, mrt_station, zippi, tree, bus_stop, lamp_post.
3. Game: world layout + colliders, avatar controller, camera, vehicle, day/night from SGT, HUD + minimap, mobile controls.
4. Kopi-code mini-game (pure logic module with unit tests).
5. Build, headless browser smoke test + screenshot, copy to ~/Code/sg-hangout-city.
