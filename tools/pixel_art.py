"""
pixel_art.py — the hand-drawn scene sprites.

Every sprite below is drawn pixel by pixel as a text map (one character = one
pixel, '.' = transparent). Large pieces (tree crown, dock, bank, hills) are built
by the game from these hand-drawn pieces at the hand-picked positions in LAYOUT.
Edit a map, rerun, and the game picks it up:

    python3 tools/pixel_art.py      (writes art/scene.png + art/scene.json)
    python3 tools/pack_art.py       (only needed for opening index.html from disk)
"""
import json, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "art")

# ---------------------------------------------------------------- palette (summer)
PAL = {
    "k": "#2a1d17", "K": "#16110e",
    # wood
    "W": "#c48a52", "w": "#a06c3c", "v": "#7a4e2a", "V": "#55341c",
    # leaves (dark -> light), blossom spot
    "1": "#2c5a2e", "2": "#3e7a37", "3": "#579b3f", "4": "#7bbd4c", "5": "#a6d968", "6": "#c8ec86",
    # bark
    "t": "#6e4a2e", "T": "#8d623a", "u": "#4a3020",
    # grass
    "g": "#4f9a36", "G": "#6fbd46", "h": "#9ad866", "q": "#3a7a2b",
    # earth
    "e": "#8a5a34", "E": "#a5713f", "f": "#6c4426", "F": "#4e301b",
    # stone
    "s": "#8f949a", "S": "#b8bdc2", "r": "#6b7076", "R": "#4b5056",
    # angler
    "n": "#f2bf92", "N": "#cf8f62", "c": "#e08a4a", "C": "#b3622f", "a": "#c8453f", "A": "#e8685c",
    "y": "#ecca6e", "Y": "#c19a45", "b": "#7a4a8a", "j": "#4f6f9f", "J": "#34507a", "o": "#5a3a22", "O": "#3e2716",
    # evergreen (not seasonal): potted plant, moss
    "U": "#3e7a37", "H": "#7bbd4c",
    # misc
    "x": "#ffffff", "z": "#f4e9d0", "Z": "#d8c8a6", "l": "#ffe08a", "L": "#ffb347", "m": "#3d3a3e", "M": "#67626e",
    "d": "#c56d3f", "D": "#94492a", "p": "#f48fb1", "P": "#ffd1e0", "i": "#7fb4e0", "I": "#4f86b8", "B": "#7a4a22",
    # cat
    "#": "#e8923f", "%": "#b8632a", "&": "#f8d29a", "!": "#e58a9a",
    # lily
    "@": "#4caf50", "=": "#2e7d32", "+": "#7ed957",
    # clouds
    "0": "#ffffff", "7": "#e3f0f8", "8": "#c6dbea", "9": "#a9c3d6",
    # bait / heart
    "(": "#e86f9a", ")": "#b0446d", "[": "#d8ff8a", "]": "#9be04a", "<": "#c8ccd6", ">": "#8a93a6", "{": "#3a3340", "}": "#6b5f78",
}

# ---------------------------------------------------------------- season recolours (summer colour -> season colour)
SEASONS = {
    "spring": {"1": "#2f6232", "2": "#468a3d", "3": "#67ad48", "4": "#8fcf5c", "5": "#b8e57c", "6": "#f6a9c8",
               "g": "#58a63c", "G": "#7cc94f", "h": "#b0e27a"},
    "summer": {},
    "autumn": {"1": "#6e3418", "2": "#9a4a1c", "3": "#c86a26", "4": "#e59a3c", "5": "#f4c25a", "6": "#f9dc8a",
               "g": "#8a8a3a", "G": "#a9a24a", "h": "#cfc46a", "q": "#6a6a2a"},
    "winter": {"1": None, "2": None, "3": None, "4": None, "5": None, "6": None,          # bare tree
               "g": "#dfe9f2", "G": "#f2f7fb", "h": "#ffffff", "q": "#b9c9d8"},
}

S = {}  # name -> list of rows

