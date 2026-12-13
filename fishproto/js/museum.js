// ============================================================
// museum.js — donate one specimen per species. The curator appraises it
// (1–5 stars, from the same hidden grade the buyer pays for), and will swap
// in a finer one later. Milestones make the dock cozier.
// ============================================================
const MUSEUM_MILESTONES = [
  { at: 1,  decor: null,      text: "The museum opens its first case." },
  { at: 3,  decor: "lantern", text: "The curator sends a lantern for your dock." },
  { at: 6,  decor: "plant",   text: "A potted plant arrives, with a thank-you note." },
  { at: 10, decor: "bunting", text: "Bunting for the dock, from the museum's friends." },
  { at: 15, decor: "catbed",  text: "Someone left a little cat bed on the dock." },
  { at: 22, decor: "chime",   text: "A wind chime, hung from the tree." },
  { at: 30, decor: "cushion", text: "A cushion for your spot on the dock." },
  { at: 40, decor: "radio",   text: "An old radio, for company." },
];
function stars(grade) { return grade < 0.7 ? 1 : grade < 1.2 ? 2 : grade < 2 ? 3 : grade < 4 ? 4 : 5; }
function starText(n) { return "★".repeat(n) + "☆".repeat(5 - n); }
function curatorNote(ind) {
  const n = stars(ind.grade);
  if (typeof originKnown === "function" && !originKnown(ind.sp.id)) return `${starText(n)}  We can't place where this one comes from. Its traits don't match any waters you know yet.`;
  const why = [];
  if (ind.morph !== "normal") why.push({ golden: "that golden colouring is extraordinary", albino: "a true albino", melanistic: "fully melanistic, very fine" }[ind.morph]);
  ind.mods.filter(m => m !== "scar").forEach(m => why.push({ redEyes: "the red eyes", antennae: "those antennae", fangs: "the fangs", tallDorsal: "the tall dorsal",
    spots: "the spotting", stripes: "clean stripes", glow: "it glows" }[m]));
  if (ind.sizeF > 1.35) why.push("an exceptional size"); else if (ind.sizeF < 0.7) why.push("though it's small");
  if (ind.mods.includes("scar")) why.push("the scar takes a little away");
  return `${starText(n)}  ${why.length ? why[0][0].toUpperCase() + why.join(", ").slice(1) + "." : n <= 2 ? "An ordinary example." : "A good, typical example."}`;
}
function specimenRecord(ind) {
  return { id: ind.sp.id, sizeF: ind.sizeF, morph: ind.morph, mods: ind.mods.slice(), seed: ind.seed, lengthCm: ind.lengthCm, weightKg: ind.weightKg, grade: ind.grade, at: Date.now() };
}
function specimenInd(rec) { const sp = SPECIES[rec.id]; return { sp, sizeF: rec.sizeF, morph: rec.morph, mods: rec.mods, seed: rec.seed, lengthCm: rec.lengthCm, weightKg: rec.weightKg, grade: rec.grade }; }
// what donating this fish would do: "new" | "finer" | "worse"
function donationStatus(museum, ind) { const cur = museum.specimens[ind.sp.id]; return !cur ? "new" : ind.grade > cur.grade + 1e-9 ? "finer" : "worse"; }
function donate(museum, ind) {
  const st = donationStatus(museum, ind); if (st === "worse") return { ok: false };
  museum.specimens[ind.sp.id] = specimenRecord(ind);
  const count = Object.keys(museum.specimens).length, unlocked = [];
  MUSEUM_MILESTONES.forEach(m => { if (count >= m.at && !museum.reached.includes(m.at)) { museum.reached.push(m.at); if (m.decor) museum.decor.push(m.decor); unlocked.push(m); } });
  return { ok: true, status: st, count, unlocked };
}
function nextMilestone(museum) { const n = Object.keys(museum.specimens).length; return MUSEUM_MILESTONES.find(m => m.at > n); }

// ---------- shared tanks: similar species (same body type) live together ----------
const TANK_NAMES = ["Scaleback tank", "Armoured tank", "Puffer tank", "Glassfin tank", "Reef tank", "Eel tank", "Shellback tank", "Petalfin tank", "Wisp tank", "Ember tank"];
// wing: a biome index, or "mystery" for fish you can't place yet
function museumTanks(wing) {
  const recs = Object.values(save.museum.specimens).filter(r => wing === "mystery" ? !originKnown(r.id) : (SPECIES[r.id].biome === wing && originKnown(r.id)));
  const groups = {};
  recs.forEach(r => { const b = SPECIES[r.id].body; (groups[b] = groups[b] || []).push(r); });
  return Object.keys(groups).map(Number).sort((a, b) => a - b).map(b => ({ body: b, name: wing === "mystery" ? "Mystery tank · " + BODY_NAMES[b].toLowerCase() : TANK_NAMES[b], recs: groups[b] }));
}
