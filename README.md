# Quiet Waters (prototype)

A cozy pixel-art fishing game for phones, using your painted lake, characters, 320 hand-drawn real fish and museum, that's secretly an incremental game. Plain HTML/CSS/JS with no build step; runs on GitHub Pages as-is (Settings → Pages → deploy from branch).

## Playing
- **Cast:** hold anywhere in the bottom quarter of the screen to charge, and let go. Near the dock the water is shallow and fish are common; far out it gets deep and rare fish are more likely. Hold while waiting to reel in and recast.
- **Look around:** drag sideways above the bottom quarter to scroll along the lake.
- **Rod reach:** each Rod level casts farther. A starter rod reaches the open water; a maxed rod (level 10) reaches the deep end, where commons and uncommons almost never bite (about 2% combined) and epics and legendaries take over.
- **Bite:** fish living in the lake notice the hook, swim over and nibble. Tap when the bobber goes under.
- **Fight:** hold to reel while the fish rests, and let go when it runs. Fish stay shadows until they're landed.
- **Weather:** rain (snow in winter) comes and goes on its own and brings rarer fish up. Dev tools can start or stop it.
- **Docks:** you start at Lily Pond. A new dock opens as you find more species (10, 22, 36, …). In order: Lily Pond, River Bend, Big Lake, Tidal Estuary, Harbour Pier, Rainforest River, Reef Lagoon, Coral Reef, Cold Deep, Blue Water. Each real species lives at the dock that matches its habitat.
- **Mystery fish:** now and then a fish from another dock's waters bites. You can't place it: it shows as a "Mystery fish" from unknown waters. Catch it at its home dock, or catch 8 fish at that dock, and you'll recognize it.
- **Museum:** similar species (same body type) share a tank, about 10 per tank in each wing. Mystery fish live in the Mysteries wing until they're identified. Tap a tank to watch it and read every plaque. Donation milestones send cozy gifts for your dock.
- **Cat:** tap the cat to pet it, or tap the empty bank to call it when it's away.
- **Things to tap:** glints, dragonflies, drifting bottles (notes and tips) and leaping fish (a lucky patch of water) pop up now and then. More museum milestones make them more frequent and unlock new kinds.
- **Tutorial:** short status-line guidance for your first cast, bite, fight and the cat. Replay it from Settings.
- **Cat, time and seasons:** the cat learns to trust you slowly. 1 real second = 1 in-game minute, each season lasts 3 days, and every species prefers a season and a time of day.

## Fish
320 real species, one hand-drawn sprite each (`art/fish_sprites.webp`, all facing right). Species data comes from `art/realfish.json` (rarity, habitat, body plan); `tools/build_species.py` turns it into `js/species.js`, giving every fish a dock, a rarity score and fight families (tail, body, head) that decide how it fights.
Every individual can be a rare colour morph (albino, melanistic, golden or an odd colour variant) or carry markings (pale spots, dark stripes, a scar, a glow), painted over its sprite.
Fish swim with a travelling body wave: the head stays steady (with a little recoil), the tail whips and foreshortens as it swings, and fish turn round smoothly. Eels and rays ripple along their whole length, puffers and boxfish scull with just the tail. Coiled eels from the art were unfolded so they can swim.
To look a fish up: `findSpecies("Koi Carp")` or `findSpecies("SP_119")` in the browser console, or search `art/fish_sprites.json` (name, sprite position, and which artist sheet and cell it came from).

## Files
| File | What it is |
|---|---|
| `art/fish_sprites_0..N.webp` + `fish_sprites.json` + `fish_names.csv` | All 320 fish at 2x on 2048-wide pages, with each fish's id, name, page, position and which original image/cell it came from |
| `art/realfish.json` | Species data: names, habitats, body plans, colours, rarity |
| `js/species.js` | Generated species table (`python3 tools/build_species.py`) |
| `art/lake_bg.png`, `lake_sky.png`, `lake_dock.png`, `lake_trees.png`, `lake.json` | The painted lake (deepened toward the far side), sky, dock front layer, four seasonal trees, lake-bed line |
| `art/characters.png` + `characters.json` | Both fishers (chosen on first launch or in More) and the cat |
| `art/museum_hall.png`, `tank_styles.png`, `museum.json` | The museum hall (a start piece plus a repeating two-tank piece), eight tank styles, swim areas and plates |
| `art/scene.png` + `art/scene.json` | The small pixel extras: dock gifts, sun and moon, clouds, bait, tappables (drawn at 2x), and sky colours by hour |
| `tools/pixel_art.py` | The small pixel extras over the painted lake (gifts, sun & moon, clouds, bait, tappables) as text pixel maps (`python3 tools/pixel_art.py`) |
| `tools/fish_sprites/` | How the fish sprites were cut from the artist's sheets, upscaled 2x and unfolded (see its README) |
| `tools/build_species.py` | Builds `js/species.js`: docks from habitats, rarity, fight families |
| `tools/pack_art.py` | Embeds the art into `js/sheets.js` so the game also opens straight from disk |
| `js/progress.js` | Dock unlocks and mystery-fish identification |
| `js/museum.js` / `js/museumview.js` | Donations, appraisals and shared tanks / the museum hall |
| `js/tappables.js`, `js/fish.js`, `js/fight.js`, `js/pond.js`, `js/cat.js`, `js/time.js`, `js/scene.js`, `js/art.js`, `js/main.js` | Screen spawns, species and odds, fight rules, the living lake, the cat, clock and seasons, world building, fish sprites and swimming, game loop and UI |

## Prototype tools
Turn on **More → Settings → Dev tools** to show them: beginner hints, fight numbers, hook only one rarity tier, +3 hours, next season, +coins, max gear, +cat trust, +bait, start/stop rain, +10 museum donations, open all docks, reset.
