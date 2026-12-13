"""
pixel_art.py — the hand-drawn scene sprites.

Every sprite is drawn pixel by pixel as a text map (one character = one pixel,
'.' = transparent). Big pieces (tree crown, dock, bank) are built by the game
from these pieces at the hand-picked positions in LAYOUT.

    python3 tools/pixel_art.py      (writes art/scene.png + art/scene.json)
    python3 tools/pack_art.py       (only needed to open index.html straight from disk)
"""
import json, os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "art")

PAL = {
    "k": "#2a1d17", "K": "#16110e",
    "W": "#c48a52", "w": "#a06c3c", "v": "#7a4e2a", "V": "#55341c",                       # wood
    "1": "#2c5a2e", "2": "#3e7a37", "3": "#579b3f", "4": "#7bbd4c", "5": "#a6d968", "6": "#c8ec86",   # leaves
    "t": "#6e4a2e", "T": "#8d623a", "u": "#4a3020",                                       # bark
    "g": "#4f9a36", "G": "#6fbd46", "h": "#9ad866", "q": "#3a7a2b",                       # grass
    "e": "#8a5a34", "E": "#a5713f", "f": "#6c4426", "F": "#4e301b",                       # earth
    "s": "#8f949a", "S": "#b8bdc2", "r": "#6b7076", "R": "#4b5056",                       # stone
    "n": "#f2bf92", "N": "#cf8f62", "c": "#e08a4a", "C": "#b3622f", "a": "#c8453f", "A": "#e8685c",
    "y": "#ecca6e", "Y": "#c19a45", "b": "#7a4a8a", "j": "#4f6f9f", "J": "#34507a", "o": "#5a3a22", "O": "#3e2716",
    "U": "#3e7a37", "H": "#7bbd4c",                                                       # evergreen (not seasonal)
    "x": "#ffffff", "z": "#f4e9d0", "Z": "#d8c8a6", "l": "#ffe08a", "L": "#ffb347", "m": "#3d3a3e", "M": "#67626e",
    "d": "#c56d3f", "D": "#94492a", "p": "#f48fb1", "P": "#ffd1e0", "i": "#7fb4e0", "I": "#4f86b8", "B": "#7a4a22",
    "#": "#e8923f", "%": "#b8632a", "&": "#f8d29a", "!": "#e58a9a",                       # cat
    "@": "#4caf50", "=": "#2e7d32", "+": "#7ed957",                                       # lily
    "0": "#ffffff", "7": "#e3f0f8", "8": "#c6dbea", "9": "#a9c3d6",                       # clouds
    "(": "#e86f9a", ")": "#b0446d", "[": "#d8ff8a", "]": "#9be04a", "<": "#c8ccd6", ">": "#8a93a6", "{": "#3a3340", "}": "#6b5f78",
    "~": "#7af0e0", "^": "#2b5f6a", "$": "#e8c45a", "?": "#5a5f68", "/": "#8a9098",
}
SEASONS = {
    "spring": {"1": "#2f6232", "2": "#468a3d", "3": "#67ad48", "4": "#8fcf5c", "5": "#b8e57c", "6": "#f6a9c8", "g": "#58a63c", "G": "#7cc94f", "h": "#b0e27a"},
    "summer": {},
    "autumn": {"1": "#6e3418", "2": "#9a4a1c", "3": "#c86a26", "4": "#e59a3c", "5": "#f4c25a", "6": "#f9dc8a", "g": "#8a8a3a", "G": "#a9a24a", "h": "#cfc46a", "q": "#6a6a2a"},
    "winter": {"1": None, "2": None, "3": None, "4": None, "5": None, "6": None, "g": "#dfe9f2", "G": "#f2f7fb", "h": "#ffffff", "q": "#b9c9d8"},
}
S = {}
S["angler"] = [
    "........kkkkkkk.........", ".......kyyyyyyyk........", "......kyyyyyyyyyk.......", "......kyYyyyyyyyk.......",
    "....kkbbbbbbbbbbbkk.....", "...kyyyyyyyyyyyyyyyk....", "....kkkkkkkkkkkkkkk.....", "......kuunnnnnnk........",
    "......kunnnnnknk........", "......kunnnnnnnNk.......", ".......knnnnnnnk........", "........kNnnnNk.........",
    "......kkaaaaaaakk.......", ".....kaAaaaaaaaack......", "....kcckaAcccccccckk....", "....kccCkaccccccccnnk...",
    "....kccCcakccckkkknnk...", "....kcCCcckccck..kkk....", "....kcCcccccccck........", "....kCCccccccCck........",
    "....kjjjjjjjjjjjjjjk....", "....kJJjjjjjjjjjjjjk....", ".....kkkkkkkkkkjjjJk....", "...............kjjJk....",
    "...............kjjJk....", "...............kjjJk....", "..............kOooook...", "..............kooooook..", "...............kkkkkk...",
]
S["bark"] = ["kuvtTTtvtk", "kvtTTtvvtk", "kvtTtvutvk", "kvvTtvutvk", "kvtTTvvtvk", "kvtTttvttk", "kuvTtvtvvk", "kvtTtvvtuk"]
S["roots"] = ["......kvtTTtvvtk......", ".....kvvtTttvvtvk.....", "....kvvttTtvvttvvk....", "...kvvtvtTtvvtvtvvk...",
              "..kvvtvvvtTtvvvtvvvk..", ".kvvvkkvvttvvvkkkvvvk.", "kvvkk.kvvtvvvk...kkvk.", "kkk...kkkkkkkk.....kk."]
