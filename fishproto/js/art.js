// ============================================================
// art.js — loads the sprite sheets and assembles fish from parts.
// art/fish_parts.png: 10 x 4 cells of 64x80 (tails, bodies, heads, modifiers),
// painted in gray (recoloured per fish) with marker pixels for anchors.
// See tools/fish_painter.js for the colour key.
// ============================================================
const FW = 160, FH = 80, CW = 64, CH = 80;
const PART_OFF = [-4, 48, 96];
const MOD_INDEX = { antennae: 0, fangs: 1, tallDorsal: 2, scar: 3 };
const ART = { ready: false, parts: null, scene: null, sceneImg: null, img: {} };
const ART_FILES = ["fish_parts.png", "scene.png", "lake_sky.png", "lake_bg.png", "lake_dock.png", "lake_trees.png", "characters.png", "museum_hall.png", "tank_styles.png"];
const ART_JSON = ["scene.json", "lake.json", "characters.json", "museum.json"];
let SC = null;

function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function loadArt() {
  const http = location.protocol.startsWith("http");
  // the embedded copy of the art (1 MB) is only fetched when the page is opened straight from disk
  if (!http && typeof EMBEDDED_ART === "undefined") await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "js/sheets.js"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const src = n => (http ? `art/${n}` : EMBEDDED_ART[n]);
  const imgs = await Promise.all(ART_FILES.map(n => loadImage(src(n))));
  ART_FILES.forEach((n, i) => { ART.img[n.replace(".png", "")] = imgs[i]; });
  const js = await Promise.all(ART_JSON.map(async n => http ? (await fetch(`art/${n}`)).json() : EMBEDDED_ART[n]));
  ART_JSON.forEach((n, i) => { ART[n.replace(".json", "")] = js[i]; });
  ART.sceneImg = ART.img.scene;
  SC = setupScene(ART.scene, ART.lake, ART.characters); ART.parts = decodeParts(ART.img.fish_parts); ART.ready = true;
}
function decodeParts(img) {
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const x = c.getContext("2d"); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, cells = [];
  for (let row = 0; row < 4; row++) { cells[row] = [];
    for (let col = 0; col < 10; col++) {
      const cell = { shade: new Int8Array(CW * CH).fill(-1), tag: new Uint8Array(CW * CH), anchors: {} }, markers = [];
      for (let y = 0; y < CH; y++) for (let xx = 0; xx < CW; xx++) {
        const i = ((row * CH + y) * img.width + col * CW + xx) * 4; if (d[i + 3] < 128) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2], k = y * CW + xx;
        if (r === 255 && g === 0 && b === 255) { cell.shade[k] = 0; cell.tag[k] = 6; cell.anchors.eye = { x: xx, y }; continue; }
        if (r === 0 && g === 255 && b === 255) { markers.push(["mouth", xx, y, k]); continue; }
        if (r === 255 && g === 255 && b === 0) { markers.push(["top", xx, y, k]); continue; }
        if (r === 0 && g === 255 && b === 0) { markers.push(["dorsal", xx, y, k]); continue; }
        if (r === 255 && g === 255 && b === 255) { cell.shade[k] = 7; cell.tag[k] = 2; continue; }
        if (r === 190 && g === 255 && b === 255) { cell.shade[k] = 7; cell.tag[k] = 2; cell.anchors.glowEye = true; continue; }
        if (r === 240 && g === 240 && b === 255) { cell.shade[k] = 7; cell.tag[k] = 4; continue; }
        if (r === 255 && g === 255 && b === 170) { cell.shade[k] = 7; cell.tag[k] = 3; (cell.lure = cell.lure || []).push([xx, y]); continue; }
        cell.shade[k] = Math.max(0, Math.min(7, Math.round((r - 16) / 32))); cell.tag[k] = (g < r * 0.75) ? 5 : 0;
      }
      for (const [name, mx, my, k] of markers) {
        cell.anchors[name] = { x: mx, y: my };
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [mx + dx, my + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < CW && b < CH).map(([a, b]) => b * CW + a).filter(j => cell.shade[j] >= 0);
        if (nb.length >= 2) { cell.shade[k] = cell.shade[nb[0]]; cell.tag[k] = cell.tag[nb[0]]; }
      }
      { let x0 = CW, x1 = -1, y0 = CH, y1 = -1; for (let y = 0; y < CH; y++) for (let xx = 0; xx < CW; xx++) if (cell.shade[y * CW + xx] >= 0) { x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        cell.box = { x0, x1, y0, y1 }; }
      if (cell.lure) { const n = cell.lure.length; cell.anchors.lure = { x: cell.lure.reduce((s, p) => s + p[0], 0) / n, y: cell.lure.reduce((s, p) => s + p[1], 0) / n }; }
      cells[row][col] = cell;
    } }
  return cells;
}
function blitCell(g, cell, ox, oy, part) {
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const k = y * CW + x; if (cell.shade[k] < 0) continue;
    const fx = x + ox, fy = y + oy; if (fx < 0 || fy < 0 || fx >= FW || fy >= FH) continue; const i = fy * FW + fx; g.shade[i] = cell.shade[k]; g.tag[i] = cell.tag[k]; if (part) g.part[i] = part; }
}
// longest filled run in one column of the grid (ignores thin spines, whiskers)
function coreRun(g, x) { let best = null, start = -1;
  for (let y = 0; y <= FH; y++) { const on = y < FH && g.shade[y * FW + x] >= 0;
    if (on && start < 0) start = y; if (!on && start >= 0) { if (!best || y - 1 - start > best[1] - best[0]) best = [start, y - 1]; start = -1; } }
  return best; }
