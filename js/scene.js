// ============================================================
// scene.js — builds the lake from the hand-drawn sprites in art/scene.png
// using the layout in art/scene.json, per season; draws sky and lighting
// for the time of day.
// ============================================================
const SEASON_NAMES = ["spring", "summer", "autumn", "winter"];
let SC = null;                       // scene.json
const atlasCache = {};               // "season" / "season-dark" -> recoloured atlas canvas

function lerpPts(pts, v, ai, bi) {   // piecewise-linear through hand-placed control points
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if ((v >= a[ai] && v <= b[ai]) || (v <= a[ai] && v >= b[ai])) { const t = (v - a[ai]) / ((b[ai] - a[ai]) || 1); return a[bi] + (b[bi] - a[bi]) * t; }
  }
  return v < pts[0][ai] ? pts[0][bi] : pts[pts.length - 1][bi];
}
function bankEdgeX(y) { return y < SC.surface ? SC.bankEdge[0][0] : lerpPts(SC.bankEdge, y, 1, 0); }
const BED_CACHE = [];
function bedY(x) {
  x = Math.max(0, Math.min(SC.world[0] - 1, Math.round(x)));
  if (BED_CACHE[x] != null) return BED_CACHE[x];
  let y;
  if (x < SC.bankEdge[0][0]) y = SC.surface;
  else if (x <= SC.bed[0][0]) y = Math.round(lerpPts(SC.bankEdge, x, 0, 1));
  else y = Math.round(lerpPts(SC.bed, x, 0, 1));
  return (BED_CACHE[x] = y);
}

function recolor(img, map) {
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const x = c.getContext("2d"); x.drawImage(img, 0, 0);
  if (!map || !Object.keys(map).length) return c;
  const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
  const lut = {}; for (const k in map) lut[k.toLowerCase()] = map[k] ? hexRGB(map[k]) : null;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const h = "#" + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, "0")).join("");
    if (h in lut) { const c2 = lut[h]; if (!c2) d[i + 3] = 0; else { d[i] = c2[0]; d[i + 1] = c2[1]; d[i + 2] = c2[2]; } }
  }
  x.putImageData(id, 0, 0); return c;
}
function seasonAtlas(season, dark) {
  const key = season + (dark ? "-dark" : "");
  if (atlasCache[key]) return atlasCache[key];
  let map = Object.assign({}, SC.seasons[season]);
  if (dark) { // back leaves one step darker, then the season's colours
    const m = {}; for (const k in SC.dark) { const to = SC.dark[k]; m[k] = to in (SC.seasons[season] || {}) ? SC.seasons[season][to] : to; }
    for (const k in map) if (!(k in m)) m[k] = map[k]; map = m;
  }
  return (atlasCache[key] = recolor(ART.sceneImg, map));
}
function spr(ctx, atlas, name, x, y, flip) {
  const r = SC.sprites[name]; if (!r) return;
  if (flip) { ctx.save(); ctx.translate(Math.round(x) + r[2], Math.round(y)); ctx.scale(-1, 1); ctx.drawImage(atlas, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); ctx.restore(); }
  else ctx.drawImage(atlas, r[0], r[1], r[2], r[3], Math.round(x), Math.round(y), r[2], r[3]);
}
function sprSize(name) { const r = SC.sprites[name]; return r ? { w: r[2], h: r[3] } : { w: 0, h: 0 }; }
function tileX(ctx, atlas, name, x0, x1, y) { const w = sprSize(name).w; for (let x = x0; x < x1; x += w) spr(ctx, atlas, name, x, y); }