S["branch_r"] = ["..............kk", "...........kkkTk", ".........kkTTtk.", ".......kkTtttk..", ".....kkTttkk....", "...kkTttk.......", ".kkTtvk.........", "kTtvk...........", "kvk............."]
S["branch_l"] = [r[::-1] for r in S["branch_r"]]
S["leaf_a"] = ["....11111.......", "..113333311.....", ".13344444331....", ".134456544431...", "1334455554443111", "1333445544433331",
               "1233344443334431", "1223333333334431", ".122233333333321", "..1122222333221.", "...11112222211..", "......11111....."]
S["leaf_b"] = ["...1111.....", ".1133331....", "1334443311..", "1344564431..", "13445544331.", "12344443331.", "122333333221", ".1222333221.", "..11122211..", "....1111...."]
S["leaf_c"] = ["......111111........", "....1133333311......", "...133444444331.....", "..13444556544431111.", ".1344455555444333331", ".1334445554443344431",
               "12333444444333445431", "12233333333333344431", "12222333333332333321", ".1122222333322222221", "..11112222222211111.", "....111111111111...."]
S["deck"] = ["WWWWWWWk", "wwwwwWwk", "wwvwwwwk", "wwwwvwwk", "vvvvvvvk", "kkkkkkkk"]
S["deck_end"] = ["kWWk", "kwWk", "kwwk", "kwvk", "kvvk", "kkkk"]
S["post"] = ["kvwWvk", "kvwWvk", "kvwwvk", "kVvwvk", "kvwWvk", "kvwwVk"]
S["post_top"] = [".kkkk.", "kwWWwk", "kvwWvk", "kBBBBk", "kBzzBk", "kBBBBk", "kvwWvk"]
S["grass_top"] = ["....h......h.h..", ".h.hGh..h.hGhGh.", "hGhGGGhhGhGGGGGh", "GGGGGGGGGGGGGGGG", "GgGGgGGGgGGGgGGg", "gggggggggggggggg", "qgqgqqgqgqgqqgqg", "eqeeqeeeqeeqeeqe"]
S["earth"] = [
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", "eeeeeEEeeeeeeeeeeeeeeeeeeeeeeeee", "eeeeeeeeeeeeeeeeeeeeefeeeeeeeeee", "eeeeeeeeeeeeeeeeeeeeeeeeeeeeEEee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", "eeeeeeeeeeeeeEeeeeeeeeeeeeeeeeee", "eeefeeeeeeeeeeEEeeeeeeeeeeeeeeee", "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", "eeeeeeeeeeeeeeeeeeeeeesSseeeeeee", "eeEEeeeeeeeeeeeeeeeeesSsrreeeeee", "eeeeeeeeeeeeeeeeeeeeeerrRReeeeee",
    "eeeeeeeeeeeefeeeeeeeeeeeeeeeeeee", "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeEe", "eeeeeeeEEeeeeeeeeeeeeeeeeeeeeeee",
    "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", "eeeeeeeeeeeeeeeeeeeefeeeeeeeeeee", "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", "eeeeeeeeeeeeeEEeeeeeeeeeeeeeeeee",
    "eeeeefeeeeeeeeeeeeeeeeeeeeeeeeee", "eeeeeeeeeeeeeeeeeeeeeeeeeEEeeeee", "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee", "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
]
S["flowers"] = ["..p.....P....x..", ".pPp...PxP..xlx.", "..p.....P....x..", "..G..h..G..h.G.."]
S["cattails"] = ["..B.....B.......", ".kBk...kBk...B..", ".kBk...kBk..kBk.", ".kBk...kBk..kBk.", "..G.....G...kBk.", "..G..G..G....G..", "..G.G...G..G.G..", "..GG....G.G..G..",
                 ".gG.....GG...G..", ".gG....gG....GG.", "gGg....gG...gG..", "gG.....gG...gG..", "gG.g...gG..g.G..", "gG.g..gGg..g.Gg.", "gGgg..gG...ggGg.", "gGg...gGg..gGGg."]
