# Quiet Waters (prototype)

A calm fishing game that's secretly an incremental game. Built for phones in portrait. Plain HTML/CSS/JS with no build step, so it runs on GitHub Pages as-is (Settings → Pages → deploy from branch).

## Playing
- **Cast:** hold to charge (the meter swings back and forth) and release. The marker on the water shows where it'll land. Hold while waiting to reel in and recast.
- **Bite:** fish already in the lake notice the hook, come over and nibble. Strike when the bobber goes under. Strike too early and that fish startles.
- **Fight:** hold to reel while the fish rests, and let go when it runs. Fish stay shadows until they're landed.
- **Cat:** shows up after a few catches. Earn its trust slowly: stay calm, share fish, and don't grab at it too early. Splashing fights scare it off. A trusted cat stays by you, twitches its ears just before a fish pulls, and brings bait, even while you're away.

## Files
| Path | What it is |
|---|---|
| `art/fish_parts.png` | **Fish sprite sheet**: 10 tails, 10 bodies, 10 heads and a row of modifiers, in 32×40 cells |
| `art/scene.png` + `art/scene.json` | Hand-drawn scene sprites (angler, tree pieces, dock, bank, plants, decorations, cat, sky) plus the layout and season colors |
| `tools/pixel_art.py` | **Where the scene art is drawn**: every sprite is a text pixel map you can edit |
| `js/sheets.js` | Embedded copy of the art so the game also works when you double-click `index.html` |
| `js/fish.js` | Species table, spawn odds, sizes, morphs and modifiers |
| `js/art.js` | Reads the sprite sheets and assembles fish from parts |
| `js/fight.js` | Fight rules (no drawing, so it can be simulated) |
| `js/scene.js` | Builds the lake from the sprites for each season; sky, night and lantern light |
| `js/time.js` | In-game clock and seasons; each species' favorite season and time |
| `js/museum.js` | Donations, star appraisals and the decorations they unlock |
| `js/pond.js` | The fish living in the lake |
| `js/cat.js` | The cat: trust, visits, companion and bait |
| `js/main.js` | Scene, camera, casting, bite, fight presentation and UI |
| `tools/` | Scripts that generated the art (see below) |

## Editing the fish sprites
Open `art/fish_parts.png` in any pixel editor (Aseprite, Piskel, LibreSprite) and repaint. The game recolors and outlines fish itself, so paint in **gray** and keep this color key:

- **Gray** `(v,v,v)` with `v = 16 + 32 × shade` (shade 0–7): normal shading (16, 48, 80, … 240)
- **Pinkish** `(v, v/2, v)`: accent color (fin tips, crests, coral)
- `#FFFFFF` eye white · `#BEFFFF` glowing eye · `#F0F0FF` teeth · `#FFFFAA` lure bulb
- Marker pixels (one each): `#FF00FF` eye center · `#00FFFF` mouth · `#FFFF00` top of head · `#00FF00` dorsal (bodies)
- **Joins:** tails end at the right edge of their cell, and bodies start at the left edge. Keep the tail/body join about 11px tall and the body/head join about 15px tall, centered on row 20.
- **No outlines** on joining edges. The game draws one outline around the whole fish.
- Row 4 modifiers are drawn around the cell point (16,20), which lines up with the matching marker.

If you open the game as a local file, run `python3 tools/pack_art.py` after editing to refresh the embedded copy. On GitHub Pages it reads the PNGs directly.

## Editing the scene art
Every scene sprite is drawn as a text pixel map in `tools/pixel_art.py`. Each character is a color from `PAL`, and `.` is transparent. Edit a map, then run `python3 tools/pixel_art.py` (and `python3 tools/pack_art.py` if you open the game from disk). You can also paint over `art/scene.png` directly, but rerunning the script will overwrite it.
- Seasons recolor the leaf and grass colors (see `SEASONS`). In winter the leaves disappear and snow settles on top edges.
- `LAYOUT` holds the hand-placed positions of everything: tree clusters, posts, rocks, decorations.

To regenerate the starter fish sheet: `node tools/fish_painter.js` (this overwrites `art/fish_parts.png`).

## Time, seasons and the museum
- 1 real second = 1 in-game minute, so a day is 24 minutes. Seasons last 3 days each.
- Night brings stars and darkness, and the lantern lights the dock. Summer evenings have fireflies, spring has petals, autumn has falling leaves, and winter brings snow (rain becomes snow).
- Each species prefers one season and one time of day. The journal records when you've caught each one.
- **Museum:** donate one specimen per species. The curator rates it 1–5 stars using the same hidden grade the buyer pays for, and you can swap in a finer specimen later. Donation milestones make the dock cozier: lantern (3), potted plant (6), bunting (10), cat bed (15), wind chime (22), cushion (30), radio (40).

## Prototype tools
**More** → beginner hints, fight numbers, hook only one rarity tier, +3 hours, next season, +coins, max gear, +cat trust, +bait, +5 museum donations, reset.
