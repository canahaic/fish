// ============================================================
// art.js — loads the sprite sheets and assembles fish from parts.
// art/fish_parts.png: 10 x 4 cells of 32x40 (tails, bodies, heads, modifiers),
// painted in gray (recoloured per fish) with marker pixels for anchors.
// See tools/fish_painter.js for the colour key.
// ============================================================
const FW = 64, FH = 40, CW = 32, CH = 40;
const PART_OFF = [-14, 12, 36];
const MOD_INDEX = { antennae: 0, fangs: 1, tallDorsal: 2, scar: 3 };
const ART = { ready: false, parts: null, scene: null, sceneImg: null };
let SC = null;

function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function loadArt() {
  const http = location.protocol.startsWith("http");
  const src = n => (http ? `art/${n}` : EMBEDDED_ART[n]);
  const [parts, scene] = await Promise.all([loadImage(src("fish_parts.png")), loadImage(src("scene.png"))]);
  ART.sceneImg = scene;
  ART.scene = http ? await (await fetch("art/scene.json")).json() : EMBEDDED_ART["scene.json"];
  SC = ART.scene; ART.parts = decodeParts(parts); ART.ready = true;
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
      if (cell.lure) { const n = cell.lure.length; cell.anchors.lure = { x: cell.lure.reduce((s, p) => s + p[0], 0) / n, y: cell.lure.reduce((s, p) => s + p[1], 0) / n }; }
      cells[row][col] = cell;
    } }
  return cells;
}
function blitCell(g, cell, ox, oy, part) {
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const k = y * CW + x; if (cell.shade[k] < 0) continue;
    const fx = x + ox, fy = y + oy; if (fx < 0 || fy < 0 || fx >= FW || fy >= FH) continue; const i = fy * FW + fx; g.shade[i] = cell.shade[k]; g.tag[i] = cell.tag[k]; if (part) g.part[i] = part; }
}
function assembleGrid(ind) {
  const sp = ind.sp, P = ART.parts, g = { shade: new Int8Array(FW * FH).fill(-1), tag: new Uint8Array(FW * FH), part: new Uint8Array(FW * FH) };
  blitCell(g, P[0][sp.tail], PART_OFF[0], 0, 1); blitCell(g, P[1][sp.body], PART_OFF[1], 0, 2); blitCell(g, P[2][sp.head], PART_OFF[2], 0, 3);
  const sh = (a, off) => a && { x: a.x + off, y: a.y }, hb = P[2][sp.head].anchors, bb = P[1][sp.body].anchors;
  g.anchors = { eye: sh(hb.eye, PART_OFF[2]), mouth: sh(hb.mouth, PART_OFF[2]) || { x: 60, y: 21 }, top: sh(hb.top, PART_OFF[2]) || { x: 52, y: 14 },
    lure: sh(hb.lure, PART_OFF[2]), glowEye: hb.glowEye, dorsal: sh(bb.dorsal, PART_OFF[1]) || { x: 30, y: 12 } };
  const m = ind.mods || [], at = (name, a) => blitCell(g, P[3][MOD_INDEX[name]], Math.round(a.x) - 16, Math.round(a.y) - 20, 0);
  if (m.includes("tallDorsal")) at("tallDorsal", g.anchors.dorsal);
  if (m.includes("antennae")) at("antennae", g.anchors.top);
  if (m.includes("fangs")) at("fangs", g.anchors.mouth);
  for (let i = 0; i < FW * FH; i++) { if (g.part[i] !== 2 || g.tag[i] || g.shade[i] < 0) continue; const x = i % FW, y = (i / FW) | 0;
    if (m.includes("stripes") && x % 6 < 2 && x > 16 && x < 42) g.shade[i] = 1;
    if (m.includes("spots") && hash2(x + (ind.seed || 0) % 97, y) < 0.08) g.shade[i] = 6; }
  if (m.includes("scar")) at("scar", { x: 24 + ((ind.seed || 0) % 8), y: 16 });
  return g;
}
function hexRGB(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function mix(a, b, t) { const A = hexRGB(a), B = hexRGB(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); }
const artCache = new Map();
function composeFish(ind) {
  const key = `${ind.sp.id}|${ind.morph}|${(ind.mods || []).join(",")}|${ind.seed}`;
  if (artCache.has(key)) return artCache.get(key);
  const g = assembleGrid(ind), pal = fishPalette(ind), P = pal.ramp.map(hexRGB), A = pal.accent.map(hexRGB), RED = hexRGB("#e63946");
  const c = document.createElement("canvas"); c.width = FW; c.height = FH;
  const ctx = c.getContext("2d"), img = ctx.createImageData(FW, FH), d = img.data, filled = i => g.shade[i] >= 0, mods = ind.mods || [];
  for (let i = 0; i < FW * FH; i++) {
    const x = i % FW, y = (i / FW) | 0; let col = null;
    if (filled(i)) { const t = g.tag[i], s = g.shade[i];
      if (t === 2) col = mods.includes("redEyes") ? RED : g.anchors.glowEye ? A[2] : P[7];
      else if (t === 6) col = P[0]; else if (t === 3 || t === 4) col = P[7];
      else if (t === 5) col = A[Math.min(2, Math.max(0, s - 5))];
      else col = P[Math.max(1, Math.min(6, s))];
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
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (sd[(y * FW + x) * 4 + 3]) ctx.fillRect(x + 2, y + 2, 4, 4);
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
const waveBuf = (() => { const c = typeof document !== "undefined" ? document.createElement("canvas") : null; if (c) { c.width = FW + 8; c.height = FH + 12; } return c; })();
function drawFish(ctx, fish, x, y, o = {}) {
  const s = o.scale || 1, f = o.facing || 1, amp = o.amp == null ? 1 : o.amp, ph = o.phase || 0, A = o.alpha == null ? 1 : o.alpha;
  const src = o.silhouette ? silhouetteOf(fish) : fish.canvas, b = waveBuf.getContext("2d");
  b.clearRect(0, 0, waveBuf.width, waveBuf.height);
  for (let sx = 0; sx < FW; sx++) { const k = Math.pow(Math.max(0, (46 - sx) / 46), 1.6), off = Math.round(Math.sin(ph - sx * 0.18) * 2.2 * amp * k + Math.sin(ph * 0.5) * 0.6);
    b.drawImage(src, sx, 0, 1, FH, sx + 4, 6 + off, 1, FH); }
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(f * s, s); if (o.tilt) ctx.rotate(o.tilt);
  ctx.imageSmoothingEnabled = false;
  if (fish.glow && !o.silhouette) { ctx.globalAlpha = A * (0.6 + 0.4 * Math.sin(ph * 0.5)); ctx.drawImage(fish.glow, -FW / 2 - 4, -FH / 2 - 4); }
  ctx.globalAlpha = A; ctx.drawImage(waveBuf, -FW / 2 - 4, -FH / 2 - 6);
  ctx.restore();
}
function anchorWorld(a, x, y, scale, facing) { return { x: x + (a.x - FW / 2) * scale * facing, y: y + (a.y - FH / 2) * scale }; }
function fishThumb(ind, w = 64, h = 40, bg) {   // a crisp upscaled portrait for the UI
  const c = document.createElement("canvas"), k = Math.max(1, Math.floor(Math.min(w / FW, h / FH) * 2)); c.width = FW * k; c.height = FH * k;
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false; if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(composeFish(ind).canvas, 0, 0, c.width, c.height); c.className = "px"; return c;
}