S["bush"] = ["....2222....222...", "..22333322.23332..", ".2334443332344432.", "233445543334455432", "233344443333444332", "122333333333333221", ".1122222222222211."]
S["sand"] = ["zzZzzzzZzzzzzZzz", "ZzZZzZzZZzZzZZzZ", "EeEEeEEeEEeEEeEE", "eeeeeEeeeeeEeeee"]
S["rock_a"] = ["...kkkk...", ".kkSSssk..", "kSSsssrrk.", "kSssrrrRRk", "krrrrRRRRk", ".kkkkkkkk."]
S["rock_b"] = ["....kkkkkk....", "..kkSSSsssk...", ".kSSsssssrrk..", "kSSssssrrrrRk.", "kSsssrrrrRRRRk", "krrrrrrRRRRRRk", ".kkkkkkkkkkkk."]
S["rock_c"] = ["..kkk..", ".kSssk.", "kSsrrRk", "krrRRRk", ".kkkkk."]
S["log"] = [
    "......kkkkkkkkkkkkkkkkkkkkkkkkkkk...", "....kkUUqUUqqUvvvvvvvvvvvvvvvvvvvkk.", "...kvvvwwwwwwwwwvvwwwwwwwwwwwwwwwvzk", "..kvwwwWWWwwwwwwwwWWWwwwwwwwwwwwkzZk",
    ".kvwwvwwwwwwvwwwwwwwwwwvwwwwwwwwkZzk", ".kvwwwwwwvwwwwwwwwvwwwwwwwwvwwwwkzZk", "kvvvwwwwwwwwwwvwwwwwwwwwwwwwwwvvkZzk", "kvvvvvvvwwvvvvvvvvvwvvvvvvvvvvvvkzZk",
    "kVvvVvvvvvvvVvvvvvvvvvVvvvvvvvVvvkzk", ".kkVVVVVVVVVVVVVVVVVVVVVVVVVVVVVkkk.", "...kkkkkkkkkkkkkkkkkkkkkkkkkkkkk....",
]
S["weed_a"] = ["..3..", ".32..", ".3...", "..2..", "..32.", "...3.", "..2..", ".32..", ".3...", "..2..", "..23.", "...2.", "..2..", ".22..", ".2...", "..2..", "..1..", "..1.."]
S["weed_b"] = ["...4..", "..43..", ".43...", ".3..4.", "..3.3.", "..33..", "..3...", ".23.3.", ".2.32.", "..22..", "..2...", "..2...", "..1..."]
S["cloud_a"] = ["..............0000............", "..........000000000..00.......", "......0000000000000000000.....", "....00000000000000000000000...",
                "..0000000000000000000000000000", ".77777000000000000000000777777", "7777777777777777777777777777..", "..88888888888888888888888....."]
