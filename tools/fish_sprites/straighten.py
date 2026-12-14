"""Unfold fish that were drawn coiled (eels, lampreys, hagfish, ropefish, wels catfish) into a straight, side-on pose
so they can swim with a body wave. Finds the spine (skeleton of the body), smooths it, then resamples the drawing
along it: each step along the spine becomes one column of the new sprite, sampled across the body on the spine's normal.
Sampling stops where the body ends, so loops of the coil that cross nearby are never picked up."""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from skimage.morphology import skeletonize, disk, opening as binary_opening, closing
from collections import deque

FOLDED = ["American Eel", "European Eel", "Japanese Eel", "Green Moray Eel", "Spotted Moray Eel", "Snowflake Moray Eel",
          "Zebra Moray Eel", "Ribbon Eel", "Conger Eel", "Electric Eel", "Sea Lamprey", "Pacific Hagfish", "Ropefish (Reedfish)"]

def longest_path(skel):
    ys, xs = np.nonzero(skel); pts = set(zip(ys.tolist(), xs.tolist()))
    nb = lambda p: [(p[0] + dy, p[1] + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy or dx) and (p[0] + dy, p[1] + dx) in pts]
    def bfs(start):
        prev = {start: None}; q = deque([start]); last = start
        while q:
            p = q.popleft(); last = p
            for n in nb(p):
                if n not in prev: prev[n] = p; q.append(n)
        path = []; p = last
        while p is not None: path.append(p); p = prev[p]
        return path
    a = bfs(next(iter(pts)))[0]
    return np.array(bfs(a), float)          # (y, x) from one end to the other

def resample(path, step=1.0, sigma=3.0):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(path, axis=0).T))]
    s = np.arange(0, d[-1], step)
    p = np.stack([np.interp(s, d, path[:, 0]), np.interp(s, d, path[:, 1])], 1)
    return np.stack([ndi.gaussian_filter1d(p[:, 0], sigma, mode='nearest'), ndi.gaussian_filter1d(p[:, 1], sigma, mode='nearest')], 1)

