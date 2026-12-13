# Quiet Waters (prototype)

A calm fishing game that's secretly an incremental game. Plain HTML/CSS/JS with no build step, so it runs on GitHub Pages as-is.

## Run it
Open `index.html`, or enable GitHub Pages on the repo (Settings → Pages → deploy from branch).

## Files
- `js/names.js`: 1000 species names (10 biomes × 100), ported from `fish_names.py`.
- `js/fish.js`: species table, spawn odds, individual variation (size, morph, modifiers), and the part-based pixel art.
- `js/fight.js`: the fight rules. No drawing in here, so it can be simulated in Node.
- `js/main.js`: scene, cast/bite, fight presentation, catch reveal, journal, tackle, saves.

## How the fish work
- Every tail × body × head combination is exactly one species (10 × 10 × 10 = 1000). A seeded shuffle deals 100 to each biome.
- Part index = rarity (0 common to 9 legendary). Species rarity = tail + body + head (0–27).
- Spawn chance = part rarity × biome match (×1 at home, ×0.025 elsewhere) × weather.
- Parts paint onto one shared grid that has fixed seam heights. The whole fish is then coloured and outlined in a single pass, so joints are seamless. Animation uses one spine wave for the whole body.
- Individuals vary by size, morph (albino / melanistic / golden) and modifiers (red eyes, antennae, fangs, tall dorsal, spots, stripes, scar, glow). A hidden grade sets the price.

## How the fight works
| | Hold (reel) | Let go |
|---|---|---|
| Fish rests | Gain line, it tires | It recovers a little |
| Fish pulls | Strain builds → it digs in (lost time) | It takes line, drag tires it |

- Tail sets the pulls, body sets stamina and rest length, head sets the tricks (lunges, fake rests with the lure, double pulls).
- Nothing ever escapes. Mistakes only cost time.
- Familiarity per part (catches with that tail/body/head) makes tells longer and easier to see, and fills in the journal's field notes.
- Upgrades: rod, drag, line, hooks, net.

## Prototype tools
⚙ → show fight numbers, hook only one rarity tier, +500 coins, max gear, reset save.
