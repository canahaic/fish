// ============================================================
// fish_painter.js — paints the 30 fish parts + modifier overlays
// and exports art/fish_parts.png (the sprite sheet the game loads).
// Run:  node tools/fish_painter.js
// After that you can repaint any part in an editor; keep the colour key
// below and the game will pick up your changes.
// ============================================================
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// ============================================================
// Pixel art: parts paint a shade map on one shared grid, then
// the whole fish is coloured and outlined in one pass, so there
// are no seams between parts.
// ============================================================
const FW = 64, FH = 40, CY = 20;
// seam plugs: tail/body meet at x=16-17 with half-height 5; body/head at x=42-43 with half-height 7
const SEAM_TB = 5, SEAM_BH = 7;

function newGrid() {
  return { shade: new Int8Array(FW * FH).fill(-1), tag: new Uint8Array(FW * FH), part: new Uint8Array(FW * FH), anchors: {} };
}
// tags: 1 fin, 2 eye, 3 lure, 4 tooth, 5 accent, 6 pupil
function put(g, x, y, s, tag = 0, part = 0) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= FW || y >= FH) return;
  const i = y * FW + x;
  g.shade[i] = Math.max(0, Math.min(7, Math.round(s)));
  g.tag[i] = tag; if (part) g.part[i] = part;
}
function bodyShade(v, hh) { const r = v / Math.max(1, hh); let s = 3 + 1.7 * r; if (r > -0.62 && r < -0.3) s += 1.1; return s; } // dark back, sheen, pale belly
function pectoral(g, x, y, len = 5) { for (let i = 0; i < len; i++) for (let j = 0; j <= Math.min(i, 3); j++) put(g, x - i, y + j + Math.floor(i / 2), (i + j) % 2 ? 4 : 3, 1, 3); }
function pelvic(g, x, len = 4) { for (let i = 0; i < len; i++) for (let j = 1; j <= len - i; j++) put(g, x - i, g.bot[x - i] + j, j % 2 ? 3 : 4, 1, 2); }
function disc(g, cx, cy, r, s, tag, part) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.3) put(g, x, y, s, tag, part);
}
function line(g, x0, y0, x1, y1, s, tag, part, thick = 0) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
    if (thick) disc(g, x, y, thick, s, tag, part); else put(g, x, y, s, tag, part);
  }
}
function column(g, x, top, bot, shadeFn, tag, part) {
  for (let y = Math.round(CY - top); y <= Math.round(CY + bot); y++) put(g, x, y, shadeFn(y - CY), tag, part);
}

