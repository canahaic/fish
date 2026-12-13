// ============================================================
// cat.js — the skittish cat.
// Trust is hidden and changes slowly over many visits:
//   calm time nearby (+), sharing a fish (+), petting once it's comfortable (+),
//   fish thrashing/digging in (−), grabbing at it too early (−).
// Stages: 0 wary (watches from the grass), 1 curious (on the bank),
//         2 comfortable (on the dock), 3 companion (sits beside you, stays).
// A companion twitches its ears just before a fish pulls, and finds bait,
// including while you're away.
// ============================================================
const CAT_STAGE_AT = [0, 25, 60, 90];
const CAT_SPOTS = [[30, 0], [100, 0], [190, 1], [262, 1]];     // x, on dock? per stage
const BAIT_TYPES = {
  worm:   { name: "Worm",       icon: "bait_worm",   desc: "Ordinary bait. Never runs out." },
  grub:   { name: "Glow grub",  icon: "bait_grub",   desc: "Rarer fish take notice.", mods: { rare: 0.12 } },
  minnow: { name: "Minnow",     icon: "bait_minnow", desc: "Bigger fish take notice.", mods: { big: 1.6 } },
  beetle: { name: "Beetle",     icon: "bait_beetle", desc: "Fish bite sooner.", mods: { speed: 2.5 } },
};
const BAIT_EVERY = 6 * 60 * 1000, BAIT_CAP = 6;

function catStage(trust) { let s = 0; CAT_STAGE_AT.forEach((t, i) => { if (trust >= t) s = i; }); return s; }

