# Sparkhaus Maker Campus

A giant walkable 3D campus of hands-on labs that runs entirely in the browser — no install, no build step.

## The halls

| Hall | What you can do |
| --- | --- |
| **Circuit Lab** | Arduino-style circuit simulator (58 parts), Arduino code editor, beginner blocks, serial monitor + plotter, 12 starter projects, and a 3D Parts Studio with enclosure parts and STL export |
| **Physics Lab** | 281 spawnable things: shapes in 12 materials, robots, ragdolls, cars, dominos, conveyors, motors, cannons, bowling, targets, black holes, bombs. Grab, throw, change gravity and time |
| **Math Lab** | Probability, calculus, unit circle, matrices, bell curve, Mandelbrot, number patterns, geometry |
| **Chemistry Lab** | All 118 elements with atom models; reaction bench with 29 chemicals, 22 reactions to discover, burner, goggles and a wash sink |
| **Kitchen** | Cooking simulator with 12 recipes: chop, fry, boil, bake, blend, plate and serve |
| **Computer Lab** | 12 lab PCs running a build-your-own OS desktop; download OS designs from the in-world EngHub site, save prefabs and push them to every PC |
| **Market Hall** | Store generator that builds a 3D shop with cashiers and shoppers, plus a cashier change-making game |
| **Fun Zone** | Fizz portal, ball pit, disco floor, trampolines, Snake arcade |

Plus 12 hidden rubber ducks, a secret vault, and a few other easter eggs.

## Controls

`W A S D` walk · `Shift` run · `Space` jump · `E` use a kiosk · click to look / grab · `F` throw · `B` spawn menu · `M` map · `T` chat · `Esc` free the mouse

## Running it

It is plain static files (`index.html` + `js/`). Three.js and cannon-es load from the jsDelivr CDN.

- **GitHub Pages:** Settings → Pages → Deploy from a branch → `main` / root.
- **Locally:** serve the folder with any static server, e.g. `npx serve .` or `python3 -m http.server`, then open the printed address. (Opening `index.html` straight from disk won't work because browsers block ES modules on `file://`.)

Progress (ducks, circuits, OS designs, stores) is saved in your browser's local storage.

Multiplayer presence and chat only work when the page is opened as a Claude artifact; on GitHub Pages it runs single-player.

## Files

- `js/world.js` — the campus, player, map, kiosks, ducks, chat/multiplayer
- `js/core.js` — shared UI, sound, textures, humans, downloads
- `js/models.js` — procedural 3D electronics models
- `js/elec.js` — circuit editor, simulator, Arduino-to-JS runtime, blocks, projects
- `js/parts3d.js` — 3D Parts Studio
- `js/physics.js` — physics sandbox
- `js/math.js`, `js/chem.js`, `js/kitchen.js`, `js/os.js`, `js/store.js` — the other halls
