# Halflight: design

Endless runner. The bridge exists in two worlds at once. Swipe to change lane, jump, slide. Tap to cross between worlds.
`godot/` is the game. `www/` is the first Three.js prototype with cartoon art, kept for reference only.

## Decisions
- Look: realistic. Engine: Godot 4.8, Mobile renderer. Unreal Engine 5 was considered; it needs a stronger PC than the one in use, and the test phone limits the result more than the engine does.
- Three settings, each with two worlds. Build the first to finished quality before starting the others.
  1. Ancient temple bridge: golden daylight / moonlit, overgrown, glowing plants
  2. Snow mountain pass: clear sun / storm and northern lights
  3. Ruined modern city: alive by day / abandoned and flooded by night (last: needs the most models)
- Test phone: Redmi Note 14 Pro (MT6878, Mali-G615, 8 GB, Android 17, 1220x2712). Design to its limits, not the PC's.

## Rules (metres, seconds)
- 3 lanes, 2.25 apart. Bridge tiles 6 long.
- Speed 13.5 rising to 29: 13.5 + 15.5 * (1 - e^(-t/95)). Difficulty d = 1 - e^(-t/80).
- Jump: 1.95 high, lasts 0.64 falling to 0.54 with d. Slide 0.62. Swipe down in the air drops fast, then slides.
- Obstacles in both worlds: block (change lane), bar (jump), beam (slide).
- Obstacles in one world only: blocks, full-width gates, missing bridge (18 to 30 long). From the other world they show as a faint outline.
- Crossing is instant for collisions; the ripple that repaints the world spreads from the player in about 0.95.
- Perfect crossing: less than 0.42 before something solid in the world you leave. Multiplier +1 (max 8), short slow motion.
- Falling: crossing before you drop 1.4 saves you.
- The Hollow (0 to 1, caught at 1): rises 0.066 + 0.038d per second. Crossing removes up to 0.42, in full only after 3 s in one world. Perfect removes 0.14 more. A hit adds 0.46, resets the multiplier, and gives 1.15 of immunity.
- Pickups: Both worlds (7 s, nothing one-world can hurt you), Lodestone (9 s magnet), Hush (Hollow back to 0).
- Row spacing: speed * (1.28 - 0.42d) + 2. All rules and the level generator are in `godot/scripts/rules.gd`.

## State
- Temple bridge: playable. Snow pass and ruined city: not started.
- Autopilot, 24 seeds, up to 180 s each: 21 survived, 2 were caught after repeated hits, 1 fell. The lesson runs clean. Not yet played by a person.
- Laptop (Iris Xe): about 60 fps in a 540x1200 window. Phone: not measured yet.

## To do
- Measure and tune speed on the phone (about 1.1 million triangles and 420 draws per frame is too much for it).
- Replace the runner, or clear its licence, before any store release.
- Check tree leaves, and the jump and slide poses. Better coins.