// ---------- the static world for one season (sky is drawn separately) ----------
function buildWorld(season, spot, decor) {
  const [W, H] = SC.world, SURF = SC.surface, L = SC.layout, A = seasonAtlas(season), AD = seasonAtlas(season, true), base = ART.sceneImg;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
  // horizon: far hills and treeline
  tileX(g, base, "hills", 0, W, SURF - 17); tileX(g, A, "treeline", 0, W, SURF - 10);
  // water: hand-picked bands, tinted a little by the spot, with a checker dither between bands
  const pal = BIOMES[spot].pal, bands = SC.water.map((col, i) => mix(col, pal[Math.min(7, 2 + i)], 0.1)), bandH = (H - SURF) / bands.length;
  for (let y = SURF; y < H; y++) {
    const f = (y - SURF) / bandH, i = Math.min(bands.length - 1, Math.floor(f)), frac = f - i;
    for (let x = 0; x < W; x++) {
      if (y >= bedY(x)) continue;
      const next = Math.min(bands.length - 1, i + 1), useNext = frac > 0.8 && ((x + y) % 2 === 0) || frac > 0.9 && ((x + y) % 2 === 1 || x % 2 === 0);
      g.fillStyle = useNext ? bands[next] : bands[i]; g.fillRect(x, y, 1, 1);
    }
  }
  g.fillStyle = "#d9f3ff"; g.fillRect(bankEdgeX(SURF), SURF, W, 1); g.fillStyle = "#93d8f7"; g.fillRect(bankEdgeX(SURF), SURF + 1, W, 1);
  // ground: one hand-drawn earth tile under the bank and the lake bed, cut along the hand-placed edges
  const earth = document.createElement("canvas"); earth.width = W; earth.height = H; const eg = earth.getContext("2d");
  for (let y = SC.grassY; y < H; y += 24) for (let x = 0; x < W; x += 32) spr(eg, base, "earth", x, y);
  eg.globalCompositeOperation = "destination-in"; eg.fillStyle = "#000"; eg.beginPath(); eg.moveTo(0, SC.grassY + 4); eg.lineTo(SC.bankEdge[0][0], SC.grassY + 4);
  for (let x = SC.bankEdge[0][0]; x <= W; x++) eg.lineTo(x, bedY(x)); eg.lineTo(W, H); eg.lineTo(0, H); eg.closePath(); eg.fill();
  g.drawImage(earth, 0, 0);
  // darker as it goes deeper
  for (let y = SURF; y < H; y += 1) { g.fillStyle = `rgba(30,15,5,${Math.min(0.45, (y - SURF) / 500)})`; g.fillRect(0, y, W, 1); }
  // sand crust on the lake bed + dark lip along the bank wall
  for (let x = SC.bankEdge[0][0]; x < W; x++) { const top = bedY(x); g.fillStyle = "#e6d3a8"; g.fillRect(x, top, 1, 1); g.fillStyle = "#c9ae7c"; g.fillRect(x, top + 1, 1, 1); g.fillStyle = "rgba(90,60,30,0.6)"; g.fillRect(x, top + 2, 1, 1); }
  g.fillStyle = "#3e2614"; for (let y = SURF; y < SC.bed[0][1]; y++) { const x = Math.round(bankEdgeX(y)); g.fillRect(x, y, 2, 1); }
  (L.bankBits || []).forEach(([n, x, y]) => spr(g, base, n, x, y));
  tileX(g, A, "grass_top", 0, SC.bankEdge[0][0] + 4, SC.grassY - 2);
  // lily stems down to the bed
  L.lily.forEach(([lx], i) => { const x0 = lx + 7, bot = bedY(x0); g.fillStyle = "#2f6e3a"; for (let y = SURF + 2; y < bot; y++) g.fillRect(Math.round(x0 + Math.sin(y * 0.05 + i) * 2), y, 1, 1); });
  // bed details
  L.boat && spr(g, base, "boat", L.boat[0], bedY(L.boat[0] + 16) + L.boat[1]);
  (L.bedPlants || []).forEach(([x, dy]) => spr(g, base, "bed_plant", x, bedY(x + 6) + dy));
  (L.shells || []).forEach(([x, dy]) => spr(g, base, "shell", x, bedY(x + 2) + dy));
  (L.pebbles || []).forEach(([x, dy]) => spr(g, base, "pebbles", x, bedY(x + 8) + dy));
  // rocks, log, cattails, bush, flowers
  L.rocks.forEach(([n, x, dy]) => spr(g, base, n, x, bedY(x + 5) + dy));
  spr(g, base, "log", L.log[0], bedY(L.log[0] + 18) + L.log[1]);
  L.cattails.forEach(([x, y]) => spr(g, A, "cattails", x, y));
  L.bushes.forEach(([x, y]) => spr(g, A, "bush", x, y));
  L.flowers.forEach(([x, y]) => spr(g, A, "flowers", x, y));
  // tree: trunk, branches, crown (back clusters darker)
  const T = L.tree;
  for (let y = T.trunkTop; y < SC.grassY - 6; y += 8) { spr(g, A, "bark", T.x, y); spr(g, A, "bark", T.x + 7, y + 4); }
  spr(g, A, "roots", T.x - 2, SC.grassY - 8);
  T.branches.forEach(([n, x, y]) => spr(g, A, n, x, y));
  if (season === "winter") {   // bare crown: taller trunk with branches growing out of it
    for (let y = T.trunkTop - 24; y < T.trunkTop; y += 8) spr(g, A, "bark", T.x + 4, y);
    spr(g, A, "branch_r", T.x + 13, T.trunkTop - 30); spr(g, A, "branch_l", T.x - 11, T.trunkTop - 20); spr(g, A, "branch_r", T.x + 13, T.trunkTop - 10); spr(g, A, "branch_l", T.x - 11, T.trunkTop + 2); }
  const leaf2 = (SC.seasons[season] || {})[SC.leafColors[1]];
  if (season !== "winter" && T.crown) { g.fillStyle = leaf2 || SC.leafColors[1]; g.beginPath(); T.crown.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill();
    // crisp the antialiased fill edge back to pixels
    const id = g.getImageData(0, 0, 100, 90), d = id.data; for (let i = 3; i < d.length; i += 4) if (d[i] && d[i] < 255) { d[i] = d[i] > 127 ? 255 : 0; } g.putImageData(id, 0, 0); }
  T.leaves.forEach(([n, x, y, layer]) => spr(g, layer === 0 ? AD : A, n, x, y));
  // dock: posts into the water, deck, end post
  const [dx0, dx1, dy] = SC.deck;
  L.posts.forEach(px => { for (let y = dy + 6; y < bedY(px + 3) + 2; y += 6) spr(g, base, "post", px, y); });
  g.fillStyle = "rgba(10,30,60,0.35)"; L.posts.forEach(px => g.fillRect(px, SURF, 6, bedY(px + 3) + 2 - SURF));
  (L.braces || []).forEach(([x, y]) => spr(g, base, "brace", x, y));
  tileX(g, base, "deck", dx0, dx1, dy); spr(g, base, "deck_end", dx1, dy);
  spr(g, base, "post_top", dx1 - 2, dy - 6);
  // museum decorations
  const D = L.decor, has = k => decor.includes(k);
  if (has("bunting")) { const [[ax, ay], [bx, by]] = D.bunting; const n = 9;
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t + Math.sin(t * Math.PI) * 6; g.fillStyle = "#3a2a20"; g.fillRect(Math.round(x), Math.round(y), 1, 1);
      if (i % 2 === 1) spr(g, base, ["flag_r", "flag_y", "flag_b"][(i >> 1) % 3], x - 1, y + 1); } }
  if (has("chime")) spr(g, base, D.chime[0], D.chime[1], D.chime[2]);
  if (has("radio")) spr(g, base, D.radio[0], D.radio[1], D.radio[2]);
  if (has("lantern")) spr(g, base, D.lantern[0], D.lantern[1], D.lantern[2]);
  if (has("plant")) spr(g, base, D.plant[0], D.plant[1], D.plant[2]);
  if (has("catbed")) spr(g, base, D.catbed[0], D.catbed[1], D.catbed[2]);
  if (has("cushion")) spr(g, base, D.cushion[0], D.cushion[1], D.cushion[2]);
  spr(g, base, "mug", L.mug[0], L.mug[1]);
  // winter: snow settles on everything above the water
  if (season === "winter") {
    const id = g.getImageData(0, 0, W, SURF), d = id.data;
    for (let x = 0; x < W; x++) for (let y = 1; y < SURF; y++) { const i = (y * W + x) * 4; if (d[i + 3] && !d[i - W * 4 + 3]) { d[i] = 244; d[i + 1] = 248; d[i + 2] = 252; if (y + 1 < SURF && d[i + W * 4 + 3] && (x % 3)) { const j = i + W * 4; d[j] = 226; d[j + 1] = 236; d[j + 2] = 244; } } }
    g.putImageData(id, 0, 0);
  }
  return c;
}

