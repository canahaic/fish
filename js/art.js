// ============================================================
// art.js — loads the art and turns a species sprite into a drawable fish.
// art/fish_sprites.webp: one hand-drawn sprite per species (faces right), positions in js/species.js (rect)
// and art/fish_sprites.json (with names and where each came from on the artist's sheets).
// Every fish is fitted into a 160 x 80 "fish box" so sizes, hooks and tanks all work in the same units.
// Colour morphs and markings are painted over the sprite per individual.
// ============================================================
const FW = 160, FH = 80;
const ART = { ready: false, scene: null, sceneImg: null, img: {} };
const ART_FILES = ["fish_sprites.webp", "scene.png", "lake_sky.png", "lake_bg.png", "lake_dock.png", "lake_trees.png", "characters.png", "museum_hall.png", "tank_styles.png"];
const ART_JSON = ["scene.json", "lake.json", "characters.json", "museum.json"];
let SC = null;

function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function loadArt() {
  const http = location.protocol.startsWith("http");
  // the embedded copy of the art is only fetched when the page is opened straight from disk
  if (!http && typeof EMBEDDED_ART === "undefined") await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "js/sheets.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const src = n => (http ? `art/${n}` : EMBEDDED_ART[n]);
  const imgs = await Promise.all(ART_FILES.map(n => loadImage(src(n))));
  ART_FILES.forEach((n, i) => { ART.img[n.replace(/\.(png|webp)$/, "")] = imgs[i]; });
  const js = await Promise.all(ART_JSON.map(async n => http ? (await fetch(`art/${n}`)).json() : EMBEDDED_ART[n]));
  ART_JSON.forEach((n, i) => { ART[n.replace(".json", "")] = js[i]; });
  ART.sceneImg = ART.img.scene;
  SC = setupScene(ART.scene, ART.lake, ART.characters); ART.ready = true;
}

