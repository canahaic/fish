"""Turn a painted fish-parts concept sheet into the game's encoded parts sheet.

Input: a concept drawn over the 4x contact sheet (10 columns x 4 rows of cells).
Output: fish_parts.png with 64x80 cells (twice the old 32x40 detail), encoded:
  gray (16+32*s) = shade s 0..7; (v, v/2, v) = accent; white = eye white;
  (240,240,255) = teeth; (255,255,170) = lure; magenta = eye pupil anchor;
  cyan = mouth; yellow = top (antennae); green = dorsal anchor."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import label, binary_erosion

CW, CH = 64, 80

def load(path):
    img = np.array(Image.open(path).convert('RGB')).astype(int)
    sx, sy = img.shape[1] / 1300, img.shape[0] / 690
    return img, sx, sy

def cell_pixels(img, sx, sy, r, c, vscale=None):
    x0, y0 = (10 + c * 128) * sx, (40 + r * 160) * sy
    pw, ph = 128 * sx / CW, 160 * sy / CH
    bg = np.median(img[int(y0) + 2:int(y0) + 6, int(x0) + 2:int(x0) + 6].reshape(-1, 3), axis=0)
    rgb = np.zeros((CH, CW, 3), int); op = np.zeros((CH, CW), bool)
    for j in range(CH):
        for i in range(CW):
            k = vscale(i) if vscale else 1.0
            cy = CH / 2
            sj = cy + (j + 0.5 - cy) / k - 0.5          # row in the source cell this pixel comes from
            if sj < 0 or sj >= CH:
                continue
            ya, yb = int(y0 + (sj + 0.2) * ph), int(y0 + (sj + 0.8) * ph) + 1
            xa, xb = int(x0 + (i + 0.2) * pw), int(x0 + (i + 0.8) * pw) + 1
            blk = img[ya:yb, xa:xb].reshape(-1, 3)
            fg = np.sqrt(((blk - bg) ** 2).sum(1)) > 24
            if fg.mean() >= 0.5:
                op[j, i] = True
                rgb[j, i] = np.median(blk[fg], axis=0)
    return rgb, op

def encode(rgb, op, row):
    H, W = op.shape
    out = np.zeros((H, W, 4), np.uint8)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx, mn = rgb.max(2), rgb.min(2)
    green = op & (g > r + 50) & (g > b + 50)
    yellow = op & (r > 170) & (g > 150) & (b < 120) & (r - b > 90)
    pink = op & (r > g + 35) & (b > g + 35)
    white = op & (mn > 200) & (mx - mn < 40)
    lure = op & (r > 220) & (g > 215) & (b > 120) & (b < 215) & (r - b > 25)
    shade = np.clip(np.round((rgb.mean(2) - 16) / 32), 0, 7).astype(int)
    v = 16 + 32 * shade
    out[op, 0] = v[op]; out[op, 1] = v[op]; out[op, 2] = v[op]; out[op, 3] = 255
    pv = 16 + 32 * np.clip(np.round((mx - 16) / 32), 0, 7).astype(int)
    out[pink, 0] = pv[pink]; out[pink, 1] = pv[pink] // 2; out[pink, 2] = pv[pink]
    anchors = {}
    # lure blobs (big pale-yellow glow) vs small yellow "top" markers
    lab, n = label(yellow | lure)
    for k in range(1, n + 1):
        m = lab == k
        if m.sum() >= 6 and row == 2:
            out[m, :3] = (255, 255, 170)
        else:
            ys, xs = np.where(m); cy, cx = int(round(ys.mean())), int(round(xs.mean()))
            # paint over with neighboring shade, then drop a single marker pixel
            out[m, :3] = out[min(H - 1, ys.max() + 1), cx, :3] if op[min(H - 1, ys.max() + 1), cx] else (112, 112, 112)
            if row == 2:
                anchors['top'] = (cx, cy)
    lab, n = label(green)
    for k in range(1, n + 1):
        m = lab == k
        if m.sum() > 8:
            continue
        ys, xs = np.where(m); cy, cx = int(round(ys.mean())), int(round(xs.mean()))
        below = min(H - 1, ys.max() + 1)
        out[m, :3] = out[below, cx, :3] if op[below, cx] and not green[below, cx] else (176, 176, 176)
        pass
    if row == 1:
        xs = range(int(W * 0.35), int(W * 0.6))
        tops = [(np.where(op[:, x])[0].min(), x) for x in xs if op[:, x].any()]
        if tops:
            ty, tx = min(tops)
            anchors['dorsal'] = (tx, ty + 1)
    if row == 2:
        # white blobs: the roundest one with a dark centre is the eye, thin ones are teeth
        lab, n = label(white)
        best = None
        for k in range(1, n + 1):
            m = lab == k; ys, xs = np.where(m)
            h, w = np.ptp(ys) + 1, np.ptp(xs) + 1
            score = m.sum() * min(h, w) / max(h, w)
            if ys.mean() < H * 0.6 and (best is None or score > best[0]):
                best = (score, k)
        for k in range(1, n + 1):
            m = lab == k
            out[m, :3] = (255, 255, 255) if best and k == best[1] else (240, 240, 255)
        if best:
            m = lab == best[1]; ys, xs = np.where(m)
            # pupil: darkest pixel inside the eye's bounding box
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            box = rgb[y0:y1, x0:x1].sum(2) + np.where(op[y0:y1, x0:x1], 0, 9999)
            py, px = np.unravel_index(box.argmin(), box.shape)
            anchors['eye'] = (x0 + px, y0 + py)
        # mouth: frontmost opaque pixel in the middle band of the head
        cols = [x for x in range(W) if op[int(H * 0.35):int(H * 0.7), x].any()]
        if cols:
            mxx = max(cols); ys = np.where(op[int(H * 0.35):int(H * 0.7), mxx])[0] + int(H * 0.35)
            anchors['mouth'] = (mxx, int(np.median(ys)))
    if row == 1:
        # bodies shouldn't carry an eye: fill any eye-like white blob with the shade around it
        lab, n = label(white)
        for k in range(1, n + 1):
            m = lab == k
            if m.sum() < 3: continue
            ys, xs = np.where(m)
            y0, y1, x0, x1 = max(0, ys.min() - 3), min(H, ys.max() + 4), max(0, xs.min() - 3), min(W, xs.max() + 4)
            ring = op[y0:y1, x0:x1] & ~m[y0:y1, x0:x1]
            vals = out[y0:y1, x0:x1, 0][ring]
            fillv = int(np.median(vals)) if len(vals) else 144
            box = np.zeros_like(m); box[y0:y1, x0:x1] = True
            dark_in = box & op & (shade <= 2)
            for mm in (m, dark_in):
                out[mm, 0] = fillv; out[mm, 1] = fillv; out[mm, 2] = fillv
    # strip the drawn outline ring: the game draws its own outline from the palette
    edge = op & ~binary_erosion(op)
    dark_edge = edge & (shade <= 1) & ~pink
    out[dark_edge] = 0
    marks = {'eye': (255, 0, 255), 'mouth': (0, 255, 255), 'top': (255, 255, 0), 'dorsal': (0, 255, 0)}
    for name, (x, y) in anchors.items():
        out[y, x] = (*marks[name], 255)
    return out

def slim_profile(op, edge=16.5, bulge=4.0):
    # flatten a round body: each column keeps at most a gentle oval height
    import math
    half = {}
    for x in range(op.shape[1]):
        ys = np.where(op[:, x])[0]
        half[x] = max(1.0, (ys.max() - ys.min() + 1) / 2) if len(ys) else 1.0
    def f(x):
        target = edge + bulge * math.sin(math.pi * x / (op.shape[1] - 1))
        return min(1.0, target / half[x])
    return f

# body 4 (col 3): taller toward the head so the joint matches the heads
# body 7 (col 6): the swirl body, flattened from a ball to an oval
PATCHES = [(1, 2, 50, 31, 62, 44, 14)]   # the pufferfish body's own eye
SHAPE_FIX = {(1, 2): ('slim', 17.5, 2.5), (1, 4): ('slim', 17.5, 5.0)}

def build(path, outpath):
    img, sx, sy = load(path)
    sheet = np.zeros((CH * 4, CW * 10, 4), np.uint8)
    for r in range(4):
        for c in range(10):
            if r == 3 and c > 3:
                continue
            vs = SHAPE_FIX.get((r, c))
            if isinstance(vs, tuple):
                _, op0 = cell_pixels(img, sx, sy, r, c)
                vs = slim_profile(op0, vs[1], vs[2])
            rgb, op = cell_pixels(img, sx, sy, r, c, vs)
            if not op.any():
                continue
            cell = encode(rgb, op, r)
            for (pr, pc, x0, y0, x1, y1, dx) in PATCHES:
                if (pr, pc) == (r, c):
                    # cover a drawn feature with texture copied from beside it
                    src = cell[y0:y1, x0 - dx:x1 - dx].copy()
                    keep = cell[y0:y1, x0:x1, 3] > 0
                    patch = cell[y0:y1, x0:x1]
                    patch[keep] = np.where(src[keep][:, 3:4] > 0, src[keep], patch[keep])
            sheet[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] = cell
    Image.fromarray(sheet).save(outpath)
    return sheet

if __name__ == '__main__':
    build(sys.argv[1], sys.argv[2])
    print('ok')
