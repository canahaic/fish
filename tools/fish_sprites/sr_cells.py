"""Step 1 of the 2x sprites: find each fish's box on the artist sheet, then upscale that patch 2x with EDSR (a learned
super-resolution model) so the sprites keep the drawing's detail instead of being blurred up. Results are cached in sr/."""
import os, sys, cv2, numpy as np, json
sys.argv = ['x']; exec(open('/home/claude/fishsprites/extract.py').read().split('D = json.load')[0])   # reuse cut(), GRID, SHEETS
from PIL import Image
os.makedirs('/home/claude/sr/cells', exist_ok=True)
sr = cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel('/home/claude/sr/EDSR_x2.pb'); sr.setModel('edsr', 2)
M = 8; boxes = {}
for key, (fname, rows, names) in SHEETS.items():
    img = np.array(Image.open(U + fname).convert('RGB'))
    cols_, rows_ = GRID[key]
    for i, label in enumerate(names):
        r, c = divmod(i, 10)
        y0, y1, x0, x1 = cut(img, cols_[c], rows_[r], cols_[c + 1], rows_[r + 1], bbox_only=True)
        Y0, Y1, X0, X1 = max(0, y0 - M), min(img.shape[0], y1 + M), max(0, x0 - M), min(img.shape[1], x1 + M)
        boxes[f"{key}_{i}"] = dict(label=label, sheet=key, cell=[r + 1, c + 1], src=[int(X0), int(Y0), int(X1), int(Y1)], fish=[int(x0 - X0), int(y0 - Y0), int(x1 - X0), int(y1 - Y0)])
        out = f'/home/claude/sr/cells/{key}_{i}.png'
        if not os.path.exists(out):
            up = sr.upsample(np.ascontiguousarray(img[Y0:Y1, X0:X1, ::-1]))
            cv2.imwrite(out, up)
        print(key, i, label, flush=True)
json.dump(boxes, open('/home/claude/sr/boxes.json', 'w'), indent=1)
print('done')
