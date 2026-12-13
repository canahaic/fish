"""
make_scene_art.py — paints the lake background and the scene sprite atlas.

  art/background.png   640x216 wide lake cross-section (camera pans across it)
  art/scene.png        sprite atlas (angler, cat frames, clouds, lily pads, bait icons)
  art/scene.json       atlas rects + scene data the game needs (lake-bed profile, weed spots, anchors)

Run:  python3 tools/make_scene_art.py
Any PNG can be repainted by hand afterwards; keep sizes and the json in step.
"""
import json, math, os, random
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "art")
W, H, SURF = 640, 216, 84
DOCK_X0, DOCK_X1, DOCK_Y = 46, 140, 74
BANK_X = 62                      # where grass meets water
rng = random.Random(7)

def hexrgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
def dith(x, y, t):  # ordered dither: True if this pixel takes the next colour at blend t (0..1)
    return t * 16 > BAYER[y % 4][x % 4] + 0.5

img = Image.new("RGBA", (W, H), (0, 0, 0, 0)); P = img.load()
def put(x, y, c, a=255):
    if 0 <= x < W and 0 <= y < H:
        c = hexrgb(c) if isinstance(c, str) else c
        if a >= 255: P[x, y] = (*c, 255)
        else:
            o = P[x, y]; k = a / 255; P[x, y] = tuple(int(o[i] * (1 - k) + c[i] * k) for i in range(3)) + (255,)

def bands(x, y, t, cols):
    """pick from a list of colours by t in 0..1 with dithered transitions"""
    f = t * (len(cols) - 1); i = min(int(f), len(cols) - 2); return cols[i + 1] if dith(x, y, f - i) else cols[i]

# ---------------- lake-bed profile ----------------
def bed_y(x):
    if x < BANK_X: return SURF - 6
    if x < 150: t = (x - BANK_X) / (150 - BANK_X); return SURF + 4 + (150 - SURF) * (t ** 0.8)   # earthy slope under the dock
    y = 186 + 16 * math.sin(min(1, (x - 150) / 200) * math.pi / 2)                         # drop-off to the deep middle
    if x > 470: y -= (x - 470) / 170 * 34                                                     # shallows on the right
    return y + math.sin(x * 0.07) * 2 + math.sin(x * 0.23) * 1
BED = [int(round(bed_y(x))) for x in range(W)]

# ---------------- sky ----------------
SKY = ["#6fc3f0", "#86cff3", "#a3dcf6", "#c2e9f9", "#dcf3fb"]
for y in range(SURF):
    for x in range(W): put(x, y, bands(x, y, y / SURF, SKY))
# far hills (two layers) and treeline
for x in range(W):
    h1 = 18 + 6 * math.sin(x * 0.012 + 1) + 3 * math.sin(x * 0.041)
    for y in range(int(SURF - 4 - h1), SURF): put(x, y, "#9fcfbf" if not dith(x, y, 0.25) else "#b6dccc")
    h2 = 9 + 4 * math.sin(x * 0.02 + 3) + 2 * math.sin(x * 0.09)
    for y in range(int(SURF - 2 - h2), SURF): put(x, y, "#78b59a")
for x in range(0, W, 2):
    h = 3 + int(3 * abs(math.sin(x * 0.31)) + rng.random() * 3)
    for y in range(SURF - h - 1, SURF):
        put(x, y, "#4f9468"); put(x + 1, y, "#4f9468" if y > SURF - h else "#5fa877")
for x in range(W): put(x, SURF - 1, "#3f7f58")

# ---------------- water ----------------
WATER = ["#5bbbe8", "#3f9fd8", "#2b80c0", "#1d62a0", "#164a82", "#11386a"]
for x in range(BANK_X - 4, W):
    for y in range(SURF, H):
        if y >= BED[x]: continue
        put(x, y, bands(x, y, min(1, (y - SURF) / (H - SURF)), WATER))
# light shafts
for k in range(7):
    x0 = 150 + k * 70 + rng.randint(-10, 10); w = rng.randint(6, 12)
    for y in range(SURF, H):
        for dx in range(w):
            x = int(x0 + (y - SURF) * 0.45 + dx)
            if 0 <= x < W and y < BED[x]: put(x, y, "#ffffff", 14 if (dx in (0, w - 1)) else 24)