S["cloud_b"] = ["........000.......", "....00000000.00...", "..00000000000000..", ".0000000000000000.", "777777000000077777", ".8888888888888888."]
S["sun"] = ["..lllll..", ".lllllll.", "lllxxllll", "llxllllll", "lllllllll", "lllllllLl", "llllllLLl", ".lllLLLl.", "..lllll.."]
S["moon"] = ["..zzzz...", ".zzzz....", "zzzZ.....", "zzzz.....", "zzZz.....", "zzzz.....", "zzzzZ....", ".zzzzz...", "..zzzz..."]
S["mug"] = [".x.x.", "x.x..", "kaaak", "kAaakk", "kaaak.k", "kaaakk", ".kkk.."]
S["lantern_post"] = ["..kkk..", ".kmmmk.", "kmlllmk", "kmlLlmk", "kmlllmk", ".kmmmk.", "...k...", "..kvk..", "..kwk..", "..kwk..", "..kvk..", "..kwk..", "..kwk..", "..kvk..",
                     "..kwk..", "..kwk..", "..kvk..", "..kwk..", ".kkvkk.", "kvvwvvk"]
S["plant_pot"] = ["..U..H...", ".UHU.HH..", "..HUHpH..", ".UHHUHHU.", "..UUHU...", "kkkkkkkkk", "kdddddddk", ".kdddddk.", ".kdDdDdk.", ".kddddDk.", "..kkkkk.."]
S["chime"] = ["...k...", "...k...", ".kkmkk.", "..k.k..", ".k.k.k.", ".i.k.i.", ".i.I.i.", ".I.i.I.", "...I...", "...k...", "...z..."]
S["cat_bed"] = ["..kkkkkkkkkkkk..", ".kaAaaaaaaaaAak.", "kaAzzzzzzzzzzAak", "kazzZzzzzzzZzzak", "kaaaaaaaaaaaaaak", ".kAaaaaaaaaaaak.", "..kkkkkkkkkkkk.."]
S["flag_r"] = ["aaa", ".aa", ".a."]; S["flag_y"] = ["yyy", ".yy", ".y."]; S["flag_b"] = ["iii", ".ii", ".i."]
S["cushion"] = [".kkkkkkkkkk.", "kbbbbbbbbbbk", ".kkkkkkkkkk."]
S["radio"] = ["......k...", ".....k....", "kkkkkkkkk.", "kmmmmmmmk.", "kmkxkmlmk.", "kmxkxmmmk.", "kmkxkmlmk.", "kkkkkkkkk."]
S["cat_sit"] = [".......k...k..", ".......kk.kk..", "......k#####k.", "......k####kk.", "......k##&&&!k", ".......k#&&&k.", "......k###&k..",
                ".....k#%###&k.", "....k##%###&k.", "k...k###%#&&k.", "#k..k#####&&k.", "#k.k##%###&k..", ".#kk######&k..", "..k#kkkkkkk..."]
S["cat_alert"] = ["......k....k..", "......kk..kk.."] + S["cat_sit"][2:]
S["cat_walk1"] = ["...........k...k", "k..........kk.kk", "#k........k####k", ".#k.......k###kk", "..#kkkkkkkk#&&&!k", "..k###%###%##&k.", "..k##%###%###&k.",
                  "..k#########&k..", "...k#&kkkk#&k...", "...k#k....k#k...", "...kk.....kk...."]
S["cat_walk2"] = ["...........k...k", "...........kk.kk", "k.........k####k", "#k........k###kk", ".#kkkkkkkkk#&&&!k", "..k###%###%##&k.", "..k##%###%###&k.",
                  "..k#########&k..", "..k#&kkkkk#&k...", "..k#k....k#k....", "...kk.....kk...."]
S["cat_loaf"] = ["..........k..k..", "..........kkkk..", "....kkkkkk####k.", "..kk###%####kk#.", ".k##%###%###&!k.", "k####%#####&&k..", "k##########&&k..", ".kkkkkkkkkkkk..."]
S["lily1"] = ["...kkkkkk.kkk...", ".kk@+++++k@++kk.", "k@++++@+++++++@k", ".kk==@@@@@@@=kk.", "...kkkkkkkkkk..."]
S["lily2"] = ["......kk........", ".....kPpk.......", "....kpPpPk......", "..kkkpppkkkk....", "kk@++kkk++@+kk..", "k@+++++++++++@k.", ".kk==@@@@@@=kk..", "...kkkkkkkkk...."]
S["bait_worm"] = ["........", "..((....", ".())(...", ".(..((..", "......(.", "...((().", "..()....", "........"]
S["bait_grub"] = ["........", "..[[[...", ".[][][..", ".][][][.", ".[][][].", "..[][]k.", "...[[k..", "........"]
S["bait_minnow"] = ["........", "........", ">..<<<..", ">><<<<x<", ">.<>><<.", "...<<...", "........", "........"]
S["bait_beetle"] = ["..k..k..", "...kk...", "..k}}k..", ".k{}}{k.", ".k{{{{k.", ".k{}}{k.", "..k{{k..", "...kk..."]
S["heart"] = [".((.((.", "((()(((", "((((()(", ".(((((.", "..(((..", "...(..."]
S["brace"] = ["kk....................kk..", "kvvk................kvvk..", ".kwvk..............kvwk...", "..kwvk............kvwk....", "...kwvkk........kkvwk.....",
              ".....kwvvk....kvvwk.......", ".......kwvvkkvvwk.........", ".........kwwwwk...........", ".......kvwkkkwvk..........", ".....kvwk.....kwvk........",
              "...kvwk.........kwvk......", ".kvwk.............kwvk...."]
