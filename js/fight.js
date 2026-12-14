// ============================================================
// fight.js — "let it run, reel when it rests"
// Pure logic (no drawing) so it can be simulated for balance.
//
//   Fish rests  + you hold   -> you gain line, it tires a lot
//   Fish rests  + you let go -> it recovers a little
//   Fish pulls  + you hold   -> tension builds; too much = it digs in (lost time)
//   Fish pulls  + you let go -> it takes line, the drag tires it
//
// Nothing ever escapes. Mistakes only make the fight longer.
// ============================================================

// Tail = how it pulls. pull: line speed (m/s), dur: pull seconds, tell: warning seconds, rest: rest seconds
const TAIL_B = [
  { pull: 1.0, dur: 1.2, tell: 1.0, rest: 2.6 },                    // Rounded: slow wind-up, plenty of warning
  { pull: 1.5, dur: 1.5, tell: 0.8, rest: 2.4 },                    // Square: hard and steady
  { pull: 1.8, dur: 0.8, tell: 0.5, rest: 2.4 },                    // Forked: quick flick, short bolt
  { pull: 2.0, dur: 1.9, tell: 0.8, rest: 2.2 },                    // Crescent: tunas & billfish, strong long runs
  { pull: 1.7, dur: 1.8, tell: 0.75, rest: 2.3 },                   // Shark: heavy, steady sweeps
  { pull: 1.1, dur: 1.6, tell: 0.9, rest: 2.5, style: "circle" },   // Eel: twists and circles off
  { pull: 0.9, dur: 2.2, tell: 1.3, rest: 2.8 },                    // Whip (rays): slow to turn, glides for ages
  { pull: 0.7, dur: 1.2, tell: 1.1, rest: 3.2 },                    // Fan: barely fights
  { pull: 1.2, dur: 1.2, tell: 0.9, rest: 2.5, style: "erratic" },  // Thread: unpredictable warning
  { pull: 1.3, dur: 0.6, tell: 0.7, rest: 2.4, style: "double" },   // Stiff (puffers, boxfish): two short jerks
];
// Body = how much stamina, how long it rests
const BODY_B = [
  { stam: 1.1, rest: 0.9 }, { stam: 1.0, rest: 1.0 }, { stam: 1.3, rest: 1.25 }, { stam: 1.1, rest: 0.65 }, { stam: 0.85, rest: 0.9 },
  { stam: 1.0, rest: 1.3 }, { stam: 1.45, rest: 1.0 }, { stam: 1.3, rest: 1.15 }, { stam: 1.5, rest: 0.85 }, { stam: 1.6, rest: 0.8 },
];
// Head = tricks
const HEAD_B = [
  {}, {}, {}, { lunge: 0.25 }, { lunge: 0.3 }, {}, { double: 0.3 }, { double: 0.2 }, { lure: 0.3 }, { lunge: 0.2 },
];

const PART_NOTES = {
  tail: ["Rounded tails wind up slowly before a pull. Plenty of warning.", "Square tails pull hard and steady.",
    "Forked tails flick fast, then bolt. Short warning, short runs.", "Crescent tails belong to tunas and billfish: strong, long runs.",
    "Shark tails sweep heavy and steady.", "Eels twist and circle off.", "Rays glide: slow to turn, then they pull for a long time.",
    "Fan tails barely fight. They rest a lot.", "Thread-tailed fish are unpredictable: sometimes a long warning, sometimes almost none.",
    "Puffers and boxfish jerk twice. Don't reel in the gap between jerks."],
  body: ["Torpedo-shaped fish tire at an honest pace.", "Deep-bodied fish turn side-on and lean on the line.", "Bottom-huggers are heavy and rest often.",
    "Eels only rest briefly between pulls.", "Arrow-shaped hunters are fast but tire quickly.", "Round fish rest often, but they're stubborn.",
    "Rays are heavy: they take a long time to wear down.", "Flatfish clamp to the bottom and rest a lot.", "Armoured fish take forever to wear down.",
    "Ocean giants burn long and rest little."],
  head: ["Plain heads play no tricks.", "Upturned mouths are surface feeders, quick but honest.", "Barbelled fish are slow and honest.",
    "Billfish sometimes lunge with no tail warning. Watch the bill dip.", "Sharks lunge. Watch for the nose dropping.", "Tube-snouted fish are shy and honest.",
    "Beaked fish often pull twice in a row.", "Halfbeaks sometimes snap twice.", "Ambush hunters fake a rest. When the lure twitches, it's about to pull.",
    "Saw-nosed fish sometimes lunge sideways."],
};

