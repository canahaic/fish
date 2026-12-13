// ============================================================
// fish.js — species table, individual variation, and pixel art
// 1000 species = every tail/body/head combination exactly once,
// shuffled (seeded) and dealt 100 per biome.
// ============================================================

const BIOMES = [
  { key: "arcane_ethereal",     spot: "Moonwell",        pal: ["#120b29","#2a1b54","#4b328a","#7857c2","#a985f0","#d4b8ff","#7ef9ff","#ffffff"] },
  { key: "deep_abyssal",        spot: "The Drop-off",    pal: ["#070b12","#111c2b","#1d314a","#2b4b70","#3d6b9c","#5891c9","#38f2e6","#d9ffff"] },
  { key: "flora_reef",          spot: "Willow Pond",     pal: ["#0f1f18","#1d4231","#2f6e4e","#499c6b","#72c788","#a8e6a3","#ff94b8","#fff6d6"] },
  { key: "clockwork_ruin",      spot: "Old Mill Race",   pal: ["#1c120c","#3b2516","#664023","#946032","#c48647","#ebb165","#ffe08c","#ffffff"] },
  { key: "swamp_bog",           spot: "Cattail Bog",     pal: ["#11170d","#233019","#3a4f26","#567336","#789949","#9ec263","#d4e87d","#f7ffd4"] },
  { key: "glacial_permafrost",  spot: "Frostmere",       pal: ["#0d1b2a","#1b3652","#2e5a82","#4b86b4","#76b5de","#a8dcf5","#dcf5ff","#ffffff"] },
  { key: "sky_stream",          spot: "Cloudfall Creek", pal: ["#14213d","#264073","#3d68ad","#5e94e0","#8ec0ff","#bfe0ff","#ffe699","#ffffff"] },
  { key: "alchemical_venomous", spot: "Tincture Springs",pal: ["#170d24","#2f1947","#4d2773","#6e389e","#9352c7","#bd7ef0","#8cff3b","#ebffd6"] },
  { key: "singing_harmonic",    spot: "Echo Lake",       pal: ["#240e1d","#4a1b39","#782b59","#a83e79","#d65c9c","#f788be","#ffd166","#ffffff"] },
  { key: "bone_ossuary",        spot: "Ossuary Pool",    pal: ["#171412","#302a25","#4f463d","#736759","#998a78","#bfb09b","#e3d6c1","#faf5eb"] },
];

const MORPH_PAL = {
  albino:     ["#3a2a2e","#8a6f73","#c9a9ac","#e6cfd0","#f5e6e6","#fff5f5","#ffd1dc","#ffffff"],
  melanistic: ["#040406","#0c0d12","#15171f","#1f2230","#2a2e40","#373d55","#6b7394","#9aa3c4"],
  golden:     ["#2b1a05","#5c3a0a","#8f5e12","#c48a1c","#e8b52e","#ffd85a","#fff0a8","#ffffff"],
};

const TAIL_NAMES = ["Fan","Forked","Veil","Saw","Coil","Segmented","Frond","Tendril","Wing","Plume"];
const BODY_NAMES = ["Scaled","Plated","Puffer","Glass","Coral","Serpent","Shell","Petal","Spirit","Ember"];
const HEAD_NAMES = ["Plain","Barbel","Sword","Bulwark","Lantern","Mane","Shark","Drake","Crown","Regal"];
const TIER_NAMES = ["Common","Uncommon","Rare","Epic","Legendary"];

// ---------- seeded randomness ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function gauss(rnd) { return Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()); }

// ---------- species table ----------
const SPECIES = (function build() {
  const names = (typeof SPECIES_NAMES !== "undefined") ? SPECIES_NAMES : require("./names.js").SPECIES_NAMES;
  const combos = Array.from({ length: 1000 }, (_, i) => i);
  const rnd = mulberry32(20261213);
  for (let i = combos.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [combos[i], combos[j]] = [combos[j], combos[i]]; }
  const list = [];
  for (let id = 0; id < 1000; id++) {
    const c = combos[id];
    const tail = c % 10, body = Math.floor(c / 10) % 10, head = Math.floor(c / 100);
    const score = tail + body + head;                       // 0..27
    const tier = score >= 20 ? 4 : score >= 15 ? 3 : score >= 10 ? 2 : score >= 5 ? 1 : 0;
    list.push({ id, biome: Math.floor(id / 100), name: names[Math.floor(id / 100)][id % 100], tail, body, head, score, tier,
      baseLen: Math.round(14 + score * 2.2 + body * 1.5) });
  }
  return list;
})();

