// ============================================================
// scene.js — the illustrated lake. Everything is drawn as shapes in
// "scene units": the phone view is 360 x 640, the whole world 1100 x 1150.
// The bed keeps sloping down to the right: long casts reach deep water.
// ============================================================
const VIEW_W = 360, VIEW_H = 640, WORLD_W = 1100, WORLD_H = 1150, SURF = 300;
const DECK = { x0: 64, x1: 262, y: 262, h: 12 };
const BED_PTS = [[124, 292], [134, 350], [146, 420], [172, 496], [220, 546], [300, 574], [400, 600], [520, 648], [650, 716], [780, 794], [900, 874], [1000, 952], [1100, 1030]];
const GROUND_PTS = [[-20, 278], [20, 273], [60, 272], [100, 278], [124, 292]];
const SEASON_NAMES = ["spring", "summer", "autumn", "winter"];
const SEASON_ART = {
  spring: { leaves: ["#3f7a3a", "#5c9e48", "#86c360", "#b4df84"], blossom: "#f7b5cf", grass: ["#5ea845", "#7cc95a", "#a6de7c"], flowers: ["#ffd1e0", "#fff3a6", "#ffffff"] },
  summer: { leaves: ["#2f6a34", "#478f3e", "#6db552", "#9fd572"], blossom: null, grass: ["#4f9a36", "#6dbb45", "#97d468"], flowers: ["#ffe36e", "#ff9fb8", "#ffffff"] },
  autumn: { leaves: ["#8a3b1c", "#b8582a", "#de8a3a", "#f4bd5c"], blossom: null, grass: ["#8b8a3e", "#ada457", "#cfc47a"], flowers: ["#f0a04a", "#c9572d", "#ffe08a"] },
  winter: { leaves: null, blossom: null, grass: ["#d6e2ec", "#e9f0f6", "#ffffff"], flowers: null },
};
function interp(pts, x) {   // smooth (cosine) interpolation through hand-placed points
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (x <= x1) { const t = (1 - Math.cos(Math.PI * (x - x0) / (x1 - x0))) / 2; return y0 + (y1 - y0) * t; } }
  return pts[pts.length - 1][1];
}
function bedY(x) { return x < 120 ? groundY(x) : interp(BED_PTS, x); }
function groundY(x) { return x < 124 ? interp(GROUND_PTS, x) : bedY(x); }
function lerp(a, b, t) { return a + (b - a) * Math.max(0, Math.min(1, t)); }

