// ============================================================
// fish.js — species table, spawn odds and individual variation.
// 320 real species (js/species.js, generated from art/realfish.json).
// Art: one hand-drawn sprite per species in art/fish_sprites.webp (see js/art.js).
// ============================================================

// Docks, in unlock order. pal[4] tints the water a little.
const BIOMES = [
  { key: "pond",      spot: "Lily Pond",         pal: ["#0f1f18","#1d4231","#2f6e4e","#499c6b","#5d8f5a","#a8e6a3","#ff94b8","#fff6d6"] },
  { key: "river",     spot: "River Bend",        pal: ["#1c120c","#3b2516","#664023","#946032","#7a8a5a","#ebb165","#ffe08c","#ffffff"] },
  { key: "lake",      spot: "Big Lake",          pal: ["#0d1b2a","#1b3652","#2e5a82","#4b86b4","#4f86a8","#a8dcf5","#dcf5ff","#ffffff"] },
  { key: "estuary",   spot: "Tidal Estuary",     pal: ["#11170d","#233019","#3a4f26","#567336","#7f9a6a","#9ec263","#d4e87d","#f7ffd4"] },
  { key: "pier",      spot: "Harbour Pier",      pal: ["#14213d","#264073","#3d68ad","#5e94e0","#4f7fa6","#bfe0ff","#ffe699","#ffffff"] },
  { key: "jungle",    spot: "Rainforest River",  pal: ["#1a140a","#3a2c14","#5e4a22","#8a6e36","#8a7a3a","#c9b06a","#ffd166","#fff6d6"] },
  { key: "lagoon",    spot: "Reef Lagoon",       pal: ["#0b2426","#124a4a","#1d7a74","#2fa89a","#3fc2b0","#8ee6d6","#ffe699","#ffffff"] },
  { key: "reef",      spot: "Coral Reef",        pal: ["#0a1f33","#123e63","#1c6494","#2b8cc2","#2fa0d0","#8fd3f0","#ff94b8","#ffffff"] },
  { key: "colddeep",  spot: "Cold Deep",         pal: ["#070b12","#111c2b","#1d314a","#2b4b70","#2e4f6e","#5891c9","#dcf5ff","#ffffff"] },
  { key: "bluewater", spot: "Blue Water",        pal: ["#050d24","#0b1d4a","#12307a","#1c47a8","#1f56b8","#5e94e0","#bfe0ff","#ffffff"] },
];

// Families used by the fight and the journal (indices match js/species.js).
const TAIL_NAMES = ["Rounded","Square","Forked","Crescent","Shark","Eel","Whip","Fan","Thread","Stiff"];
const BODY_NAMES = ["Torpedo","Deep","Bottom-hugging","Eel","Arrow","Round","Ray","Flatfish","Armoured","Giant"];
const HEAD_NAMES = ["Plain","Upturned","Barbelled","Billed","Shark","Tube-snouted","Beaked","Half-beaked","Ambush","Saw-nosed"];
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
// id: 0..319 (save files use it) · code: SP_001.. (matches art/realfish.json and art/fish_sprites.json) · name: real name
// biome: dock index · tier 0..4 · score 0..27 (rarity/strength) · tail/body/head: family indices · baseLen: typical length in cm
const SPECIES = (function build() {
  const data = (typeof SPECIES_DATA !== "undefined") ? SPECIES_DATA : require("./species.js").SPECIES_DATA;
  return data.map(d => ({ id: d.id, code: d.code, name: d.name, biome: d.dock, tier: d.tier, score: d.score, tail: d.tail, body: d.body, head: d.head,
    baseLen: d.len, habitat: d.habitat, page: d.page, rect: d.rect }));
})();
const SPECIES_BY_NAME = Object.fromEntries(SPECIES.map(s => [s.name.toLowerCase(), s]));
const SPECIES_BY_CODE = Object.fromEntries(SPECIES.map(s => [s.code, s]));
function findSpecies(q) { return SPECIES_BY_CODE[q] || SPECIES_BY_NAME[String(q).toLowerCase()] || SPECIES.find(s => s.name.toLowerCase().includes(String(q).toLowerCase())) || null; }

