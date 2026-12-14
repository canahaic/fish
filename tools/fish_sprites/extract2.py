"""Step 2 of the 2x sprites: cut each upscaled fish (from sr_cells.py) off its paper, unfold the coiled ones,
and pack everything into sprite sheets (several 2048-wide pages).
Writes fish_sprites_N.png/.webp, fish_sprites.json (id, name, page, rect, source sheet & cell), fish_names.csv and a review sheet."""
import json, re, csv
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from names import SHEETS, DUP_IMAGES
from straighten import straighten, FOLDED, FLIPV

SR = '/home/claude/sr/'
BOX = json.load(open(SR + 'boxes.json'))
SCALE = {'A': 130 / 154}            # sheet A was drawn on bigger cells; bring it to the same size as the others
ORIG = {"1901a122-image.jpg": "WhatsApp_Image_2026-12-13_at_5.20.19_PM_4.jpeg", "bf0cbde8-image.jpg": "WhatsApp_Image_2026-12-13_at_5.20.19_PM_3.jpeg",
        "d2cc312b-image.jpg": "WhatsApp_Image_2026-12-13_at_5.20.19_PM_2.jpeg", "31833336-image.jpg": "WhatsApp_Image_2026-12-13_at_5.20.19_PM_1.jpeg",
        "005d1d84-image.jpg": "WhatsApp_Image_2026-12-13_at_5.20.19_PM.jpeg", "610e44ad-image.jpg": "WhatsApp_Image_2026-12-13_at_5.20.18_PM_2.jpeg",
        "4b2f8e34-image.jpg": "WhatsApp_Image_2026-12-13_at_5.20.18_PM_1.jpeg", "ea43a1a3-image.jpg": "WhatsApp_Image_2026-12-13_at_5.20.18_PM.jpeg"}