FLIPV = {"Ropefish (Reedfish)"}   # names whose automatic "which way up" guess is wrong
def straighten(img, scale=1.0, flipv=False):
    a = np.array(img.convert('RGBA')).astype(float)
    H0, W0 = a.shape[:2]; pad = int(20 * scale)
    a = np.pad(a, ((pad, pad), (pad, pad), (0, 0)))
    mask = ndi.binary_fill_holes(a[..., 3] > 128)
    body = binary_opening(mask, disk(max(2, int(2.5 * scale))))          # drop barbels and thin fins before finding the spine
    # where the coil hides part of the body (the drawing is in pieces), bridge the pieces so the spine runs through
    lab, n = ndi.label(body); sizes = ndi.sum(body, lab, range(1, n + 1)); big = [i + 1 for i, v in enumerate(sizes) if v > sizes.max() * 0.08]
    body = np.isin(lab, big); rad = 2
    while ndi.label(body)[1] > 1 and rad < 30 * scale:
        body = closing(np.isin(lab, big), disk(rad)); rad += 2
    dist = ndi.distance_transform_edt(body)
    path = longest_path(skeletonize(body))
    c = resample(path, 1.0, 3.0 * scale)
    # extend both ends along their tangent until we leave the fish, so the nose and tail tip are kept
    def extend(c, at_end):
        p = c[-1] if at_end else c[0]; q = c[-6] if at_end else c[5]; t = (p - q) / (np.hypot(*(p - q)) + 1e-9); out = []
        for k in range(1, int(60 * scale)):
            r = p + t * k; y, x = int(round(r[0])), int(round(r[1]))
            if not (0 <= y < mask.shape[0] and 0 <= x < mask.shape[1]) or not mask[y, x]: break
            out.append(r)
        return np.vstack([c, out]) if at_end and out else (np.vstack([out[::-1], c]) if out else c)
    c = extend(extend(c, True), False)
    # the head is the end further right (every sprite faces right)
    r = ndi.map_coordinates(dist, c.T, order=1)
    n10 = max(3, len(c) // 6)
    if c[0, 1] > c[-1, 1]: c = c[::-1]; r = r[::-1]                          # now tail -> head
    t = np.gradient(c, axis=0); t /= np.hypot(t[:, 0], t[:, 1])[:, None] + 1e-9
    nrm = np.stack([-t[:, 1], t[:, 0]], 1)                                     # normal (dy, dx), same side all along
    nrm = ndi.gaussian_filter1d(nrm, 2.0 * scale, axis=0); nrm /= np.hypot(nrm[:, 0], nrm[:, 1])[:, None] + 1e-9
    if nrm[-n10:, 0].mean() > 0: nrm = -nrm                                    # at the head, "up" must point up (back on top)
    rmax = ndi.gaussian_filter1d(r, 4 * scale)
    Hh = int(np.ceil(rmax.max() * 2.4)) + int(4 * scale)
    L = len(c); out = np.zeros((2 * Hh + 1, L, 4))
    us = np.arange(-Hh, Hh + 1)
    for i in range(L):
        ys = c[i, 0] + us * nrm[i, 0]; xs = c[i, 1] + us * nrm[i, 1]
        col = np.stack([ndi.map_coordinates(a[..., k], [ys, xs], order=1, mode='constant') for k in range(4)], 1)
        # keep only the run of the body that contains the spine (stop at the first gap each way)
        lim = max(rmax[i] * 2.3, 3 * scale); keep = np.zeros(len(us), bool); c0 = Hh
        for d in (1, -1):
            j = c0; gap = 0
            while 0 <= j < len(us) and abs(us[j]) <= lim:
                if col[j, 3] < 40: gap += 1
                else: gap = 0
                if gap > 1: break
                keep[j] = True; j += d
        col[~keep] = 0
        out[:, i] = col
    out = out[:, out[..., 3].sum(0) > 255 * 2]
    # which way up? The head in the drawing is roughly level, so match the straightened head (both ways up) against the original
    import cv2
    def gray(x): return np.ascontiguousarray((x[..., :3].mean(2) * (x[..., 3] / 255.0) + 128 * (1 - x[..., 3] / 255.0)).astype(np.float32))
    hw = int(min(out.shape[1] * 0.22, out.shape[0] * 2.5)); head = out[:, -hw:]
    rows = np.where(head[..., 3].max(1) > 0)[0]; head = head[rows.min():rows.max() + 1]
    orig = gray(a); best = []
    for cand in (head, head[::-1]):
        g = gray(cand)
        if g.shape[0] >= orig.shape[0] or g.shape[1] >= orig.shape[1]: best.append(-1); continue
        best.append(cv2.matchTemplate(orig, g, cv2.TM_CCOEFF_NORMED).max())
    if best[1] > best[0]: out = out[::-1]
    if flipv: out = out[::-1]                                 # drop empty columns where the spine crossed a hidden stretch
    o = np.clip(out, 0, 255).astype(np.uint8)
    im = Image.fromarray(o); return im.crop(im.getbbox())

if __name__ == '__main__':
    import json, sys
    sheet = Image.open('/home/claude/fishsprites/fish_sprites.png'); meta = json.load(open('/home/claude/fishsprites/fish_sprites.json'))['fish']
    by = {v['name']: v for v in meta.values()}
    tiles = []
    for nm in FOLDED:
        x, y, w, h = by[nm]['rect']; src = sheet.crop((x, y, x + w, y + h))
        tiles.append((src, straighten(src)))
    W = 900; H = sum(max(a.height, b.height) * 2 + 8 for a, b in tiles)
    pv = Image.new('RGBA', (W, H), (34, 66, 96, 255)); yy = 0
    for a, b in tiles:
        a2 = a.resize((a.width * 2, a.height * 2)); b2 = b.resize((b.width * 2, b.height * 2))
        pv.alpha_composite(a2, (0, yy)); pv.alpha_composite(b2, (a2.width + 20, yy)); yy += max(a2.height, b2.height) + 8
    pv.save('/home/claude/fishsprites/straighten_test.png'); print('ok')
