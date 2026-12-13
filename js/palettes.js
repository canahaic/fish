// ============================================================
// palettes.js — fish colours.
// Each biome has a family of hues (not one colour). Every species picks its
// own colours from its biome's family, so one spot looks varied but a crowd
// of its fish still reads as "from there". Rarer species sometimes break the
// family entirely, and any fish can rarely be a one-off colour variant.
// Families: [hue°, saturation 0..1, lightness 0..1]
// ============================================================
const BIOME_COLORS = [
  { fam: [[265, .45, .55], [230, .5, .6], [290, .35, .62], [200, .4, .55], [315, .35, .66], [250, .15, .7]], acc: ["#7ef9ff", "#ffffff", "#ffb8f0"] },   // Moonwell
  { fam: [[215, .45, .35], [190, .45, .38], [250, .3, .35], [175, .35, .32], [205, .2, .45]], acc: ["#38f2e6", "#a0ff7a", "#d9ffff"] },                  // The Drop-off
  { fam: [[110, .38, .5], [80, .35, .48], [160, .35, .45], [35, .35, .55], [345, .35, .68], [55, .4, .58]], acc: ["#ff94b8", "#fff6a0", "#ffd1e0"] },    // Willow Pond
  { fam: [[30, .5, .5], [18, .55, .45], [45, .55, .55], [200, .12, .55], [165, .3, .45]], acc: ["#ffe08c", "#7fd6c0"] },                                // Old Mill Race
  { fam: [[75, .3, .42], [45, .35, .4], [95, .28, .38], [30, .3, .35], [170, .22, .4]], acc: ["#d4e87d", "#f0a04a"] },                                  // Cattail Bog
  { fam: [[205, .45, .65], [190, .35, .72], [220, .25, .6], [180, .3, .66], [210, .05, .85]], acc: ["#ffffff", "#bff3ff"] },                           // Frostmere
  { fam: [[205, .6, .68], [270, .4, .75], [25, .6, .75], [45, .55, .72], [190, .45, .7]], acc: ["#ffe699", "#ffffff"] },                                // Cloudfall Creek
  { fam: [[275, .45, .42], [300, .45, .48], [95, .5, .45], [320, .5, .5], [255, .3, .3]], acc: ["#8cff3b", "#ff5cf0"] },                                // Tincture Springs
  { fam: [[340, .5, .6], [10, .55, .62], [290, .35, .5], [45, .6, .62], [30, .3, .82]], acc: ["#ffd166", "#ffffff"] },                                  // Echo Lake
  { fam: [[35, .18, .75], [30, .08, .55], [20, .25, .45], [350, .2, .62], [40, .05, .68]], acc: ["#e3d6c1", "#fff6a0"] },                              // Ossuary Pool
];
const MORPH_RAMPS = {
  albino:     ["#3a2a2e", "#8a6f73", "#c9a9ac", "#e6cfd0", "#f5e6e6", "#fff5f5", "#ffd1dc", "#ffffff"],
  melanistic: ["#040406", "#0c0d12", "#15171f", "#1f2230", "#2a2e40", "#373d55", "#6b7394", "#9aa3c4"],
  golden:     ["#2b1a05", "#5c3a0a", "#8f5e12", "#c48a1c", "#e8b52e", "#ffd85a", "#fff0a8", "#ffffff"],
};

function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return "#" + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
}
function toHsl(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
const towards = (h, target, amt) => { let d = ((target - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(Math.abs(d), amt); };
// pixel-art style ramp: shadows drift cool, highlights drift warm
function ramp(h, s, l) {
  return [
    hsl(towards(h, 250, 30), s * 0.5, Math.max(0.06, l * 0.2)),
    hsl(towards(h, 245, 16), s * 0.95, l - 0.28), hsl(towards(h, 240, 10), s, l - 0.19), hsl(towards(h, 240, 4), s, l - 0.1),
    hsl(h, s, l), hsl(towards(h, 55, 6), s * 0.95, l + 0.1), hsl(towards(h, 55, 10), s * 0.85, l + 0.19), hsl(towards(h, 55, 14), s * 0.5, Math.min(0.95, l + 0.32)),
  ];
}
function accentRamp(hex) { const [h, s, l] = toHsl(hex); return [hsl(h, s, l - 0.12), hex, hsl(h, s * 0.8, Math.min(0.97, l + 0.12))]; }

const speciesPalCache = {};
function speciesPalette(sp) {
  if (speciesPalCache[sp.id]) return speciesPalCache[sp.id];
  const r = mulberry32(sp.id * 7919 + 13), B = BIOME_COLORS[sp.biome];
  let [h, s, l] = B.fam[Math.floor(r() * B.fam.length)], acc = B.acc[Math.floor(r() * B.acc.length)], distinct = false;
  h += (r() - 0.5) * 26; s *= 0.8 + r() * 0.4; l += (r() - 0.5) * 0.12;
  if (sp.tier >= 3 && r() < 0.4) {    // some rare species stand apart from their biome
    distinct = true; h = r() * 360; s = 0.6 + r() * 0.25; l = 0.48 + r() * 0.16;
    const all = BIOME_COLORS.flatMap(b => b.acc); acc = all[Math.floor(r() * all.length)];
  }
  // a second colour for fins and markings: another hue from the same family, pushed apart in lightness
  let [h2, s2, l2] = B.fam[Math.floor(r() * B.fam.length)];
  if (Math.abs(((h2 - h + 540) % 360) - 180) < 25) h2 += 40 + r() * 80;
  if (distinct) { h2 = h + 150 + r() * 60; s2 = 0.55; }
  l2 = l + (l > 0.5 ? -0.18 : 0.16) + (r() - 0.5) * 0.08;
  return (speciesPalCache[sp.id] = { ramp: ramp(h, s, l), ramp2: ramp(h2, Math.max(0.3, s2), l2), belly: ramp(towards(h, 50, 20), s * 0.45, Math.min(0.85, l + 0.16)),
    accent: accentRamp(acc), pattern: pickPattern(sp, r), distinct });
}
// every species gets a marking; rarer ones lean towards the bolder kinds
const PATTERNS = ["plain", "spots", "bands", "stripe", "speckle", "saddle", "fade", "finsOnly", "bands", "spots"];
function pickPattern(sp, r) {
  const bold = ["bands", "fade", "saddle", "spots"], calm = ["plain", "speckle", "stripe", "finsOnly", "spots"];
  const list = sp.tier >= 3 ? bold.concat(["stripe"]) : sp.tier >= 1 ? bold.concat(calm) : calm.concat(["bands"]);
  return { kind: list[Math.floor(r() * list.length)], period: 8 + Math.floor(r() * 8), size: 0.06 + r() * 0.08, edge: sp.tier >= 2 };
}
// colours for one individual (morphs and one-off variants override the species colours)
function fishPalette(ind) {
  const base = speciesPalette(ind.sp);
  if (ind.morph === "variant") { const r = mulberry32(ind.seed + 99); const h = r() * 360, h2 = h + 150 + r() * 60;
    return { ramp: ramp(h, 0.55 + r() * 0.3, 0.45 + r() * 0.2), ramp2: ramp(h2, 0.6, 0.55), belly: ramp(h, 0.3, 0.72), accent: accentRamp(hsl(h2, 0.8, 0.65)), pattern: base.pattern }; }
  if (MORPH_RAMPS[ind.morph]) { const R = MORPH_RAMPS[ind.morph]; return { ramp: R, ramp2: R, belly: R, accent: [R[5], R[6], R[7]], pattern: { kind: "plain" } }; }
  return speciesPalette(ind.sp);
}