S["boat"] = ["..........................kk......", ".........................kVk......", "kkkkkkkkkkkkkkkkkkkkkkkkkkVkkkkk..", "kWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWk.",
             ".kwwwwwwwwwwvwwwwwwwwwwvwwwwwwwk..", ".kvvvvvvvvvvvvvvvvvvvvvvvvvvvvvk..", "..kwwwwwwwwwwwwvwwwwwwwwwwwwwwk...", "..kvvvvvvvvvvvvvvvvvvvvvvvvvvvk...",
             "...kwwwwwvwwwwwwwwwwwwvwwwwwk.....", "....kVVVVVVVVVVVVVVVVVVVVVVk......", ".....kkkkkkkkkkkkkkkkkkkkkk......."]
S["shell"] = [".kkk.", "kzPzk", "kPzPk", ".kkk."]
S["bed_plant"] = ["....H.....H.", "...HU....HU.", "..HU..H..U..", "..U..HU.HU..", ".HU..U..U...", ".U..HU.HU..H", ".U..U..U..HU", "HU.HU.HU..U.", "U..U..U..HU.", "UU.UU.UU.UU."]
S["pebbles"] = ["..ks...kr.....ks.", ".kSsk.kRrk...kSsk", "..kk...kk.....kk."]
S["deep_roots"] = ["......vt.....tv.......", ".....vt.......tv......", "....vt...vt....tv.....", "...vt...vt......tv....", "...v...vt........t....", "..vt...v.........tv...",
                   "..v...vt..........v...", ".vt...v...........tv..", ".v....v............v..", "vt....t............t..", "v.....t.............t.", "t......t............t.", "t......t.............t", ".......t.............."]
S["anchor"] = ["....kkk....", "...k/./k...", "....kkk....", ".....?.....", "..kk???kk..", ".....?.....", ".....?.....", ".....?.....", "k....?....k", "?k...?...k?", ".??..?..??.", "..???????..", "....???...."]
S["chest"] = ["..kkkkkkkkkkkk..", ".kvwwwwwwwwwwvk.", "kvwWWWWWWWWWWwvk", "kkkkkkk$$kkkkkkk", "kwwwwwk$$kwwwwwk", "kwvwwwwkkwwwwvwk", "kwwwwwwwwwwwwwwk", "kvwwwwvwwwwvwwwk", "kkkkkkkkkkkkkkkk"]
S["glow_plant"] = ["..~....~", ".^~...^~", ".^....^.", "~^..~.^.", "^^..^^^.", ".^...^..", ".^^.^^..", "..^^^...", "...^....", "...^...."]