def cut2(rgb, fb):
    """rgb: upscaled patch with paper round the fish; fb: the fish's box inside it (x0, y0, x1, y1, already 2x)."""
    cell = rgb.astype(float); h, w = cell.shape[:2]
    border = np.concatenate([cell[0], cell[-1], cell[:, 0], cell[:, -1]]); bg = np.median(border, 0)
    dist = np.sqrt(((cell - bg) ** 2).sum(2))
    lab, _ = ndi.label(dist < 20)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    paper = ndi.binary_propagation(np.isin(lab, list(edge)), mask=dist < 55)
    fg = ~paper
    fg = ndi.binary_opening(fg, iterations=1) | (fg & ndi.binary_erosion(fg, iterations=2))
    x0, y0, x1, y1 = fb; inside = np.zeros_like(fg); inside[max(0, y0 - 4):y1 + 4, max(0, x0 - 4):x1 + 4] = True
    fg &= inside
    lab2, n = ndi.label(ndi.binary_dilation(fg, iterations=2)); sizes = ndi.sum(np.ones_like(lab2), lab2, range(1, n + 1))
    keep = np.zeros(n + 1, bool); keep[1:] = sizes > max(12, sizes.max() * 0.004)
    fish = fg & keep[lab2]
    ys, xs = np.where(fish); Y0, Y1, X0, X1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgbc = cell[Y0:Y1, X0:X1]; m = fish[Y0:Y1, X0:X1]; d = dist[Y0:Y1, X0:X1]
    ring = m & ~ndi.binary_erosion(m, iterations=2)          # 2px soft edge at 2x
    a = np.where(m, 1.0, 0.0); a[ring] = np.clip((d[ring] - 10) / 60, 0.2, 1)
    un = (rgbc - (1 - a[..., None]) * bg) / np.maximum(a[..., None], 1e-3)
    out = np.zeros(rgbc.shape[:2] + (4,), np.uint8)
    out[..., :3] = np.clip(np.where(ring[..., None], un, rgbc), 0, 255); out[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(out)

def sharpen(im):
    """a light unsharp mask on colour only (keeps the drawn line work crisp after upscaling)"""
    from PIL import ImageFilter
    rgb = im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    out = rgb.convert('RGBA'); out.putalpha(im.getchannel('A')); return out

D = json.load(open('/home/claude/real/realfish_v2.json'))
cat = {c[1]: c for c in D['species_catalog']}
def norm(s): return re.sub(r'[^a-z0-9]', '', s.lower())
idx = {}
for n in cat: idx[norm(n)] = n; idx[norm(re.sub(r'\s*\(.*\)', '', n))] = n
ALIAS = {"Bluefin Tuna": "Atlantic Bluefin Tuna", "Betta": "Siamese Fighting Fish (Betta)", "Ocean Sunfish": "Ocean Sunfish (Mola Mola)",
         "Three-Spot Gourami": "Gourami (Three-Spot)"}

sprites = []
for key, (fname, rows, names) in SHEETS.items():
    for i, label in enumerate(names):
        b = BOX[f"{key}_{i}"]
        up = np.array(Image.open(f"{SR}cells/{key}_{i}.png").convert('RGB'))
        fb = [v * 2 for v in b['fish']]
        sp = sharpen(cut2(up, fb))
        if key in SCALE: sp = sp.resize((round(sp.width * SCALE[key]), round(sp.height * SCALE[key])), Image.LANCZOS)
        sp = sp.transpose(Image.FLIP_LEFT_RIGHT)          # the artist's fish face left; the game's fish face right
        full = ALIAS.get(label) or idx[norm(label)]
        unfolded = False
        if full in FOLDED:
            sp = straighten(sp, scale=2.0, flipv=full in FLIPV); unfolded = True
        cc = cat[full]
        sprites.append(dict(id=cc[0], name=full, label=label, sheet=key, source=ORIG[fname], cell=b['cell'], img=sp, unfolded=unfolded))

ids = [s['id'] for s in sprites]; assert len(ids) == len(set(ids)) == 320
sprites.sort(key=lambda s: s['id'])

# ---- pack into 2048 x 2048 pages (shelf packing, tallest first) ----
W, HMAX, pad = 2048, 2048, 2
order = sorted(sprites, key=lambda s: -s['img'].height)
page = 0; x = y = rh = 0; heights = {}
for s in order:
    w, h = s['img'].size
    if x + w + pad > W: x = 0; y += rh + pad; rh = 0
    if y + h > HMAX: page += 1; x = y = rh = 0
    s['page'] = page; s['rect'] = [x, y, w, h]; x += w + pad; rh = max(rh, h); heights[page] = y + rh
for p in range(page + 1):
    sheet = Image.new('RGBA', (W, heights[p]))
    for s in sprites:
        if s['page'] == p: sheet.paste(s['img'], tuple(s['rect'][:2]))
    sheet.save(f'fish_sprites_{p}.png'); sheet.save(f'fish_sprites_{p}.webp', quality=88, method=6)
meta = {"note": "Hand-drawn species sprites cut from the artist's sheets at 2x (EDSR super-resolution from the original images). "
                "Each fish faces right (flipped from the artist sheets, which face left); coiled eels were unfolded (unfolded: true). "
                "page = which fish_sprites_<page> image; rect = [x, y, w, h] on it. id/name match art/realfish.json. "
                "source/cell = the original image and (row, column) it came from.",
        "duplicates_removed": {ORIG[k] if k in ORIG else k: v.replace("bf0cbde8-image.jpg", ORIG["bf0cbde8-image.jpg"]) for k, v in DUP_IMAGES.items()},
        "pages": page + 1, "page_size": [[W, heights[p]] for p in range(page + 1)],
        "fish": {s['id']: {"name": s['name'], "label": s['label'], "page": s['page'], "rect": s['rect'], "source": s['source'], "sheet": s['sheet'],
                           "cell": s['cell'], "unfolded": s['unfolded']} for s in sprites}}
json.dump(meta, open('fish_sprites.json', 'w'), indent=1)

# ---- review sheet on water blue ----
cw, ch, cols = 200, 118, 10
rows = (len(sprites) + cols - 1) // cols
rv = Image.new('RGBA', (cols * cw, rows * ch), (34, 66, 96, 255)); d = ImageDraw.Draw(rv)
for i, s in enumerate(sprites):
    im = s['img']; k = min(1, 190 / im.width, 92 / im.height)
    im = im.resize((max(1, int(im.width * k)), max(1, int(im.height * k))), Image.LANCZOS)
    X = (i % cols) * cw; Y = (i // cols) * ch
    rv.alpha_composite(im, (X + (cw - im.width) // 2, Y + 3 + (92 - im.height) // 2))
    d.text((X + 4, Y + ch - 18), f"{s['id'][3:]} {s['label']}"[:32], fill=(235, 235, 225))
rv.save('fish_sprites_review.png')
print('pages', page + 1, [heights[p] for p in range(page + 1)])