// ---------- small colour helpers (used by the scene and UI too) ----------
function hexRGB(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
function mix(a, b, t) { const A = hexRGB(a), B = hexRGB(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); }

// ---------- species sprite -> fish ----------
// How each body family swims (u = 0 tail .. 1 head along the sprite):
//   tail: how far forward the wave reaches · amp: wave height (share of sprite height) · waves: waves along the body · bob: whole-body sway
const SWIM = [
  { tail: 0.72, amp: 0.055, waves: 1.6, bob: 0.015 },   // torpedo
  { tail: 0.55, amp: 0.045, waves: 1.2, bob: 0.012 },   // deep
  { tail: 0.75, amp: 0.05,  waves: 1.6, bob: 0.01 },    // bottom-hugging
  { tail: 1.0,  amp: 0.09,  waves: 1.9, bob: 0.01, eel: true },   // eel: the wave runs the whole length
  { tail: 0.6,  amp: 0.05,  waves: 1.5, bob: 0.01 },    // arrow
  { tail: 0.35, amp: 0.05,  waves: 1.0, bob: 0.025 },   // round: only the tail sculls, the body bobs
  { tail: 1.0,  amp: 0.05,  waves: 1.0, bob: 0.02, eel: true },   // ray: a slow ripple through the wings
  { tail: 1.0,  amp: 0.035, waves: 1.3, bob: 0.01, eel: true },   // flatfish: ripples along the fin fringe
  { tail: 0.3,  amp: 0.04,  waves: 0.8, bob: 0.025 },   // armoured
  { tail: 0.4,  amp: 0.03,  waves: 0.8, bob: 0.02 },    // giant (mola): slow fin beats
];
const artCache = new Map();
function hslRotate(r, g, b, deg) {   // rotate hue, keep lightness
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const m = [0.299 + 0.701 * c + 0.168 * s, 0.587 - 0.587 * c + 0.330 * s, 0.114 - 0.114 * c - 0.497 * s,
             0.299 - 0.299 * c - 0.328 * s, 0.587 + 0.413 * c + 0.035 * s, 0.114 - 0.114 * c + 0.292 * s,
             0.299 - 0.3 * c + 1.25 * s, 0.587 - 0.588 * c - 1.05 * s, 0.114 + 0.886 * c - 0.203 * s];
  return [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b];
}
const MORPH_TINT = {   // luminance -> colour
  albino:     l => [70 + 185 * l, 55 + 185 * l, 60 + 182 * l],
  melanistic: l => [8 + 70 * l * l, 10 + 74 * l * l, 16 + 96 * l * l],
  golden:     l => [60 + 195 * Math.min(1, l * 1.15), 30 + 190 * l, 4 + 120 * l * l],
};
function composeFish(ind) {
  const sp = ind.sp, mods = ind.mods || [];
  const key = `${sp.id}|${ind.morph}|${mods.join(",")}|${ind.morph === "variant" || mods.length ? ind.seed : 0}`;
  if (artCache.has(key)) return artCache.get(key);
  const [rx, ry, w, h] = sp.rect;
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(ART.img.fish_sprites, rx, ry, w, h, 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h), d = img.data, r = mulberry32((ind.seed || 1) + sp.id * 31);
  // per column: where the fish is (for anchors and markings)
  const top = new Int16Array(w).fill(-1), bot = new Int16Array(w).fill(-1);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (d[(y * w + x) * 4 + 3] > 140) { if (top[x] < 0) top[x] = y; bot[x] = y; }
  // colour morphs
  const hue = ind.morph === "variant" ? 70 + r() * 220 : 0, tint = MORPH_TINT[ind.morph];
  if (hue || tint) for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue; const R = d[i], G = d[i + 1], B = d[i + 2];
    let o = hue ? hslRotate(R, G, B, hue) : tint(Math.pow((0.3 * R + 0.59 * G + 0.11 * B) / 255, 0.9));
    d[i] = Math.max(0, Math.min(255, o[0])); d[i + 1] = Math.max(0, Math.min(255, o[1])); d[i + 2] = Math.max(0, Math.min(255, o[2]));
  }
  // markings, kept to the middle of the body so they read as part of the fish
  const inBody = (x, y) => x > 0 && x < w && top[x] >= 0 && y > top[x] + (bot[x] - top[x]) * 0.18 && y < top[x] + (bot[x] - top[x]) * 0.78;
  const paint = (x, y, col, a) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; if (d[i + 3] < 200) return;
    for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * (1 - a) + col[k] * a; };
  if (mods.includes("spots")) for (let n = 0; n < 26; n++) { const x = Math.floor(w * (0.22 + r() * 0.55)), y = Math.floor(top[x] + (bot[x] - top[x]) * (0.2 + r() * 0.5));
    if (!inBody(x, y)) continue; const rad = 1 + (r() < 0.4 ? 1 : 0);
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) if (dx * dx + dy * dy <= rad * rad + 0.5) paint(x + dx, y + dy, [245, 240, 220], 0.75); }
  if (mods.includes("stripes")) { const n = 4 + Math.floor(r() * 3), x0 = w * 0.22, x1 = w * 0.78;
    for (let k = 0; k < n; k++) { const xc = Math.round(x0 + (x1 - x0) * (k + 0.5) / n); for (let x = xc - 1; x <= xc + 1; x++) for (let y = 0; y < h; y++) if (inBody(x, y)) paint(x, y, [20, 22, 28], 0.45); } }
  if (mods.includes("scar")) { const x = Math.floor(w * (0.4 + r() * 0.2)), y0 = top[x] + Math.floor((bot[x] - top[x]) * 0.3);
    for (let k = 0; k < Math.max(5, h * 0.25); k++) { paint(x + Math.round(k * 0.6), y0 + k, [235, 225, 215], 0.8); paint(x + Math.round(k * 0.6) + 1, y0 + k, [120, 90, 90], 0.35); } }
  g.putImageData(img, 0, 0);
  // fit into the fish box; anchors are in box units (0..FW, 0..FH)
  const k = Math.min(FW / w, FH / h), ox = (FW - w * k) / 2, oy = (FH - h * k) / 2, box = (x, y) => ({ x: ox + x * k, y: oy + y * k });
  let mx = w - 1; while (mx > 0 && top[mx] < 0) mx--;
  const mouth = box(mx, (top[mx] + bot[mx]) / 2), ex = Math.floor(w * 0.86), eye = box(ex, top[ex] + (bot[ex] - top[ex]) * 0.35);
  const hx = Math.floor(w * 0.8), anchors = { mouth, eye, top: box(hx, top[hx]) };
  if (sp.head === 8) anchors.lure = box(Math.floor(w * 0.85), Math.max(0, top[Math.floor(w * 0.85)] - 3));   // anglers & frogfish: the lure
  const out = { canvas: c, w, h, k, anchors, swim: SWIM[sp.body] || SWIM[0], glow: mods.includes("glow") ? makeGlow(c, "#bff3ff") : null };
  if (artCache.size > 400) artCache.delete(artCache.keys().next().value);
  artCache.set(key, out); return out;
}
function makeGlow(src, color) {
  const c = document.createElement("canvas"); c.width = src.width + 16; c.height = src.height + 16; const g = c.getContext("2d");
  g.filter = "blur(4px)"; g.drawImage(src, 8, 8); g.filter = "none"; g.globalCompositeOperation = "source-in"; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}