# ---------------------------------------------------------------- things you can tap
S["bottle"] = ["...kk...", "...kZk..", "...kzk..", "..kiiik.", ".kiIxiik", ".kiIziik", ".kiIziik", ".kiIziik", ".kiiiiik", "..kkkkk."]
S["dragonfly1"] = ["..i...i..", ".iIi.iIi.", "kkkkkkkkI", ".iIi.iIi.", "..i...i.."]
S["dragonfly2"] = [".........", "iIiI.iIiI", "kkkkkkkkI", "iIiI.iIiI", "........."]
S["sparkle"] = ["..x..", "..l..", "xlxlx", "..l..", "..x.."]
S["paw"] = [".k.k.", "k.k.k", ".kkk.", "kkkkk", ".kkk."]
S["bones"] = ["..kk.k.k.k.k.k......", ".kzzkzkzkzkzkzkkk...", "kzkzzzzzzzzzzzzzzkk.", ".kzzkzkzkzkzkzkzkzZk", "..kk.k.k.k.k.k..kkk."]
# ---------------------------------------------------------------- museum pieces
S["m_window"] = [
    ".......kkkkkkkkkk.......", ".....kkvvvvvvvvvvkk.....", "....kvvkkkkkkkkkkvvk....", "...kvkk0000k07777kkvk...", "..kvk000000k0777777kvk..",
    "..kvk000000k0077777kvk..", ".kvk0000000k00007777kvk.", ".kvk0077000k00000000kvk.", ".kvkkkkkkkkkkkkkkkkkkvk.", ".kvk7777700k00000000kvk.",
    ".kvk7777000k00000000kvk.", ".kvk0000000k00000700kvk.", ".kvk0000000k00007770kvk.", ".kvk0000000k00007770kvk.", ".kvkkkkkkkkkkkkkkkkkkvk.",
    ".kvk0000000k00000000kvk.", ".kvk0000000k00000000kvk.", ".kvk0000000k00000000kvk.", ".kvk0000000k00000000kvk.", "kkWWWWWWWWWWWWWWWWWWWWkk",
    "kvvvvvvvvvvvvvvvvvvvvvvk", ".kkkkkkkkkkkkkkkkkkkkkk.",
]
S["m_lamp"] = ["....k....", "....k....", "....k....", "...kmk...", "..kUUUk..", ".kUHHHUk.", "kUUUUUUUk", "kkkkkkkkk", "..klllk..", "...klk...", "....k...."]
S["m_fern"] = ["...H...U...H...", "..HU..HU..UH...", ".HU..HUUH..UH..", "HU..HU..UH..UH.", "U..HU.HH.UH..UH", "..HU.HUUH.UH...", ".HU.HU..UH.UH..", "....HUHHUH.....",
               "...kkkkkkkkk...", "..kdddddddddk..", "...kdDdddDdk...", "...kddDdDddk...", "....kdddddk....", "....kkkkkkk...."]
S["m_bench"] = ["kkkkkkkkkkkkkkkkkkkkkkkkkkkk", "kWWWWWWWWWWWWWWWWWWWWWWWWWWk", "kwwwwwwwwwwwwwwwwwwwwwwwwwwk", "kvvvvvvvvvvvvvvvvvvvvvvvvvvk", "kkkkkkkkkkkkkkkkkkkkkkkkkkkk",
               ".kvk..................kvk..", ".kvk..................kvk..", ".kvk..................kvk..", ".kkk..................kkk.."]
S["m_pic"] = ["kkkkkkkkkkkkkkkk", "kYyyyyyyyyyyyyYk", "kyiiiiiiiiiiiiyk", "kyiiiiIIIIiiiiyk", "kyiiIIIIIIIi.iyk", "kyi.IIIIIIIIIiyk", "kyiiIIIIIIIi.iyk", "kyiiiiIIIIiiiiyk",
             "kyiiiiiiiiiiiiyk", "kyGGgGGgGGgGGgyk", "kYyyyyyyyyyyyyYk", "kkkkkkkkkkkkkkkk"]
S["m_pic2"] = ["kkkkkkkkkkkkkkkk", "kYyyyyyyyyyyyyYk", "ky00000000000lyk", "ky000000000lllyk", "ky0000000000llyk", "ky00000000000.yk", "kyGGG00000GGGGyk", "kyGgGGG0GGGgGGyk",
              "kyiiiiiiiiiiiiyk", "kyIiIiiIiiIiIiyk", "kYyyyyyyyyyyyyYk", "kkkkkkkkkkkkkkkk"]
S["t_castle"] = ["k.k.k...k.k.k", "kkkkk...kkkkk", "ksssk...ksssk", "kssskkkkksssk", "ksSsssSssssSk", "ksssskkksssk.", "kssskRRRksssk", "ksssk.R.ksssk", "kkkkkkkkkkkkk"]
S["t_rock"] = ["...kkkk...", ".kkSsssk..", "kSssssrrk.", "kssrrrrRRk", "kkkkkkkkkk"]
S["t_shipwreck"] = ["......k.........", "......kk........", "......kzk.......", "......kzzk......", "......kkkkk.....", "kkkkkkkkkkkkkkkk", "kWWWWWWWWWWWWWWk", ".kwwwvwwwwvwwwk.", "..kvvvvvvvvvvk..", "...kkkkkkkkkk..."]