// ---------- small drawing helpers ----------
function blobC(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const INK = "#3a2a22";

// ---------- the static world for one season ----------
function buildWorld(season, spot, decor, S) {
  const c = document.createElement("canvas"); c.width = Math.ceil(WORLD_W * S); c.height = Math.ceil(WORLD_H * S);
  const g = c.getContext("2d"); g.scale(S, S); g.lineJoin = "round"; g.lineCap = "round";
  const A = SEASON_ART[season], pal = BIOMES[spot].pal;
  // --- water body, deepening with depth ---
  const wg = g.createLinearGradient(0, SURF, 0, WORLD_H);
  [[0, "#8ad8f4"], [0.12, "#58b7ea"], [0.35, "#2f86c8"], [0.62, "#1c5797"], [1, "#0c2550"]].forEach(([t, col]) => wg.addColorStop(t, mix(col, pal[3], 0.08)));
  g.fillStyle = wg; g.fillRect(100, SURF, WORLD_W, WORLD_H - SURF);
  // light rays
  g.save(); g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i++) { const x0 = 180 + i * 105, w = 22 + (i % 3) * 10; const lg = g.createLinearGradient(0, SURF, 0, SURF + 380);
    lg.addColorStop(0, "rgba(255,255,240,0.16)"); lg.addColorStop(1, "rgba(255,255,240,0)"); g.fillStyle = lg;
    g.beginPath(); g.moveTo(x0, SURF); g.lineTo(x0 + w, SURF); g.lineTo(x0 + w + 160, SURF + 380); g.lineTo(x0 + 120, SURF + 380); g.closePath(); g.fill(); }
  g.restore();
  // --- ground: bank + lake bed ---
  const groundPath = () => { g.beginPath(); g.moveTo(-20, WORLD_H); for (let x = -20; x <= WORLD_W; x += 4) g.lineTo(x, groundY(x)); g.lineTo(WORLD_W, WORLD_H); g.closePath(); };
  const eg = g.createLinearGradient(0, 260, 0, WORLD_H); eg.addColorStop(0, "#a2703f"); eg.addColorStop(0.25, "#865a33"); eg.addColorStop(1, "#4a301d");
  groundPath(); g.fillStyle = eg; g.fill();
  // soft strata + stones in the earth
  g.save(); groundPath(); g.clip();
  g.strokeStyle = "rgba(255,230,190,0.09)"; g.lineWidth = 6;
  for (let k = 0; k < 9; k++) { g.beginPath(); for (let x = -20; x <= WORLD_W; x += 20) g.lineTo(x, groundY(x) + 40 + k * 46 + Math.sin(x * 0.02 + k) * 6); g.stroke(); }
  const st = mulberry32(5);
  for (let i = 0; i < 70; i++) { const x = st() * WORLD_W, y = groundY(x) + 20 + st() * 260, r = 3 + st() * 7;
    g.fillStyle = "rgba(60,40,25,0.35)"; g.beginPath(); g.ellipse(x + 1.5, y + 1.5, r, r * 0.7, 0, 0, 7); g.fill();
    g.fillStyle = st() < 0.5 ? "#a59585" : "#8d7d6e"; g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,0.18)"; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.25, r * 0.4, r * 0.2, 0, 0, 7); g.fill(); }
  // tree roots in the bank
  g.strokeStyle = "#5c3b22"; g.lineWidth = 3;
  [[44, 282, 10, 330, -10, 360], [50, 282, 60, 330, 48, 372], [38, 282, 20, 320, 26, 352], [56, 282, 92, 318, 100, 350]].forEach(([a, b, c1, d, e, f]) => { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(c1, d, e, f); g.stroke(); });
  g.restore();
  // sandy crust on the lake bed
  g.strokeStyle = "#e9d6a6"; g.lineWidth = 5; g.beginPath(); for (let x = 124; x <= WORLD_W; x += 4) g.lineTo(x, bedY(x) + 1); g.stroke();
  g.strokeStyle = "rgba(120,80,40,0.35)"; g.lineWidth = 3; g.beginPath(); for (let x = 124; x <= WORLD_W; x += 4) g.lineTo(x, bedY(x) + 5); g.stroke();
  // --- lake bed decorations ---
  drawRock(g, 205, bedY(205), 14); drawRock(g, 385, bedY(385), 18); drawRock(g, 630, bedY(630), 22); drawRock(g, 770, bedY(770), 15); drawRock(g, 990, bedY(990), 24);
  [[240, 0], [470, 1], [612, 0], [905, 1], [1060, 0]].forEach(([x, k]) => drawKelpStatic(g, x, bedY(x), k));
  drawStarfish(g, 300, bedY(300) - 2, "#f28b6e"); drawStarfish(g, 712, bedY(712) - 2, "#f5b35a");
  [[330, "#f6d7e3"], [520, "#fbe7c2"], [860, "#f6d7e3"]].forEach(([x, col]) => drawShell(g, x, bedY(x) - 2, col));
  drawBoat(g, 545, bedY(545) - 6); drawAnchor(g, 846, bedY(846) - 4); drawChest(g, 1015, bedY(1015) - 6);
  [[880, 1], [946, 0], [1072, 1]].forEach(([x, k]) => drawGlowPlant(g, x, bedY(x), k));
  // --- the bank surface: grass, flowers, mushrooms ---
  const gr = A.grass;
  g.fillStyle = gr[0]; g.beginPath(); g.moveTo(-20, 300); for (let x = -20; x <= 126; x += 3) g.lineTo(x, groundY(x) + 4); g.lineTo(126, 300); g.closePath(); g.fill();
  g.fillStyle = gr[1]; g.beginPath(); g.moveTo(-20, groundY(-20) + 6); for (let x = -20; x <= 124; x += 3) g.lineTo(x, groundY(x) - 2); for (let x = 124; x >= -20; x -= 3) g.lineTo(x, groundY(x) + 6); g.closePath(); g.fill();
  g.strokeStyle = gr[2]; g.lineWidth = 1.6;
  const gs = mulberry32(9); for (let x = -16; x < 124; x += 4 + gs() * 4) { const y = groundY(x) - 1, h = 4 + gs() * 6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 1, y - h * 0.6, x + 3 * (gs() - 0.3), y - h); g.stroke(); }
  if (A.flowers) [[8, 0], [22, 1], [92, 2], [104, 0], [116, 1]].forEach(([x, k]) => drawFlower(g, x, groundY(x) - 3, A.flowers[k]));
  drawMushroom(g, 14, groundY(14), "#e0604c"); drawMushroom(g, 22, groundY(22) + 1, "#e0604c", 0.7);
  // cattails at the water's edge
  [[112, 0], [120, 1], [129, 0], [136, 1]].forEach(([x, k]) => drawCattail(g, x, SURF + 6, 42 + k * 8, season));
  // --- tree ---
  drawTree(g, season, A);
  // --- dock ---
  drawDock(g, season, decor);
  // winter snow on the ground surface
  if (season === "winter") { g.fillStyle = "#ffffff"; g.beginPath(); for (let x = -20; x <= 126; x += 3) g.lineTo(x, groundY(x) - 3); for (let x = 126; x >= -20; x -= 3) g.lineTo(x, groundY(x) + 3); g.closePath(); g.fill(); }
  return c;
}

