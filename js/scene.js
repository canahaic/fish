// ============================================================
// scene.js — builds the lake from the hand-drawn sprites in art/scene.png
// using the layout in art/scene.json, per season; sky and lighting by hour.
// The view is 304 x 540 world pixels (drawn at 2x); the world is 1450 x 870.
// ============================================================
const SEASON_NAMES = ["spring", "summer", "autumn", "winter"];
const atlasCache = {};
function lerpPts(pts, v, ai, bi) {
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1];
    if ((v >= a[ai] && v <= b[ai]) || (v <= a[ai] && v >= b[ai])) { const t = (v - a[ai]) / ((b[ai] - a[ai]) || 1); return a[bi] + (b[bi] - a[bi]) * t; } }
  return v < pts[0][ai] ? pts[0][bi] : pts[pts.length - 1][bi];
}
// ---------- scene setup ----------
// The lake is your painting (art/lake_bg.png, 1450 x 870, sky cut out) with the sky,
// the seasonal tree and the dock as separate layers. Old pixel sprites (gifts, icons,
// sun & moon) are drawn at 2x; the fisher and cat come from art/characters.png at 1.5x.
const OLD_SPRITE_SCALE = 2, CHAR_SCALE = 1.5;
function setupScene(old, lake, chars) {
  const sc = Object.assign({}, old);
  sc.world = lake.world; sc.surface = lake.surface;
  sc.bedPts = lake.bed.map((y, i) => [i * lake.bed_step, y]);
  sc.bankEdge = [[178, lake.surface], [250, 300], [330, 380], [400, 450], [450, 476]];
  sc.bed = sc.bedPts.filter(([x]) => x >= 450);
  sc.deck = [116, 353, 187]; sc.treeAnchor = {}; for (const k in lake.trees) sc.treeAnchor[k] = [58 - lake.trees[k].at[0], 193 - lake.trees[k].at[1]]; sc.grassY = 196; sc.dockAt = lake.dock_at; sc.trees = lake.trees;
  sprites: {
    const sp = {};
    for (const k in old.sprites) sp[k] = old.sprites[k].concat(["scene", OLD_SPRITE_SCALE]);
    for (const k in chars.sprites) sp[k] = chars.sprites[k].concat(["characters", CHAR_SCALE]);
    sc.sprites = sp;
  }
  const L = sc.layout = Object.assign({}, old.layout);
  L.weeds = []; L.lily = [];
  L.angler = [310, 117];
  L.mug = [292, 172];
  L.decor = { lantern: ["lantern_post", 222, 148], plant: ["plant_pot", 128, 174], chime: ["chime", 120, 104], catbed: ["cat_bed", 188, 174],
    bunting: [[232, 150], [330, 150]], cushion: ["cushion", 300, 182], radio: ["radio", 164, 172] };
  return sc;
}
function bankEdgeX(y) { return y < SC.surface ? SC.bankEdge[0][0] : lerpPts(SC.bankEdge, y, 1, 0); }
const BED_CACHE = [];
function bedY(x) {
  x = Math.max(0, Math.min(SC.world[0] - 1, Math.round(x)));
  if (BED_CACHE[x] != null) return BED_CACHE[x];
  let y; if (x < SC.bankEdge[0][0]) y = SC.surface; else if (x < 450) y = lerpPts(SC.bankEdge, x, 0, 1); else y = lerpPts(SC.bedPts, x, 0, 1);
  return (BED_CACHE[x] = Math.round(y));
}
function recolor(img, map) {
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0);
  if (!map || !Object.keys(map).length) return c;
  const id = x.getImageData(0, 0, c.width, c.height), d = id.data, lut = {};
  for (const k in map) lut[k.toLowerCase()] = map[k] ? hexRGB(map[k]) : null;
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const h = "#" + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, "0")).join("");
    if (h in lut) { const c2 = lut[h]; if (!c2) d[i + 3] = 0; else { d[i] = c2[0]; d[i + 1] = c2[1]; d[i + 2] = c2[2]; } } }
  x.putImageData(id, 0, 0); return c;
}
function seasonAtlas(season) { return ART.sceneImg; }
function sprImg(r, atlas) { return r[4] === "characters" ? ART.img.characters : atlas || ART.sceneImg; }
function spr(ctx, atlas, name, x, y, flip) {
  const r = SC.sprites[name]; if (!r) return; const k = r[5] || 1, w = r[2] * k, h = r[3] * k, img = sprImg(r, atlas);
  if (flip) { ctx.save(); ctx.translate(Math.round(x * 2) / 2 + w, Math.round(y * 2) / 2); ctx.scale(-1, 1); ctx.drawImage(img, r[0], r[1], r[2], r[3], 0, 0, w, h); ctx.restore(); }
  else ctx.drawImage(img, r[0], r[1], r[2], r[3], Math.round(x * 2) / 2, Math.round(y * 2) / 2, w, h);
}
function sprSize(name) { const r = SC.sprites[name]; return r ? { w: r[2] * (r[5] || 1), h: r[3] * (r[5] || 1) } : { w: 0, h: 0 }; }
function tileX(ctx, atlas, name, x0, x1, y) { const w = sprSize(name).w; for (let x = x0; x < x1; x += w) spr(ctx, atlas, name, x, y); }

