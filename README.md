# Quiet Waters (prototype)

A cozy pixel-art fishing game for phones that's secretly an incremental game. Plain HTML/CSS/JS with no build step; runs on GitHub Pages as-is (Settings → Pages → deploy from branch).

## Playing
- **Cast:** hold to charge and let go. Near the dock the water is shallow and fish are common; far out it gets deep and rare fish are more likely. Hold while waiting to reel in and recast.
- **Bite:** fish living in the lake notice the hook, swim over and nibble. Tap when the bobber goes under.
- **Fight:** hold to reel while the fish rests, and let go when it runs. Fish stay shadows until they're landed.
- **Docks:** you start at Willow Pond. A new dock opens as you find more species (10, 22, 36, …).
- **Mystery fish:** now and then a fish from another dock's waters bites. You can't place it: it shows as a "Mystery fish" from unknown waters. Catch it at its home dock, or catch 8 fish at that dock, and you'll recognize it.
- **Museum:** similar species (same body type) share a tank, about 10 per tank in each wing. Mystery fish live in the Mysteries wing until they're identified. Tap a tank to watch it and read every plaque. Donation milestones send cozy gifts for your dock.
- **Cat, time and seasons:** the cat learns to trust you slowly. 1 real second = 1 in-game minute, each season lasts 3 days, and every species prefers a season and a time of day.

## Colors
Each spot has a *family* of colors (`js/palettes.js`), and each species picks its own colors from its spot's family. A single spot looks varied, but its fish still read as belonging there. Some rare species break the pattern, and any fish can rarely appear in a one-off color variant.

## Files
| File | What it is |
|---|---|
| `art/fish_parts.png` | Fish sprite sheet: 10 tails, 10 bodies, 10 heads and modifiers, painted in gray and recolored per fish |
| `art/scene.png` + `art/scene.json` | Hand-drawn scene sprites plus the layout, lake-bed depth and season colors |
| `tools/fish_painter.js` | Paints the starter fish sheet (`node tools/fish_painter.js`) |
| `tools/pixel_art.py` | **Where the scene art is drawn**: every sprite is a text pixel map (`python3 tools/pixel_art.py`) |
| `tools/pack_art.py` | Embeds the art into `js/sheets.js` so the game also opens straight from disk |
| `js/palettes.js` | Biome color families, species colors, variants |
| `js/progress.js` | Dock unlocks and mystery-fish identification |
| `js/museum.js` / `js/museumview.js` | Donations, appraisals and shared tanks / the museum hall |
| `js/fish.js`, `js/fight.js`, `js/pond.js`, `js/cat.js`, `js/time.js`, `js/scene.js`, `js/art.js`, `js/main.js` | Species and odds, fight rules, the living lake, the cat, clock and seasons, world building, sprite assembly, game loop and UI |

## Prototype tools
**More** → beginner hints, fight numbers, hook only one rarity tier, +3 hours, next season, +coins, max gear, +cat trust, +bait, +10 museum donations, open all docks, reset.
