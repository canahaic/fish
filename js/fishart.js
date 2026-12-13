// ============================================================
// fishart.js — illustrated fish, assembled from 10 tails, 10 bodies, 10 heads.
//
// Local space: the fish faces right, ~100 units long, centre line y = 0.
//   tail  x ≈ -58..-16   (joins the body at x ≈ -20, half-height 9)
//   body  x ≈ -22..22    (joins the head at x ≈ 20, half-height 15)
//   head  x ≈ 18..56
// Drawing order: every part's outline first, then every part's fill on top,
// so neighbouring parts cover each other's inner outline → one seamless fish.
// ============================================================

// smooth closed path through points (Catmull-Rom → Bézier)
function smoothPath(c, pts, closed = true) {
  const n = pts.length; c.moveTo(pts[0][0], pts[0][1]);
  const N = closed ? n : n - 1;
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const a = closed || i > 0 ? p0 : p1, d = closed || i < n - 2 ? p3 : p2;
    c.bezierCurveTo(p1[0] + (p2[0] - a[0]) / 6, p1[1] + (p2[1] - a[1]) / 6, p2[0] - (d[0] - p1[0]) / 6, p2[1] - (d[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) c.closePath();
}
function polyPath(c, pts) { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); }
function hexRGB(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function mix(a, b, t) { const A = hexRGB(a), B = hexRGB(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); }

// A shape: { k: "smooth" | "poly" | "tube" | "ellipse", p: points | [cx,cy,rx,ry], w: tube width, fin: true (lighter, translucent) }
const S_ = (p, extra) => Object.assign({ k: "smooth", p }, extra);
const P_ = (p, extra) => Object.assign({ k: "poly", p }, extra);
const T_ = (p, w, extra) => Object.assign({ k: "tube", p, w }, extra);
const E_ = (cx, cy, rx, ry, extra) => Object.assign({ k: "ellipse", p: [cx, cy, rx, ry] }, extra);

// ---------------- tails ----------------
const TAIL_ART = [
  { name: "Fan", shapes: [S_([[-14, -8], [-26, -6], [-38, -16], [-46, -12], [-44, 0], [-46, 12], [-38, 16], [-26, 6], [-14, 8]], { fin: true })],
    rays: [[-26, 0, -44, -10], [-26, 0, -45, 0], [-26, 0, -44, 10], [-26, 0, -40, -15], [-26, 0, -40, 15]] },
  { name: "Forked", shapes: [P_([[-14, -8], [-28, -5], [-50, -24], [-40, -6], [-36, 0], [-40, 6], [-50, 24], [-28, 5], [-14, 8]], { fin: true })],
    rays: [[-28, -2, -46, -20], [-28, 2, -46, 20]] },
  { name: "Veil", shapes: [S_([[-14, -8], [-30, -12], [-44, -26], [-58, -18], [-54, -2], [-60, 14], [-48, 30], [-30, 14], [-14, 8]], { fin: true })],
    rays: [[-28, 0, -50, -20], [-28, 0, -55, -6], [-28, 0, -55, 10], [-28, 0, -48, 24]] },
  { name: "Saw", shapes: [P_([[-14, -8], [-26, -8], [-40, -18], [-36, -18], [-46, -24], [-42, -22], [-52, -30], [-40, -6], [-36, 0], [-46, 14], [-28, 6], [-14, 8]], { fin: true })], rays: [] },
  { name: "Coil", shapes: [T_([[-14, 0], [-26, 0], [-36, 4], [-40, 14], [-34, 22], [-26, 20], [-26, 13], [-31, 12]], 10)], rings: true },
  { name: "Segmented", shapes: [S_([[-14, -8], [-22, -7], [-22, 7], [-14, 8]]), S_([[-21, -7], [-29, -6], [-29, 6], [-21, 7]]), S_([[-28, -6], [-35, -5], [-35, 5], [-28, 6]]),
    S_([[-34, -4], [-40, -14], [-48, -10], [-46, 0], [-48, 10], [-40, 14], [-34, 4]], { fin: true })], rays: [[-37, 0, -47, -8], [-37, 0, -47, 8]] },
  { name: "Frond", shapes: [T_([[-14, 0], [-28, 1], [-44, -2], [-52, 0]], 6), E_(-26, -9, 6, 4, { fin: true, rot: -0.5 }), E_(-34, 8, 6, 4, { fin: true, rot: 0.5 }),
    E_(-44, -10, 7, 4, { fin: true, rot: -0.4 }), E_(-50, 8, 7, 4, { fin: true, rot: 0.4 }), E_(-56, -1, 5, 4, { fin: true })] },
  { name: "Tendril", shapes: [S_([[-14, -9], [-24, -11], [-26, 0], [-24, 11], [-14, 9]]),
    T_([[-24, -7], [-34, -10], [-44, -6], [-54, -10]], 2.6, { fin: true }), T_([[-25, -2], [-36, -2], [-46, 2], [-58, -1]], 2.6, { fin: true }),
    T_([[-25, 3], [-35, 5], [-45, 2], [-55, 6]], 2.6, { fin: true }), T_([[-24, 8], [-33, 12], [-42, 10], [-50, 15]], 2.6, { fin: true })] },
  { name: "Wing", shapes: [P_([[-14, -8], [-24, -8], [-36, -28], [-40, -20], [-48, -24], [-46, -10], [-54, -8], [-42, 0], [-52, 10], [-44, 12], [-44, 22], [-34, 16], [-24, 8], [-14, 8]], { fin: true })],
    rays: [[-24, 0, -36, -26], [-24, 0, -47, -22], [-24, 0, -52, -8], [-24, 0, -50, 10], [-24, 0, -43, 20]] },
  { name: "Plume", shapes: [S_([[-14, -8], [-26, -10], [-38, -26], [-52, -24], [-60, -8], [-58, 8], [-50, 24], [-36, 26], [-26, 10], [-14, 8]], { fin: true, glow: true })],
    rays: [[-26, 0, -38, -24], [-26, 0, -50, -22], [-26, 0, -58, -8], [-26, 0, -57, 8], [-26, 0, -49, 22], [-26, 0, -36, 24]] },
];

// ---------------- bodies ----------------
const B_TOP = (dy = 0) => [[-21, -9], [-12, -15 - dy], [2, -18 - dy], [14, -17 - dy], [21, -15]];
const B_BOT = (dy = 0) => [[21, 15], [12, 17 + dy], [0, 18 + dy], [-12, 15 + dy], [-21, 9]];
const BODY_ART = [
  { name: "Scaled", shapes: [S_([...B_TOP(), ...B_BOT()])], fins: [S_([[-8, -15], [0, -28], [10, -18]], { fin: true }), S_([[-4, 16], [-10, 25], [4, 18]], { fin: true })], pattern: "scales", dorsal: [1, -18] },
  { name: "Plated", shapes: [P_([[-21, -9], [-14, -16], [14, -17], [21, -15], [21, 15], [14, 17], [-14, 16], [-21, 9]])],
    fins: [P_([[-12, -15], [-9, -23], [-6, -16], [-2, -24], [1, -17], [5, -25], [8, -17], [12, -23], [14, -16]])], pattern: "plates", dorsal: [1, -17] },
  { name: "Puffer", shapes: [S_([[-21, -9], [-16, -20], [-2, -27], [14, -22], [21, -15], [21, 15], [14, 22], [-2, 27], [-16, 20], [-21, 9]])], pattern: "spines", dorsal: [0, -27] },
  { name: "Glass", shapes: [S_([...B_TOP(1), ...B_BOT(1)], { glass: true })], fins: [S_([[-4, -18], [4, -26], [10, -18]], { fin: true })], pattern: "ribs", dorsal: [3, -19] },
  { name: "Coral", shapes: [S_([[-21, -9], [-14, -17], [-8, -15], [-2, -21], [6, -18], [12, -21], [21, -15], [21, 15], [10, 20], [0, 17], [-10, 19], [-21, 9]])],
    fins: [T_([[-6, -18], [-8, -26], [-12, -30]], 3, { accent: true }), T_([[-8, -25], [-3, -29]], 2.4, { accent: true }), T_([[8, -20], [10, -28], [14, -31]], 3, { accent: true })], pattern: "pits", dorsal: [6, -19] },
  { name: "Serpent", shapes: [S_([[-21, -9], [-12, -12], [-2, -6], [8, -10], [16, -15], [21, -15], [21, 15], [14, 12], [6, 6], [-4, 10], [-14, 13], [-21, 9]])],
    fins: [T_([[-16, -12], [-6, -9], [4, -13], [14, -17]], 2.6, { accent: true })], pattern: "stripe", dorsal: [0, -10] },
  { name: "Shell", shapes: [S_([[-21, -9], [-14, -19], [0, -24], [14, -20], [21, -15], [21, 15], [14, 20], [0, 22], [-14, 18], [-21, 9]])], pattern: "spiral", dorsal: [0, -24] },
  { name: "Petal", shapes: [S_([[-21, -9], [-10, -16], [4, -20], [16, -17], [21, -15], [21, 15], [16, 17], [4, 20], [-10, 16], [-21, 9]])],
    fins: [S_([[-2, -19], [6, -29], [12, -19]], { fin: true, accent: true })], pattern: "petals", dorsal: [5, -20] },
  { name: "Spirit", shapes: [S_([[-21, -9], [-10, -16], [4, -19], [16, -17], [21, -15], [21, 15], [14, 18], [8, 24], [2, 18], [-4, 23], [-10, 16], [-16, 18], [-21, 9]], { glow: true })], pattern: "sparkles", dorsal: [4, -19] },
  { name: "Ember", shapes: [S_([...B_TOP(1), ...B_BOT(1)])], fins: [P_([[-14, -15], [-11, -24], [-8, -17], [-4, -27], [0, -19], [4, -27], [8, -18], [12, -24], [15, -16]])], pattern: "embers", dorsal: [0, -19] },
];

// ---------------- heads ----------------
const H_ROUND = [[18, -15], [30, -14], [42, -9], [50, -2], [50, 3], [42, 9], [30, 14], [18, 15]];
const HEAD_ART = [
  { name: "Plain", shapes: [S_(H_ROUND)], fins: [S_([[22, 3], [30, 5], [33, 9], [26, 12], [19, 9]], { fin: true })], eye: [38, -4, 3.4], mouth: [50, 2], top: [32, -13], gill: true },
  { name: "Barbel", shapes: [S_([[18, -15], [34, -12], [46, -6], [53, 0], [51, 6], [38, 12], [18, 15]])], eye: [38, -5, 2.6], mouth: [52, 3], top: [32, -12], gill: true,
    extra: [T_([[50, 5], [54, 12], [52, 20]], 1.4), T_([[48, 6], [46, 14], [40, 20]], 1.4), T_([[51, 2], [58, 4], [62, 10]], 1.2)] },
  { name: "Sword", shapes: [S_([[18, -15], [28, -12], [38, -6], [42, -2], [40, 4], [30, 9], [18, 15]]), P_([[40, -3], [72, -1], [40, 2]])],
    fins: [S_([[21, 3], [29, 5], [31, 10], [23, 13], [17, 9]], { fin: true })], eye: [32, -4, 3], mouth: [41, 2], top: [26, -12], gill: true },
  { name: "Bulwark", shapes: [P_([[18, -15], [36, -15], [46, -9], [49, 4], [42, 13], [18, 15]])], eye: [38, -6, 2.8], mouth: [47, 6], top: [30, -15], plates: true, brow: true },
  { name: "Lantern", shapes: [S_([[18, -15], [30, -18], [44, -13], [51, -3], [53, 8], [44, 18], [28, 19], [18, 15]])], eye: [34, -7, 3.6], mouth: [52, 6], top: [30, -17],
    teeth: [[34, 6], [52, 6]], lure: [[32, -17], [40, -30], [52, -32], [58, -24]], lureAt: [58, -22] },
  { name: "Mane", shapes: [S_(H_ROUND)], eye: [38, -4, 3.4], mouth: [50, 2], top: [36, -12], gill: true, stripes: true,
    extra: [T_([[22, -14], [18, -30]], 2, { accent: true }), T_([[26, -14], [24, -32]], 2, { accent: true }), T_([[30, -13], [30, -31]], 2, { accent: true }), T_([[34, -12], [36, -28]], 2, { accent: true })] },
  { name: "Shark", shapes: [S_([[18, -15], [34, -13], [46, -7], [55, -1], [48, 4], [36, 10], [18, 15]])], fins: [S_([[22, 5], [30, 8], [30, 13], [22, 17], [17, 11]], { fin: true })],
    eye: [42, -5, 2.6], mouth: [46, 5], top: [30, -14], slits: true, teeth: [[36, 7], [47, 5]], extra: [T_([[30, -13], [28, -22], [20, -26]], 3), T_([[38, -11], [38, -20], [32, -25]], 3)] },
  { name: "Drake", shapes: [S_([[18, -15], [28, -14], [34, -8], [44, -5], [56, -3], [58, 1], [56, 4], [40, 5], [30, 10], [18, 15]])], eye: [30, -5, 3.2], mouth: [58, 1], top: [26, -13],
    extra: [T_([[20, -14], [16, -26], [10, -28]], 2.4, { accent: true }), T_([[25, -14], [24, -26], [18, -31]], 2.4, { accent: true }), T_([[30, -11], [32, -22], [28, -27]], 2.4, { accent: true })] },
  { name: "Crown", shapes: [S_([[18, -16], [30, -17], [44, -11], [51, -2], [50, 4], [42, 11], [30, 15], [18, 15]])], eye: [36, -4, 4.2], mouth: [50, 3], top: [30, -16],
    extra: [T_([[26, -16], [24, -26], [20, -30]], 3, { accent: true }), T_([[24, -24], [29, -30]], 2.4, { accent: true }), T_([[34, -15], [37, -25], [42, -28]], 3, { accent: true }), T_([[37, -23], [34, -29]], 2.2, { accent: true })] },
  { name: "Regal", shapes: [P_([[18, -15], [28, -16], [42, -11], [51, -3], [49, 4], [40, 11], [26, 15], [18, 15]])], eye: [38, -4, 3.2], mouth: [49, 3], top: [30, -15], glowEye: true, plates: true,
    extra: [P_([[22, -15], [20, -30], [27, -16]]), P_([[28, -16], [30, -34], [34, -15]]), P_([[35, -14], [40, -28], [41, -12]])] },
];

// colours for one fish
function fishColors(ind) {
  const pal = ind.morph === "normal" ? BIOMES[ind.sp.biome].pal : MORPH_PAL[ind.morph];
  return { pal, outline: mix(pal[0], "#000000", 0.15), dark: pal[2], base: pal[4], light: pal[5], belly: mix(pal[6], "#ffffff", 0.25), fin: pal[5], accent: pal[6],
    eye: ind.mods.includes("redEyes") ? "#e2384b" : "#ffffff" };
}
function buildShape(c, s) {
  c.beginPath();
  if (s.k === "smooth") smoothPath(c, s.p); else if (s.k === "poly") polyPath(c, s.p);
  else if (s.k === "tube") { smoothPath(c, s.p, false); }
  else { const [cx, cy, rx, ry] = s.p; c.ellipse(cx, cy, rx, ry, s.rot || 0, 0, Math.PI * 2); }
}
const OUT = 2.6;   // outline width in fish units
function strokeShape(c, s, col) {
  buildShape(c, s); c.strokeStyle = col; c.lineJoin = "round"; c.lineCap = "round";
  if (s.k === "tube") { c.lineWidth = s.w + OUT * 2; c.stroke(); } else { c.lineWidth = OUT * 2; c.stroke(); }
}
function fillShape(c, s, C, sil) {
  buildShape(c, s);
  let col;
  if (sil) col = sil;
  else if (s.accent) col = C.accent;
  else if (s.fin) col = C.fin;
  else { const g = c.createLinearGradient(0, -22, 0, 22); g.addColorStop(0, C.dark); g.addColorStop(0.38, C.base); g.addColorStop(0.62, C.light); g.addColorStop(1, C.belly); col = g; }
  if (s.k === "tube") { c.lineWidth = s.w; c.strokeStyle = col; c.stroke(); }
  else { c.fillStyle = col; if (s.glass && !sil) c.globalAlpha *= 0.82; c.fill(); if (s.glass && !sil) c.globalAlpha /= 0.82; }
}
function clipTo(c, shapes) { c.beginPath(); shapes.forEach(s => { if (s.k === "smooth") smoothPath(c, s.p); else if (s.k === "poly") polyPath(c, s.p); else if (s.k === "ellipse") { const [cx, cy, rx, ry] = s.p; c.moveTo(cx + rx, cy); c.ellipse(cx, cy, rx, ry, s.rot || 0, 0, 7); } }); c.clip(); }

// Body patterns, drawn clipped inside the body
function drawPattern(c, kind, C, ind) {
  const rnd = mulberry32(ind.seed || 7);
  c.lineWidth = 1.1; c.strokeStyle = mix(C.dark, C.base, 0.3);
  switch (kind) {
    case "scales": for (let x = -18; x < 22; x += 5) for (let y = -18; y < 20; y += 5) { c.beginPath(); c.arc(x + ((y / 5) & 1 ? 2.5 : 0), y, 3, -0.3, Math.PI * 0.7 + 0.3); c.stroke(); } break;
    case "plates": for (let x = -14; x < 22; x += 7) { c.beginPath(); c.moveTo(x, -20); c.quadraticCurveTo(x + 3, 0, x, 20); c.stroke(); } break;
    case "spines": c.fillStyle = C.dark; for (let i = 0; i < 30; i++) { const x = -16 + rnd() * 34, y = -24 + rnd() * 48; c.beginPath(); c.arc(x, y, 0.9, 0, 7); c.fill(); } break;
    case "ribs": c.strokeStyle = mix(C.dark, "#ffffff", 0.2); c.lineWidth = 1.4; for (let x = -14; x < 20; x += 5) { c.beginPath(); c.moveTo(x, -16); c.quadraticCurveTo(x + 4, 0, x, 16); c.stroke(); }
      c.beginPath(); c.moveTo(-20, 0); c.lineTo(20, -2); c.stroke(); break;
    case "pits": c.fillStyle = C.dark; for (let i = 0; i < 18; i++) { c.beginPath(); c.arc(-16 + rnd() * 34, -14 + rnd() * 30, 0.8 + rnd() * 1.2, 0, 7); c.fill(); } break;
    case "stripe": c.strokeStyle = C.accent; c.lineWidth = 2; c.beginPath(); c.moveTo(-22, 2); c.bezierCurveTo(-8, -4, 6, 6, 22, 0); c.stroke(); break;
    case "spiral": c.strokeStyle = mix(C.dark, C.light, 0.3); c.lineWidth = 2; c.beginPath(); for (let a = 0; a < 14; a += 0.2) { const r = 1 + a * 1.25; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.9); } c.stroke(); break;
    case "petals": c.strokeStyle = C.accent; c.lineWidth = 1.2; for (let x = -16; x < 20; x += 6) { c.beginPath(); c.arc(x, 0, 8, -1.2, 1.2); c.stroke(); } break;
    case "sparkles": c.fillStyle = "#ffffff"; for (let i = 0; i < 9; i++) { const x = -14 + rnd() * 30, y = -12 + rnd() * 24; c.globalAlpha = 0.8; c.fillRect(x - 0.6, y - 1.8, 1.2, 3.6); c.fillRect(x - 1.8, y - 0.6, 3.6, 1.2); } c.globalAlpha = 1; break;
    case "embers": c.fillStyle = C.accent; for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(-16 + rnd() * 34, -14 + rnd() * 28, 1.4 + rnd() * 1.6, 0, 7); c.fill(); } break;
  }
}