// ---------- gear ----------
const UPGRADES = [
  { key: "rod",   name: "Rod",   desc: "Reel harder, and cast farther into deeper, rarer water", base: 15 },
  { key: "drag",  name: "Drag",  desc: "Runs tire it faster",               base: 15 },
  { key: "line",  name: "Line",  desc: "More forgiving when you mistime",   base: 20 },
  { key: "hooks", name: "Hooks", desc: "Fish start the fight already tired", base: 30 },
  { key: "net",   name: "Net",   desc: "Land fish before they're fully spent", base: 25 },
  { key: "float", name: "Depth float", unlock: "Set how far the hook hangs below the bobber", desc: "Lets your hook hang deeper, where shy, rare fish swim", base: 40, max: 5 },
];
const MAX_LEVEL = 10;
function upgradeCost(key, lvl) { const u = UPGRADES.find(u => u.key === key); return Math.round(u.base * Math.pow(2.15, lvl - 1)); }
function gearStats(up) {
  return {
    reelPower: 3 * Math.pow(1.36, up.rod - 1),
    reelSpeed: 2.5 + 0.35 * (up.rod - 1),
    dragPower: 2 * Math.pow(1.36, up.drag - 1),
    tensionCap: 0.55 + 0.13 * (up.line - 1),
    digRecover: 1.6 * Math.pow(0.88, up.line - 1),   // seconds of your reeling undone by a dig-in
    hookStart: 1 - 0.035 * (up.hooks - 1),
    netAt: 0.025 * (up.net - 1),
  };
}
// familiarity: catches with a part -> level 0..6
function famLevel(count) { return Math.min(6, Math.floor(Math.log2((count || 0) + 1))); }

// ---------- fight ----------
const MORPH_STAM = { normal: 1, variant: 1.15, melanistic: 1.25, albino: 1.25, golden: 1.4 };
function fishStamina(ind) {
  const sp = ind.sp; return 22 * Math.pow(1.13, sp.score) * BODY_B[sp.body].stam * Math.pow(ind.sizeF, 1.2) * MORPH_STAM[ind.morph];
}
function startFight(ind, upgrades, fam, rnd, startDist) {
  const g = gearStats(upgrades), S0 = fishStamina(ind);
  const f = {
    ind, g, rnd, fam, S0, S: S0 * g.hookStart, D0: startDist || 30, D: startDist || 30, Dmax: Math.max(58, (startDist || 30) + 12),
    state: "rest", t: 1.2, tension: 0, elapsed: 0, mistakes: 0, tell: null, pending: 0, pullSpeed: 0, events: [],
    tail: TAIL_B[ind.sp.tail], body: BODY_B[ind.sp.body], head: HEAD_B[ind.sp.head],
  };
  if (f.S <= S0 * g.netAt) { f.state = "spent"; }
  return f;
}
function rr(f, a, b) { return a + (b - a) * f.rnd(); }
function desperate(f) { return f.S / f.S0 < 0.3; }

// How close the fish is to the dock: 1 far out .. 0 at the dock. Close fish are weaker and give more warning.
function nearness(f) { return Math.max(0, Math.min(1, f.D / Math.max(4, f.D0))); }
function beginRest(f, dur) { f.state = "rest"; f.t = dur != null ? dur : f.tail.rest * f.body.rest * rr(f, 0.7, 1.3) * (desperate(f) ? 0.65 : 1) * (1.35 - 0.35 * nearness(f)); f.tell = null; }
function beginTell(f) {
  const h = f.head, tl = f.tail;
  let tb = tl; if (tl.style === "mimic") tb = TAIL_B[Math.floor(f.rnd() * 9)];
  f.cur = tb;
  const tailLvl = famLevel(f.fam.tail[f.ind.sp.tail]), headLvl = famLevel(f.fam.head[f.ind.sp.head]);
  const tellMult = 1 + 0.12 * tailLvl;
  // the yellow phase: the fish shakes its head and thrashes before it runs. Tap to pump it closer.
  let kind = "tail", dur = (0.9 + tb.tell) * tellMult * rr(f, 0.85, 1.15) * (1.4 - 0.4 * nearness(f));
  if (tb.style === "erratic") dur = rr(f, 0.35, 1.4) * tellMult;
  const r = f.rnd();
  if (h.lunge && r < h.lunge) { kind = "lunge"; dur = 0.45 * (1 + 0.1 * headLvl); }
  else if (h.lure && r < (h.lunge || 0) + h.lure) { kind = "lure"; dur = 0.9 * (1 + 0.1 * headLvl); }
  else if (h.flare) kind = "flare";
  f.state = "tell"; f.t = dur; f.tell = kind; f.tellDur = dur;
  f.pending = (tb.style === "double" || (h.double && f.rnd() < h.double)) ? 1 : 0;
}
function beginPull(f) {
  const tb = f.cur || f.tail;
  f.state = "pull"; f.t = tb.dur * rr(f, 0.8, 1.2) * (desperate(f) ? 0.8 : 1) * (tb.style === "double" ? 1 : 1);
  f.pullSpeed = tb.pull * (1 + f.ind.sp.score * 0.03) * (0.45 + 0.55 * nearness(f));   // close to the dock it has less room and less fight
  f.t *= 0.6 + 0.4 * nearness(f);
  f.strain = 0;
}
function digIn(f) {
  f.state = "dig"; f.t = 2.2; f.mistakes++; f.tension = 0;
  f.S = Math.min(f.S0, f.S + f.g.reelPower * f.g.digRecover); f.D = Math.min(f.Dmax, f.D + 3);
  f.events.push("dig");
}
function leash(f) { return 2 + (f.D0 - 2) * (f.S / f.S0) * 0.85; }