function buildWorld(season, spot, decor) {
  const [W, H] = SC.world, SURF = SC.surface, L = SC.layout, base = ART.sceneImg;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
  g.drawImage(ART.img.lake_bg, 0, 0);
  // each dock's water carries a hint of its own colour family
  const tint = BIOMES[spot].pal[4]; g.save(); g.globalAlpha = 0.14; g.fillStyle = tint;
  g.beginPath(); g.moveTo(bankEdgeX(SURF), SURF + 3); for (let x = Math.round(bankEdgeX(SURF)); x <= W; x += 4) g.lineTo(x, Math.max(SURF + 3, bedY(x) - 2)); g.lineTo(W, SURF + 3); g.closePath(); g.fill(); g.restore();
  if (season === "winter") snowify(g, W, SURF - 2);
  // seasonal tree
  // museum gifts
  const D = L.decor, has = k => decor.includes(k);
  if (has("bunting")) { const [[ax, ay], [bx, by]] = D.bunting, n = 9;
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t + Math.sin(t * Math.PI) * 10; g.fillStyle = "#3a2a20"; g.fillRect(Math.round(x), Math.round(y), 2, 2);
      if (i % 2 === 1) spr(g, base, ["flag_r", "flag_y", "flag_b"][(i >> 1) % 3], x - 2, y + 2); } }
  ["chime", "radio", "lantern", "plant", "catbed", "cushion"].forEach(k => { if (has(k)) spr(g, base, D[k][0], D[k][1], D[k][2]); });
  spr(g, base, "mug", L.mug[0], L.mug[1]);
  return c;
}
// snow settles on every surface that faces the sky (bank, hills, dock), above the given row
function snowify(g, W, maxY) {
  const id = g.getImageData(0, 0, W, maxY), d = id.data, rr = mulberry32(5);
  for (let x = 0; x < W; x++) for (let y = 1; y < maxY; y++) { const i = (y * W + x) * 4;
    if (d[i + 3] && !d[i - W * 4 + 3]) { const depth = 1 + (rr() < 0.6 ? 1 : 0) + (rr() < 0.25 ? 1 : 0);
      for (let k = 0; k < depth && y + k < maxY; k++) { const j = i + k * W * 4; if (!d[j + 3]) break; const v = k === depth - 1 ? 222 : 246; d[j] = v - 4; d[j + 1] = v; d[j + 2] = 255; } } }
  g.putImageData(id, 0, 0);
}
// the tree is drawn on its own (it reaches up into the open sky above the painting),
// twice the size of the cut-out, its trunk base kept on the bank
function drawTree(ctx, cx, cy, season) {
  const T = SC.trees[season], TK = 2, foot = [66, 198], anchor = SC.treeAnchor[season];
  ctx.drawImage(ART.img.lake_trees, T.rect[0], T.rect[1], T.rect[2], T.rect[3], foot[0] - anchor[0] * TK - cx, foot[1] - anchor[1] * TK - cy, T.rect[2] * TK, T.rect[3] * TK);
}
// the dock is drawn again in front of the fish so they swim behind its posts
let dockWinter = null;
function drawDockFront(ctx, cx, cy, season) { const [x, y] = SC.dockAt; let img = ART.img.lake_dock;
  if (season === "winter") { if (!dockWinter) { dockWinter = document.createElement("canvas"); dockWinter.width = img.width; dockWinter.height = img.height; const g = dockWinter.getContext("2d"); g.drawImage(img, 0, 0); snowify(g, img.width, 40); } img = dockWinter; }
  ctx.drawImage(img, x - cx, y - cy); }

