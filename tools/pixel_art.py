"""
pixel_art.py — the hand-drawn scene sprites.

Every sprite is drawn pixel by pixel as a text map (one character = one pixel,
'.' = transparent). These are the small extras drawn over the painted lake:
dock gifts, sun and moon, clouds, bait icons and the things you can tap.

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
S = {}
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
S["bait_worm"] = ["........", "..((....", ".())(...", ".(..((..", "......(.", "...((().", "..()....", "........"]
S["bait_grub"] = ["........", "..[[[...", ".[][][..", ".][][][.", ".[][][].", "..[][]k.", "...[[k..", "........"]
S["bait_minnow"] = ["........", "........", ">..<<<..", ">><<<<x<", ">.<>><<.", "...<<...", "........", "........"]
S["bait_beetle"] = ["..k..k..", "...kk...", "..k}}k..", ".k{}}{k.", ".k{{{{k.", ".k{}}{k.", "..k{{k..", "...kk..."]
S["signpost"] = [                     # the travel sign at the land end of the dock
    "..kkkkkkkkkkkkkkk...", ".kWWWWWWWWWWWWWWWk..", "kWWwWWWWWWWWWwWWWWk.", "kWwkkkWWkkWWkkkWWWWk", "kWWWWWWWWWWWWWWWWWk.", ".kwwwwwwwwwwwwwwwk..",
    "..kkkkkkkvwkkkkkk...", ".........kwk........", "..kkkkkkkvwkkkkkk...", ".kWWWWWWWWWWWWWWWk..", "kWWWWwWWWWWWWWwWWWk.", "kWWkkkWWkkkkWWkkWWWk",
    "kWWWWWWWWWWWWWWWWWk.", ".kwwwwwwwwwwwwwwwk..", "..kkkkkkkvwkkkkkk...", ".........kwk........", ".........kvk........", ".........kwk........",
    "........kkwkk.......", ".......kvvwvvk......"]
S["heart"] = [".((.((.", "((()(((", "((((()(", ".(((((.", "..(((..", "...(..."]


# ---------------------------------------------------------------- things you can tap
S["bottle"] = ["...kk...", "...kZk..", "...kzk..", "..kiiik.", ".kiIxiik", ".kiIziik", ".kiIziik", ".kiIziik", ".kiiiiik", "..kkkkk."]
S["dragonfly1"] = ["..i...i..", ".iIi.iIi.", "kkkkkkkkI", ".iIi.iIi.", "..i...i.."]
S["dragonfly2"] = [".........", "iIiI.iIiI", "kkkkkkkkI", "iIiI.iIiI", "........."]
S["sparkle"] = ["..x..", "..l..", "xlxlx", "..l..", "..x.."]
# ---------------------------------------------------------------- museum pieces

# ---------------------------------------------------------------- sky colours by hour [hour, top, middle, horizon]
SKY = [[0, "#0b1430", "#16234a", "#24345e"], [5, "#1a2350", "#3a3f72", "#6a5a86"], [6.5, "#5d7fc0", "#e8a8a0", "#ffcf9a"], [8, "#6fc3f0", "#9ad6f5", "#cfeefa"],
       [16.5, "#6fc3f0", "#9ad6f5", "#cfeefa"], [18.5, "#4a5fa8", "#d78aa0", "#ffb070"], [20, "#1e2652", "#3c3a6e", "#6a4f7e"], [21.5, "#0b1430", "#16234a", "#24345e"], [24, "#0b1430", "#16234a", "#24345e"]]
# The painted lake replaced the old pixel scenery: only these small sprites are still drawn by the game.
# (The fisher and the cat now come from art/characters.png.)
KEEP = ["signpost", "lantern_post", "plant_pot", "chime", "bottle", "sun", "moon", "cloud_a", "cloud_b", "radio", "bait_worm", "bait_grub", "bait_minnow",
        "bait_beetle", "mug", "cat_bed", "heart", "dragonfly1", "dragonfly2", "sparkle", "flag_r", "flag_y", "flag_b", "cushion"]

def build():
    images = {}
    for name, rows in S.items():
        if name not in KEEP: continue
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
    data = {"sky": SKY, "sprites": rects}
    json.dump(data, open(os.path.join(ROOT, "scene.json"), "w"), separators=(",", ":"))
    print("atlas", atlas.size, len(rects), "sprites")

if __name__ == "__main__":
    build()