function drawRock(g, x, y, r) {
  g.fillStyle = "rgba(10,20,40,0.25)"; g.beginPath(); g.ellipse(x + 3, y + 2, r * 1.2, r * 0.45, 0, 0, 7); g.fill();
  const rg = g.createLinearGradient(0, y - r, 0, y); rg.addColorStop(0, "#9aa6b0"); rg.addColorStop(1, "#5d6872");
  g.fillStyle = rg; g.strokeStyle = "#3d4652"; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x - r * 1.2, y + 2); g.quadraticCurveTo(x - r * 1.1, y - r * 0.9, x - r * 0.2, y - r); g.quadraticCurveTo(x + r * 1.1, y - r * 0.9, x + r * 1.2, y + 2); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "rgba(255,255,255,0.25)"; g.beginPath(); g.ellipse(x - r * 0.4, y - r * 0.6, r * 0.35, r * 0.15, -0.3, 0, 7); g.fill();
}
function drawKelpStatic(g, x, y, k) {
  const cols = k ? ["#3f8f4a", "#5fae5a"] : ["#2f7a52", "#4f9e6a"];
  for (let i = 0; i < 3; i++) { g.strokeStyle = cols[i % 2]; g.lineWidth = 4 - i * 0.6; const h = 40 + i * 14 + k * 10;
    g.beginPath(); g.moveTo(x + i * 5, y); g.bezierCurveTo(x + i * 5 - 10, y - h * 0.3, x + i * 5 + 10, y - h * 0.6, x + i * 5 - 2, y - h); g.stroke(); }
}
function drawStarfish(g, x, y, col) {
  g.fillStyle = col; g.strokeStyle = mix(col, "#000000", 0.35); g.lineWidth = 1.2; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.6 : 7; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6); } g.closePath(); g.fill(); g.stroke();
}
function drawShell(g, x, y, col) {
  g.fillStyle = col; g.strokeStyle = "#a88a78"; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 6, y + 2); g.quadraticCurveTo(x, y - 9, x + 6, y + 2); g.closePath(); g.fill(); g.stroke();
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x + i * 2.4, y - 4); g.stroke(); }
}
function drawBoat(g, x, y) {
  g.save(); g.translate(x, y); g.rotate(-0.12);
  g.fillStyle = "#7a5233"; g.strokeStyle = INK; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-44, -10); g.lineTo(44, -14); g.quadraticCurveTo(38, 8, 0, 9); g.quadraticCurveTo(-36, 8, -44, -10); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = "#5c3b22"; g.lineWidth = 1.4; [-3, 3].forEach(d => { g.beginPath(); g.moveTo(-40, -6 + d); g.quadraticCurveTo(0, 2 + d, 40, -10 + d); g.stroke(); });
  g.fillStyle = "#4f8f45"; [[-20, -10], [6, -12], [26, -13]].forEach(([a, b]) => { g.beginPath(); g.ellipse(a, b, 7, 2.5, 0, 0, 7); g.fill(); });
  g.restore();
}
function drawAnchor(g, x, y) {
  g.save(); g.translate(x, y); g.rotate(0.5); g.strokeStyle = "#5a5f68"; g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, -26); g.lineTo(0, 6); g.moveTo(-10, -18); g.lineTo(10, -18); g.stroke();
  g.beginPath(); g.arc(0, -4, 12, 0.3, Math.PI - 0.3); g.stroke(); g.beginPath(); g.arc(0, -30, 4, 0, 7); g.stroke(); g.restore();
}
function drawChest(g, x, y) {
  g.fillStyle = "#8a5a2c"; g.strokeStyle = INK; g.lineWidth = 2; rrect(g, x - 16, y - 14, 32, 18, 3); g.fill(); g.stroke();
  g.fillStyle = "#a36d38"; g.beginPath(); g.moveTo(x - 16, y - 12); g.quadraticCurveTo(x, y - 26, x + 16, y - 12); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#e8c45a"; g.fillRect(x - 3, y - 12, 6, 7); g.fillStyle = "#ffe27a"; blobC(g, x - 8, y - 15, 2); blobC(g, x + 6, y - 16, 2.4);
}
function drawGlowPlant(g, x, y, k) {
  g.strokeStyle = "#2b5f6a"; g.lineWidth = 2.2;
  for (let i = 0; i < 4; i++) { const h = 22 + i * 7; g.beginPath(); g.moveTo(x + i * 4 - 6, y); g.quadraticCurveTo(x + i * 4 - 12, y - h / 2, x + i * 4 - 4, y - h); g.stroke();
    g.fillStyle = k ? "#7af0e0" : "#b6f58a"; blobC(g, x + i * 4 - 4, y - h, 2.6); }
}
function drawFlower(g, x, y, col) { g.strokeStyle = "#3f7d32"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x, y); g.stroke();
  g.fillStyle = col; for (let i = 0; i < 5; i++) { const a = i * 1.256; blobC(g, x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, 1.8); } g.fillStyle = "#ffd25a"; blobC(g, x, y, 1.3); }