// ---------- tails (x 0..17, d = distance from seam) ----------
const TAILS = [
  // 0 Fan
  g => { for (let x = 1; x <= 17; x++) { const d = 17 - x; let hh = d < 6 ? 5 - d / 3 : 3 + (d - 6) * 0.6; if (d > 14) hh -= (d - 14) * 1.6;
    column(g, x, hh, hh, v => d >= 6 ? (x % 2 ? 4 : 3) : bodyShade(v, hh), d >= 6 ? 1 : 0, 1); } },
  // 1 Forked
  g => { for (let x = 0; x <= 17; x++) { const d = 17 - x;
    if (d <= 6) { const hh = 5 - d * 0.45; column(g, x, hh, hh, v => bodyShade(v, hh), 0, 1); continue; }
    const lo = (d - 6) * 0.7, hi = 2.3 + (d - 6) * 0.95;
    for (let v = -Math.round(hi); v <= Math.round(hi); v++) { const a = Math.abs(v); if (a <= hi && (a >= lo - 0.5 || d < 9)) put(g, x, CY + v, a > hi - 1.5 ? 2 : 3 + v * 0.1, 1, 1); } } },
  // 2 Veil
  g => { for (let x = 0; x <= 17; x++) { const d = 17 - x;
    const hh = d < 4 ? 5 - d * 0.35 : 3.6 + (d - 4) * 0.62 + Math.sin(d * 0.8) * 1.2;
    column(g, x, hh, hh + (d > 4 ? (d - 4) * 0.25 : 0), v => d < 4 ? bodyShade(v, hh) : ((x + Math.abs(v)) % 3 ? 5 : 4), d < 4 ? 0 : 1, 1); } },
  // 3 Saw (heterocercal, serrated)
  g => { for (let x = 1; x <= 17; x++) { const d = 17 - x;
    if (d <= 4) { const hh = 5 - d * 0.6; column(g, x, hh, hh, v => bodyShade(v, hh), 0, 1); continue; }
    const up = 2.6 + (d - 4) * 1.0, lowUp = up - 5.5 + (d % 3 === 0 ? 1 : 0);
    for (let v = -Math.round(up); v <= 0; v++) if (-v >= lowUp || d < 7) put(g, x, CY + v, -v > up - 1 ? 1 : 2, 1, 1);
    if (d <= 12) { const dn = 2.4 + (d - 4) * 0.6; for (let v = 0; v <= dn; v++) if (v >= dn - 4 || d < 7) put(g, x, CY + v, 3, 1, 1); } } },
  // 4 Coil (seahorse spiral)
  g => { for (let x = 7; x <= 17; x++) { const r = 3 + (x - 7) * 0.2; column(g, x, r, r, v => (x % 2 ? 3 : 2) + v * 0.15, 0, 1); }
    const cx = 7, cy = CY + 6;
    for (let k = 0; k <= 60; k++) { const th = -Math.PI / 2 - k / 60 * Math.PI * 1.85, rr = 6 - k / 60 * 3.2;
      disc(g, cx + Math.cos(th) * rr, cy + Math.sin(th) * rr, 2.6 - k / 60 * 1.6, k % 6 < 3 ? 2 : 3, 0, 1); } },
  // 5 Segmented (lobster)
  g => { for (let x = 3; x <= 17; x++) { const d = 17 - x, seg = Math.floor(d / 3.5); const hh = 5 - seg * 0.7;
    column(g, x, hh, hh - 0.5, v => (d % 3.5 < 0.9) ? 1 : bodyShade(v, hh), 0, 1); }
    for (let x = 0; x <= 3; x++) { const hh = 2 + (4 - x) * 1.3; column(g, x, hh, hh, v => Math.abs(v) === 2 ? 1 : 4, 1, 1); } },
  // 6 Frond (leafy sea dragon)
  g => { for (let x = 1; x <= 17; x++) { const hh = 1.5 + (x - 1) / 16 * 3.5; column(g, x, hh, hh, v => bodyShade(v, hh), 0, 1); }
    [[13, -5, 2.6], [10, 5, 2.6], [6, -6, 3], [3, 5.5, 3], [0.5, -1, 2.2]].forEach(([x, v, r]) => {
      disc(g, x, CY + v, r, 4, 1, 1); line(g, x - r + 0.5, CY + v, x + r - 0.5, CY + v, 2, 1, 1); }); },
  // 7 Tendril (jelly)
  g => { for (let x = 13; x <= 17; x++) column(g, x, 5, 5, v => bodyShade(v, 5) + 1, 0, 1);
    [-4, -2, 0, 2, 4].forEach((v0, k) => { for (let x = 0; x <= 13; x++) { const d = 13 - x;
      put(g, x, CY + v0 * (1 + d * 0.05) + Math.sin(d * 0.75 + k * 1.3) * 1.4 * (d / 13), k % 2 ? 5 : 4, 1, 1); } }); },
  // 8 Wing (dragon membrane with ribs)
  g => { for (let x = 0; x <= 17; x++) { const d = 17 - x;
    if (d <= 3) { const hh = 5 - d * 0.5; column(g, x, hh, hh, v => bodyShade(v, hh) - 0.5, 0, 1); continue; }
    const up = 3 + (d - 3) * 1.05 - ((d % 4) === 0 ? 1.5 : 0), dn = 3 + (d - 3) * 0.75 - ((d % 4) === 2 ? 1.5 : 0);
    column(g, x, up, dn, v => 2, 1, 1); }
    line(g, 14, CY, 1, CY - 15, 1, 1, 1); line(g, 14, CY, 2, CY - 6, 1, 1, 1); line(g, 14, CY, 2, CY + 6, 1, 1, 1); line(g, 14, CY, 4, CY + 11, 1, 1, 1); },
  // 9 Plume (feathered, glowing)
  g => { for (let x = 0; x <= 17; x++) { const d = 17 - x;
    const hh = d < 3 ? 5 - d * 0.4 : 3.8 + (d - 3) * 0.85 - (d > 14 ? (d - 14) * 1.2 : 0) + Math.sin(d) * 0.6;
    column(g, x, hh, hh, v => { if (d < 3) return bodyShade(v, hh); const a = Math.atan2(v, d); return (Math.floor(a * 9) & 1) ? 6 : 5; }, d < 3 ? 0 : 5, 1); } },
];