# ---------------------------------------------------------------- angler (sitting on the dock edge, facing right)
S["angler"] = [
    "........kkkkkkk.........",
    ".......kyyyyyyyk........",
    "......kyyyyyyyyyk.......",
    "......kyYyyyyyyyk.......",
    "....kkbbbbbbbbbbbkk.....",
    "...kyyyyyyyyyyyyyyyk....",
    "....kkkkkkkkkkkkkkk.....",
    "......kuunnnnnnk........",
    "......kunnnnnknk........",
    "......kunnnnnnnNk.......",
    ".......knnnnnnnk........",
    "........kNnnnNk.........",
    "......kkaaaaaaakk.......",
    ".....kaAaaaaaaaack......",
    "....kcckaAcccccccckk....",
    "....kccCkaccccccccnnk...",
    "....kccCcakccckkkknnk...",
    "....kcCCcckccck..kkk....",
    "....kcCcccccccck........",
    "....kCCccccccCck........",
    "....kjjjjjjjjjjjjjjk....",
    "....kJJjjjjjjjjjjjjk....",
    ".....kkkkkkkkkkjjjJk....",
    "...............kjjJk....",
    "...............kjjJk....",
    "...............kjjJk....",
    "..............kOooook...",
    "..............kooooook..",
    "...............kkkkkk...",
]

# ---------------------------------------------------------------- tree: trunk tile, roots, branches, leaf clusters
S["bark"] = [
    "kuvtTTtvtk",
    "kvtTTtvvtk",
    "kvtTtvutvk",
    "kvvTtvutvk",
    "kvtTTvvtvk",
    "kvtTttvttk",
    "kuvTtvtvvk",
    "kvtTtvvtuk",
]
S["roots"] = [
    "......kvtTTtvvtk......",
    ".....kvvtTttvvtvk.....",
    "....kvvttTtvvttvvk....",
    "...kvvtvtTtvvtvtvvk...",
    "..kvvtvvvtTtvvvtvvvk..",
    ".kvvvkkvvttvvvkkkvvvk.",
    "kvvkk.kvvtvvvk...kkvk.",
    "kkk...kkkkkkkk.....kk.",
]
S["branch_r"] = [
    "..............kk",
    "...........kkkTk",
    ".........kkTTtk.",
    ".......kkTtttk..",
    ".....kkTttkk....",
    "...kkTttk.......",
    ".kkTtvk.........",
    "kTtvk...........",
    "kvk.............",
]
S["branch_l"] = [row[::-1] for row in S["branch_r"]]
S["leaf_a"] = [
    "....11111.......",
    "..113333311.....",
    ".13344444331....",
    ".134456544431...",
    "1334455554443111",
    "1333445544433331",
    "1233344443334431",
    "1223333333334431",
    ".122233333333321",
    "..1122222333221.",
    "...11112222211..",
    "......11111.....",
]
S["leaf_b"] = [
    "...1111.....",
    ".1133331....",
    "1334443311..",
    "1344564431..",
    "13445544331.",
    "12344443331.",
    "122333333221",
    ".1222333221.",
    "..11122211..",
    "....1111....",
]
S["leaf_c"] = [
    "......111111........",
    "....1133333311......",
    "...133444444331.....",
    "..13444556544431111.",
    ".1344455555444333331",
    ".1334445554443344431",
    "12333444444333445431",
    "12233333333333344431",
    "12222333333332333321",
    ".1122222333322222221",
    "..11112222222211111.",
    "....111111111111....",
]

# ---------------------------------------------------------------- dock
S["deck"] = [            # 8-wide tile, repeated along the dock
    "WWWWWWWk",
    "wwwwwWwk",
    "wwvwwwwk",
    "wwwwvwwk",
    "vvvvvvvk",
    "kkkkkkkk",
]
S["deck_end"] = [
    "kWWk",
    "kwWk",
    "kwwk",
    "kwvk",
    "kvvk",
    "kkkk",
]
S["post"] = [            # 6-wide tile, repeated down into the water
    "kvwWvk",
    "kvwWvk",
    "kvwwvk",
    "kVvwvk",
    "kvwWvk",
    "kvwwVk",
]
S["post_top"] = [
    ".kkkk.",
    "kwWWwk",
    "kvwWvk",
    "kBBBBk",
    "kBzzBk",
    "kBBBBk",
    "kvwWvk",
]