function drawMushroom(g, x, y, col, s = 1) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#f4ead8"; g.strokeStyle = INK; g.lineWidth = 1.2; rrect(g, -2, -8, 4, 8, 1.5); g.fill(); g.stroke();
  g.fillStyle = col; g.beginPath(); g.moveTo(-7, -7); g.quadraticCurveTo(0, -17, 7, -7); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#fff"; blobC(g, -2.5, -10, 1.2); blobC(g, 2.5, -11, 1); g.restore(); }
function drawCattail(g, x, y, h, season) {
  g.strokeStyle = season === "winter" ? "#a8a880" : season === "autumn" ? "#9a8a40" : "#4f8a30"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 2, y - h / 2, x + 1, y - h); g.stroke();
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - h * 0.4, x + 10, y - h * 0.6); g.stroke();
  g.fillStyle = "#7a4a26"; g.strokeStyle = INK; g.lineWidth = 1; rrect(g, x - 2.2, y - h - 2, 4.6, 12, 2.2); g.fill(); g.stroke();
  if (season === "winter") { g.fillStyle = "#fff"; rrect(g, x - 2.4, y - h - 3, 5, 3, 1.5); g.fill(); }
}

// ---------- tree ----------
const CROWN = [[-30, 70, 46], [10, 30, 52], [62, 0, 56], [118, 14, 52], [168, 50, 42], [206, 86, 30], [96, 62, 52], [40, 88, 44], [-10, 112, 34], [140, 98, 40], [182, 118, 26], [80, 112, 36], [20, -10, 40], [100, -30, 42]];
function drawTree(g, season, A) {
  // trunk: a gentle curve, wider at the base
  const tg = g.createLinearGradient(20, 0, 76, 0); tg.addColorStop(0, "#6a4228"); tg.addColorStop(0.55, "#8d5f38"); tg.addColorStop(1, "#5a3620");
  g.fillStyle = tg; g.strokeStyle = INK; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(16, 282); g.quadraticCurveTo(34, 262, 34, 200); g.quadraticCurveTo(32, 140, 46, 80); g.lineTo(76, 82); g.quadraticCurveTo(64, 150, 66, 210); g.quadraticCurveTo(68, 264, 92, 284); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = "rgba(50,30,15,0.5)"; g.lineWidth = 1.5; [[44, 250, 42, 200], [56, 230, 54, 170], [48, 160, 50, 120], [60, 130, 62, 100]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); });
  // branches
  g.strokeStyle = "#6a4228"; g.lineCap = "round";
  [[60, 120, 120, 70, 8], [50, 110, 0, 70, 7], [66, 96, 160, 40, 6], [56, 90, 40, 20, 6], [70, 140, 190, 110, 5]].forEach(([a, b, c, d, w]) => { g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + c) / 2, b - 10, c, d); g.stroke(); });
  if (!A.leaves) {   // winter: bare branches dusted with snow
    g.strokeStyle = "#6a4228"; [[120, 70, 150, 40, 3], [0, 70, -20, 40, 3], [160, 40, 190, 30, 2.5], [40, 20, 30, -10, 3], [190, 110, 214, 100, 2]].forEach(([a, b, c, d, w]) => { g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); });
    g.strokeStyle = "#ffffff"; g.lineWidth = 2.5; [[60, 118, 118, 68], [50, 108, 2, 68], [66, 94, 158, 38], [56, 88, 40, 18]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b - 3); g.quadraticCurveTo((a + c) / 2, b - 14, c, d - 3); g.stroke(); });
    return;
  }
  const [d1, d2, d3, d4] = A.leaves;
  // crown: dark under-layer, mid, light tops, highlights, then leaf flecks
  g.fillStyle = d1; CROWN.forEach(([x, y, r]) => blobC(g, x + 4, y + 8, r));
  g.fillStyle = d2; CROWN.forEach(([x, y, r]) => blobC(g, x, y + 3, r * 0.94));
  g.fillStyle = d3; CROWN.forEach(([x, y, r]) => blobC(g, x - r * 0.18, y - r * 0.15, r * 0.7));
  g.fillStyle = d4; CROWN.forEach(([x, y, r]) => blobC(g, x - r * 0.32, y - r * 0.34, r * 0.32));
  // outline the bottom edge softly
  g.strokeStyle = mix(d1, "#000000", 0.35); g.lineWidth = 2.5;
  CROWN.filter(([, y]) => y > 60).forEach(([x, y, r]) => { g.beginPath(); g.arc(x + 4, y + 8, r, 0.3, Math.PI - 0.3); g.stroke(); });
  const lr = mulberry32(3);
  for (let i = 0; i < 160; i++) { const [x, y, r] = CROWN[Math.floor(lr() * CROWN.length)], a = lr() * 7, d = lr() * r * 0.9, lx = x + Math.cos(a) * d, ly = y + Math.sin(a) * d;
    g.fillStyle = lr() < 0.5 ? d4 : d3; g.beginPath(); g.ellipse(lx, ly, 3.2, 1.8, a, 0, 7); g.fill(); }
  if (A.blossom) { for (let i = 0; i < 70; i++) { const [x, y, r] = CROWN[Math.floor(lr() * CROWN.length)], a = lr() * 7, d = lr() * r * 0.85;
    g.fillStyle = A.blossom; blobC(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 2.4); g.fillStyle = "#fff4f8"; blobC(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 0.9); } }
}