// soften the texture step across a joint (narrow 3x3 average of plain shaded pixels)
function blendSeam(g, seam, half) { const src = g.shade.slice();
  for (let x = Math.max(1, seam - half); x <= Math.min(FW - 2, seam + half); x++) for (let y = 1; y < FH - 1; y++) { const i = y * FW + x; if (src[i] < 0 || g.tag[i]) continue;
    let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = i + dy * FW + dx; if (src[j] >= 0 && !g.tag[j]) { s += src[j]; n++; } }
    g.shade[i] = Math.round(s / n); } }
// a soft gill line over the body/head joint, so the join reads as anatomy
function gillLine(g, seam) { const col = coreRun(g, Math.min(FW - 1, seam + 2)); if (!col) return; const h = col[1] - col[0], top = col[0] + Math.floor(h * 0.18), bot = col[1] - Math.floor(h * 0.22);
  for (let y = top; y <= bot; y++) { const t = (y - top) / Math.max(1, bot - top), x = seam + 2 + Math.round(3.5 * Math.sin(Math.PI * t)), i = y * FW + x;
    if (x < 0 || x >= FW - 1 || g.shade[i] < 0 || g.tag[i]) continue; g.shade[i] = Math.max(1, g.shade[i] - 2); if (g.shade[i + 1] >= 0 && !g.tag[i + 1]) g.shade[i + 1] = Math.min(6, g.shade[i + 1] + 1); } }