# ---------------------------------------------------------------- bank
S["grass_top"] = [       # 16-wide tile
    "....h......h.h..",
    ".h.hGh..h.hGhGh.",
    "hGhGGGhhGhGGGGGh",
    "GGGGGGGGGGGGGGGG",
    "GgGGgGGGgGGGgGGg",
    "gggggggggggggggg",
    "qgqgqqgqgqgqqgqg",
    "eqeeqeeeqeeqeeqe",
]
S["earth"] = [           # 32x24 tile
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeEEeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeefeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeEEee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeEeeeeeeeeeeeeeeeeee",
    "eeefeeeeeeeeeeEEeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeesSseeeeeee",
    "eeEEeeeeeeeeeeeeeeeeesSsrreeeeee",
    "eeeeeeeeeeeeeeeeeeeeeerrRReeeeee",
    "eeeeeeeeeeeefeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeEe",
    "eeeeeeeEEeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeefeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeEEeeeeeeeeeeeeeeeee",
    "eeeeefeeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeEEeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
]
S["flowers"] = [
    "..p.....P....x..",
    ".pPp...PxP..xlx.",
    "..p.....P....x..",
    "..G..h..G..h.G..",
]
S["cattails"] = [
    "..B.....B.......",
    ".kBk...kBk...B..",
    ".kBk...kBk..kBk.",
    ".kBk...kBk..kBk.",
    "..G.....G...kBk.",
    "..G..G..G....G..",
    "..G.G...G..G.G..",
    "..GG....G.G..G..",
    ".gG.....GG...G..",
    ".gG....gG....GG.",
    "gGg....gG...gG..",
    "gG.....gG...gG..",
    "gG.g...gG..g.G..",
    "gG.g..gGg..g.Gg.",
    "gGgg..gG...ggGg.",
    "gGg...gGg..gGGg.",
]
S["bush"] = [
    "....2222....222...",
    "..22333322.23332..",
    ".2334443332344432.",
    "233445543334455432",
    "233344443333444332",
    "122333333333333221",
    ".1122222222222211.",
]

# ---------------------------------------------------------------- horizon
S["hills"] = [           # 64-wide tile, far blue hills
    "......................IIII......................................",
    "..................IIIIiiiiIII.......................IIII........",
    "..............IIIiiiiiiiiiiiiII..................IIIiiiiIII.....",
    "...........IIIiiiiiiiiiiiiiiiiiII.............IIIiiiiiiiiiiII...",
    "........IIIiiiiiiiiiiiiiiiiiiiiiiIII.......IIIiiiiiiiiiiiiiiiII.",
    ".....IIIiiiiiiiiiiiiiiiiiiiiiiiiiiiiiIIIIIIiiiiiiiiiiiiiiiiiiiiI",
    "..IIIiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii",
    "IIiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii",
]
S["treeline"] = [        # 32-wide tile, rounded far trees
    "......GG..............GGG.......",
    "....GGhhG....GG......GhhGG......",
    "...GhhhGGG..GhhG....GhhhGGG..GG.",
    "..GhhGGGGgGGhGGGG..GhhGGGGgGGhhG",
    ".GGGGGGgggGGGGGGgGGGGGGGggGGGGGG",
    "GGGGGgggggGGGGggggGGGGGggggGGGGg",
    "GGgggggqggggGgggqgggGgggggqggggg",
    "gggggqqqgggggggqqqgggggggqqqgggg",
    "ggqqqqqqqqgggqqqqqqqqggqqqqqqqgg",
    "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
]

# ---------------------------------------------------------------- lake bed
S["sand"] = [            # 16-wide tile
    "zzZzzzzZzzzzzZzz",
    "ZzZZzZzZZzZzZZzZ",
    "EeEEeEEeEEeEEeEE",
    "eeeeeEeeeeeEeeee",
]
S["rock_a"] = [
    "...kkkk...",
    ".kkSSssk..",
    "kSSsssrrk.",
    "kSssrrrRRk",
    "krrrrRRRRk",
    ".kkkkkkkk.",
]
S["rock_b"] = [
    "....kkkkkk....",
    "..kkSSSsssk...",
    ".kSSsssssrrk..",
    "kSSssssrrrrRk.",
    "kSsssrrrrRRRRk",
    "krrrrrrRRRRRRk",
    ".kkkkkkkkkkkk.",
]
S["rock_c"] = [
    "..kkk..",
    ".kSssk.",
    "kSsrrRk",
    "krrRRRk",
    ".kkkkk.",
]
S["log"] = [
    "......kkkkkkkkkkkkkkkkkkkkkkkkkkk...",
    "....kkUUqUUqqUvvvvvvvvvvvvvvvvvvvkk.",
    "...kvvvwwwwwwwwwvvwwwwwwwwwwwwwwwvzk",
    "..kvwwwWWWwwwwwwwwWWWwwwwwwwwwwwkzZk",
    ".kvwwvwwwwwwvwwwwwwwwwwvwwwwwwwwkZzk",
    ".kvwwwwwwvwwwwwwwwvwwwwwwwwvwwwwkzZk",
    "kvvvwwwwwwwwwwvwwwwwwwwwwwwwwwvvkZzk",
    "kvvvvvvvwwvvvvvvvvvwvvvvvvvvvvvvkzZk",
    "kVvvVvvvvvvvVvvvvvvvvvVvvvvvvvVvvkzk",
    ".kkVVVVVVVVVVVVVVVVVVVVVVVVVVVVVkkk.",
    "...kkkkkkkkkkkkkkkkkkkkkkkkkkkkk....",
]
S["weed_a"] = [
    "..3..",
    ".32..",
    ".3...",
    "..2..",
    "..32.",
    "...3.",
    "..2..",
    ".32..",
    ".3...",
    "..2..",
    "..23.",
    "...2.",
    "..2..",
    ".22..",
    ".2...",
    "..2..",
    "..1..",
    "..1..",
]
S["weed_b"] = [
    "...4..",
    "..43..",
    ".43...",
    ".3..4.",
    "..3.3.",
    "..33..",
    "..3...",
    ".23.3.",
    ".2.32.",
    "..22..",
    "..2...",
    "..2...",
    "..1...",
]