// ---------- sky ----------
const skyCache = {};
function skyColors(hour) {
  const k = SC.sky; let a = k[0], b = k[k.length - 1];
  for (let i = 0; i < k.length - 1; i++) if (hour >= k[i][0] && hour <= k[i + 1][0]) { a = k[i]; b = k[i + 1]; break; }
  const t = (hour - a[0]) / ((b[0] - a[0]) || 1);
  return [1, 2, 3].map(j => mix(a[j], b[j], t));
}
function skyCanvas(hour, VW, horizon) {
  const key = Math.round(hour * 6); if (skyCache[key]) return skyCache[key];
  const [top, mid, hor] = skyColors(hour), c = document.createElement("canvas"); c.width = VW; c.height = horizon; const g = c.getContext("2d");
  const cols = [top, mix(top, mid, 0.5), mid, mix(mid, hor, 0.5), hor], bh = horizon / cols.length;
  for (let y = 0; y < horizon; y++) { const f = y / bh, i = Math.min(cols.length - 1, Math.floor(f)), n = Math.min(cols.length - 1, i + 1), fr = f - i;
    for (let x = 0; x < VW; x++) { const useN = (fr > 0.75 && (x + y) % 2 === 0) || (fr > 0.88 && (x % 2 === 0 || y % 2 === 0)); g.fillStyle = useN ? cols[n] : cols[i]; g.fillRect(x, y, 1, 1); } }
  const ks = Object.keys(skyCache); if (ks.length > 40) delete skyCache[ks[0]];
  return (skyCache[key] = c);
}
// darkness over the whole view for the hour (night is deep blue, dusk warm, dawn rosy)
function ambientTint(hour) {
  if (hour >= 21.5 || hour < 4.5) return [12, 18, 52, 0.55];
  if (hour < 6.5) { const t = (hour - 4.5) / 2; return [lerp(12, 255, t), lerp(18, 150, t), lerp(52, 120, t), lerp(0.55, 0.12, t)]; }
  if (hour < 8) { const t = (hour - 6.5) / 1.5; return [255, 150, 120, lerp(0.12, 0, t)]; }
  if (hour < 17) return [0, 0, 0, 0];
  if (hour < 19) { const t = (hour - 17) / 2; return [lerp(0, 120, t), lerp(0, 50, t), lerp(0, 80, t), lerp(0, 0.22, t)]; }
  const t = (hour - 19) / 2.5; return [lerp(120, 12, t), lerp(50, 18, t), lerp(80, 52, t), lerp(0.22, 0.55, t)];
}
function lerp(a, b, t) { return a + (b - a) * Math.max(0, Math.min(1, t)); }
function nightness(hour) { return ambientTint(hour)[3] / 0.55; }
