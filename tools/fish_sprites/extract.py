"""Cut every fish out of the user's species sheets, remove the paper background, and pack them into a sprite sheet.
Writes fish_sprites.png + fish_sprites.json (id, name, rect, source sheet/cell) and a review contact sheet."""
import json, re
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from names import SHEETS, DUP_IMAGES

U = '/mnt/user-data/uploads/'
GRID = {  # column lines, row lines (bottom edge added where the image edge is the border)
    'A': ([30, 184, 338, 493, 647, 801, 956, 1110, 1265, 1419, 1573], [37, 299, 575]),
    'G': ([25, 155, 285, 415, 546, 676, 807, 937, 1068, 1199, 1329], [31, 173, 315, 457, 599, 742]),
}
for k in 'BCDEF': GRID[k] = ([21, 151, 281, 411, 541, 671, 801, 931, 1061, 1191, 1321], [25, 169, 313, 457, 601, 745])
SCALE = {'A': 130 / 154}            # sheet A was drawn on bigger cells; bring it to the same size as the others

def cut(img, x0, y0, x1, y1, bbox_only=False):
    cell = img[y0 + 3:y1 - 2, x0 + 3:x1 - 2].astype(float)
    h, w = cell.shape[:2]
    border = np.concatenate([cell[0], cell[-1], cell[:, 0], cell[:, -1]])
    bg = np.median(border, 0)
    dist = np.sqrt(((cell - bg) ** 2).sum(2))
    # the paper: everything near the background colour that connects to the cell edge
    near = dist < 20
    lab, _ = ndi.label(near)
    edge_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    paper = np.isin(lab, list(edge_labels))
    # grow the paper through the JPEG haze next to the outline (stops at the dark outline itself)
    paper = ndi.binary_propagation(paper, mask=dist < 55)
    fg = ~paper
    fg = ndi.binary_opening(fg, iterations=1) | (fg & ndi.binary_erosion(fg, iterations=1))
    # name label: scan up from the bottom for the text band and the gap above it, then drop everything below
    rows_ = fg.sum(1); y = h - 1
    while y > 0 and rows_[y] == 0: y -= 1
    band_bot = y; gap = 0; top_text = None
    while y > 0 and band_bot - y < 40:
        if rows_[y] == 0:
            gap += 1
            if gap >= 3: top_text = y + gap; break
        else:
            gap = 0
        y -= 1
    if top_text is not None and band_bot - top_text < 36:
        fg[top_text - 1:] = False
    # drop the name label: text sits in the bottom band as short, separate blobs
    lab2, n = ndi.label(ndi.binary_dilation(fg, iterations=1))
    objs = ndi.find_objects(lab2)
    sizes = ndi.sum(np.ones_like(lab2), lab2, range(1, n + 1))
    keep = np.zeros(n + 1, bool)
    main = int(np.argmax(sizes)) + 1; keep[main] = True
    ms = objs[main - 1]
    for i, sl in enumerate(objs, 1):
        if i == main or sl is None: continue
        hgt = sl[0].stop - sl[0].start
        is_text = sl[0].start > h * 0.72 and hgt < 18
        overlaps = sl[1].start < ms[1].stop + 4 and sl[1].stop > ms[1].start - 4 and sl[0].start < ms[0].stop + 4 and sl[0].stop > ms[0].start - 4
        if overlaps and not is_text and sizes[i - 1] > 3: keep[i] = True
    fish = fg & keep[lab2]
    fish = ndi.binary_fill_holes(fish) | (fish)   # interior white spots stay (they are not connected to paper)
    ys, xs = np.where(fish)
    y0_, y1_, x0_, x1_ = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    if bbox_only: return (y0_ + y0 + 3, y1_ + y0 + 3, x0_ + x0 + 3, x1_ + x0 + 3)
    rgb = cell[y0_:y1_, x0_:x1_]; m = fish[y0_:y1_, x0_:x1_]; d = dist[y0_:y1_, x0_:x1_]
    # soft edge: on the outermost ring, fade by how far the colour is from paper and un-mix the paper colour
    ring = m & ~ndi.binary_erosion(m)
    a = np.where(m, 1.0, 0.0)
    a[ring] = np.clip((d[ring] - 10) / 60, 0.25, 1)
    un = (rgb - (1 - a[..., None]) * bg) / np.maximum(a[..., None], 1e-3)
    out = np.zeros(rgb.shape[:2] + (4,), np.uint8)
    out[..., :3] = np.clip(np.where(ring[..., None], un, rgb), 0, 255); out[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(out)

D = json.load(open('/home/claude/real/realfish_v2.json'))
cat = {c[1]: c for c in D['species_catalog']}
def norm(s): return re.sub(r'[^a-z0-9]', '', s.lower())
idx = {}
for n in cat: idx[norm(n)] = n; idx[norm(re.sub(r'\s*\(.*\)', '', n))] = n
ALIAS = {"Bluefin Tuna": "Atlantic Bluefin Tuna", "Betta": "Siamese Fighting Fish (Betta)", "Ocean Sunfish": "Ocean Sunfish (Mola Mola)",
         "Three-Spot Gourami": "Gourami (Three-Spot)"}

sprites = []
for key, (fname, rows, names) in SHEETS.items():
    img = np.array(Image.open(U + fname).convert('RGB'))
    cols_, rows_ = GRID[key]
    for i, label in enumerate(names):
        r, c = divmod(i, 10)
        sp = cut(img, cols_[c], rows_[r], cols_[c + 1], rows_[r + 1])
        if key in SCALE:
            sp = sp.resize((round(sp.width * SCALE[key]), round(sp.height * SCALE[key])), Image.LANCZOS)
        sp = sp.transpose(Image.FLIP_LEFT_RIGHT)          # the artist's fish face left; the game's fish face right
        full = ALIAS.get(label) or idx[norm(label)]
        cc = cat[full]
        sprites.append(dict(id=cc[0], name=full, label=label, sheet=key, source=fname, cell=[r + 1, c + 1], img=sp))

ids = [s['id'] for s in sprites]; assert len(ids) == len(set(ids)) == 320, (len(ids), len(set(ids)))
sprites.sort(key=lambda s: s['id'])

# ---- pack (shelf packing, tallest first) ----
W = 2048; pad = 2
order = sorted(sprites, key=lambda s: -s['img'].height)
x = y = rh = 0
for s in order:
    w, h = s['img'].size
    if x + w + pad > W: x = 0; y += rh + pad; rh = 0
    s['rect'] = [x, y, w, h]; x += w + pad; rh = max(rh, h)
H = y + rh
sheet = Image.new('RGBA', (W, H))
for s in sprites: sheet.paste(s['img'], tuple(s['rect'][:2]))
sheet.save('fish_sprites.png'); sheet.save('fish_sprites.webp', quality=90, method=6)
meta = {"note": "Hand-drawn species sprites cut from the artist's sheets. Each fish faces right (flipped from the artist sheets, which face left). rect = [x, y, w, h] in fish_sprites.png. "
                "id/name match realfish_v2.json species_catalog. source/cell = where it came from (row, column), for looking it up later.",
        "duplicates_removed": DUP_IMAGES, "size": [W, H],
        "fish": {s['id']: {"name": s['name'], "label": s['label'], "rect": s['rect'], "source": s['source'], "sheet": s['sheet'], "cell": s['cell']} for s in sprites}}
json.dump(meta, open('fish_sprites.json', 'w'), indent=1)

# ---- review contact sheet on water blue ----
cw, ch, cols = 150, 92, 12
rows = (len(sprites) + cols - 1) // cols
rv = Image.new('RGBA', (cols * cw, rows * ch), (34, 66, 96, 255))
from PIL import ImageDraw
d = ImageDraw.Draw(rv)
for i, s in enumerate(sprites):
    im = s['img']; k = min(1, 140 / im.width, 66 / im.height)
    im = im.resize((max(1, int(im.width * k)), max(1, int(im.height * k))), Image.LANCZOS)
    X = (i % cols) * cw; Y = (i // cols) * ch
    rv.alpha_composite(im, (X + (cw - im.width) // 2, Y + 3 + (66 - im.height) // 2))
    d.text((X + 4, Y + ch - 20), f"{s['id'][3:]} {s['label']}"[:26], fill=(235, 235, 225))
rv.save('fish_sprites_review.png')
print(W, H, len(sprites))
