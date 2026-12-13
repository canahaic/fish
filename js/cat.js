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
const CAT_SPOTS = [[-4, 0], [36, 0], [132, 1], [180, 1]];     // x, on dock? per stage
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
  spot() { const [x, onDock] = CAT_SPOTS[this.stage]; return { x, y: onDock ? DECK.y : groundY(x) + 1 }; }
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
    this.present = true; this.mode = "walkin"; this.x = -40; this.s.visits++; this.stay = 50 + this.rnd() * 70;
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
  hit(wx, wy) { return this.present && Math.abs(wx - this.x) < 22 && wy > this.y - 36 && wy < this.y + 6; }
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
    const target = this.spot(); this.y = (this.x > DECK.x0 + 4 && target.y === DECK.y) ? DECK.y : groundY(Math.max(-20, this.x)) + 1;
    if (this.mode === "walkin") { this.x += 22 * dt; this.frame += dt * 6; if (this.x >= target.x) { this.x = target.x; this.mode = "sit"; } }
    else if (this.mode === "walkout") { this.x -= 22 * dt; this.frame += dt * 6; if (this.x < -40) { this.present = false; this.mode = "away"; } }
    else if (this.mode === "flee") { this.x -= 90 * dt; this.frame += dt * 14; if (this.x < -40) { this.present = false; this.mode = "away"; } }
    else if (this.mode === "eat") { if (this.t > 6) { this.mode = this.companion ? "sit" : "loaf"; this.t = 0; } }
    else if (this.mode === "sit" || this.mode === "loaf") {
      // calm company builds trust slowly
      this.adjust(dt * 0.045);
      if (!this.companion) { this.stay -= dt; if (this.stay <= 0 && !busy) this.leave(false); }
      if (this.mode === "sit" && this.rnd() < dt * 0.02) { this.mode = "loaf"; this.t = 0; }
      if (this.mode === "loaf" && this.t > 12 && this.rnd() < dt * 0.1) this.mode = "sit";
      // companion: fetch bait now and then
      if (this.companion && !busy && Date.now() - this.s.baitAt > BAIT_EVERY) { this.s.baitAt = Date.now(); this.mode = "fetchout"; }
    } else if (this.mode === "fetchout") { this.x -= 26 * dt; this.frame += dt * 6; if (this.x < -40) { this.mode = "fetchback"; this.fetch = this.randomBait(); } }
    else if (this.mode === "fetchback") { this.x += 26 * dt; this.frame += dt * 6; if (this.x >= target.x) { this.x = target.x; this.mode = "sit"; this.addBait(this.fetch); this.say(`The cat dropped a ${BAIT_TYPES[this.fetch].name.toLowerCase()} by your feet.`); this.fetch = null; this.heart = 1; } }
    // ear twitch just before a pull
    this.alert = (this.companion && fightCtx && fightCtx.resting && fightCtx.timeToTell < 0.45 && this.mode !== "eat") ? 0.2 : Math.max(0, this.alert - dt);
  }
  draw(g, cam) {
    if (!this.present) return;
    let pose = "sit", flip = false;
    if (["walkin", "fetchback"].includes(this.mode)) pose = "walk";
    if (["walkout", "flee", "fetchout"].includes(this.mode)) { pose = "walk"; flip = true; }
    if (this.mode === "loaf" || this.mode === "eat") pose = "loaf";
    drawCat(g, this.x - cam.x, this.y - cam.y, pose, this.frame, flip, this.alert > 0);
    if (this.fetch && this.mode === "fetchback") drawBaitIcon(g, this.fetch, this.x - cam.x + 16, this.y - cam.y - 8, 0.8);
    if (this.heart > 0) { g.globalAlpha = Math.min(1, this.heart); drawHeart(g, this.x - cam.x + 2, this.y - cam.y - 40 - (1.5 - this.heart) * 8); g.globalAlpha = 1; }
  }
}