// Rarity: each point of score makes a species a little scarcer.
const SCORE_WEIGHT = Array.from({ length: 28 }, (_, i) => Math.pow(0.72, i));

// How far from the dock (0 = right by it, 1 = longest cast). Far water favours rarer fish
// and thins out common ones; near the dock it's the other way round.
// d = 0 right by the dock … 1 at the longest cast
// Past d = 1 (only reachable with an upgraded rod) the tilt keeps getting stronger,
// so the deep water is almost all rare fish.
function distanceTilt(score, d) {
  if (d == null) return 1;
  d = Math.max(0, Math.min(1.8, d));
  const k = 2.6 + Math.max(0, d - 1) * 4;
  return Math.exp(k * (d - 0.3) * (score / 13.5 - 1));
}
const FOREIGN = 0.015;   // fish from other docks' waters: rare, and a mystery until you know their home
function spawnWeights(spot, weather, forceTier, d) {
  return SPECIES.map(s => {
    if (forceTier != null && forceTier >= 0 && s.tier !== forceTier) return 0;
    let w = SCORE_WEIGHT[s.score];
    w *= (s.biome === spot) ? 1 : FOREIGN;
    if (weather === "rain") w *= 1 + s.score * 0.05;         // rain favours rarer fish a little
    w *= distanceTilt(s.score, d);
    if (typeof currentWhen === "function") { const t = currentWhen(); w *= prefMultiplier(s, t.season, t.tod); }   // favourite season & time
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
// Things that can make one fish special. All are painted over the species sprite in js/art.js.
const MODIFIERS = {
  spots:      { label: "pale spots",     chance: 1 / 10,  grade: 1.2 },
  stripes:    { label: "dark stripes",   chance: 1 / 10,  grade: 1.25 },
  scar:       { label: "an old scar",    chance: 1 / 12,  grade: 0.75 },
  glow:       { label: "a faint glow",   chance: 1 / 150, grade: 3.0 },
};
const MORPHS = { normal: 1, variant: 2.5, melanistic: 3, albino: 4, golden: 6 };

function makeIndividual(sp, rnd) {
  // most fish are modest; big ones are uncommon; giants are rare
  const sizeF = Math.max(0.5, Math.min(2.2, Math.exp(gauss(rnd) * 0.3 - 0.12)));
  const m = rnd();
  const morph = m < 1 / 400 ? "golden" : m < 1 / 400 + 1 / 150 ? "albino" : m < 1 / 400 + 1 / 150 + 1 / 120 ? "melanistic" : m < 1 / 400 + 1 / 150 + 1 / 120 + 1 / 70 ? "variant" : "normal";
  const mods = [];
  for (const k in MODIFIERS) if (rnd() < MODIFIERS[k].chance) mods.push(k);
  let grade = Math.pow(sizeF, 2.5) * MORPHS[morph];
  for (const k of mods) grade *= MODIFIERS[k].grade;
  const lengthCm = Math.round(sp.baseLen * sizeF * 10) / 10;
  const weightKg = Math.round(0.000012 * Math.pow(lengthCm, 3) * (sp.body === 3 || sp.body === 4 ? 0.55 : sp.body === 1 || sp.body === 5 || sp.body === 9 ? 1.5 : 1) * 100) / 100;
  const value = Math.max(1, Math.round(3 * Math.pow(1.17, sp.score) * grade));
  return { sp, sizeF, morph, mods, grade, value, lengthCm, weightKg, seed: Math.floor(rnd() * 1e9) };
}


// On-screen size from real length: most fish are small, giants are big.
const FISH_SCALE = 0.72;   // world pixels per fish-box pixel (the box is 160 x 80) at the reference size
function displayScale(ind) { return FISH_SCALE * Math.max(0.3, Math.min(1.35, Math.pow(ind.lengthCm / 62, 0.6))); }

if (typeof module !== "undefined") module.exports = { BIOMES, SPECIES, findSpecies, TIER_NAMES, TAIL_NAMES, BODY_NAMES, HEAD_NAMES, MODIFIERS, SCORE_WEIGHT,
  mulberry32, hash2, spawnWeights, distanceTilt, pickSpecies, makeIndividual, displayScale };