// ---------- bodies (x 16..43) ----------
function bodyProfile(x, bulge, extra = 0) {
  const u = (x - 16) / 27; return SEAM_TB + (SEAM_BH - SEAM_TB) * u + bulge * Math.pow(Math.sin(Math.PI * u), 0.8) + extra;
}
function stdBody(g, bulge, shadeFn, opts = {}) {
  for (let x = 16; x <= 43; x++) {
    const hh = bodyProfile(x, bulge, opts.noise ? (Math.floor(hash2(x, 7) * 3) - 1) * Math.sin(Math.PI * (x - 16) / 27) : 0);
    const off = opts.wave ? Math.sin(2 * Math.PI * (x - 16) / 27) * 3.5 : 0;
    for (let y = Math.round(CY + off - hh); y <= Math.round(CY + off + hh); y++) {
      const v = y - CY - off; put(g, x, y, shadeFn(x, v, hh), 0, 2);
    }
    g.top = g.top || {}; g.top[x] = Math.round(CY + off - hh); g.bot = g.bot || {}; g.bot[x] = Math.round(CY + off + hh);
  }
  g.anchors.dorsal = { x: 30, y: g.top[30] };
}
function dorsalFin(g, x0, x1, h, s = 3) {
  for (let x = x0; x <= x1; x++) { const k = Math.sin(Math.PI * (x - x0) / (x1 - x0)) * h * (0.6 + 0.4 * (x1 - x) / (x1 - x0));
    for (let i = 1; i <= k; i++) put(g, x, g.top[x] - i, (x % 2) ? s : s - 1, 1, 2); }
}
const BODIES = [
  // 0 Scaled
  g => { stdBody(g, 6, (x, v, hh) => bodyShade(v, hh) - (((x + (Math.floor((v + 20) / 3) % 2) * 2) % 4 === 0) ? 1 : 0)); dorsalFin(g, 24, 34, 5); pelvic(g, 31); },
  // 1 Plated
  g => { stdBody(g, 5, (x, v, hh) => (x % 5 === 0 ? 1 : bodyShade(v, hh) - 0.6));
    for (let x = 18; x <= 41; x += 5) { put(g, x, g.top[x] - 1, 1, 1, 2); put(g, x, g.top[x] - 2, 1, 1, 2); put(g, x + 1, g.top[x + 1] - 1, 2, 1, 2); } },
  // 2 Puffer
  g => { stdBody(g, 9, (x, v, hh) => (hash2(x * 3, v + 50) < 0.12 ? 2 : bodyShade(v, hh)));
    for (let x = 18; x <= 41; x += 3) { put(g, x, g.top[x] - 1, 2, 1, 2); put(g, x, g.bot[x] + 1, 3, 1, 2); } },
  // 3 Glass
  g => { stdBody(g, 6, (x, v, hh) => (x % 4 === 0 && Math.abs(v) < hh - 1) ? 3 : Math.abs(v) < 0.6 ? 3 : 6 - Math.abs(v) / hh); },
  // 4 Coral
  g => { stdBody(g, 7, (x, v, hh) => hash2(x, v + 30) < 0.09 ? 1 : bodyShade(v, hh), { noise: true });
    [[22, 2], [29, 3], [36, 2]].forEach(([x, h]) => { for (let i = 1; i <= h; i++) { put(g, x, g.top[x] - i, 6, 5, 2); } put(g, x - 1, g.top[x] - h, 6, 5, 2); put(g, x + 1, g.top[x] - h + 1, 6, 5, 2); }); },
  // 5 Serpent
  g => { stdBody(g, -1.2, (x, v, hh) => bodyShade(v, hh), { wave: true }); for (let x = 19; x <= 40; x++) put(g, x, g.top[x] - 1, 6, 5, 2); },
  // 6 Shell (ammonite)
  g => { stdBody(g, 7, (x, v, hh) => { const dx = x - 31, r = Math.hypot(dx, v), a = Math.atan2(v, dx);
    return r < hh * 0.95 ? ((Math.floor((r - a * 1.4 + 20) / 2.4) & 1) ? 5 : 3) : bodyShade(v, hh) - 1; }); },
  // 7 Petal
  g => { stdBody(g, 6, (x, v, hh) => (Math.abs(v) > hh - 1.6) ? 6 : (((x * 2 - Math.abs(v) * 1.6 + 40) | 0) % 6 < 1 ? 2 : bodyShade(v, hh))); dorsalFin(g, 26, 36, 3, 6); },
  // 8 Spirit
  g => { stdBody(g, 6, (x, v, hh) => hash2(x, v + 90) < 0.06 ? 7 : 5 + v / hh * 0.8);
    for (let x = 18; x <= 41; x += 2) if (hash2(x, 3) < 0.6) put(g, x, g.bot[x] + 1, 5, 5, 2); },
  // 9 Ember
  g => { stdBody(g, 7, (x, v, hh) => { const s = hash2(Math.floor(x / 3), Math.floor((v + 20) / 3)); return s < 0.18 ? 6 : 1.4 + (v / hh) * 0.8; });
    for (let x = 18; x <= 41; x += 4) { put(g, x, g.top[x] - 1, 1, 1, 2); put(g, x, g.top[x] - 2, 1, 1, 2); put(g, x, g.top[x] - 3, 1, 1, 2); } },
];