function silhouetteOf(fish) {
  if (fish._sil) return fish._sil;
  const c = document.createElement("canvas"); c.width = fish.w; c.height = fish.h; const ctx = c.getContext("2d");
  ctx.drawImage(fish.canvas, 0, 0); ctx.globalCompositeOperation = "source-in"; ctx.fillStyle = "#06182b"; ctx.fillRect(0, 0, fish.w, fish.h);
  return (fish._sil = c);
}
// Swimming: the sprite is cut into 2px columns and each column rides a travelling wave (head steady, tail whips;
// eels and rays ripple all the way along). The waved frame is built at full opacity on a scratch canvas,
// then drawn once, so semi-transparent shadows never double up where strips overlap (no flicker).
const waveBuf = typeof document !== "undefined" ? document.createElement("canvas") : null;
function drawFish(ctx, fish, x, y, o = {}) {
  const s = (o.scale || 1) * fish.k, f = o.facing || 1, amp = o.amp == null ? 1 : o.amp, ph = o.phase || 0, A = o.alpha == null ? 1 : o.alpha;
  const src = o.silhouette ? silhouetteOf(fish) : fish.canvas, w = fish.w, h = fish.h, S = fish.swim, pad = Math.ceil(h * 0.35) + 4;
  if (waveBuf.width < w + 8 || waveBuf.height < h + pad * 2) { waveBuf.width = Math.max(waveBuf.width, w + 8); waveBuf.height = Math.max(waveBuf.height, h + pad * 2); }
  const b = waveBuf.getContext("2d"); b.clearRect(0, 0, w + 8, h + pad * 2);
  const bob = Math.sin(ph * 0.5) * h * S.bob;
  for (let sx = 0; sx < w; sx += 2) {
    const u = sx / w, kk = S.eel ? 0.3 + 0.7 * (1 - u) : Math.pow(Math.max(0, (S.tail - u) / S.tail), 1.6);
    const off = Math.round(Math.sin(ph - u * S.waves * 6.283) * S.amp * h * amp * kk + bob);
    b.drawImage(src, sx, 0, 2, h, sx + 4, pad + off, 2, h);
  }
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(f * s, s); if (o.tilt) ctx.rotate(o.tilt);
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";   // painted art: smooth scaling
  if (fish.glow && !o.silhouette) { ctx.globalAlpha = A * (0.5 + 0.4 * Math.sin(ph * 0.5)); ctx.drawImage(fish.glow, -w / 2 - 8, -h / 2 - 8); }
  ctx.globalAlpha = A; ctx.drawImage(waveBuf, 0, 0, w + 8, h + pad * 2, -w / 2 - 4, -h / 2 - pad, w + 8, h + pad * 2);
  ctx.imageSmoothingEnabled = sm; ctx.restore();
}
function anchorWorld(a, x, y, scale, facing) { return { x: x + (a.x - FW / 2) * scale * facing, y: y + (a.y - FH / 2) * scale }; }
// fish portraits in the UI are alive: they idle-swim, and wiggle when you tap them
const LIVE = new Set(); let liveRaf = 0;
function fishThumb(ind, w = 64, h = 40, bg, wiggleNow) {
  const c = document.createElement("canvas"), k = Math.max(1, Math.floor(Math.min(w / FW, h / FH) * 2)); c.width = (FW + 16) * k; c.height = (FH + 24) * k;
  c.className = "px live"; c._ind = ind; c._k = k; c._bg = bg; c._wig = wiggleNow ? 1.2 : 0; c._ph = Math.random() * 6;
  c.addEventListener("pointerdown", () => { c._wig = 1; });
  LIVE.add(c); drawLive(c, 0); if (!liveRaf) liveRaf = requestAnimationFrame(liveLoop);
  return c;
}
function drawLive(c, dt) {
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0);
  if (c._bg) { g.fillStyle = c._bg; g.fillRect(0, 0, c.width, c.height); } else g.clearRect(0, 0, c.width, c.height);
  const w = Math.max(0, c._wig); c._wig -= dt; c._ph += dt * (2.5 + w * 18);
  drawFish(g, composeFish(c._ind), c.width / 2, c.height / 2, { scale: c._k, phase: c._ph, amp: 0.45 + w * 2.6, tilt: w > 0 ? Math.sin(c._ph * 0.7) * 0.18 * w : 0 });
}
let liveLast = 0;
function liveLoop(now) {
  const dt = Math.min(0.05, liveLast ? (now - liveLast) / 1000 : 0.016); liveLast = now;
  for (const c of LIVE) {
    if (!c.isConnected) { LIVE.delete(c); continue; }
    const r = c.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || r.width === 0) continue;
    drawLive(c, dt);
  }
  liveRaf = LIVE.size ? requestAnimationFrame(liveLoop) : 0; if (!liveRaf) liveLast = 0;
}
