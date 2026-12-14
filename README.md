# Quiet Waters (prototype)

A cozy pixel-art fishing game for phones, using your painted lake, characters, 320 hand-drawn real fish and museum, that's secretly an incremental game. Plain HTML/CSS/JS with no build step; runs on GitHub Pages as-is (Settings → Pages → deploy from branch).

## Playing
- **Cast:** hold anywhere in the bottom quarter of the screen to charge, and let go. Near the dock the water is shallow and fish are common; far out it gets deep and rare fish are more likely. Hold while waiting to reel in and recast.
- **Hook depth:** buy the depth float in Tackle to set how far the hook hangs below the bobber (at first only shallower); each upgrade lets it hang deeper, where shy, rare fish swim. The hook sinks down from the bobber after it lands.
- **Saving:** the game saves itself every few seconds, after catches and purchases, and when you leave the page. More has Save now, and Copy/Load save code to move a save between devices.
- **Look around:** drag sideways above the bottom quarter to scroll along the lake.
- **Rod reach:** each Rod level casts farther. A starter rod reaches the open water; a maxed rod (level 10) reaches the deep end, where commons and uncommons almost never bite (about 2% combined) and epics and legendaries take over.
- **Bite:** fish living in the lake notice the hook, swim over and nibble. Tap when the bobber goes under.
- **Fight:** watch the fish. Calm and drifting (green): hold to reel. Shaking its head (yellow): tap, tap, tap to pump it closer; holding strains the line. Thrashing and running (red): let go. The closer you bring it to the dock, the weaker its runs and the longer its warnings, and it rises up towards your rod. The first catch talks you through it. Fight lights (a little traffic light) and fight tips (text) are off by default and can be turned on in More.
- **Weather:** rain (snow in winter) comes and goes on its own and brings rarer fish up. Dev tools can start or stop it.
- **Biomes & docks:** ten real-world waters, each with its own fish and water colour: Lily Pond, Salmon River, Big River, Mangrove Estuary, Kelp Coast, Amazon Flooded Forest, Monsoon Delta, Coral Reef, Reef Drop-off and Open Ocean (about 27–37 species each). A new dock opens as you find more species (10, 22, 36, …), and the curator writes to tell you about it. Travel by tapping the wooden signpost at the land end of the dock. Any fish can turn up anywhere, but most stick to their home waters.
- **Mystery fish:** now and then a fish from another dock's waters bites. You can't place it: it shows as a "Mystery fish" from unknown waters. Catch it at its home dock, or catch 8 fish at that dock, and you'll recognize it.
- **Letters:** after your 3rd catch, Barnaby Bucketsworth the fish buyer writes and starts buying your fish; every couple of in-game days he sends a wanted list of three fish he'll pay 3× for. After your 5th catch, Dr. Marigold Finwhistle the curator writes to open the museum. She sends thank-you gifts as donations grow and rumours when new waters open. Re-read letters from the envelope at the top of the screen.
- **Museum:** opens after a few catches. It can't pay, but every donation teaches you something. Similar species (same body shape) share a tank, and each tank explains why they're grouped. Only waters you've discovered have a wing; mystery fish live in the Mysteries wing until they're identified. Tap a tank to watch it and read every plaque.
- **Fish facts:** every species has three real facts: one when you first catch it, one when you donate it, and one once the museum has a ★★★ specimen (or you've caught six). Each biome also has four notes that unlock as its museum wing fills up. Find them in the Journal and the museum.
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
| `js/letters.js` | Letters from the curator and the buyer, the wanted list, fish facts and biome lore |
| `tools/fishdata.py` | Which biome each species lives in, its three facts, biome lore and tank notes (edit here, then run `tools/build_species.py`) |
| `js/progress.js` | Dock unlocks and mystery-fish identification |
| `js/museum.js` / `js/museumview.js` | Donations, appraisals and shared tanks / the museum hall |
| `js/tappables.js`, `js/fish.js`, `js/fight.js`, `js/pond.js`, `js/cat.js`, `js/time.js`, `js/scene.js`, `js/art.js`, `js/main.js` | Screen spawns, species and odds, fight rules, the living lake, the cat, clock and seasons, world building, fish sprites and swimming, game loop and UI |

## Prototype tools
Turn on **More → Settings → Dev tools** to show them: beginner hints, fight numbers, hook only one rarity tier, +3 hours, next season, +coins, max gear, +cat trust, +bait, start/stop rain, +10 museum donations, open all docks, reset.