// Advance the fight. holding = player is holding; tapped = a quick tap this frame.
//   green  (rest): hold to reel.
//   yellow (tell): the fish thrashes. Tap, tap, tap to pump it closer; holding fights it and strains the line.
//   red    (pull): it runs. Let go, or the line strains and it digs in.
function stepFight(f, dt, holding, tapped) {
  f.elapsed += dt; f.t -= dt; const g = f.g;
  switch (f.state) {
    case "tell":
      if (tapped) { f.D = Math.max(leash(f), f.D - g.reelSpeed * 0.42); f.S -= g.reelPower * 0.38; f.tension = Math.max(f.tension, 0.5); f.events.push("pump"); }
      if (holding) {
        f.strain = (f.strain || 0) + dt / (g.tensionCap * 1.7);
        f.tension = Math.max(f.tension, 0.35 + 0.6 * f.strain);
        if (f.strain >= 1) { digIn(f); break; }
      } else { f.strain = Math.max(0, (f.strain || 0) - dt * 1.5); f.tension += (0.15 - f.tension) * Math.min(1, dt * 6); }
      if (f.t <= 0) { f.strain = 0; beginPull(f); }
      break;
    case "rest":
      if (holding) {
        f.S -= g.reelPower * dt;
        f.D = Math.max(leash(f), f.D - g.reelSpeed * dt);
        f.tension += (0.3 - f.tension) * Math.min(1, dt * 6);
      } else {
        f.S = Math.min(f.S0, f.S + f.S0 * 0.006 * dt);
        f.tension += (0 - f.tension) * Math.min(1, dt * 6);
      }
      if (f.t <= 0) {
        if (f.tell === "gap") { f.state = "tell"; f.tell = "tail"; f.t = 0.45; f.tellDur = 0.45; f.pending = 0; f.strain = 0; }
        else { f.strain = 0; beginTell(f); }
      }
      break;
    case "pull":
      if (holding) {
        f.strain += dt / g.tensionCap;               // how long you've fought the pull
        f.tension = Math.max(f.tension, 0.3 + 0.7 * f.strain);
        if (f.strain >= 1) { digIn(f); break; }
      } else {
        f.strain = Math.max(0, f.strain - dt * 2);
        f.tension += (0.45 - f.tension) * Math.min(1, dt * 8);
        f.D = Math.min(f.Dmax, f.D + f.pullSpeed * dt);
        f.S -= g.dragPower * (0.6 + 0.4 * f.pullSpeed) * dt;
      }
      if (f.t <= 0) {
        if (f.pending > 0) { f.pending--; f.state = "rest"; f.t = 0.45; f.tell = "gap"; f.events.push("gap"); }
        else beginRest(f);
      }
      break;
    case "dig":
      f.tension += (0 - f.tension) * Math.min(1, dt * 4);
      if (f.t <= 0) beginRest(f, 1.0);
      break;
    case "spent":
      f.tension += ((holding ? 0.35 : 0.05) - f.tension) * Math.min(1, dt * 5);
      if (holding) f.D -= Math.max(g.reelSpeed * 2.2, f.D * 0.7) * dt;   // a spent fish comes in quickly, even from far out
      if (f.D <= 1.2) { f.state = "landed"; f.events.push("landed"); }
      break;
  }
  if (f.state !== "spent" && f.state !== "landed" && f.S <= f.S0 * g.netAt + 1e-6) { f.S = Math.max(0, f.S); f.state = "spent"; f.tension = 0.1; f.events.push("spent"); }
}

if (typeof module !== "undefined") module.exports = { nearness, TAIL_B, BODY_B, HEAD_B, PART_NOTES, UPGRADES, MAX_LEVEL, upgradeCost, gearStats, famLevel, fishStamina, startFight, stepFight };