# ---------------------------------------------------------------- sky
S["cloud_a"] = [
    "..............0000............",
    "..........000000000..00.......",
    "......0000000000000000000.....",
    "....00000000000000000000000...",
    "..0000000000000000000000000000",
    ".77777000000000000000000777777",
    "7777777777777777777777777777..",
    "..88888888888888888888888.....",
]
S["cloud_b"] = [
    "........000.......",
    "....00000000.00...",
    "..00000000000000..",
    ".0000000000000000.",
    "777777000000077777",
    ".8888888888888888.",
]
S["sun"] = [
    "..lllll..",
    ".lllllll.",
    "lllxxllll",
    "llxllllll",
    "lllllllll",
    "lllllllLl",
    "llllllLLl",
    ".lllLLLl.",
    "..lllll..",
]
S["moon"] = [
    "..zzzz...",
    ".zzzz....",
    "zzzZ.....",
    "zzzz.....",
    "zzZz.....",
    "zzzz.....",
    "zzzzZ....",
    ".zzzzz...",
    "..zzzz...",
]

# ---------------------------------------------------------------- cozy decorations (museum unlocks)
S["mug"] = [
    ".x.x.",
    "x.x..",
    "kaaak",
    "kAaakk",
    "kaaak.k",
    "kaaakk",
    ".kkk..",
]
S["lantern_post"] = [
    "..kkk..",
    ".kmmmk.",
    "kmlllmk",
    "kmlLlmk",
    "kmlllmk",
    ".kmmmk.",
    "...k...",
    "..kvk..",
    "..kwk..",
    "..kwk..",
    "..kvk..",
    "..kwk..",
    "..kwk..",
    "..kvk..",
    "..kwk..",
    "..kwk..",
    "..kvk..",
    "..kwk..",
    ".kkvkk.",
    "kvvwvvk",
]
S["plant_pot"] = [
    "..U..H...",
    ".UHU.HH..",
    "..HUHpH..",
    ".UHHUHHU.",
    "..UUHU...",
    "kkkkkkkkk",
    "kdddddddk",
    ".kdddddk.",
    ".kdDdDdk.",
    ".kddddDk.",
    "..kkkkk..",
]
S["chime"] = [
    "...k...",
    "...k...",
    ".kkmkk.",
    "..k.k..",
    ".k.k.k.",
    ".i.k.i.",
    ".i.I.i.",
    ".I.i.I.",
    "...I...",
    "...k...",
    "...z...",
]
S["cat_bed"] = [
    "..kkkkkkkkkkkk..",
    ".kaAaaaaaaaaAak.",
    "kaAzzzzzzzzzzAak",
    "kazzZzzzzzzZzzak",
    "kaaaaaaaaaaaaaak",
    ".kAaaaaaaaaaaak.",
    "..kkkkkkkkkkkk..",
]
S["flag_r"] = ["aaa", ".aa", ".a."]
S["flag_y"] = ["yyy", ".yy", ".y."]
S["flag_b"] = ["iii", ".ii", ".i."]
S["cushion"] = [
    ".kkkkkkkkkk.",
    "kbbbbbbbbbbk",
    ".kkkkkkkkkk.",
]
S["radio"] = [
    "......k...",
    ".....k....",
    "kkkkkkkkk.",
    "kmmmmmmmk.",
    "kmkxkmlmk.",
    "kmxkxmmmk.",
    "kmkxkmlmk.",
    "kkkkkkkkk.",
]