// ---------- dock ----------
const POSTS = [92, 150, 208, 252];
const DECOR_POS = { lantern: 70, plant: 90, catbed: 112, radio: 150, mug: 196, cushion: 220, chime: [176, 132], bunting: [[64, 128], [74, 222]] };
function drawDock(g, season, decor) {
  // posts down to the bed
  POSTS.forEach(px => {
    const bot = (px < 124 ? groundY(px) : bedY(px)) + 10;
    const pg = g.createLinearGradient(px - 5, 0, px + 5, 0); pg.addColorStop(0, "#6b4528"); pg.addColorStop(0.5, "#9a6a3e"); pg.addColorStop(1, "#5e3c22");
    g.fillStyle = pg; g.strokeStyle = INK; g.lineWidth = 2; rrect(g, px - 5, DECK.y, 10, bot - DECK.y, 3); g.fill(); g.stroke();
    if (bot > SURF) { g.fillStyle = "rgba(20,60,110,0.35)"; g.fillRect(px - 6, SURF, 12, bot - SURF); g.fillStyle = "rgba(80,130,60,0.6)"; for (let y = SURF + 20; y < bot - 10; y += 26) { g.beginPath(); g.ellipse(px, y, 5, 2.4, 0, 0, 7); g.fill(); } }
  });
  // cross braces
  g.strokeStyle = "#7a5030"; g.lineWidth = 3.5; [[92, 150], [150, 208]].forEach(([a, b]) => { g.beginPath(); g.moveTo(a + 4, DECK.y + 14); g.lineTo(b - 4, DECK.y + 34); g.moveTo(b - 4, DECK.y + 14); g.lineTo(a + 4, DECK.y + 34); g.stroke(); });
  // deck
  const dg = g.createLinearGradient(0, DECK.y, 0, DECK.y + DECK.h); dg.addColorStop(0, "#d39a5e"); dg.addColorStop(0.3, "#b37a44"); dg.addColorStop(1, "#80532f");
  g.fillStyle = dg; g.strokeStyle = INK; g.lineWidth = 2.5; rrect(g, DECK.x0, DECK.y, DECK.x1 - DECK.x0, DECK.h, 3); g.fill(); g.stroke();
  g.strokeStyle = "rgba(60,35,20,0.45)"; g.lineWidth = 1.2; for (let x = DECK.x0 + 16; x < DECK.x1; x += 16) { g.beginPath(); g.moveTo(x, DECK.y + 2); g.lineTo(x, DECK.y + DECK.h - 2); g.stroke(); }
  g.fillStyle = "rgba(255,240,200,0.35)"; g.fillRect(DECK.x0 + 3, DECK.y + 1.5, DECK.x1 - DECK.x0 - 6, 2);
  // end post with rope
  g.fillStyle = "#9a6a3e"; g.strokeStyle = INK; g.lineWidth = 2; rrect(g, DECK.x1 - 8, DECK.y - 16, 10, 20, 3); g.fill(); g.stroke();
  g.strokeStyle = "#d9c08a"; g.lineWidth = 2.2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(DECK.x1 - 8, DECK.y - 10 + i * 3); g.lineTo(DECK.x1 + 2, DECK.y - 8 + i * 3); g.stroke(); }
  // tackle box + bucket (always)
  g.fillStyle = "#d9584c"; g.strokeStyle = INK; g.lineWidth = 2; rrect(g, 160, DECK.y - 13, 22, 13, 2.5); g.fill(); g.stroke(); g.fillStyle = "#b24238"; g.fillRect(161, DECK.y - 8, 20, 2); g.fillStyle = "#e9e1d0"; g.fillRect(168, DECK.y - 16, 8, 3);
  // museum gifts
  const has = k => decor.includes(k);
  if (has("bunting")) { const [[ax, ay], [bx, by]] = DECOR_POS.bunting; g.strokeStyle = "#6b4a33"; g.lineWidth = 1; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo((ax + bx) / 2 + 30, (ay + by) / 2 + 10, bx, by); g.stroke();
    const cols = ["#e8685c", "#f2c46d", "#7fb4e0", "#9fd572"]; for (let i = 1; i < 8; i++) { const t = i / 8, u = 1 - t, x = u * u * ax + 2 * u * t * ((ax + bx) / 2 + 30) + t * t * bx, y = u * u * ay + 2 * u * t * ((ay + by) / 2 + 10) + t * t * by;
      g.fillStyle = cols[i % 4]; g.beginPath(); g.moveTo(x - 3.5, y); g.lineTo(x + 3.5, y); g.lineTo(x, y + 7); g.closePath(); g.fill(); } }
  if (has("chime")) { const [x, y] = DECOR_POS.chime; g.strokeStyle = "#6b4a33"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 16); g.lineTo(x, y); g.stroke();
    g.fillStyle = "#c9a35a"; g.beginPath(); g.ellipse(x, y, 7, 2, 0, 0, 7); g.fill(); g.strokeStyle = "#9fc3e6"; g.lineWidth = 2; [-5, -1.5, 2, 5.5].forEach((d, i) => { g.beginPath(); g.moveTo(x + d, y + 2); g.lineTo(x + d, y + 10 + (i % 2) * 4); g.stroke(); }); }
  if (has("lantern")) { const x = DECOR_POS.lantern; g.fillStyle = "#7a5030"; g.strokeStyle = INK; g.lineWidth = 2; rrect(g, x - 2.5, DECK.y - 44, 5, 44, 2); g.fill(); g.stroke();
    g.fillStyle = "#3d3a3e"; rrect(g, x - 7, DECK.y - 60, 14, 4, 1.5); g.fill(); g.fillStyle = "#ffd77a"; g.strokeStyle = "#3d3a3e"; rrect(g, x - 6, DECK.y - 56, 12, 13, 2); g.fill(); g.stroke();
    g.fillStyle = "#fff3c4"; blobC(g, x, DECK.y - 50, 3); }
  if (has("plant")) { const x = DECOR_POS.plant; g.fillStyle = "#4f9a44"; [[-5, -22, 6], [3, -25, 7], [0, -18, 6], [7, -18, 5], [-7, -16, 5]].forEach(([a, b, r]) => blobC(g, x + a, DECK.y + b, r));
    g.fillStyle = "#f48fb1"; blobC(g, x + 2, DECK.y - 27, 2.4); g.fillStyle = "#c56d3f"; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 9, DECK.y - 13); g.lineTo(x + 9, DECK.y - 13); g.lineTo(x + 7, DECK.y); g.lineTo(x - 7, DECK.y); g.closePath(); g.fill(); g.stroke(); }
  if (has("catbed")) { const x = DECOR_POS.catbed; g.fillStyle = "#c8453f"; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(x + 16, DECK.y - 4, 18, 6, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#f4e9d0"; g.beginPath(); g.ellipse(x + 16, DECK.y - 6, 13, 3, 0, 0, 7); g.fill(); }
  if (has("radio")) { const x = DECOR_POS.radio; g.fillStyle = "#6a8f8a"; g.strokeStyle = INK; g.lineWidth = 2; rrect(g, x - 2, DECK.y - 12, 16, 12, 2.5); g.fill(); g.stroke(); g.fillStyle = "#e9e1d0"; blobC(g, x + 3.5, DECK.y - 6, 3); g.fillStyle = "#f2c46d"; g.fillRect(x + 8, DECK.y - 9, 3, 6);
    g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 12, DECK.y - 12); g.lineTo(x + 18, DECK.y - 22); g.stroke(); }
  // mug of tea
  { const x = DECOR_POS.mug; g.fillStyle = "#e8685c"; g.strokeStyle = INK; g.lineWidth = 1.8; rrect(g, x - 4, DECK.y - 10, 8, 10, 2); g.fill(); g.stroke(); g.beginPath(); g.arc(x + 5, DECK.y - 5, 3, -1.4, 1.4); g.stroke(); }
  if (season === "winter") { g.fillStyle = "#ffffff"; rrect(g, DECK.x0 - 1, DECK.y - 3, DECK.x1 - DECK.x0 + 2, 5, 2.5); g.fill(); rrect(g, DECK.x1 - 9, DECK.y - 19, 12, 5, 2.5); g.fill();
    g.fillStyle = "#e6f3fb"; for (let x = DECK.x0 + 6; x < DECK.x1; x += 11) { g.beginPath(); g.moveTo(x - 2, DECK.y + DECK.h); g.lineTo(x + 2, DECK.y + DECK.h); g.lineTo(x, DECK.y + DECK.h + 6 + (x % 3) * 2); g.closePath(); g.fill(); } }
}

