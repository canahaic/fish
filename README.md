# Quiet Waters (prototype)

A cozy fishing game for phones that's secretly an incremental game. Plain HTML/CSS/JS with no build step and no image files: everything is drawn as illustrated shapes, so it stays tiny and sharp on any screen. Runs on GitHub Pages as-is (Settings → Pages → deploy from branch).

## Playing
- **Cast:** hold to charge (the bar swings between near and far) and let go. Near the dock the water is shallow and fish are common. Far out, the lake gets deeper and rarer fish are more likely. Hold while waiting to reel in and recast.
- **Bite:** fish living in the lake notice the hook, swim over and nibble. Tap when the bobber goes under.
- **Fight:** hold to reel while the fish rests, and let go when it runs. Fish stay shadows until they're landed.
- **Cat:** shows up after a few catches. Earn its trust slowly; a trusted cat stays by you, warns you before pulls and brings bait.
- **Museum:** donate one fish per species. Each one gets its own tank in the museum hall, grouped by wing (fishing spot). Tap a tank to watch the fish swim and read its plaque. Donation milestones send cozy gifts for your dock.
- **Time and seasons:** 1 real second = 1 in-game minute. Each season lasts 3 days. Every species prefers a season and a time of day.

## Odds by distance (no other bonuses)
| Cast | Common | Uncommon | Rare | Epic | Legendary |
|---|---|---|---|---|---|
| By the dock | 38.6% | 42.7% | 15.9% | 2.8% | 0.10% |
| Middle | 25.3% | 43.0% | 24.5% | 6.9% | 0.39% |
| Longest cast | 15.2% | 38.1% | 32.0% | 13.6% | 1.21% |

Tune it with `distanceTilt()` in `js/fish.js`.

## Files
| File | What it is |
|---|---|
| `js/fishart.js` | **The fish art**: 10 tails, 10 bodies, 10 heads as hand-placed shapes, plus modifiers. All parts are outlined first and filled second, so joins are seamless |
| `js/scene.js` | **The lake art**: tree, bank, dock, angler, lake bed, sky. Also the bed depth curve (`BED_PTS`) and season colors |
| `js/cat.js` | The cat: trust, visits, companion, bait, and its drawing |
| `js/museum.js` / `js/museumview.js` | Donations and appraisals / the museum hall and tanks |
| `js/fish.js` | Species table, spawn odds (spot, weather, season, time, distance), sizes, morphs, modifiers |
| `js/fight.js` | Fight rules (no drawing, so it can be simulated) |
| `js/pond.js` | The fish living in the lake |
| `js/time.js` | Clock, seasons, each species' favorite season and time |
| `js/main.js` | Camera, casting, bite, fight presentation, lighting, UI |

## Editing the art
Each fish part in `js/fishart.js` is a list of points that a smooth curve runs through. Move a point and the part changes. Tails join bodies around x = −20, and bodies join heads around x = 20. Keep those ends overlapping and any part fits any other.
The scene in `js/scene.js` is drawn the same way: each piece is its own function (`drawTree`, `drawDock`, `drawAngler`, `drawBoat`…), and season colors live in `SEASON_ART`.

## Prototype tools
**More** → beginner hints, fight numbers, hook only one rarity tier, +3 hours, next season, +coins, max gear, +cat trust, +bait, +5 museum donations, reset.