# ---------------------------------------------------------------- cat (unchanged from the last build)
S["cat_sit"] = ["......k...k..", "......kk.kk..", ".....k#####k.", ".....k####&k.", ".....k##&&&!k", "......k#&&&k.", ".....k###&k..",
    "....k#%###&k.", "...k##%###&k.", "k..k###%#&&k.", "#k.k#####&&k.", "#k.k#%###&k..", ".#kk######&k..", "..k#kkkkkkk..."]
S["cat_sit"] = [
    ".......k...k..", ".......kk.kk..", "......k#####k.", "......k####kk.", "......k##&&&!k", ".......k#&&&k.", "......k###&k..",
    ".....k#%###&k.", "....k##%###&k.", "k...k###%#&&k.", "#k..k#####&&k.", "#k.k##%###&k..", ".#kk######&k..", "..k#kkkkkkk...",
]
S["cat_alert"] = [r if i > 1 else ["......k....k..", "......kk..kk.."][i] for i, r in enumerate(S["cat_sit"])]
S["cat_walk1"] = [
    "...........k...k", "k..........kk.kk", "#k........k####k", ".#k.......k###kk", "..#kkkkkkkk#&&&!k", "..k###%###%##&k.", "..k##%###%###&k.",
    "..k#########&k..", "...k#&kkkk#&k...", "...k#k....k#k...", "...kk.....kk....",
]
S["cat_walk2"] = [
    "...........k...k", "...........kk.kk", "k.........k####k", "#k........k###kk", ".#kkkkkkkkk#&&&!k", "..k###%###%##&k.", "..k##%###%###&k.",
    "..k#########&k..", "..k#&kkkkk#&k...", "..k#k....k#k....", "...kk.....kk....",
]
S["cat_loaf"] = [
    "..........k..k..", "..........kkkk..", "....kkkkkk####k.", "..kk###%####kk#.", ".k##%###%###&!k.", "k####%#####&&k..",
    "k##########&&k..", ".kkkkkkkkkkkk...",
]
S["lily1"] = ["...kkkkkk.kkk...", ".kk@+++++k@++kk.", "k@+++++@+++++++@k", ".kk==@@@@@@@=kk.", "...kkkkkkkkkk..."]
S["lily1"] = ["...kkkkkk.kkk...", ".kk@+++++k@++kk.", "k@++++@+++++++@k", ".kk==@@@@@@@=kk.", "...kkkkkkkkkk..."]
S["lily2"] = ["......kk........", ".....kPpk.......", "....kpPpPk......", "..kkkpppkkkk....", "kk@++kkk++@+kk..", "k@+++++++++++@k.", ".kk==@@@@@@=kk..", "...kkkkkkkkk...."]
S["bait_worm"] = ["........", "..((....", ".())(...", ".(..((..", "......(.", "...((()." , "..()....", "........"]
S["bait_grub"] = ["........", "..[[[...", ".[][][..", ".][][][.", ".[][][].", "..[][]k.", "...[[k..", "........"]
S["bait_minnow"] = ["........", "........", ">..<<<..", ">><<<<x<", ">.<>><<.", "...<<...", "........", "........"]
S["bait_beetle"] = ["..k..k..", "...kk...", "..k}}k..", ".k{}}{k.", ".k{{{{k.", ".k{}}{k.", "..k{{k..", "...kk..."]
S["heart"] = [".((.((.", "((()(((", "((((()(", ".(((((.", "..(((..", "...(..."]