# ---------------------------------------------------------------- world layout
# portrait view 216 x 384; the world is 640 wide and 640 deep. The lake runs off to the horizon.
WW, WH, SURF, GRASS_Y = 1120, 960, 168, 158
DECK_Y, DECK_X0, DECK_X1 = 150, 26, 108
BANK_EDGE = [(46, SURF), (48, 190), (52, 214), (58, 238), (66, 262), (80, 288), (98, 310), (122, 320)]
BED = [(122, 322), (160, 328), (210, 338), (270, 356), (340, 384), (410, 420), (480, 462), (550, 506), (620, 552), (700, 604), (780, 660), (860, 716), (940, 770), (1000, 806), (1060, 836), (1120, 858)]
LAYOUT = {
    "tree": {"x": 12, "trunkTop": 66,
             "crown": [[-14, 40], [-8, 16], [8, 4], [30, 0], [52, 8], [70, 24], [80, 44], [74, 64], [56, 74], [30, 78], [6, 74], [-12, 64]],
             "branches": [["branch_r", 22, 56], ["branch_l", -2, 64]],
             "leaves": [["leaf_c", -12, 30, 0], ["leaf_c", 20, 14, 0], ["leaf_c", 48, 24, 0], ["leaf_a", -6, 12, 0], ["leaf_a", 36, 6, 0],
                        ["leaf_b", 66, 40, 0], ["leaf_c", -14, 54, 0], ["leaf_c", 54, 52, 0], ["leaf_a", 8, 0, 0],
                        ["leaf_c", 2, 22, 1], ["leaf_c", 30, 26, 1], ["leaf_a", 52, 38, 1], ["leaf_b", -10, 44, 1], ["leaf_c", 16, 46, 1],
                        ["leaf_a", 40, 52, 1], ["leaf_b", 64, 56, 1], ["leaf_a", 22, 4, 1],
                        ["leaf_a", 10, 34, 2], ["leaf_c", 24, 38, 2], ["leaf_b", 44, 30, 2], ["leaf_a", -4, 62, 2], ["leaf_b", 30, 60, 2],
                        ["leaf_a", 48, 62, 2], ["leaf_b", 14, 16, 2], ["leaf_b", 38, 12, 2]]},
    "posts": [34, 66, 98],
    "braces": [[38, 156], [70, 156]],
    "bushes": [[30, 151]],
    "flowers": [[0, 154]],
    "cattails": [[40, 150], [102, 152]],
    "bankBits": [["deep_roots", 6, 166], ["rock_a", 4, 214], ["rock_c", 30, 236], ["pebbles", 8, 262], ["rock_b", 2, 300], ["rock_c", 40, 296],
                 ["pebbles", 26, 334], ["rock_a", 56, 352], ["rock_c", 12, 364], ["shell", 74, 372]],
    "rocks": [["rock_b", 140, -6], ["rock_c", 196, -4], ["rock_a", 300, -5], ["rock_c", 352, -4], ["rock_b", 446, -6], ["rock_a", 520, -5], ["rock_b", 600, -6],
              ["rock_c", 650, -4], ["rock_b", 724, -6], ["rock_a", 812, -5], ["rock_b", 884, -6], ["rock_c", 944, -4], ["rock_a", 978, -5], ["rock_b", 1046, -6], ["rock_c", 1090, -4]],
    "log": [250, -9], "boat": [380, -8], "anchor": [488, -11], "chest": [588, -8], "bones": [[700, -4], [905, -4], [1058, -4]],
    "glow": [[470, -9], [540, -9], [612, -9], [628, -9], [664, -9], [742, -9], [790, -9], [836, -9], [876, -9], [930, -9], [962, -9], [990, -9], [1030, -9], [1072, -9], [1100, -9]],
    "shells": [[176, -3], [226, -2], [336, -3], [430, -3]],
    "bedPlants": [[154, -9], [286, -9], [322, -9], [400, -9], [560, -9]],
    "pebbles": [[188, -2], [270, -2], [366, -2], [500, -2]],
    "weeds": [[128, "weed_a"], [160, "weed_b"], [182, "weed_a"], [214, "weed_b"], [240, "weed_a"], [278, "weed_b"], [300, "weed_a"], [334, "weed_b"],
              [356, "weed_a"], [372, "weed_b"], [404, "weed_a"], [420, "weed_b"], [452, "weed_a"], [478, "weed_b"], [510, "weed_a"], [532, "weed_b"], [566, "weed_a"], [598, "weed_b"], [622, "weed_a"], [654, "weed_b"], [688, "weed_a"], [732, "weed_b"], [768, "weed_a"], [818, "weed_b"], [852, "weed_a"], [896, "weed_b"], [922, "weed_a"], [968, "weed_b"]],
    "lily": [[150, "lily1"], [236, "lily2"], [318, "lily1"], [392, "lily2"], [470, "lily1"], [610, "lily2"], [760, "lily1"]],
    "angler": [74, DECK_Y - 21], "mug": [64, DECK_Y - 7],
    "decor": {"lantern": ["lantern_post", 26, DECK_Y - 20], "plant": ["plant_pot", 38, DECK_Y - 11], "chime": ["chime", 52, 72],
              "catbed": ["cat_bed", 48, DECK_Y - 7], "bunting": [[20, 96], [28, 131]], "cushion": ["cushion", 78, DECK_Y - 3], "radio": ["radio", 0, GRASS_Y - 8]},
}
SKY = [[0, "#0b1430", "#16234a", "#24345e"], [5, "#1a2350", "#3a3f72", "#6a5a86"], [6.5, "#5d7fc0", "#e8a8a0", "#ffcf9a"], [8, "#6fc3f0", "#9ad6f5", "#cfeefa"],
       [16.5, "#6fc3f0", "#9ad6f5", "#cfeefa"], [18.5, "#4a5fa8", "#d78aa0", "#ffb070"], [20, "#1e2652", "#3c3a6e", "#6a4f7e"], [21.5, "#0b1430", "#16234a", "#24345e"], [24, "#0b1430", "#16234a", "#24345e"]]
