// ============================================================
// fish.js — species table, spawn odds and individual variation.
// (The art lives in art/fish_parts.png; see js/art.js.)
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
      baseLen: Math.round(12 + score * 1.9 + body * 1.2) });
  }
  return list;
})();

// Part rarity: index 0 is common, 9 is legendary.
const PART_WEIGHT = Array.from({ length: 10 }, (_, i) => Math.pow(0.72, i));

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
    let w = PART_WEIGHT[s.tail] * PART_WEIGHT[s.body] * PART_WEIGHT[s.head];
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
const MORPHS = { normal: 1, variant: 2.5, melanistic: 3, albino: 4, golden: 6 };

function makeIndividual(sp, rnd) {
  // most fish are modest; big ones are uncommon; giants are rare
  const sizeF = Math.max(0.5, Math.min(2.2, Math.exp(gauss(rnd) * 0.3 - 0.12)));
  const m = rnd();
  const morph = m < 1 / 400 ? "golden" : m < 1 / 400 + 1 / 150 ? "albino" : m < 1 / 400 + 1 / 150 + 1 / 120 ? "melanistic" : m < 1 / 400 + 1 / 150 + 1 / 120 + 1 / 70 ? "variant" : "normal";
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


// On-screen size from real length: most fish are small, giants are big.
const FISH_SCALE = 0.72;   // world pixels per fish-art pixel at the reference size
function displayScale(ind) { return FISH_SCALE * Math.max(0.26, Math.min(1.35, ind.lengthCm / 62)); }

if (typeof module !== "undefined") module.exports = { BIOMES, MORPH_PAL, SPECIES, TIER_NAMES, TAIL_NAMES, BODY_NAMES, HEAD_NAMES, MODIFIERS, PART_WEIGHT,
  mulberry32, hash2, spawnWeights, distanceTilt, pickSpecies, makeIndividual, displayScale };
