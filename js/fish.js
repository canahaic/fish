// ============================================================
// fish.js — species table, spawn odds and individual variation.
// 320 real species (js/species.js, generated from art/realfish.json).
// Art: one hand-drawn sprite per species in art/fish_sprites.webp (see js/art.js).
// ============================================================

// Docks: 10 real-world biomes, in unlock order (names, lore and water colour come from tools/fishdata.py via js/species.js).
const BIOMES = BIOME_INFO.map(b => ({ key: b.key, spot: b.name, water: b.water, tint: b.tint, blurb: b.blurb, rumor: b.rumor, lore: b.lore }));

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
// biome: home biome / dock index · facts: three real facts · tier 0..4 · score 0..27 (rarity/strength) · tail/body/head: family indices · baseLen: typical length in cm
const SPECIES = (function build() {
  const data = SPECIES_DATA;
  return data.map(d => ({ id: d.id, code: d.code, name: d.name, biome: d.dock, tier: d.tier, score: d.score, tail: d.tail, body: d.body, head: d.head,
    baseLen: d.len, habitat: d.habitat, page: d.page, rect: d.rect, facts: d.facts }));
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
