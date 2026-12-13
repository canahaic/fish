# Quiet Waters (prototype)

A cozy pixel-art fishing game for phones, using your painted lake, characters, fish parts and museum, that's secretly an incremental game. Plain HTML/CSS/JS with no build step; runs on GitHub Pages as-is (Settings → Pages → deploy from branch).

## Playing
- **Cast:** hold to charge and let go. Near the dock the water is shallow and fish are common; far out it gets deep and rare fish are more likely. Hold while waiting to reel in and recast.
- **Rod reach:** each Rod level casts farther. A starter rod reaches the open water; a maxed rod (level 10) reaches the deep end, where commons and uncommons almost never bite (about 2% combined) and epics and legendaries take over.
- **Bite:** fish living in the lake notice the hook, swim over and nibble. Tap when the bobber goes under.
- **Fight:** hold to reel while the fish rests, and let go when it runs. Fish stay shadows until they're landed.
- **Docks:** you start at Willow Pond. A new dock opens as you find more species (10, 22, 36, …).
- **Mystery fish:** now and then a fish from another dock's waters bites. You can't place it: it shows as a "Mystery fish" from unknown waters. Catch it at its home dock, or catch 8 fish at that dock, and you'll recognize it.
- **Museum:** similar species (same body type) share a tank, about 10 per tank in each wing. Mystery fish live in the Mysteries wing until they're identified. Tap a tank to watch it and read every plaque. Donation milestones send cozy gifts for your dock.
- **Cat spot:** the patch of grass just under the angler is the cat's spot. Tap it to pet the cat, or to call it when it's away. A faint paw print marks it for the first few casts; turn it back on in More → Settings.
- **Things to tap:** glints, dragonflies, drifting bottles (notes and tips) and leaping fish (a lucky patch of water) pop up now and then. More museum milestones make them more frequent and unlock new kinds.
- **Tutorial:** short status-line guidance for your first cast, bite, fight and the cat. Replay it from Settings.
- **Cat, time and seasons:** the cat learns to trust you slowly. 1 real second = 1 in-game minute, each season lasts 3 days, and every species prefers a season and a time of day.

## Colors
Each spot has a *family* of colors (`js/palettes.js`), and each species picks its own colors from its spot's family. A single spot looks varied, but its fish still read as belonging there. Some rare species break the pattern, and any fish can rarely appear in a one-off color variant.

## Files
| File | What it is |
|---|---|
| `art/fish_parts.png` | Fish sprite sheet: 64x80 cells of 10 tails, 10 bodies, 10 heads and modifiers, in gray and recolored per fish. Joints get a soft shade blend and gill line when assembled |
| `art/lake_bg.png`, `lake_sky.png`, `lake_dock.png`, `lake_trees.png`, `lake.json` | The painted lake (deepened toward the far side), sky, dock front layer, four seasonal trees, lake-bed line |
| `art/characters.png` + `characters.json` | Both fishers (chosen on first launch or in More) and the cat |
| `art/museum_hall.png`, `tank_styles.png`, `museum.json` | The museum hall (a start piece plus a repeating two-tank piece), eight tank styles, swim areas and plates |
| `art/scene.png` + `art/scene.json` | Small sprites still in use: dock gifts, sun and moon, bait, tappables (drawn at 2x) |
| `tools/fish_painter.js` | Paints the starter fish sheet (`node tools/fish_painter.js`) |
| `tools/pixel_art.py` | **Where the scene art is drawn**: every sprite is a text pixel map (`python3 tools/pixel_art.py`) |
| `tools/convert_fish_parts.py` | Turns a painted fish-parts concept sheet into `art/fish_parts.png` |
| `tools/pack_art.py` | Embeds the art into `js/sheets.js` so the game also opens straight from disk |
| `js/palettes.js` | Biome color families, species colors, variants |
| `js/progress.js` | Dock unlocks and mystery-fish identification |
| `js/museum.js` / `js/museumview.js` | Donations, appraisals and shared tanks / the museum hall |
| `js/tappables.js`, `js/fish.js`, `js/fight.js`, `js/pond.js`, `js/cat.js`, `js/time.js`, `js/scene.js`, `js/art.js`, `js/main.js` | Screen spawns, species and odds, fight rules, the living lake, the cat, clock and seasons, world building, sprite assembly, game loop and UI |

## Prototype tools
Turn on **More → Settings → Dev tools** to show them: beginner hints, fight numbers, hook only one rarity tier, +3 hours, next season, +coins, max gear, +cat trust, +bait, +10 museum donations, open all docks, reset.