// ---------- heads (x 42..63) ----------
function headCols(g, x0, x1, topFn, botFn, shadeFn) {
  for (let x = x0; x <= x1; x++) { const u = (x - 42) / 21, t = topFn(u), b = botFn(u); if (t < 0 || b < 0) continue;
    for (let y = Math.round(CY - t); y <= Math.round(CY + b); y++) put(g, x, y, shadeFn ? shadeFn(x, y - CY, Math.max(t, b)) : bodyShade(y - CY, Math.max(t, b)), 0, 3); }
}
function eye(g, x, y, r = 1) { disc(g, x, y, r, 7, 2, 3); put(g, Math.round(x + (r > 1 ? 0.5 : 0)), y, 0, 6, 3); g.anchors.eye = { x, y, r }; }
const round = u => Math.sqrt(Math.max(0, 1 - Math.pow(u, 1.7)));
const HEADS = [
  // 0 Plain
  g => { headCols(g, 42, 62, u => SEAM_BH * round(u * 0.97), u => SEAM_BH * round(u * 0.97));
    for (let y = CY - 4; y <= CY + 4; y++) put(g, 46, y, 2, 0, 3); line(g, 59, CY + 1, 61, CY + 1, 1, 0, 3);
    pectoral(g, 49, CY + 2); eye(g, 55, CY - 2); g.anchors.mouth = { x: 60, y: CY + 2 }; g.anchors.top = { x: 52, y: CY - 6 }; },
  // 1 Barbel
  g => { headCols(g, 42, 61, u => 7 - u * 3.5, u => 7 - u * 2);
    line(g, 60, CY + 2, 63, CY + 9, 2, 1, 3); line(g, 59, CY + 3, 55, CY + 11, 2, 1, 3); line(g, 58, CY + 3, 51, CY + 9, 2, 1, 3);
    eye(g, 54, CY - 2); g.anchors.mouth = { x: 60, y: CY + 2 }; g.anchors.top = { x: 50, y: CY - 5 }; },
  // 2 Sword
  g => { headCols(g, 42, 54, u => 7 - u * 8.5, u => 7 - u * 9);
    for (let x = 54; x <= 63; x++) { put(g, x, CY - 1, 3, 0, 3); if (x < 60) put(g, x, CY, 4, 0, 3); }
    pectoral(g, 47, CY + 2, 6); eye(g, 48, CY - 2); g.anchors.mouth = { x: 53, y: CY + 1 }; g.anchors.top = { x: 46, y: CY - 6 }; },
  // 3 Bulwark
  g => { headCols(g, 42, 58, u => u > 0.62 ? 7 - (u - 0.62) * 14 : 7, u => 7, (x, v, hh) => (x % 4 === 1 ? 1 : bodyShade(v, hh) - 0.6));
    line(g, 50, CY - 6, 56, CY - 5, 1, 0, 3); eye(g, 54, CY - 3); line(g, 55, CY + 4, 58, CY + 4, 1, 0, 3);
    g.anchors.mouth = { x: 57, y: CY + 4 }; g.anchors.top = { x: 50, y: CY - 7 }; },
  // 4 Lantern (angler)
  g => { headCols(g, 42, 61, u => 7 + Math.sin(u * 3) * 1.5 - u * 3, u => 7 + Math.sin(u * Math.PI) * 2.5 - u * 1.5);
    for (let x = 49; x <= 61; x++) { put(g, x, CY + 2, 1, 0, 3); if (x % 2) put(g, x, CY + 1, 7, 4, 3); else put(g, x, CY + 3, 7, 4, 3); }
    let px = 47, py = CY - 7; for (let k = 1; k <= 14; k++) { const nx = 47 + k, ny = CY - 7 - Math.sin(k / 14 * Math.PI * 0.9) * 7; line(g, px, py, nx, ny, 2, 1, 3); px = nx; py = ny; }
    disc(g, px + 1, py + 1, 1.6, 7, 3, 3); g.anchors.lure = { x: px + 1, y: py + 1 };
    eye(g, 52, CY - 4); g.anchors.mouth = { x: 60, y: CY + 2 }; g.anchors.top = { x: 50, y: CY - 8 }; },
  // 5 Mane (lionfish)
  g => { headCols(g, 42, 61, u => SEAM_BH * round(u), u => SEAM_BH * round(u), (x, v, hh) => (x % 4 === 0 ? 6 : bodyShade(v, hh)));
    for (let k = 0; k < 5; k++) line(g, 44 + k * 2, CY - 6 + k * 0.6, 40 + k * 2.5, CY - 13 + k * 0.5, 6, 5, 3);
    eye(g, 55, CY - 2); g.anchors.mouth = { x: 60, y: CY + 2 }; g.anchors.top = { x: 54, y: CY - 5 }; g.anchors.spines = true; },
  // 6 Shark
  g => { headCols(g, 42, 63, u => 7 - Math.pow(u, 1.3) * 6.3, u => u < 0.75 ? 7 - u * 5 : 3.25 - (u - 0.75) * 13);
    [44, 46, 48].forEach(x => line(g, x, CY - 2, x, CY + 3, 1, 0, 3));
    for (let x = 52; x <= 59; x++) put(g, x, CY + 3, x % 2 ? 7 : 1, x % 2 ? 4 : 0, 3);
    for (let k = 0; k <= 8; k++) { const t = k / 8; put(g, 52 - t * 6, CY - 6 - Math.sin(t * 2.4) * 6, 1, 1, 3); put(g, 53 - t * 6, CY - 6 - Math.sin(t * 2.4) * 6, 2, 1, 3); }
    pectoral(g, 47, CY + 3, 6); eye(g, 57, CY - 2); g.anchors.mouth = { x: 56, y: CY + 3 }; g.anchors.top = { x: 50, y: CY - 6 }; },
  // 7 Drake
  g => { headCols(g, 42, 63, u => u < 0.5 ? 7 - u * 6 : 2.2, u => u < 0.5 ? 7 - u * 8 : 2);
    for (let k = 0; k < 4; k++) line(g, 44 + k * 2.5, CY - 6 + k, 41 + k * 2.5, CY - 11 + k, 6, 5, 3);
    eye(g, 49, CY - 2, 1.5); g.anchors.mouth = { x: 62, y: CY + 1 }; g.anchors.top = { x: 50, y: CY - 4 }; },
  // 8 Crown (coral crowned)
  g => { headCols(g, 42, 62, u => 8 * round(u * 0.95), u => 7 * round(u * 0.95));
    line(g, 49, CY - 7, 48, CY - 12, 6, 5, 3); line(g, 48, CY - 10, 45, CY - 13, 6, 5, 3); line(g, 53, CY - 6, 55, CY - 12, 6, 5, 3); line(g, 54, CY - 10, 57, CY - 12, 6, 5, 3);
    eye(g, 54, CY - 2, 2); g.anchors.mouth = { x: 61, y: CY + 2 }; g.anchors.top = { x: 51, y: CY - 7 }; },
  // 9 Regal
  g => { headCols(g, 42, 62, u => 7 - u * 4 + (u > 0.8 ? -(u - 0.8) * 10 : 0), u => 7 - u * 3.5, (x, v, hh) => ((x + v) % 5 === 0 ? 1 : bodyShade(v, hh) - 0.4));
    [[44, 9], [48, 11], [52, 9], [56, 6]].forEach(([x, h]) => { for (let i = 0; i < h; i++) { put(g, x - i * 0.3, CY - 5 - i, i > h - 3 ? 6 : 1, i > h - 3 ? 5 : 1, 3); put(g, x + 1 - i * 0.3, CY - 5 - i, 2, 1, 3); } });
    pectoral(g, 47, CY + 3, 6);
    eye(g, 56, CY - 2, 1.5); g.anchors.glowEye = true; g.anchors.mouth = { x: 60, y: CY + 2 }; g.anchors.top = { x: 52, y: CY - 6 }; },
];