// Part rarity: index 0 is common, 9 is legendary.
const PART_WEIGHT = Array.from({ length: 10 }, (_, i) => Math.pow(0.72, i));

function spawnWeights(spot, weather, forceTier) {
  return SPECIES.map(s => {
    if (forceTier != null && forceTier >= 0 && s.tier !== forceTier) return 0;
    let w = PART_WEIGHT[s.tail] * PART_WEIGHT[s.body] * PART_WEIGHT[s.head];
    w *= (s.biome === spot) ? 1 : 0.025;                     // anything can show up anywhere, just unlikely
    if (weather === "rain") w *= 1 + s.score * 0.05;         // rain favours rarer fish a little
    return w;
  });
}
function pickSpecies(weights, rnd) {
  let total = 0; for (const w of weights) total += w;
  let r = rnd() * total;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return SPECIES[i]; }
  return SPECIES[0];
}

// ---------- individuals ----------
const MODIFIERS = {
  redEyes:    { label: "red eyes",       chance: 1 / 25,  grade: 1.8 },
  antennae:   { label: "antennae",       chance: 1 / 40,  grade: 2.0 },
  fangs:      { label: "fangs",          chance: 1 / 30,  grade: 1.7 },
  tallDorsal: { label: "a tall dorsal",  chance: 1 / 20,  grade: 1.5 },
  spots:      { label: "pale spots",     chance: 1 / 10,  grade: 1.2 },
  stripes:    { label: "dark stripes",   chance: 1 / 10,  grade: 1.25 },
  scar:       { label: "an old scar",    chance: 1 / 12,  grade: 0.75 },
  glow:       { label: "a faint glow",   chance: 1 / 150, grade: 3.0 },
};
const MORPHS = { normal: 1, melanistic: 3, albino: 4, golden: 6 };

function makeIndividual(sp, rnd) {
  const sizeF = Math.max(0.6, Math.min(1.9, Math.exp(gauss(rnd) * 0.2)));
  const m = rnd();
  const morph = m < 1 / 400 ? "golden" : m < 1 / 400 + 1 / 150 ? "albino" : m < 1 / 400 + 1 / 150 + 1 / 120 ? "melanistic" : "normal";
  const mods = [];
  for (const k in MODIFIERS) if (rnd() < MODIFIERS[k].chance) mods.push(k);
  if (morph === "albino" && !mods.includes("redEyes")) mods.push("redEyes");
  let grade = Math.pow(sizeF, 2.5) * MORPHS[morph];
  for (const k of mods) grade *= MODIFIERS[k].grade;
  const lengthCm = Math.round(sp.baseLen * sizeF * 10) / 10;
  const weightKg = Math.round(0.000012 * Math.pow(lengthCm, 3) * (1 + sp.body * 0.06) * 100) / 100;
  const value = Math.max(1, Math.round(3 * Math.pow(1.17, sp.score) * grade));
  return { sp, sizeF, morph, mods, grade, value, lengthCm, weightKg, seed: Math.floor(rnd() * 1e9) };
}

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
function bodyShade(v, hh) { return 3 + 1.7 * (v / Math.max(1, hh)); } // dark back, pale belly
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
  g => { stdBody(g, 6, (x, v, hh) => bodyShade(v, hh) - (((x + (Math.floor((v + 20) / 3) % 2) * 2) % 4 === 0) ? 1 : 0)); dorsalFin(g, 24, 34, 5); },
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
    eye(g, 55, CY - 2); g.anchors.mouth = { x: 60, y: CY + 2 }; g.anchors.top = { x: 52, y: CY - 6 }; },
  // 1 Barbel
  g => { headCols(g, 42, 61, u => 7 - u * 3.5, u => 7 - u * 2);
    line(g, 60, CY + 2, 63, CY + 9, 2, 1, 3); line(g, 59, CY + 3, 55, CY + 11, 2, 1, 3); line(g, 58, CY + 3, 51, CY + 9, 2, 1, 3);
    eye(g, 54, CY - 2); g.anchors.mouth = { x: 60, y: CY + 2 }; g.anchors.top = { x: 50, y: CY - 5 }; },
  // 2 Sword
  g => { headCols(g, 42, 54, u => 7 - u * 8.5, u => 7 - u * 9);
    for (let x = 54; x <= 63; x++) { put(g, x, CY - 1, 3, 0, 3); if (x < 60) put(g, x, CY, 4, 0, 3); }
    eye(g, 48, CY - 2); g.anchors.mouth = { x: 53, y: CY + 1 }; g.anchors.top = { x: 46, y: CY - 6 }; },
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
    eye(g, 57, CY - 2); g.anchors.mouth = { x: 56, y: CY + 3 }; g.anchors.top = { x: 50, y: CY - 6 }; },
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
    for (let k = 0; k <= 12; k++) { const t = k / 12; disc(g, 53 - t * 13, CY - 6 - Math.sin(t * 2.2) * 8, 1.3 - t * 0.8, 1, 1, 3); }
    eye(g, 56, CY - 2, 1.5); g.anchors.glowEye = true; g.anchors.mouth = { x: 60, y: CY + 2 }; g.anchors.top = { x: 52, y: CY - 6 }; },
];

