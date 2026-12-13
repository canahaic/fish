// ============================================================
// progress.js — docks you can fish from, and mystery fish.
// You start at Willow Pond. More docks open as you find more species.
// A fish from waters you haven't worked yet is a mystery: you don't know
// its name or where it's from. You place it once you catch it in its home
// waters, or once you've caught enough fish at its home dock to recognise
// the family resemblance.
// ============================================================
const DOCK_ORDER = [2, 4, 3, 6, 5, 8, 9, 7, 0, 1];
const UNLOCK_AT = [0, 10, 22, 36, 52, 70, 90, 115, 140, 170];   // species found
const IDENTIFY_AT = 8;                                           // catches at a dock before you recognise its fish elsewhere

function freshProgress() { return { unlocked: [DOCK_ORDER[0]], dockCatches: {} }; }
function speciesFound() { return Object.keys(save.journal).length; }
function originKnown(spId) {
  const e = save.journal[spId], sp = SPECIES[spId];
  return !!(e && e.home) || (save.progress.dockCatches[sp.biome] || 0) >= IDENTIFY_AT;
}
function nextDock() { const i = save.progress.unlocked.length; return i < DOCK_ORDER.length ? { biome: DOCK_ORDER[i], need: UNLOCK_AT[i] } : null; }
// call after every catch; returns messages to show
function afterCatch(ind, dock) {
  const P = save.progress, msgs = [], wasKnown = new Set(Object.keys(save.journal).filter(id => originKnown(+id)));
  P.dockCatches[dock] = (P.dockCatches[dock] || 0) + 1;
  if (ind.sp.biome === dock) save.journal[ind.sp.id].home = true;
  // newly recognised mysteries
  const now = Object.keys(save.journal).filter(id => originKnown(+id) && !wasKnown.has(id) && +id !== ind.sp.id);
  if (now.length) msgs.push(`You recognise ${now.length === 1 ? SPECIES[now[0]].name : now.length + " mystery fish"} as ${BIOMES[SPECIES[now[0]].biome].spot} fish!`);
  // new docks
  let nx = nextDock();
  while (nx && speciesFound() >= nx.need) { P.unlocked.push(nx.biome); msgs.push(`A new dock opens: ${BIOMES[nx.biome].spot}.`); nx = nextDock(); }
  return msgs;
}
function displayName(sp) { return originKnown(sp.id) ? sp.name : "Mystery fish"; }
function displayHome(sp) { return originKnown(sp.id) ? BIOMES[sp.biome].spot : "unknown waters"; }