// ---------------- draw one fish ----------------
// opts: x, y, scale (px per fish unit), facing (1 right / -1 left), phase, amp, tilt, silhouette (colour), alpha
function drawFishV(c, ind, o) {
  const T = TAIL_ART[ind.sp.tail], B = BODY_ART[ind.sp.body], H = HEAD_ART[ind.sp.head], C = fishColors(ind), m = ind.mods;
  const sil = o.silhouette || null;
  c.save(); c.translate(o.x, o.y); c.scale((o.facing || 1) * o.scale, o.scale); if (o.tilt) c.rotate(o.tilt);
  c.globalAlpha = o.alpha == null ? 1 : o.alpha;
  const tailA = Math.sin(o.phase || 0) * 0.28 * (o.amp == null ? 1 : o.amp), bodyA = tailA * 0.15;
  const tailX = c2 => { c2.translate(-18, 0); c2.rotate(tailA); c2.translate(18, 0); };
  const bodyX = c2 => { c2.rotate(bodyA); };
  const dorsal = m.includes("tallDorsal") ? [S_([[B.dorsal[0] - 12, B.dorsal[1] + 3], [B.dorsal[0] - 4, B.dorsal[1] - 16], [B.dorsal[0] + 8, B.dorsal[1] - 12], [B.dorsal[0] + 12, B.dorsal[1] + 3]], { fin: true })] : [];
  const ant = m.includes("antennae") ? [T_([[H.top[0], H.top[1]], [H.top[0] + 4, H.top[1] - 10], [H.top[0] + 12, H.top[1] - 16]], 1.4), T_([[H.top[0] - 3, H.top[1]], [H.top[0] - 2, H.top[1] - 12], [H.top[0] + 4, H.top[1] - 20]], 1.4)] : [];
  const layers = [
    { tf: tailX, shapes: T.shapes }, { tf: bodyX, shapes: [...(B.fins || []), ...dorsal] }, { tf: bodyX, shapes: B.shapes },
    { shapes: [...(H.extra || []), ...ant, ...(H.lure ? [T_(H.lure, 1.4)] : [])] }, { shapes: [...(H.fins || [])], after: true }, { shapes: H.shapes },
  ];
  const glows = !sil && (T.shapes.some(s => s.glow) || B.shapes.some(s => s.glow) || m.includes("glow"));
  if (glows) { c.save(); c.shadowColor = C.accent; c.shadowBlur = 14 * o.scale; }
  const pass = fn => layers.forEach(L => { if (L.after) return; c.save(); if (L.tf) L.tf(c); L.shapes.forEach(fn); c.restore(); });
  pass(s => strokeShape(c, s, sil || C.outline));
  if (glows) c.restore();
  pass(s => fillShape(c, s, C, sil));
  // head pectoral fin sits on top of the head
  if (H.fins) { H.fins.forEach(s => strokeShape(c, s, sil || C.outline)); H.fins.forEach(s => fillShape(c, s, C, sil)); }
  if (!sil) {
    // tail rays
    c.save(); tailX(c); c.strokeStyle = mix(C.dark, C.fin, 0.4); c.lineWidth = 0.9; (T.rays || []).forEach(([a, b, x, y]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); });
    if (T.rings) { c.strokeStyle = C.dark; c.lineWidth = 1; [[-24, 0], [-32, 2], [-38, 9]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 4, -1, 1); c.stroke(); }); } c.restore();
    // body pattern + modifiers, clipped to the body
    c.save(); bodyX(c); clipTo(c, B.shapes); drawPattern(c, B.pattern, C, ind);
    if (m.includes("stripes")) { c.fillStyle = "rgba(20,20,30,0.35)"; for (let x = -16; x < 22; x += 9) c.fillRect(x, -30, 3.5, 60); }
    if (m.includes("spots")) { const r = mulberry32((ind.seed || 1) + 3); c.fillStyle = "rgba(255,255,255,0.75)"; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(-16 + r() * 34, -12 + r() * 22, 1.2 + r() * 1.2, 0, 7); c.fill(); } }
    if (m.includes("scar")) { c.strokeStyle = "rgba(255,240,230,0.85)"; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-6, -10); c.lineTo(4, 4); c.moveTo(-4, -4); c.lineTo(-8, -2); c.moveTo(0, 0); c.lineTo(-3, 3); c.stroke(); }
    // soft highlight along the back
    c.fillStyle = "rgba(255,255,255,0.18)"; c.beginPath(); c.ellipse(0, -9, 15, 3.5, -0.05, 0, 7); c.fill();
    c.restore();
    // head details
    c.save(); clipTo(c, [H.shapes[0]]);
    if (H.stripes) { c.fillStyle = mix(C.accent, C.dark, 0.3); for (let x = 22; x < 50; x += 7) c.fillRect(x, -20, 3, 40); }
    if (H.plates) { c.strokeStyle = C.dark; c.lineWidth = 1; for (let x = 24; x < 50; x += 6) { c.beginPath(); c.moveTo(x, -16); c.lineTo(x + 3, 16); c.stroke(); } }
    c.fillStyle = "rgba(255,255,255,0.16)"; c.beginPath(); c.ellipse(34, -8, 10, 3, -0.15, 0, 7); c.fill();
    c.restore();
    c.strokeStyle = C.outline; c.lineWidth = 1.2; c.lineCap = "round";
    if (H.gill) { c.save(); c.strokeStyle = mix(C.dark, C.base, 0.2); c.beginPath(); c.arc(17, 0, 10, -0.55, 0.55); c.stroke(); c.restore(); }
    if (H.slits) [24, 27, 30].forEach(x => { c.beginPath(); c.moveTo(x, -4); c.lineTo(x - 1, 5); c.stroke(); });
    if (H.brow) { c.lineWidth = 2; c.beginPath(); c.moveTo(H.eye[0] - 5, H.eye[1] - 5); c.lineTo(H.eye[0] + 5, H.eye[1] - 3); c.stroke(); }
    // mouth
    c.lineWidth = 1.2; c.beginPath(); c.moveTo(H.mouth[0] - 5, H.mouth[1] + 0.5); c.quadraticCurveTo(H.mouth[0] - 2, H.mouth[1] + 2, H.mouth[0], H.mouth[1]); c.stroke();
    if (H.teeth || m.includes("fangs")) {
      c.fillStyle = "#ffffff"; c.strokeStyle = C.outline; c.lineWidth = 0.6;
      const [a, b] = H.teeth || [[H.mouth[0] - 6, H.mouth[1]], H.mouth], n = H.teeth ? 6 : 2;
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, h = m.includes("fangs") ? 4 : 2.6;
        c.beginPath(); c.moveTo(x - 1.2, y); c.lineTo(x + 1.2, y); c.lineTo(x, y + h); c.closePath(); c.fill(); c.stroke(); }
    }
    // eye
    const [ex, ey, er] = H.eye;
    c.fillStyle = C.outline; c.beginPath(); c.arc(ex, ey, er + 0.9, 0, 7); c.fill();
    c.fillStyle = H.glowEye ? C.accent : C.eye; c.beginPath(); c.arc(ex, ey, er, 0, 7); c.fill();
    c.fillStyle = "#1b1420"; c.beginPath(); c.arc(ex + er * 0.25, ey + er * 0.1, er * 0.55, 0, 7); c.fill();
    c.fillStyle = "#ffffff"; c.beginPath(); c.arc(ex + er * 0.05, ey - er * 0.3, er * 0.25, 0, 7); c.fill();
    // cheek blush, because cozy
    c.fillStyle = "rgba(255,140,160,0.28)"; c.beginPath(); c.ellipse(ex - 1, ey + er + 3.5, 3.2, 1.8, 0, 0, 7); c.fill();
  }
  // lure bulb (glows even as a shadow)
  if (H.lureAt) { const [lx, ly] = H.lureAt; c.fillStyle = sil ? "rgba(255,240,170,0.55)" : "#fff3a6"; c.beginPath(); c.arc(lx, ly, 3, 0, 7); c.fill(); if (!sil) { c.strokeStyle = C.outline; c.lineWidth = 1; c.stroke(); } }
  c.restore();
}
// world position of a fish anchor (mouth / eye / lure)
function fishAnchor(ind, which, o) {
  const H = HEAD_ART[ind.sp.head], a = which === "lure" ? H.lureAt : which === "eye" ? H.eye : H.mouth;
  if (!a) return null;
  return { x: o.x + a[0] * o.scale * (o.facing || 1), y: o.y + a[1] * o.scale };
}
function hasLure(ind) { return !!HEAD_ART[ind.sp.head].lureAt; }
// px per fish-unit for a fish of this length; 100 units ≈ its length
function fishScale(ind) { return displayScale(ind) * 0.9; }

// static portrait of a fish into a canvas (journal, museum, reveal)
function fishPortrait(ind, w, h, bg) {
  const c = document.createElement("canvas"), dpr = Math.min(2, window.devicePixelRatio || 1); c.width = w * dpr; c.height = h * dpr;
  const g = c.getContext("2d"); g.scale(dpr, dpr); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  const sc = Math.min(w / 132, h / 76);
  drawFishV(g, ind, { x: w / 2 + 2 * sc, y: h / 2 + 2 * sc, scale: sc, facing: 1, phase: 0.6, amp: 0.4 });
  return c;
}