// ---------- modifiers drawn on top (before outline) ----------
function applyMods(g, ind) {
  const m = ind.mods, rnd = mulberry32(ind.seed);
  if (m.includes("tallDorsal")) dorsalFin(g, 25, 37, 9, 3);
  if (m.includes("antennae")) { const t = g.anchors.top; line(g, t.x, t.y, t.x + 6, t.y - 8, 2, 1, 3); line(g, t.x + 6, t.y - 8, t.x + 10, t.y - 9, 2, 1, 3);
    line(g, t.x - 2, t.y, t.x + 2, t.y - 9, 2, 1, 3); line(g, t.x + 2, t.y - 9, t.x + 6, t.y - 11, 2, 1, 3); }
  if (m.includes("fangs")) { const mo = g.anchors.mouth; for (let i = 0; i < 3; i++) { put(g, mo.x - 1, mo.y + i, 7, 4, 3); put(g, mo.x - 4, mo.y + i, 7, 4, 3); } }
  for (let i = 0; i < FW * FH; i++) {
    if (g.part[i] !== 2 || g.tag[i]) continue; const x = i % FW, y = (i / FW) | 0;
    if (m.includes("stripes") && x % 6 < 2 && x > 18 && x < 42) g.shade[i] = 1;
    if (m.includes("spots") && hash2(x + ind.seed % 97, y) < 0.08) g.shade[i] = 6;
  }
  if (m.includes("scar")) { const x0 = 24 + Math.floor(rnd() * 8); line(g, x0, CY - 4, x0 + 6, CY + 2, 7, 5, 2); }
}