// ---------- modifiers drawn on top (before outline) ----------

// ============================================================
// Modifier overlays (row 4 of the sheet). Painted around an anchor at
// cell (16,20), which the game lines up with the fish's marker.
// ============================================================
function paintMods() {
  const mk = () => newGrid();
  const ant = mk(); ant.anchors = {};
  line(ant, 16, 20, 22, 12, 2, 1, 3); line(ant, 22, 12, 26, 11, 2, 1, 3); line(ant, 14, 20, 18, 11, 2, 1, 3); line(ant, 18, 11, 22, 9, 2, 1, 3);
  put(ant, 26, 10, 6, 5, 3); put(ant, 22, 8, 6, 5, 3);
  const fang = mk(); for (let i = 0; i < 3; i++) { put(fang, 15, 20 + i, 7, 4, 3); put(fang, 12, 20 + i, 7, 4, 3); }
  const dors = mk(); for (let x = 9; x <= 21; x++) { const k = Math.sin(Math.PI * (x - 9) / 12) * 9 * (0.6 + 0.4 * (21 - x) / 12); for (let i = 0; i <= k; i++) put(dors, x, 20 - i, x % 2 ? 3 : 2, 1, 2); }
  const scar = mk(); line(scar, 14, 20, 20, 26, 7, 5, 2);
  return [ant, fang, dors, scar];
}