class Cat {
  constructor(save, rnd, say) {
    this.s = save.cat || (save.cat = { trust: 0, visits: 0, baitAt: 0, met: false });
    this.save = save; this.rnd = rnd; this.say = say;
    this.present = false; this.x = -20; this.y = 0; this.mode = "away"; this.t = 0; this.stay = 0; this.frame = 0;
    this.visitT = 20; this.heart = 0; this.petCool = 0; this.alert = 0; this.fetch = null;
  }
  get stage() { return catStage(this.s.trust); }
  get companion() { return this.stage >= 3; }
  spot() { const [x, onDock] = CAT_SPOTS[this.stage], h = sprSize("cat_sit").h; return { x, y: onDock ? SC.deck[2] - h + 2 : SC.grassY - h + 2, onDock }; }
  // called once on load: a companion has been finding bait while you were away
  offline(now) {
    if (!this.companion) { this.s.baitAt = now; return; }
    const n = Math.min(BAIT_CAP, Math.floor((now - (this.s.baitAt || now)) / BAIT_EVERY));
    if (n > 0) { const got = {}; for (let i = 0; i < n; i++) { const b = this.randomBait(); got[b] = (got[b] || 0) + 1; this.addBait(b); }
      this.s.baitAt = now; this.say(`While you were away, the cat left ${Object.entries(got).map(([k, v]) => `${v} ${BAIT_TYPES[k].name.toLowerCase()}${v > 1 ? "s" : ""}`).join(" and ")} by your tackle box.`); }
  }
  randomBait() { const r = this.rnd(); return r < 0.45 ? "beetle" : r < 0.8 ? "minnow" : "grub"; }
  addBait(b) { this.save.bait[b] = (this.save.bait[b] || 0) + 1; }
  adjust(d) { const before = this.stage; this.s.trust = Math.max(0, Math.min(100, this.s.trust + d)); const after = this.stage;
    if (after > before) this.say(["", "The cat seems a little less wary of you.", "The cat wandered onto the dock today.", "The cat curled up beside you. It's staying."][after]);
    if (after === 3 && before < 3) this.s.baitAt = Date.now(); }
  arrive() {
    this.present = true; this.mode = "walkin"; this.x = -18; this.s.visits++; this.stay = 50 + this.rnd() * 70;
    if (!this.s.met) { this.s.met = true; this.say("A cat is watching you from the grass."); }
  }
  leave(flee) { if (!this.present || this.companion) return; this.mode = flee ? "flee" : "walkout"; }
  // events from the game
  onDig() { if (!this.present) return; if (this.companion) return; this.adjust(-4);
    if (this.stage === 0 || (this.stage === 1 && this.rnd() < 0.5)) { this.leave(true); this.say("The splashing scared the cat off."); } }
  onFed(ind) { this.adjust(7 + Math.min(6, ind.sp.score * 0.3)); this.mode = "eat"; this.t = 0; this.heart = 1.5; }
  onPet() {
    if (this.petCool > 0) return;
    if (this.stage >= 2) { this.adjust(1.5); this.heart = 1.2; this.petCool = 20; this.say(this.companion ? "Purring." : "It lets you scratch behind its ears."); }
    else { this.adjust(-3); this.leave(true); this.say("Too soon. It bolted."); }
  }
  hit(wx, wy) { const s = sprSize("cat_sit"); return this.present && wx >= this.x - 6 && wx <= this.x + s.w + 6 && wy >= this.y - 8 && wy <= this.y + s.h + 6; }
  // fightCtx: { resting, timeToTell } lets a companion warn you before a pull
  update(dt, busy, fightCtx) {
    this.petCool = Math.max(0, this.petCool - dt); this.heart = Math.max(0, this.heart - dt); this.t += dt;
    if (!this.present) {
      if (this.companion) { this.arrive(); this.mode = "walkin"; return; }
      if (this.save.catches < 3) return;
      this.visitT -= dt;
      if (this.visitT <= 0) { this.visitT = 40 + this.rnd() * 60; if (this.rnd() < 0.55 + this.stage * 0.15) this.arrive(); }
      return;
    }
    const target = this.spot(), ch = sprSize("cat_sit").h; this.y = (target.onDock && this.x > SC.deck[0] - 2) ? SC.deck[2] - ch + 2 : SC.grassY - ch + 2;
    if (this.mode === "walkin") { this.x += 24 * dt; this.frame += dt * 6; if (this.x >= target.x) { this.x = target.x; this.mode = "sit"; } }
    else if (this.mode === "walkout") { this.x -= 24 * dt; this.frame += dt * 6; if (this.x < -20) { this.present = false; this.mode = "away"; } }
    else if (this.mode === "flee") { this.x -= 90 * dt; this.frame += dt * 14; if (this.x < -20) { this.present = false; this.mode = "away"; } }
    else if (this.mode === "eat") { if (this.t > 6) { this.mode = this.companion ? "sit" : "loaf"; this.t = 0; } }
    else if (this.mode === "sit" || this.mode === "loaf") {
      // calm company builds trust slowly
      this.adjust(dt * 0.045);
      if (!this.companion) { this.stay -= dt; if (this.stay <= 0 && !busy) this.leave(false); }
      if (this.mode === "sit" && this.rnd() < dt * 0.02) { this.mode = "loaf"; this.t = 0; }
      if (this.mode === "loaf" && this.t > 12 && this.rnd() < dt * 0.1) this.mode = "sit";
      // companion: fetch bait now and then
      if (this.companion && !busy && Date.now() - this.s.baitAt > BAIT_EVERY) { this.s.baitAt = Date.now(); this.mode = "fetchout"; }
    } else if (this.mode === "fetchout") { this.x -= 30 * dt; this.frame += dt * 6; if (this.x < -20) { this.mode = "fetchback"; this.fetch = this.randomBait(); } }
    else if (this.mode === "fetchback") { this.x += 30 * dt; this.frame += dt * 6; if (this.x >= target.x) { this.x = target.x; this.mode = "sit"; this.addBait(this.fetch); this.say(`The cat dropped a ${BAIT_TYPES[this.fetch].name.toLowerCase()} by your feet.`); this.fetch = null; this.heart = 1; } }
    // ear twitch just before a pull
    this.alert = (this.companion && fightCtx && fightCtx.resting && fightCtx.timeToTell < 0.45 && this.mode !== "eat") ? 0.2 : Math.max(0, this.alert - dt);
  }
  draw(g, cam) {
    if (!this.present) return;
    let name = "cat_sit", flip = false;
    if (["walkin", "fetchback"].includes(this.mode)) name = (Math.floor(this.frame) % 2) ? "cat_walk1" : "cat_walk2";
    if (["walkout", "flee", "fetchout"].includes(this.mode)) { name = (Math.floor(this.frame) % 2) ? "cat_walk1" : "cat_walk2"; flip = true; }
    if (this.mode === "loaf" || this.mode === "eat") name = "cat_loaf";
    if (this.alert > 0) name = "cat_alert";
    const sz = sprSize(name), baseY = this.y + sprSize("cat_sit").h - sz.h - cam.y, x = this.x - cam.x;
    spr(g, ART.sceneImg, name, x, baseY, flip);
    if (this.fetch && this.mode === "fetchback") spr(g, ART.sceneImg, BAIT_TYPES[this.fetch].icon, x + sz.w - 8, baseY + sz.h - 14);
    if (this.heart > 0) { g.globalAlpha = Math.min(1, this.heart); spr(g, ART.sceneImg, "heart", x + 8, baseY - 16 - (1.5 - this.heart) * 8); g.globalAlpha = 1; }
  }
}