WATER = ["#57bdf0", "#41a6e6", "#3190d6", "#2778c2", "#2062aa", "#1a4f92", "#153f7a", "#113366", "#0e2a55", "#0b2247", "#091b3a"]


def build():
    images = {}
    for name, rows in S.items():
        w = max(len(r) for r in rows); im = Image.new("RGBA", (w, len(rows)), (0, 0, 0, 0)); q = im.load()
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch not in ". ":
                    h = PAL[ch]; q[x, y] = (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255)
        images[name] = im
    atlas_w, x, y, rowh, rects = 256, 0, 0, 0, {}
    for name, im in sorted(images.items(), key=lambda kv: -kv[1].height):
        if x + im.width > atlas_w: x = 0; y += rowh + 1; rowh = 0
        rects[name] = [x, y, im.width, im.height]; x += im.width + 1; rowh = max(rowh, im.height)
    atlas = Image.new("RGBA", (atlas_w, y + rowh + 1), (0, 0, 0, 0))
    for name, im in images.items(): atlas.paste(im, tuple(rects[name][:2]))
    os.makedirs(ROOT, exist_ok=True); atlas.save(os.path.join(ROOT, "scene.png"))
    seasons = {s: {PAL[k]: v for k, v in m.items()} for s, m in SEASONS.items()}
    data = {"world": [WW, WH], "surface": SURF, "grassY": GRASS_Y, "deck": [DECK_X0, DECK_X1, DECK_Y], "bankEdge": BANK_EDGE, "bed": BED,
            "layout": LAYOUT, "sky": SKY, "water": WATER, "seasons": seasons, "sprites": rects, "leafColors": [PAL[c] for c in "123456"],
            "dark": {PAL["2"]: PAL["1"], PAL["3"]: PAL["2"], PAL["4"]: PAL["3"], PAL["5"]: PAL["4"], PAL["6"]: PAL["4"]}}
    json.dump(data, open(os.path.join(ROOT, "scene.json"), "w"), separators=(",", ":"))
    print("atlas", atlas.size, len(rects), "sprites")

if __name__ == "__main__":
    build()