S["brace"] = [
    "kk....................kk..",
    "kvvk................kvvk..",
    ".kwvk..............kvwk...",
    "..kwvk............kvwk....",
    "...kwvkk........kkvwk.....",
    ".....kwvvk....kvvwk.......",
    ".......kwvvkkvvwk.........",
    ".........kwwwwk...........",
    ".......kvwkkkwvk..........",
    ".....kvwk.....kwvk........",
    "...kvwk.........kwvk......",
    ".kvwk.............kwvk....",
]
S["boat"] = [
    "..........................kk......",
    ".........................kVk......",
    "kkkkkkkkkkkkkkkkkkkkkkkkkkVkkkkk..",
    "kWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWk.",
    ".kwwwwwwwwwwvwwwwwwwwwwvwwwwwwwk..",
    ".kvvvvvvvvvvvvvvvvvvvvvvvvvvvvvk..",
    "..kwwwwwwwwwwwwvwwwwwwwwwwwwwwk...",
    "..kvvvvvvvvvvvvvvvvvvvvvvvvvvvk...",
    "...kwwwwwvwwwwwwwwwwwwvwwwwwk.....",
    "....kVVVVVVVVVVVVVVVVVVVVVVk......",
    ".....kkkkkkkkkkkkkkkkkkkkkk.......",
]
S["shell"] = [
    ".kkk.",
    "kzPzk",
    "kPzPk",
    ".kkk.",
]
S["bed_plant"] = [
    "....H.....H.",
    "...HU....HU.",
    "..HU..H..U..",
    "..U..HU.HU..",
    ".HU..U..U...",
    ".U..HU.HU..H",
    ".U..U..U..HU",
    "HU.HU.HU..U.",
    "U..U..U..HU.",
    "UU.UU.UU.UU.",
]
S["pebbles"] = [
    "..ks...kr.....ks.",
    ".kSsk.kRrk...kSsk",
    "..kk...kk.....kk.",
]


S["deep_roots"] = [
    "......vt.....tv.......",
    ".....vt.......tv......",
    "....vt...vt....tv.....",
    "...vt...vt......tv....",
    "...v...vt........t....",
    "..vt...v.........tv...",
    "..v...vt..........v...",
    ".vt...v...........tv..",
    ".v....v............v..",
    "vt....t............t..",
    "v.....t.............t.",
    "t......t............t.",
    "t......t.............t",
    ".......t..............",
]

# ---------------------------------------------------------------- world layout (portrait: view 216x384, world 432 wide)
WW, WH, SURF, GRASS_Y = 432, 384, 168, 158
DECK_Y, DECK_X0, DECK_X1 = 150, 26, 108
BANK_EDGE = [(46, SURF), (48, 190), (52, 214), (58, 238), (66, 262), (80, 288), (98, 310), (122, 320)]   # x of the earth wall by depth
BED = [(122, 322), (150, 330), (200, 327), (250, 334), (300, 329), (350, 322), (390, 310), (432, 298)]
LAYOUT = {
    "tree": {"x": 12, "trunkTop": 66,
             # hand-placed outline of the crown, filled behind the leaf clusters so there are no gaps
             "crown": [[-14, 40], [-8, 16], [8, 4], [30, 0], [52, 8], [70, 24], [80, 44], [74, 64], [56, 74], [30, 78], [6, 74], [-12, 64]],
             "branches": [["branch_r", 22, 56], ["branch_l", -2, 64]],
             # leaf clusters, back to front: [sprite, x, y, layer] (layer 0 = back/darker)
             "leaves": [["leaf_c", -12, 30, 0], ["leaf_c", 20, 14, 0], ["leaf_c", 48, 24, 0], ["leaf_a", -6, 12, 0], ["leaf_a", 36, 6, 0],
                        ["leaf_b", 66, 40, 0], ["leaf_c", -14, 54, 0], ["leaf_c", 54, 52, 0], ["leaf_a", 8, 0, 0],
                        ["leaf_c", 2, 22, 1], ["leaf_c", 30, 26, 1], ["leaf_a", 52, 38, 1], ["leaf_b", -10, 44, 1], ["leaf_c", 16, 46, 1],
                        ["leaf_a", 40, 52, 1], ["leaf_b", 64, 56, 1], ["leaf_a", 22, 4, 1],
                        ["leaf_a", 10, 34, 2], ["leaf_c", 24, 38, 2], ["leaf_b", 44, 30, 2], ["leaf_a", -4, 62, 2], ["leaf_b", 30, 60, 2],
                        ["leaf_a", 48, 62, 2], ["leaf_b", 14, 16, 2], ["leaf_b", 38, 12, 2]]},
    "posts": [34, 66, 98],
    "bushes": [[30, 151]],
    "flowers": [[0, 154]],
    "cattails": [[40, 150], [102, 152]],
    "rocks": [["rock_b", 140, -6], ["rock_c", 196, -4], ["rock_a", 300, -5], ["rock_c", 352, -4], ["rock_b", 404, -6]],
    "log": [380, -9],
    "boat": [214, -8],
    "shells": [[176, -3], [276, -2], [336, -3]],
    "bedPlants": [[154, -9], [262, -9], [322, -9], [418, -9]],
    "pebbles": [[188, -2], [258, -2], [366, -2]],
    "braces": [[38, 156], [70, 156]],
    "bankBits": [["deep_roots", 6, 166], ["rock_a", 4, 214], ["rock_c", 30, 236], ["pebbles", 8, 262], ["rock_b", 2, 300], ["rock_c", 40, 296],
                 ["pebbles", 26, 334], ["rock_a", 56, 352], ["rock_c", 12, 364], ["shell", 74, 372]],
    "weeds": [[128, "weed_a"], [160, "weed_b"], [182, "weed_a"], [214, "weed_b"], [250, "weed_a"], [278, "weed_b"], [300, "weed_a"],
              [334, "weed_b"], [356, "weed_a"], [372, "weed_b"], [404, "weed_a"], [420, "weed_b"]],
    "lily": [[150, "lily1"], [236, "lily2"], [318, "lily1"], [392, "lily2"]],
    "angler": [74, DECK_Y - 21],
    "mug": [64, DECK_Y - 7],
    "decor": {"lantern": ["lantern_post", 26, DECK_Y - 20], "plant": ["plant_pot", 38, DECK_Y - 11], "chime": ["chime", 52, 72],
              "catbed": ["cat_bed", 48, DECK_Y - 7], "bunting": [[20, 96], [28, 131]], "cushion": ["cushion", 78, DECK_Y - 3], "radio": ["radio", 0, GRASS_Y - 8]},
}
# hand-picked colours for the sky through the day: [hour, top, middle, horizon]
SKY = [[0, "#0b1430", "#16234a", "#24345e"], [5, "#1a2350", "#3a3f72", "#6a5a86"], [6.5, "#5d7fc0", "#e8a8a0", "#ffcf9a"],
       [8, "#6fc3f0", "#9ad6f5", "#cfeefa"], [16.5, "#6fc3f0", "#9ad6f5", "#cfeefa"], [18.5, "#4a5fa8", "#d78aa0", "#ffb070"],
       [20, "#1e2652", "#3c3a6e", "#6a4f7e"], [21.5, "#0b1430", "#16234a", "#24345e"], [24, "#0b1430", "#16234a", "#24345e"]]