function assembleGrid(ind) {
  const sp = ind.sp, P = ART.parts, g = { shade: new Int8Array(FW * FH).fill(-1), tag: new Uint8Array(FW * FH), part: new Uint8Array(FW * FH) };
  blitCell(g, P[0][sp.tail], PART_OFF[0], 0, 1); blitCell(g, P[1][sp.body], PART_OFF[1], 0, 2); blitCell(g, P[2][sp.head], PART_OFF[2], 0, 3);
  const s1 = PART_OFF[1] + P[1][sp.body].box.x0 + 2, s2 = PART_OFF[2] + P[2][sp.head].box.x0 + 1;
  blendSeam(g, s1, 2); blendSeam(g, s2, 3); gillLine(g, s2);
  const sh = (a, off) => a && { x: a.x + off, y: a.y }, hb = P[2][sp.head].anchors, bb = P[1][sp.body].anchors;
  g.anchors = { eye: sh(hb.eye, PART_OFF[2]), mouth: sh(hb.mouth, PART_OFF[2]) || { x: 150, y: 42 }, top: sh(hb.top, PART_OFF[2]) || { x: 128, y: 26 },
    lure: sh(hb.lure, PART_OFF[2]), glowEye: hb.glowEye, dorsal: sh(bb.dorsal, PART_OFF[1]) || { x: 80, y: 22 } };
  // modifiers: dorsal & antennae grow up from their anchor, fangs hang from the mouth, a scar sits on the flank
  const m = ind.mods || [], at = (name, a, mode) => { const c = P[3][MOD_INDEX[name]], b = c.box; if (b.x1 < 0) return;
    const ax = Math.round(a.x), ay = Math.round(a.y), cxm = (b.x0 + b.x1) >> 1;
    const ox = mode === "fang" ? ax - b.x1 + 1 : ax - cxm, oy = mode === "up" ? ay - b.y1 : mode === "fang" ? ay - b.y0 : ay - ((b.y0 + b.y1) >> 1);
    blitCell(g, c, ox, oy, 0); };
  if (m.includes("tallDorsal")) at("tallDorsal", g.anchors.dorsal, "up");
  if (m.includes("antennae")) at("antennae", g.anchors.top, "up");
  if (m.includes("fangs")) at("fangs", { x: g.anchors.mouth.x - 3, y: g.anchors.mouth.y + 1 }, "fang");
  for (let i = 0; i < FW * FH; i++) { if (g.part[i] !== 2 || g.tag[i] || g.shade[i] < 0) continue; const x = i % FW, y = (i / FW) | 0;
    if (m.includes("stripes") && x % 12 < 3 && x > 60 && x < 104) g.shade[i] = 1;
    if (m.includes("spots") && hash2((x >> 1) + (ind.seed || 0) % 97, y >> 1) < 0.08) g.shade[i] = 6; }
  if (m.includes("scar")) at("scar", { x: 64 + ((ind.seed || 0) % 16), y: 36 }, "mid");
  return g;
}
function hexRGB(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function mix(a, b, t) { const A = hexRGB(a), B = hexRGB(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); }
const artCache = new Map();
function composeFish(ind) {
  const key = `${ind.sp.id}|${ind.morph}|${(ind.mods || []).join(",")}|${ind.seed}`;
  if (artCache.has(key)) return artCache.get(key);
  const g = assembleGrid(ind), pal = fishPalette(ind), P = pal.ramp.map(hexRGB), P2 = (pal.ramp2 || pal.ramp).map(hexRGB), PB = (pal.belly || pal.ramp).map(hexRGB),
    A = pal.accent.map(hexRGB), RED = hexRGB("#e63946"), pat = pal.pattern || { kind: "plain" };
  const c = document.createElement("canvas"); c.width = FW; c.height = FH;
  const ctx = c.getContext("2d"), img = ctx.createImageData(FW, FH), d = img.data, filled = i => g.shade[i] >= 0, mods = ind.mods || [];
  // per column: the main mass (core) vs fins and spines sticking out of it
  const core = []; for (let x = 0; x < FW; x++) core[x] = coreRun(g, x);
  const body0 = PART_OFF[1] + 8, body1 = PART_OFF[1] + 60, seed = ind.sp.id * 13 + 7;
  const clampS = v => Math.max(1, Math.min(6, v));
  for (let i = 0; i < FW * FH; i++) {
    const x = i % FW, y = (i / FW) | 0; let col = null;
    if (filled(i)) { const t = g.tag[i], s = g.shade[i], cr = core[x], part = g.part[i];
      if (t === 2) col = mods.includes("redEyes") ? RED : g.anchors.glowEye ? A[2] : P[7];
      else if (t === 6) col = P[0]; else if (t === 3 || t === 4) col = P[7];
      else if (t === 5) col = A[Math.min(2, Math.max(0, s - 5))];
      else {
        const inCore = cr && y >= cr[0] && y <= cr[1], fin = part === 1 || part === 0 || !inCore;
        if (fin) {   // fins and the tail in the second colour, lighter at the edges
          const edge = pat.edge && !(filled(i - 1) && filled(i + 1) && filled(i - FW) && filled(i + FW));
          col = edge ? A[1] : P2[clampS(s)];
        } else {
          const tt = (y - cr[0]) / Math.max(1, cr[1] - cr[0]);
          let ss = clampS(s + (tt < 0.28 ? -1 : 0)), R = tt > 0.7 ? PB : P;       // darker back, pale belly
          const onBody = x >= body0 && x <= body1 && tt > 0.08 && tt < 0.92;
          switch (pat.kind) {
            case "spots": if (onBody && tt < 0.75 && hash2((x >> 2) + seed, (y >> 2)) < pat.size * 2.2 && hash2(x + seed, y) < 0.85) { R = P2; ss = clampS(s + 1); } break;
            case "bands": if (onBody && (x - body0) % (pat.period + 6) < 4) { R = P2; ss = clampS(s - 1); } break;
            case "stripe": if (Math.abs(tt - 0.46) < 0.07 && x > body0 - 20) { R = P2; ss = clampS(s + 1); } break;
            case "speckle": if (onBody && hash2(x + seed, y * 3) < 0.12) ss = clampS(s - 2); break;
            case "saddle": if (tt < 0.45 && onBody && ((x - body0) % (pat.period * 2 + 8)) < pat.period) { R = P2; ss = clampS(s - 1); } break;
            case "fade": { const k = Math.max(0, Math.min(1, (x - 20) / (FW - 40))); if (hash2(x, y + seed) < 1 - k) R = tt > 0.7 ? PB : P2; break; }
          }
          col = R[ss];
        }
      }
    } else if ((x > 0 && filled(i - 1)) || (x < FW - 1 && filled(i + 1)) || (y > 0 && filled(i - FW)) || (y < FH - 1 && filled(i + FW))) col = P[0];
    if (col) { d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255; }
  }
  ctx.putImageData(img, 0, 0);
  const glows = mods.includes("glow") || ind.sp.tail === 9 || ind.sp.body === 8;
  const out = { canvas: c, anchors: g.anchors, glow: glows ? makeGlow(c, pal.accent[1]) : null };
  if (artCache.size > 400) artCache.delete(artCache.keys().next().value);
  artCache.set(key, out); return out;
}
function makeGlow(src, color) {
  const c = document.createElement("canvas"); c.width = FW + 8; c.height = FH + 8; const ctx = c.getContext("2d");
  const sd = src.getContext("2d").getImageData(0, 0, FW, FH).data; ctx.fillStyle = color; ctx.globalAlpha = 0.35;
  for (let y = 0; y < FH; y += 2) for (let x = 0; x < FW; x += 2) if (sd[(y * FW + x) * 4 + 3]) ctx.fillRect(x + 1, y + 1, 6, 6);
  return c;
}
function silhouetteOf(fish) {
  if (fish._sil) return fish._sil;
  const c = document.createElement("canvas"); c.width = FW; c.height = FH; const ctx = c.getContext("2d");
  ctx.drawImage(fish.canvas, 0, 0); ctx.globalCompositeOperation = "source-in"; ctx.fillStyle = "#06182b"; ctx.fillRect(0, 0, FW, FH);
  return (fish._sil = c);
}
// one spine wave for the whole fish (head steady, tail whips).
// The waved frame is built at full opacity on a scratch canvas, then drawn once,
// so semi-transparent shadows never double up where strips overlap (no flicker).
const waveBuf = (() => { const c = typeof document !== "undefined" ? document.createElement("canvas") : null; if (c) { c.width = FW + 8; c.height = FH + 20; } return c; })();
function drawFish(ctx, fish, x, y, o = {}) {
  const s = o.scale || 1, f = o.facing || 1, amp = o.amp == null ? 1 : o.amp, ph = o.phase || 0, A = o.alpha == null ? 1 : o.alpha;
  const src = o.silhouette ? silhouetteOf(fish) : fish.canvas, b = waveBuf.getContext("2d");
  b.clearRect(0, 0, waveBuf.width, waveBuf.height);
  for (let sx = 0; sx < FW; sx += 2) { const k = Math.pow(Math.max(0, (112 - sx) / 112), 1.6), off = Math.round(Math.sin(ph - sx * 0.08) * 4.4 * amp * k + Math.sin(ph * 0.5) * 1.2);
    b.drawImage(src, sx, 0, 2, FH, sx + 4, 10 + off, 2, FH); }
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(f * s, s); if (o.tilt) ctx.rotate(o.tilt);
  ctx.imageSmoothingEnabled = false;
  if (fish.glow && !o.silhouette) { ctx.globalAlpha = A * (0.6 + 0.4 * Math.sin(ph * 0.5)); ctx.drawImage(fish.glow, -FW / 2 - 4, -FH / 2 - 4); }
  ctx.globalAlpha = A; ctx.drawImage(waveBuf, -FW / 2 - 4, -FH / 2 - 10);
  ctx.restore();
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