// ---------- the angler (drawn every frame so they can reel) ----------
const ANGLER = { x: 230, y: DECK.y };   // sits on the deck, facing the water
function anglerHand(t, reeling) { return { x: ANGLER.x + 22 + (reeling ? Math.cos(t * 14) * 1.5 : 0), y: ANGLER.y - 30 + (reeling ? Math.sin(t * 14) * 1.5 : 0) }; }
function drawAngler(g, cam, t, reeling, season, cushion) {
  const x = ANGLER.x - cam.x, y = ANGLER.y - cam.y, br = Math.sin(t * 1.6) * 0.6, h = anglerHand(t, reeling);
  g.save(); g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = INK; g.lineWidth = 2;
  // legs dangling over the edge
  g.fillStyle = "#4f6f9f"; rrect(g, x + 4, y - 4, 9, 30, 4); g.fill(); g.stroke(); rrect(g, x + 13, y - 4, 9, 28, 4); g.fill(); g.stroke();
  g.fillStyle = "#6a4426"; g.beginPath(); g.ellipse(x + 10, y + 27, 6, 4, 0.2, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(x + 19, y + 25, 6, 4, 0.2, 0, 7); g.fill(); g.stroke();
  if (cushion) { g.fillStyle = "#7a4a8a"; rrect(g, x - 18, y - 5, 36, 6, 3); g.fill(); g.stroke(); }
  // body (cozy sweater)
  const bg = g.createLinearGradient(0, y - 46, 0, y); bg.addColorStop(0, "#f09a58"); bg.addColorStop(1, "#c86a34");
  g.fillStyle = bg; g.beginPath(); g.moveTo(x - 14, y); g.quadraticCurveTo(x - 18, y - 30 + br, x - 2, y - 44 + br); g.quadraticCurveTo(x + 16, y - 46 + br, x + 16, y - 24); g.quadraticCurveTo(x + 18, y - 4, x + 10, y); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = "rgba(120,60,30,0.5)"; g.lineWidth = 1.2; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x - 10 + i * 6, y - 6); g.lineTo(x - 8 + i * 6, y - 34); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 2;
  // arm reaching to the rod
  g.beginPath(); g.moveTo(x + 6, y - 36 + br); g.quadraticCurveTo(x + 18, y - 26, h.x - cam.x, h.y - cam.y); g.strokeStyle = INK; g.lineWidth = 9.5; g.stroke(); g.strokeStyle = "#e08a4a"; g.lineWidth = 6.5; g.stroke();
  g.fillStyle = "#f2c49a"; g.strokeStyle = INK; g.lineWidth = 1.6; blobC(g, h.x - cam.x, h.y - cam.y, 3.6); g.stroke();
  // scarf
  g.fillStyle = "#c8453f"; rrect(g, x - 9, y - 48 + br, 22, 7, 3.5); g.fill(); g.lineWidth = 2; g.stroke();
  g.beginPath(); g.moveTo(x - 6, y - 43 + br); g.lineTo(x - 12, y - 28 + br); g.lineTo(x - 5, y - 29 + br); g.closePath(); g.fill(); g.stroke();
  // head
  g.fillStyle = "#f6c9a0"; blobC(g, x + 3, y - 58 + br, 12); g.stroke();
  g.fillStyle = "rgba(240,120,110,0.45)"; g.beginPath(); g.ellipse(x + 9, y - 54 + br, 3.2, 2, 0, 0, 7); g.fill();
  g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.arc(x + 8, y - 59 + br, 2, Math.PI * 1.1, Math.PI * 1.9); g.stroke();   // happy closed eye
  g.fillStyle = "#e9a982"; blobC(g, x + 14.5, y - 56 + br, 2);
  // straw hat
  g.fillStyle = "#efcf7a"; g.lineWidth = 2; g.beginPath(); g.ellipse(x + 3, y - 66 + br, 20, 5, -0.05, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x - 8, y - 67 + br); g.quadraticCurveTo(x - 7, y - 82 + br, x + 3, y - 82 + br); g.quadraticCurveTo(x + 14, y - 82 + br, x + 14, y - 67 + br); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#7a4a8a"; g.fillRect(x - 7.5, y - 71 + br, 21, 3.5);
  if (season === "winter") { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(x + 3, y - 82 + br, 8, 2.4, 0, 0, 7); g.fill(); }
  g.restore();
}
function rodBase(t, reeling) { return anglerHand(t, reeling); }