WATER = ["#57bdf0", "#41a6e6", "#3190d6", "#2778c2", "#2062aa", "#1a4f92", "#153f7a"]


def build():
    images = {}
    for name, rows in S.items():
        w = max(len(r) for r in rows)
        im = Image.new("RGBA", (w, len(rows)), (0, 0, 0, 0)); q = im.load()
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch != "." and ch != " ":
                    h = PAL[ch]; q[x, y] = (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255)
        images[name] = im
    atlas_w, x, y, rowh, rects = 256, 0, 0, 0, {}
    for name, im in sorted(images.items(), key=lambda kv: -kv[1].height):
        if x + im.width > atlas_w: x = 0; y += rowh + 1; rowh = 0
        rects[name] = [x, y, im.width, im.height]; x += im.width + 1; rowh = max(rowh, im.height)
    atlas = Image.new("RGBA", (atlas_w, y + rowh + 1), (0, 0, 0, 0))
    for name, im in images.items(): atlas.paste(im, tuple(rects[name][:2]))
    atlas.save(os.path.join(ROOT, "scene.png"))
    seasons = {s: {PAL[k]: v for k, v in m.items()} for s, m in SEASONS.items()}
    data = {"world": [WW, WH], "surface": SURF, "grassY": GRASS_Y, "deck": [DECK_X0, DECK_X1, DECK_Y], "bankEdge": BANK_EDGE, "bed": BED,
            "layout": LAYOUT, "sky": SKY, "water": WATER, "seasons": seasons, "sprites": rects,
            "leafColors": [PAL[c] for c in "123456"], "dark": {PAL["2"]: PAL["1"], PAL["3"]: PAL["2"], PAL["4"]: PAL["3"], PAL["5"]: PAL["4"], PAL["6"]: PAL["4"]}}
    json.dump(data, open(os.path.join(ROOT, "scene.json"), "w"), separators=(",", ":"))
    print("atlas", atlas.size, len(rects), "sprites")


if __name__ == "__main__":
    build()