// ---------- assemble & colour ----------
function composeFish(ind) {
  const g = newGrid();
  TAILS[ind.sp.tail](g); BODIES[ind.sp.body](g); HEADS[ind.sp.head](g);
  applyMods(g, ind);
  const pal = ind.morph === "normal" ? BIOMES[ind.sp.biome].pal : MORPH_PAL[ind.morph];
  const c = (typeof document !== "undefined") ? document.createElement("canvas") : null;
  if (!c) return { grid: g };
  c.width = FW; c.height = FH;
  const ctx = c.getContext("2d"), img = ctx.createImageData(FW, FH), d = img.data;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const P = pal.map(hex), RED = hex("#e63946"), GLOWEYE = hex(pal[6]);
  const filled = i => g.shade[i] >= 0;
  for (let i = 0; i < FW * FH; i++) {
    const x = i % FW, y = (i / FW) | 0; let col = null;
    if (filled(i)) {
      const t = g.tag[i];
      if (t === 2) col = ind.mods.includes("redEyes") ? RED : g.anchors.glowEye ? GLOWEYE : P[7];
      else if (t === 6) col = P[0];
      else if (t === 3) col = P[7];
      else if (t === 4) col = P[7];
      else if (t === 5) col = P[Math.min(7, Math.max(5, g.shade[i]))];
      else col = P[Math.max(1, Math.min(6, g.shade[i]))];
    } else {
      // single outline around the whole assembled silhouette
      if ((x > 0 && filled(i - 1)) || (x < FW - 1 && filled(i + 1)) || (y > 0 && filled(i - FW)) || (y < FH - 1 && filled(i + FW))) col = P[0];
    }
    if (col) { d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255; }
  }
  ctx.putImageData(img, 0, 0);
  let glowCanvas = null;
  if (ind.mods.includes("glow") || ind.sp.tail === 9 || ind.sp.body === 8) glowCanvas = makeGlow(c, pal[6]);
  return { canvas: c, grid: g, anchors: g.anchors, glow: glowCanvas, pal };
}
function makeGlow(src, color) {
  const c = document.createElement("canvas"); c.width = FW + 8; c.height = FH + 8;
  const ctx = c.getContext("2d");
  const sd = src.getContext("2d").getImageData(0, 0, FW, FH).data;
  ctx.fillStyle = color; ctx.globalAlpha = 0.35;
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (sd[(y * FW + x) * 4 + 3]) ctx.fillRect(x + 2, y + 2, 4, 4);
  return c;
}

// Draw a composed fish with a single spine wave (head steady, tail whips).
// opts: { scale, facing (1 = head right, -1 = head left), phase, amp, tilt, alpha, silhouette }
function drawFish(ctx, fish, x, y, opts = {}) {
  const s = opts.scale || 1, f = opts.facing || 1, amp = opts.amp == null ? 1 : opts.amp, ph = opts.phase || 0;
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(f * s, s); if (opts.tilt) ctx.rotate(opts.tilt);
  ctx.imageSmoothingEnabled = false; if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  const src = opts.silhouette ? silhouetteOf(fish) : fish.canvas;
  if (fish.glow && !opts.silhouette) { ctx.globalAlpha = (opts.alpha == null ? 1 : opts.alpha) * (0.6 + 0.4 * Math.sin(ph * 0.5)); ctx.drawImage(fish.glow, -FW / 2 - 4, -FH / 2 - 4); ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha; }
  for (let sx = 0; sx < FW; sx++) {
    const k = Math.pow(Math.max(0, (46 - sx) / 46), 1.6);           // 0 at head, 1 at tail tip
    const off = Math.round(Math.sin(ph - sx * 0.18) * 2.2 * amp * k + Math.sin(ph * 0.5) * 0.6);
    ctx.drawImage(src, sx, 0, 1, FH, sx - FW / 2, -FH / 2 + off, 1, FH);
  }
  ctx.restore();
}
function silhouetteOf(fish) {
  if (fish._sil) return fish._sil;
  const c = document.createElement("canvas"); c.width = FW; c.height = FH; const ctx = c.getContext("2d");
  ctx.drawImage(fish.canvas, 0, 0); ctx.globalCompositeOperation = "source-in"; ctx.fillStyle = "#0a1420"; ctx.fillRect(0, 0, FW, FH);
  return (fish._sil = c);
}
// Position of the mouth in fish-local pixels (relative to centre), for attaching the line.
function mouthOffset(fish) { const m = (fish.anchors && fish.anchors.mouth) || { x: 60, y: CY }; return { x: m.x - FW / 2, y: m.y - FH / 2 }; }

if (typeof module !== "undefined") module.exports = { BIOMES, SPECIES, TIER_NAMES, TAIL_NAMES, BODY_NAMES, HEAD_NAMES, MODIFIERS, PART_WEIGHT,
  mulberry32, spawnWeights, pickSpecies, makeIndividual, composeFish };