// ---------- sky ----------
const SKY_KEYS = [[0, "#0b1430", "#1a2a55", "#2e3f6e"], [5, "#1a2350", "#3a3f72", "#7a6090"], [6.5, "#6d8fd0", "#f0b3a8", "#ffd6a0"], [8, "#74c6f0", "#a6dcf6", "#dcf3fb"],
  [16.5, "#74c6f0", "#a6dcf6", "#dcf3fb"], [18.5, "#5468b0", "#e09aa8", "#ffc080"], [20, "#222a58", "#4a4478", "#7a5a88"], [21.5, "#0b1430", "#1a2a55", "#2e3f6e"], [24, "#0b1430", "#1a2a55", "#2e3f6e"]];
function skyColors(hour) {
  let a = SKY_KEYS[0], b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) if (hour >= SKY_KEYS[i][0] && hour <= SKY_KEYS[i + 1][0]) { a = SKY_KEYS[i]; b = SKY_KEYS[i + 1]; break; }
  const t = (hour - a[0]) / ((b[0] - a[0]) || 1); return [1, 2, 3].map(j => mix(a[j], b[j], t));
}
function ambientTint(hour) {
  if (hour >= 21.5 || hour < 4.5) return [12, 18, 52, 0.5];
  if (hour < 6.5) { const t = (hour - 4.5) / 2; return [lerp(12, 255, t), lerp(18, 150, t), lerp(52, 120, t), lerp(0.5, 0.1, t)]; }
  if (hour < 8) { const t = (hour - 6.5) / 1.5; return [255, 150, 120, lerp(0.1, 0, t)]; }
  if (hour < 17) return [0, 0, 0, 0];
  if (hour < 19) { const t = (hour - 17) / 2; return [lerp(0, 140, t), lerp(0, 60, t), lerp(0, 90, t), lerp(0, 0.2, t)]; }
  const t = (hour - 19) / 2.5; return [lerp(140, 12, t), lerp(60, 18, t), lerp(90, 52, t), lerp(0.2, 0.5, t)];
}
function nightness(hour) { return ambientTint(hour)[3] / 0.5; }
function drawCloud(g, x, y, w, col, shade) {
  g.fillStyle = shade; [[0.2, 0.62, 0.22], [0.45, 0.5, 0.3], [0.72, 0.6, 0.22], [0.5, 0.72, 0.34]].forEach(([a, b, r]) => blobC(g, x + w * a + 1, y + w * 0.25 * b + 3, w * r * 0.5));
  g.fillStyle = col; [[0.2, 0.62, 0.22], [0.45, 0.45, 0.3], [0.72, 0.58, 0.22], [0.5, 0.7, 0.32]].forEach(([a, b, r]) => blobC(g, x + w * a, y + w * 0.25 * b, w * r * 0.5));
}