// ============================================================
// Export. Sheet = 10 columns x 4 rows of 32x40 cells.
// Row 0 tails, row 1 bodies, row 2 heads, row 3 modifiers.
// Cell -> fish offsets: tail at x-14, body at x+12, head at x+36 (fish grid 64x40).
//
// COLOUR KEY (what the game reads):
//   gray (v,v,v), v = 16 + 32*shade  -> body shading, shade 0..7
//   (v, v/2, v)                      -> accent colour at that shade (biome accent)
//   (255,255,255)  eye white         (190,255,255) glowing eye white
//   (240,240,255)  teeth             (255,255,170) lure bulb
//   (255,0,255)    eye centre marker (0,255,255) mouth marker
//   (255,255,0)    top-of-head marker (0,255,0) dorsal marker
// ============================================================
if (typeof module !== "undefined" && require.main === module) {
  const fs = require("fs"), zlib = require("zlib"), path = require("path");
  const CW = 32, CH = 40, OFF = [-14, 12, 36];
  const SW = CW * 10, SH = CH * 4, px = Buffer.alloc(SW * SH * 4);
  function setPx(x, y, r, g, b) { const i = (y * SW + x) * 4; px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255; }
  function encode(g, s, t) {
    const v = 16 + 32 * Math.max(0, Math.min(7, s));
    if (t === 2) return g.anchors.glowEye ? [190, 255, 255] : [255, 255, 255];
    if (t === 6) return [255, 0, 255];
    if (t === 4) return [240, 240, 255];
    if (t === 3) return [255, 255, 170];
    if (t === 5) return [v, v >> 1, v];
    return [v, v, v];
  }
  function blit(g, row, col, off) {
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const fx = x - off; if (fx < 0 || fx >= FW) continue;
      const i = y * FW + fx; if (g.shade[i] < 0) continue;
      const [r, gg, b] = encode(g, g.shade[i], g.tag[i]); setPx(col * CW + x, row * CH + y, r, gg, b);
    }
  }
  function marker(row, col, off, a, rgb) { if (!a) return; const x = Math.round(a.x) + off, y = Math.round(a.y); if (x >= 0 && x < CW && y >= 0 && y < CH) setPx(col * CW + x, row * CH + y, ...rgb); }
  for (let i = 0; i < 10; i++) {
    const t = newGrid(); TAILS[i](t); blit(t, 0, i, -OFF[0]);
    const b = newGrid(); BODIES[i](b); blit(b, 1, i, -OFF[1]); marker(1, i, -OFF[1], b.anchors.dorsal && { x: b.anchors.dorsal.x, y: b.anchors.dorsal.y }, [0, 255, 0]);
    const h = newGrid(); HEADS[i](h); blit(h, 2, i, -OFF[2]);
    marker(2, i, -OFF[2], h.anchors.mouth, [0, 255, 255]); marker(2, i, -OFF[2], h.anchors.top, [255, 255, 0]);
  }
  // modifier overlays: painted around (16,20) in fish-grid coords, so offset 0
  paintMods().forEach((g, i) => blit(g, 3, i, 0));
  // --- minimal PNG writer ---
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(SW, 0); ihdr.writeUInt32BE(SH, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((SW * 4 + 1) * SH); for (let y = 0; y < SH; y++) { raw[y * (SW * 4 + 1)] = 0; px.copy(raw, y * (SW * 4 + 1) + 1, y * SW * 4, (y + 1) * SW * 4); }
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
  const out = path.join(__dirname, "..", "art", "fish_parts.png"); fs.writeFileSync(out, png); console.log("wrote", out, SW + "x" + SH);
}