// ---------- the cat, drawn ----------
function drawCat(g, x, y, pose, frame, flip, alert) {
  const O = "#3a2a22", base = "#ef9a48", dark = "#c4692c", light = "#fbe0b0";
  g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = O; g.lineWidth = 2;
  const ear = (ex, ey, s) => { g.fillStyle = base; g.beginPath(); g.moveTo(ex - 4 * s, ey); g.lineTo(ex - 1 * s, ey - (alert ? 10 : 8) * s); g.lineTo(ex + 3 * s, ey - 1); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#f6a7b0"; g.beginPath(); g.moveTo(ex - 2.4 * s, ey - 1); g.lineTo(ex - 1 * s, ey - (alert ? 7 : 5.5) * s); g.lineTo(ex + 1.2 * s, ey - 1.5); g.closePath(); g.fill(); };
  const face = (hx, hy, sleepy) => {
    ear(hx - 4, hy - 5, 1); ear(hx + 5, hy - 6, 1);
    g.fillStyle = base; g.beginPath(); g.arc(hx, hy, 8, 0, 7); g.fill(); g.stroke();
    g.fillStyle = light; g.beginPath(); g.ellipse(hx + 2, hy + 3, 4.5, 3.2, 0, 0, 7); g.fill();
    g.strokeStyle = O; g.lineWidth = 1.5;
    if (sleepy) { g.beginPath(); g.arc(hx - 1, hy - 1, 2, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); g.arc(hx + 5, hy - 1, 2, 0.2, Math.PI - 0.2); g.stroke(); }
    else { g.fillStyle = O; g.beginPath(); g.ellipse(hx - 1, hy - 1, 1.3, alert ? 2.2 : 1.8, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(hx + 5, hy - 1, 1.3, alert ? 2.2 : 1.8, 0, 0, 7); g.fill(); }
    g.fillStyle = "#f08a9a"; g.beginPath(); g.arc(hx + 2.4, hy + 2, 1.1, 0, 7); g.fill();
    g.strokeStyle = "rgba(58,42,34,0.6)"; g.lineWidth = 0.8; [[1, 2.5], [3.5, 2.5]].forEach(([a]) => {}); g.beginPath(); g.moveTo(hx + 6, hy + 3); g.lineTo(hx + 11, hy + 2); g.moveTo(hx + 6, hy + 4); g.lineTo(hx + 11, hy + 5); g.stroke();
    g.strokeStyle = O; g.lineWidth = 2;
  };
  if (pose === "sit") {
    g.strokeStyle = base; g.lineWidth = 4; g.beginPath(); g.moveTo(-7, -3); g.quadraticCurveTo(-18, -4, -14, -14); g.stroke();
    g.strokeStyle = O; g.lineWidth = 2; g.beginPath(); g.moveTo(-7, -3); g.quadraticCurveTo(-18, -4, -14, -14); g.lineWidth = 6; g.globalCompositeOperation = "destination-over"; g.stroke(); g.globalCompositeOperation = "source-over"; g.lineWidth = 2;
    g.fillStyle = base; g.beginPath(); g.moveTo(-9, 0); g.quadraticCurveTo(-11, -18, 0, -21); g.quadraticCurveTo(10, -18, 8, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = dark; [[-5, -12], [-6, -7]].forEach(([a, b]) => { g.beginPath(); g.ellipse(a, b, 2.4, 1, 0.3, 0, 7); g.fill(); });
    g.fillStyle = light; g.beginPath(); g.ellipse(3, -9, 3.5, 6, 0, 0, 7); g.fill();
    g.fillStyle = base; [[1, 0], [6, 0]].forEach(([a]) => { g.beginPath(); g.ellipse(a, -1, 2.6, 1.8, 0, 0, 7); g.fill(); g.stroke(); });
    face(3, -26, false);
  } else if (pose === "loaf") {
    g.fillStyle = base; g.beginPath(); g.ellipse(-2, -7, 15, 7.5, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = dark; [[-10, -10], [-4, -12], [2, -12]].forEach(([a, b]) => { g.beginPath(); g.ellipse(a, b, 1.2, 2.6, 0, 0, 7); g.fill(); });
    g.strokeStyle = O; g.beginPath(); g.moveTo(-15, -3); g.quadraticCurveTo(-8, 1, 0, 0); g.stroke();
    face(11, -13, true);
  } else {   // walk
    const s = Math.sin(frame * 2.2) * 3;
    g.fillStyle = base; [[-9, s], [-5, -s], [5, s], [9, -s]].forEach(([a, o]) => { g.beginPath(); g.moveTo(a, -6); g.lineTo(a + o, 0); g.lineWidth = 3.4; g.strokeStyle = O; g.stroke(); g.lineWidth = 2; });
    g.strokeStyle = O; g.lineWidth = 5; g.beginPath(); g.moveTo(-12, -11); g.quadraticCurveTo(-20, -18, -16, -26); g.stroke(); g.strokeStyle = base; g.lineWidth = 3; g.stroke(); g.strokeStyle = O; g.lineWidth = 2;
    g.fillStyle = base; g.beginPath(); g.ellipse(0, -10, 13, 6.5, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = dark; [[-6, -13], [0, -14], [5, -13]].forEach(([a, b]) => { g.beginPath(); g.ellipse(a, b, 1.2, 2.4, 0, 0, 7); g.fill(); });
    face(12, -17, false);
  }
  g.restore();
}
function drawHeart(g, x, y) { g.fillStyle = "#f2708a"; g.strokeStyle = "#3a2a22"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y + 4); g.bezierCurveTo(x - 7, y - 1, x - 3, y - 7, x, y - 3); g.bezierCurveTo(x + 3, y - 7, x + 7, y - 1, x, y + 4); g.fill(); g.stroke(); }
function drawBaitIcon(g, kind, x, y, s = 1) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = "round"; g.strokeStyle = "#3a2a22"; g.lineWidth = 1.2;
  if (kind === "worm") { g.strokeStyle = "#e86f9a"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-5, 0); g.bezierCurveTo(-3, -4, 0, 4, 2, 0); g.quadraticCurveTo(4, -3, 5, 1); g.stroke(); }
  else if (kind === "grub") { g.fillStyle = "#d8ff8a"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-4.5 + i * 3, Math.sin(i) * 1.2, 2.2, 0, 7); g.fill(); g.stroke(); } }
  else if (kind === "minnow") { g.fillStyle = "#c8ccd6"; g.beginPath(); g.ellipse(0, 0, 5, 2.4, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-5, 0); g.lineTo(-8, -2.5); g.lineTo(-8, 2.5); g.closePath(); g.fill(); g.stroke(); }
  else { g.fillStyle = "#3a3340"; g.beginPath(); g.ellipse(0, 0, 3.4, 4.4, 0, 0, 7); g.fill(); g.stroke(); g.strokeStyle = "#8a7fa0"; g.beginPath(); g.moveTo(0, -4); g.lineTo(0, 4); g.stroke(); }
  g.restore();
}