# surface band
for x in range(BANK_X - 4, W):
    put(x, SURF, "#d6f2ff"); put(x, SURF + 1, "#8fd6f7")
    if (x // 7) % 3 == 0: put(x, SURF + 3, "#7cc8ee")

# ---------------- lake bed ----------------
for x in range(BANK_X, W):
    top = BED[x]
    for y in range(top, H):
        d = y - top
        c = "#c9a66b" if d == 0 else ("#b08a55" if d < 3 else bands(x, y, min(1, (d - 3) / 18), ["#8a6a44", "#6e5236", "#53402a"]))
        if d >= 3 and rng.random() < 0.05: c = "#a7845a"
        put(x, y, c)
def rock(cx, cy, rx, ry, cols=("#9aa1a8", "#7b8289", "#5c6268", "#40454a")):
    for y in range(int(cy - ry), int(cy + ry) + 1):
        for x in range(int(cx - rx), int(cx + rx) + 1):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if d <= 1:
                l = (x - cx) / rx * 0.5 + (y - cy) / ry * 0.8
                c = cols[0] if l < -0.45 else cols[1] if l < 0.1 else cols[2]
                if d > 0.8: c = cols[3]
                put(x, y, c)
for cx in [170, 236, 300, 412, 455, 560, 610]:
    rock(cx, BED[cx] + 1, rng.randint(4, 9), rng.randint(3, 5))
# sunken log (with moss) resting on the bed
lx0, lx1 = 340, 398; ly = min(BED[lx0:lx1]) - 5
for x in range(lx0, lx1):
    for y in range(ly - 5, ly + 6):
        r = abs(y - ly)
        if r <= 5:
            c = "#7a5636" if y < ly - 2 else "#5e412a" if y < ly + 3 else "#43301f"
            if (x * 3 + y) % 11 == 0: c = "#3a2818"
            if y <= ly - 4 and rng.random() < 0.6: c = "#6c9a3e"
            put(x, y, c)
for y in range(ly - 5, ly + 6):           # cut end showing rings
    for x in range(lx1 - 1, lx1 + 4):
        if ((x - lx1 - 1) / 3.2) ** 2 + ((y - ly) / 5.5) ** 2 <= 1:
            put(x, y, "#c49a64" if ((x - lx1) ** 2 + (y - ly) ** 2) % 6 > 2 else "#8a6440")
for (bx, by) in [(lx0 + 10, ly - 7), (lx0 + 6, ly - 9)]:  # branch stub
    for k in range(8): put(bx - k // 2, by - k + 2, "#5e412a"); put(bx - k // 2 + 1, by - k + 2, "#43301f")

# ---------------- bank (earth cross-section, grass, tree, cattails) ----------------
def bank_edge(y):   # x of the earth wall at depth y (left of this is earth)
    if y < SURF: return BANK_X
    t = (y - SURF) / (H - SURF); return BANK_X + 10 + t * 60 + math.sin(y * 0.2) * 2
for y in range(SURF - 8, H):
    xe = int(bank_edge(y))
    for x in range(0, xe + 1):
        if y >= SURF - 8:
            d = xe - x
            c = bands(x, y, min(1, (y - SURF + 8) / 140), ["#9a6a3e", "#83552f", "#6a4325", "#52331b"])
            if d < 2: c = "#4a2e18"
            elif d < 4 and y > SURF: c = "#5d3b20"
            if rng.random() < 0.035: c = "#b07a48"
            put(x, y, c)
for _ in range(26):  # embedded stones
    y = rng.randint(SURF, H - 6); x = rng.randint(2, int(bank_edge(y)) - 6)
    rock(x, y, rng.randint(2, 4), rng.randint(1, 3), ("#a59a8a", "#8a7f70", "#6b6255", "#4f473d"))
# grass top
for x in range(0, BANK_X + 2):
    gy = SURF - 9 + int(math.sin(x * 0.15) * 1.2)
    for y in range(gy, gy + 4): put(x, y, "#5fae3e" if y < gy + 2 else "#4a8f30")
    for k in range(rng.randint(1, 3)):
        h = rng.randint(1, 4); xx = x
        for i in range(h): put(xx, gy - i - 1, "#79c84f" if i < h - 1 else "#9be06a")
    if rng.random() < 0.06: put(x, gy - 2, rng.choice(["#ffe066", "#ff8fab", "#ffffff"])); put(x, gy - 1, "#3f7f2a")
# overhang of grass onto the earth wall
for x in range(BANK_X - 6, BANK_X + 3):
    for y in range(SURF - 6, SURF - 3 + (x % 3)): put(x, y, "#4a8f30")
# tree (trunk + layered canopy) on the bank
tx = 20
for y in range(22, SURF - 8):
    w = 6 if y > 50 else 5
    for dx in range(w):
        put(tx + dx, y, "#6b4226" if dx > 1 else "#86552f")
    put(tx - 1, y, "#4a2e18"); put(tx + w, y, "#4a2e18")
def blob(cx, cy, r, cols):
    for y in range(int(cy - r - 1), int(cy + r + 2)):
        for x in range(int(cx - r - 1), int(cx + r + 2)):
            d = math.hypot(x - cx, (y - cy) * 1.15)
            if d <= r + (rng.random() * 1.2 - 0.6):
                l = (x - cx) * 0.5 + (y - cy) * 0.9
                t = max(0, min(1, (l / r + 1) / 2))
                put(x, y, bands(x, y, t, cols))
CAN = ["#a6e07a", "#7cc95a", "#56a842", "#3d8a34", "#2b6a2a"]
for (cx, cy, r) in [(4, 14, 15), (24, 8, 17), (46, 16, 15), (14, 30, 14), (36, 32, 14), (58, 30, 10), (-4, 34, 11), (28, 20, 14)]:
    blob(cx, cy, r, CAN)
for _ in range(60):  # leaf sparkle clusters
    x, y = rng.randint(0, 66), rng.randint(0, 44)
    if P[x, y][3] and P[x, y][1] > 120: put(x, y, "#c8f59a")
# cattails at the bank edge and the right shallows
def cattail(x, base, h):
    for i in range(h): put(x, base - i, "#4f8a2e" if i % 3 else "#5f9e38")
    for i in range(4): put(x, base - h - i, "#7a4a22"); put(x + 1, base - h - i, "#5c3618")
    put(x, base - h - 5, "#4f8a2e")
    for i in range(rng.randint(5, 9)): put(x - 1 - i // 3, base - i, "#6aa83e")   # leaf
for x in [50, 54, 57, 60, 64]: cattail(x, SURF + 2, rng.randint(12, 18))
for x in [604, 609, 613, 618, 624, 629, 634]: cattail(x, SURF + 2, rng.randint(10, 17))

# ---------------- dock ----------------
for px in [58, 92, 128]:
    for y in range(DOCK_Y + 3, BED[px + 1] + 2):
        for dx in range(4):
            c = "#6b4a2b" if dx in (1, 2) else "#4a321d"
            if y > SURF: c = "#3d3a3e" if dx in (1, 2) else "#2c2a30"   # submerged
            if y > SURF and (y // 5) % 4 == 0 and dx == 1: c = "#4b7a3a"  # weed
            put(px + dx, y, c)
for x in range(DOCK_X0, DOCK_X1 + 1):
    for y in range(DOCK_Y, DOCK_Y + 4):
        c = "#c08a52" if y == DOCK_Y else "#a0703f" if y < DOCK_Y + 2 else "#7d5530"
        if (x - DOCK_X0) % 9 == 0: c = "#5a3b1f"
        put(x, y, c)
    put(x, DOCK_Y + 4, "#4a2e18")
for x in range(DOCK_X0 + 4, DOCK_X1, 9): put(x, DOCK_Y + 1, "#3a2414")   # nail heads
# tackle box + bucket on the dock
def box(x0, y0, w, h, c1, c2, c3):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w): put(x, y, c1 if y == y0 else c2 if y < y0 + h - 1 else c3)
    put(x0 - 1, y0 + 1, c3); put(x0 + w, y0 + 1, c3)
box(66, DOCK_Y - 6, 12, 6, "#e05a4f", "#c0453c", "#8a2e28"); put(71, DOCK_Y - 7, "#d9d9d9"); put(72, DOCK_Y - 7, "#d9d9d9")
box(84, DOCK_Y - 7, 7, 7, "#a9b4bd", "#8b98a2", "#5f6a73")

img.save(os.path.join(ROOT, "background.png"))

# ======================= sprite atlas =======================
PAL = {
    "k": "#2b1d14", "h": "#efcf7a", "H": "#c39a45", "b": "#c0504d", "s": "#f2bf92", "S": "#cf8f62", "e": "#2b1d14",
    "r": "#d9534f", "R": "#a83a37", "p": "#4a6a9e", "P": "#2f4a78", "w": "#5a3a22",
    "o": "#e8923f", "O": "#b8632a", "l": "#f8d29a", "n": "#e58a9a", "g": "#7ed957",
    "G": "#4caf50", "D": "#2e7d32", "f": "#f48fb1", "F": "#ffd1e0", "y": "#ffe36e",
    "W": "#ffffff", "c": "#e8f4fb", "C": "#c7deec", "u": "#9fb7c8", "m": "#c8ccd6", "M": "#8a93a6", "t": "#e86f9a", "T": "#b0446d",
    "v": "#d8ff8a", "V": "#9be04a", "B": "#3a3340", "Q": "#6b5f78",
}
SPRITES = {
"angler": [
    "....kkkkkk......",
    "...khhhhhhk.....",
    "..khhhhhhhhk....",
    "kkhHbbbbbbHhkk..",
    "khhhhhhhhhhhhhk.",
    ".kkkssssssskkk..",
    "...ksssssesk....",
    "...kssssssSk....",
    "....kSssssk.....",
    "...krrrrrrk.....",
    "..krrrrrrrrk....",
    "..krrrrrrrssskk.",
    "..kRrrrrrrkSssk.",
    "..kRrrrrrrk.kk..",
    "..kRRrrrrk......",
    "..kppppppppppk..",
    "..kPPPPPPPpppk..",
    "...kkkkkkkpppk..",
    "..........pPpk..",
    "..........pPpk..",
    "..........pPpk..",
    ".........kwwwwk.",
    ".........kwwwwwk",
    "..........kkkkk.",
],
"cat_sit": [
    ".......k...k..",
    ".......kk.kk..",
    "......koooook.",
    "......kooooek.",
    "......koolllnk",
    ".......kolllk.",
    "......kooolk..",
    ".....koOooolk.",
    "....kooOooolk.",
    "k...koooOollk.",
    "ok..kooooollk.",
    "ok.kooOooolk..",
    ".okkoooooolk..",
    "..kokkkkkkk...",
],
"cat_alert": [
    "......k....k..",
    "......kk..kk..",
    "......koooook.",
    "......kooooek.",
    "......koolllnk",
    ".......kolllk.",
    "......kooolk..",
    ".....koOooolk.",
    "....kooOooolk.",
    "k...koooOollk.",
    "ok..kooooollk.",
    "ok.kooOooolk..",
    ".okkoooooolk..",
    "..kokkkkkkk...",
],
"cat_walk1": [
    "...........k...k",
    "k..........kk.kk",
    "ok........koooook",
    ".ok.......kooooek",
    "..okkkkkkkkoollnk",
    "..koooOoooOoolk.",
    "..kooOoooOooolk.",
    "..koooooooollk..",
    "...kolkkkkolk...",
    "...kok....kok...",
    "...kk.....kk....",
],
"cat_walk2": [
    "...........k...k",
    "...........kk.kk",
    "k.........koooook",
    "ok........kooooek",
    ".okkkkkkkkkoollnk",
    "..koooOoooOoolk.",
    "..kooOoooOooolk.",
    "..koooooooollk..",
    "..kolkkkkkolk...",
    "..kok....kok....",
    "...kk.....kk....",
],
"cat_loaf": [
    "..........k..k..",
    "..........kkkk..",
    "....kkkkkkooook.",
    "..kkoooOooooeok.",
    ".kooOoooOooolnk.",
    "kooooOoooooollk.",
    "koooooooooollk..",
    ".kkkkkkkkkkkk...",
],
"lily1": [
    "...kkkkkk.kkk...",
    ".kkGgggggkGggkk.",
    "kGggggGgggggggGk",
    ".kkDDGGGGGGGDkk.",
    "...kkkkkkkkkk...",
],
"lily2": [
    "......kk........",
    ".....kFfk.......",
    "....kfFfFk......",
    "..kkkfffkkkk....",
    "kkGggkkkggGgkk..",
    "kGgggggggggggGk.",
    ".kkDDGGGGGGDkk..",
    "...kkkkkkkkk....",
],
"bait_worm": [
    "........",
    "..tt....",
    ".tTTt...",
    ".t..tt..",
    "......t.",
    "...tttT.",
    "..tT....",
    "........",
],
"bait_grub": [
    "........",
    "..vvv...",
    ".vVvVv..",
    ".VvVvVv.",
    ".vVvVvV.",
    "..vVvVk.",
    "...vvk..",
    "........",
],
"bait_minnow": [
    "........",
    "........",
    "M..mmm..",
    "MMmmmmWm",
    "M.mMMmm.",
    "...mm...",
    "........",
    "........",
],
"bait_beetle": [
    "..k..k..",
    "...kk...",
    "..kQQk..",
    ".kBQQBk.",
    ".kBBBBk.",
    ".kBQQBk.",
    "..kBBk..",
    "...kk...",
],
"heart": [
    ".tt.tt.",
    "tttTttt",
    "tttttTt",
    ".ttttt.",
    "..ttt..",
    "...t...",
],
}
def cloud(w, h, seed):
    r = random.Random(seed); im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); q = im.load()
    blobs = [(r.randint(6, w - 6), r.randint(h // 3, h - 4), r.randint(4, h // 2)) for _ in range(6)]
    for y in range(h):
        for x in range(w):
            ins = [(x - bx) ** 2 + ((y - by) * 1.3) ** 2 <= br * br for bx, by, br in blobs]
            if any(ins) and y < h - 1:
                shade = y > h * 0.62
                q[x, y] = hexrgb("#d7e9f4" if shade else "#ffffff") + (255,)
                if y > h * 0.78: q[x, y] = hexrgb("#bcd6e7") + (255,)
    return im
images = {}
for name, rows in SPRITES.items():
    w = max(len(r) for r in rows); im = Image.new("RGBA", (w, len(rows)), (0, 0, 0, 0)); q = im.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != ".": q[x, y] = hexrgb(PAL[ch]) + (255,)
    images[name] = im
for i, (w, h) in enumerate([(44, 16), (32, 12), (56, 18)]): images[f"cloud{i}"] = cloud(w, h, i + 3)

# pack in a simple row layout
atlas_w = 256; x = y = rowh = 0; rects = {}
for name, im in images.items():
    if x + im.width > atlas_w: x = 0; y += rowh + 1; rowh = 0
    rects[name] = [x, y, im.width, im.height]; x += im.width + 1; rowh = max(rowh, im.height)
atlas = Image.new("RGBA", (atlas_w, y + rowh + 1), (0, 0, 0, 0))
for name, im in images.items(): atlas.paste(im, tuple(rects[name][:2]))
atlas.save(os.path.join(ROOT, "scene.png"))

weeds = sorted(set([rng.randint(150, 630) for _ in range(30)]))
data = {
    "world": [W, H], "surface": SURF, "bed": BED, "bankX": BANK_X, "dock": [DOCK_X0, DOCK_X1, DOCK_Y],
    "angler": {"x": 104, "y": DOCK_Y - 20, "hand": [13, 11]},
    "lily": [[176, "lily1"], [262, "lily2"], [438, "lily1"], [522, "lily2"], [580, "lily1"]],
    "weeds": weeds, "sprites": rects,
}
json.dump(data, open(os.path.join(ROOT, "scene.json"), "w"), separators=(",", ":"))
print("ok", atlas.size)