// ---------- sky ----------
const skyCache = {};
function skyColors(hour) {
  const k = SC.sky; let a = k[0], b = k[k.length - 1];
  for (let i = 0; i < k.length - 1; i++) if (hour >= k[i][0] && hour <= k[i + 1][0]) { a = k[i]; b = k[i + 1]; break; }
  const t = (hour - a[0]) / ((b[0] - a[0]) || 1); return [1, 2, 3].map(j => mix(a[j], b[j], t));
}
function drawPaintedSky(ctx, hour, cx, cy, VW) {
  if (cy < 0) {   // open sky above the painting: the painted sky's top colour, deepening upward
    const top = ART.skyTop || (ART.skyTop = (() => { const c = document.createElement("canvas"); c.width = 1; c.height = 1; const g = c.getContext("2d"); g.drawImage(ART.img.lake_sky, 600, 1, 1, 1, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; })());
    const gr = ctx.createLinearGradient(0, 0, 0, -cy + 2); gr.addColorStop(0, mix("#2f7fd0", "#4a9be0", 0.5)); gr.addColorStop(1, top); ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, -cy + 2); }
  const sky = ART.img.lake_sky, SW = sky.width, SH = sky.height, P = SW * 2, off = ((performance.now() / 1000) * 2.5 + cx * 0.6) % P;
  for (let k = -1; k <= 1; k++) { const bx = k * P - off;
    if (bx + SW > 0 && bx < VW) ctx.drawImage(sky, 0, 0, SW, SH, bx, -cy, SW, SH);
    if (bx + P > 0 && bx + SW < VW) { ctx.save(); ctx.translate(bx + P, -cy); ctx.scale(-1, 1); ctx.drawImage(sky, 0, 0, SW, SH, 0, 0, SW, SH); ctx.restore(); } }
  const [top, mid, hor] = skyColors(hour), k = Math.min(0.85, nightness(hour) * 0.9 + (hour > 16.5 && hour < 20.5 ? 0.25 : 0) + (hour > 5 && hour < 7.5 ? 0.25 : 0));
  if (k > 0.01) { const y0 = Math.min(0, -cy), gr = ctx.createLinearGradient(0, y0 - cy * 0, 0, SC.surface - cy); gr.addColorStop(0, top); gr.addColorStop(0.6, mid); gr.addColorStop(1, hor);
    ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = gr; ctx.fillRect(0, Math.min(0, -cy), VW, SC.surface - Math.min(0, -cy) - cy + 2); ctx.restore(); }
}
function skyCanvas(hour, VW, horizon) {
  const key = Math.round(hour * 6); if (skyCache[key]) return skyCache[key];
  const [top, mid, hor] = skyColors(hour), c = document.createElement("canvas"); c.width = VW; c.height = horizon; const g = c.getContext("2d");
  const cols = [top, mix(top, mid, 0.5), mid, mix(mid, hor, 0.5), hor], bh = horizon / cols.length;
  for (let y = 0; y < horizon; y++) { const f = y / bh, i = Math.min(cols.length - 1, Math.floor(f)), n = Math.min(cols.length - 1, i + 1), fr = f - i;
    for (let x = 0; x < VW; x++) { const useN = (fr > 0.75 && (x + y) % 2 === 0) || (fr > 0.88 && (x % 2 === 0 || y % 2 === 0)); g.fillStyle = useN ? cols[n] : cols[i]; g.fillRect(x, y, 1, 1); } }
  // open water to the horizon: a pale haze band, no far shore
  for (let y = horizon - 10; y < horizon; y++) { g.fillStyle = `rgba(255,255,255,${0.04 * (y - horizon + 10)})`; g.fillRect(0, y, VW, 1); }
  const ks = Object.keys(skyCache); if (ks.length > 40) delete skyCache[ks[0]];
  return (skyCache[key] = c);
}
function lerp(a, b, t) { return a + (b - a) * Math.max(0, Math.min(1, t)); }
function ambientTint(hour) {
  if (hour >= 21.5 || hour < 4.5) return [12, 18, 52, 0.55];
  if (hour < 6.5) { const t = (hour - 4.5) / 2; return [lerp(12, 255, t), lerp(18, 150, t), lerp(52, 120, t), lerp(0.55, 0.12, t)]; }
  if (hour < 8) { const t = (hour - 6.5) / 1.5; return [255, 150, 120, lerp(0.12, 0, t)]; }
  if (hour < 17) return [0, 0, 0, 0];
  if (hour < 19) { const t = (hour - 17) / 2; return [lerp(0, 120, t), lerp(0, 50, t), lerp(0, 80, t), lerp(0, 0.22, t)]; }
  const t = (hour - 19) / 2.5; return [lerp(120, 12, t), lerp(50, 18, t), lerp(80, 52, t), lerp(0.22, 0.55, t)];
}
function nightness(hour) { return ambientTint(hour)[3] / 0.55; }
