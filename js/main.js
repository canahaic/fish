// ============================================================
// main.js — scene, camera, casting, bite, fight presentation, UI, saves
// ============================================================
const VW = 384, VH = 216;
const cv = document.getElementById("view"), ctx = cv.getContext("2d");
ctx.imageSmoothingEnabled = false;
const $ = id => document.getElementById(id);
const rnd = mulberry32((Date.now() & 0x7fffffff) ^ 0x5f3759df);
const rand = (a, b) => a + (b - a) * rnd();
let WW, SURF, DOCK_END, HAND, TIP0, PX_PER_M = 8, CAST_MIN = 168, CAST_MAX = 604;

// ---------- save ----------
const SAVE_KEY = "quietwaters_proto_v2";
function freshSave() {
  return { coins: 0, up: { rod: 1, drag: 1, line: 1, hooks: 1, net: 1 }, fam: { tail: Array(10).fill(0), body: Array(10).fill(0), head: Array(10).fill(0) },
    journal: {}, settings: { hints: true, debug: false, tier: -1 }, spot: 2, weather: "clear", catches: 0,
    bait: { grub: 0, minnow: 0, beetle: 0 }, baitSel: "worm", cat: { trust: 0, visits: 0, baitAt: 0, met: false } };
}
let save = freshSave();
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.up) save = Object.assign(freshSave(), s); } catch (e) {}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

// ---------- messages ----------
let msg = "", msgT = 0, lastStatus = "";
function say(t, secs = 5) { msg = t; msgT = secs; }
function setStatus(t) { const show = msgT > 0 ? msg : t; if (show !== lastStatus) { $("status").textContent = show; lastStatus = show; } }

// ---------- input ----------
let holding = false, justPressed = false, justReleased = false, pressWorld = null;
const stage = $("stage");
function toWorld(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW + camX, y: (e.clientY - r.top) / r.height * VH }; }
stage.addEventListener("pointerdown", e => {
  e.preventDefault(); if (anyModalOpen()) return;
  const w = toWorld(e);
  if (cat && cat.hit(w.x, w.y) && phase !== "fight") { cat.onPet(); persist(); return; }
  try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  holding = true; justPressed = true; pressWorld = w;
});
const up = () => { if (holding) justReleased = true; holding = false; };
stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
stage.addEventListener("contextmenu", e => e.preventDefault());
window.addEventListener("keydown", e => { if (e.code === "Space") { e.preventDefault(); if (!anyModalOpen() && !holding) { holding = true; justPressed = true; } } });
window.addEventListener("keyup", e => { if (e.code === "Space") up(); });
window.addEventListener("blur", up);
function anyModalOpen() { return [...document.querySelectorAll(".modal")].some(m => !m.classList.contains("hidden")); }

// ---------- state ----------
let phase = "loading";   // idle | charging | casting | waiting | fight | landing | reveal | reeling
let pt = 0, camX = 0, camTarget = 0;
let bobber = null, hooked = null, fight = null, nibbler = null, power = 0, waitT = 0, holdT = 0;
let pond = null, cat = null;
const clouds = [], birds = [], drops = [], ripples = [], bubbles = [], parts = [];
function setPhase(p) { phase = p; pt = 0; }
function baitMods() { const b = BAIT_TYPES[save.baitSel]; return (b && b.mods) || {}; }
function pondCtx(hook) { return { spot: save.spot, weather: save.weather, forceTier: save.settings.tier, baitMod: hook ? baitMods() : null, hook: hook || { x: 0, y: 0 } }; }
function bedAt(x) { const b = ART.scene.bed; return b[Math.max(0, Math.min(b.length - 1, Math.round(x)))]; }

// ---------- ambient ----------
function initAmbient() {
  for (let i = 0; i < 5; i++) clouds.push({ x: rand(0, WW), y: rand(4, 36), v: rand(1, 3), n: "cloud" + (i % 3) });
}
function splash(x, n = 10, col = "#e6f6ff") { for (let i = 0; i < n; i++) parts.push({ x, y: SURF, vx: rand(-28, 28), vy: rand(-75, -30), life: 0.9, col }); ripples.push({ x, y: SURF, r: 0, a: 0.9, s: 14 }); }
function updateAmbient(dt) {
  clouds.forEach(c => { c.x += c.v * dt; if (c.x > WW + 60) { c.x = -70; c.y = rand(4, 36); } });
  if (birds.length < 3 && rnd() < dt * 0.1) { const d = rnd() < 0.5 ? 1 : -1; birds.push({ x: d > 0 ? camX - 8 : camX + VW + 8, y: rand(8, 44), v: d * rand(12, 20), p: rand(0, 6) }); }
  for (let i = birds.length - 1; i >= 0; i--) { const b = birds[i]; b.x += b.v * dt; b.p += dt * 9; if (b.x < camX - 30 || b.x > camX + VW + 30) birds.splice(i, 1); }
  if (save.weather === "rain") {
    while (drops.length < 110) drops.push({ x: rand(0, VW + 40), y: rand(-VH, 0), v: rand(150, 200) });
    drops.forEach(d => { d.y += d.v * dt; d.x -= d.v * dt * 0.15; if (d.y > SURF) { if (d.x + camX > ART.scene.bankX && rnd() < 0.3) ripples.push({ x: d.x + camX, y: SURF, r: 0, a: 0.5, s: 8 }); d.y = rand(-30, 0); d.x = rand(0, VW + 40); } });
  } else drops.length = 0;
  for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.r += (r.s || 10) * dt; r.a -= dt * 0.9; if (r.a <= 0) ripples.splice(i, 1); }
  for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.y -= b.v * dt; b.x += Math.sin(b.y * 0.3) * dt * 3; b.life -= dt; if (b.y <= SURF + 1 || b.life <= 0) bubbles.splice(i, 1); }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; p.life -= dt; if (p.life <= 0 || (p.y > SURF && p.vy > 0)) parts.splice(i, 1); }
}

// ---------- drawing helpers ----------
function pline(x0, y0, x1, y1, col, w = 1) {
  ctx.fillStyle = col; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), w, w);
}
function pquad(x0, y0, cx, cy, x1, y1, col, segs = 24, wFn) {
  let px = x0, py = y0;
  for (let i = 1; i <= segs; i++) { const t = i / segs, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    pline(px, py, x, y, col, wFn ? wFn(t) : 1); px = x; py = y; }
}
function mix(a, b, t) { const A = hexRGB(a), B = hexRGB(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); }
function rodTip(tension) { return { x: TIP0.x - tension * 6, y: TIP0.y + tension * 18 }; }
function drawRod(tip) {
  const hx = HAND.x - camX, hy = HAND.y, tx = tip.x - camX;
  pquad(hx, hy, (hx + tx) / 2 - 2, (hy + tip.y) / 2 - 8 + (tip.y - TIP0.y) * 0.3, tx, tip.y, "#5a3418", 18, t => (t < 0.3 ? 2 : 1));
  ctx.fillStyle = "#d6b27a"; ctx.fillRect(hx - 3, hy + 1, 3, 2); ctx.fillStyle = "#c9c9c9"; ctx.fillRect(hx + 1, hy - 2, 2, 2);
}
function drawLine(tip, to, tension) {
  const sag = (1 - Math.min(1, tension)) * 20, col = tension > 0.75 ? mix("#eef3f6", "#ff9e80", Math.min(1, (tension - 0.75) * 4)) : "#e2eaef";
  const a = { x: tip.x - camX, y: tip.y }, b = { x: to.x - camX, y: to.y }, sh = tension > 0.85 ? (rnd() - 0.5) * 1.5 : 0;
  pquad(a.x, a.y, (a.x + b.x) / 2 + sh, (a.y + b.y) / 2 + sag + sh, b.x, b.y, col, 34);
}
function drawWeeds(time) {
  const pal = BIOMES[save.spot].pal, c1 = mix(pal[3], "#2f7a3a", 0.55), c2 = mix(pal[4], "#4fa04a", 0.5);
  ART.scene.weeds.forEach((wx, k) => {
    const x0 = wx - camX; if (x0 < -10 || x0 > VW + 10) return;
    const h = 12 + (k * 13 % 22), base = bedAt(wx);
    for (let i = 0; i < h; i++) { ctx.fillStyle = i % 4 < 2 ? c1 : c2; ctx.fillRect(Math.round(x0 + Math.sin(time * 1.1 + k + i * 0.22) * (i / h) * 3.5), base - i, 1, 1);
      if (i % 5 === 2) ctx.fillRect(Math.round(x0 + Math.sin(time * 1.1 + k + i * 0.22) * (i / h) * 3.5) + (k % 2 ? 1 : -1), base - i, 1, 1); }
  });
}
function drawSurfaceFX(time) {
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  for (let k = 0; k < 30; k++) { const wx = ((k * 61 + time * 7) % (WW - 80)) + 70, x = wx - camX; if (x < 0 || x > VW) continue; ctx.fillRect(Math.round(x), SURF + 3 + (k % 3) * 4, 3 + (k % 3), 1); }
  ripples.forEach(r => { const x = r.x - camX; if (x < -20 || x > VW + 20) return; ctx.strokeStyle = `rgba(235,248,255,${Math.max(0, r.a)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, r.y + 0.5, r.r * 1.6 + 1, r.r * 0.35 + 0.5, 0, 0, 7); ctx.stroke(); });
  ART.scene.lily.forEach(([lx, n], i) => { const s = spriteSize(n); sprite(ctx, n, lx - camX, SURF - s.h + 2 + (Math.sin(time * 1.3 + i) > 0.6 ? 1 : 0)); });
}

// ---------- casting ----------
function castX(p) { return CAST_MIN + p * (CAST_MAX - CAST_MIN); }
function startCharge() { setPhase("charging"); power = 0; }
function releaseCast() {
  const x = castX(power);
  bobber = { x0: TIP0.x, y0: TIP0.y, x1: x, x: TIP0.x, y: TIP0.y, dip: 0, hookY: SURF + Math.max(14, (bedAt(x) - SURF) * 0.5) };
  setPhase("casting");
}
function hookPos() { return { x: bobber.x, y: bobber.hookY }; }
function nibblePlan(f) {
  const n = 1 + (f.ind.sp.head % 3), gap = 0.45 + TAIL_B[f.ind.sp.tail].tell * 0.35, times = []; let t = 0.5;
  for (let i = 0; i < n; i++) { times.push(t); t += gap + rand(0, 0.25); }
  return { times, dunkAt: t + 0.2, window: 1.15 };
}

// ---------- fight presentation ----------
function famOf(kind, idx) { return famLevel(save.fam[kind][idx]); }
const HINT = { rest: "It's resting. Hold to reel.", tell: "Something's about to happen…", pull: "It's running! Let go.", dig: "It dug in. Give it a moment.", spent: "It's spent. Reel it in!", gap: "Wait, it's not done…" };
const PLAIN = { rest: " ", tell: " ", pull: " ", dig: "It dug in.", spent: "It's tiring. Bring it in.", gap: " " };
function fishTarget(f) {
  const x = Math.min(WW - 20, DOCK_END + 8 + f.D * PX_PER_M), bed = bedAt(x);
  let y = SURF + (bed - SURF) * 0.45;
  if (f.state === "dig") y = bed - 10; else if (f.state === "spent") y = SURF + 7; else if (f.state === "pull") y = SURF + (bed - SURF) * 0.55;
  return { x, y };
}
function updateHooked(h, dt, f) {
  const time = performance.now() / 1000, tg = fishTarget(f);
  const wob = f.tail.style === "circle" && f.state === "pull" ? Math.sin(time * 5) * 14 : 0;
  const yJ = f.state === "rest" || f.state === "tell" ? Math.sin(time * 0.9) * 4 : 0;
  h.x += (tg.x - h.x) * Math.min(1, dt * (f.state === "pull" ? 6 : 3)); h.y += (tg.y + yJ + wob - h.y) * Math.min(1, dt * 2.5);
  const tl = famOf("tail", h.ind.sp.tail), hl = famOf("head", h.ind.sp.head);
  let speed = 4, amp = 0.6, facing = -1, tilt = 0;
  if (f.state === "tell") {
    if (f.tell === "tail" || f.tell === "flare") { speed = 15; amp = 1.6 + 0.3 * tl; }
    else if (f.tell === "lunge") { tilt = 0.28; speed = 6; amp = 0.8; }
    else if (f.tell === "lure") { speed = 3; amp = 0.4; }
    if ((f.tell === "tail" || f.tell === "flare") && tl >= 2 && rnd() < dt * (4 + tl * 2)) bubbles.push({ x: h.x + 22 * h.scale, y: h.y, v: rand(10, 20), life: 2 });
    if (f.tell === "lunge" && hl >= 2 && f.t > f.tellDur - 0.12) h.glint = 0.12;
    if (tl >= 4 && f.t > f.tellDur - dt * 1.5) ripples.push({ x: h.x, y: SURF, r: 0, a: 0.5, s: 10 });
  } else if (f.state === "pull") { facing = 1; speed = 13; amp = 1.9; }
  else if (f.state === "dig") { facing = 1; speed = 9; amp = 1.3; tilt = -0.35; }
  else if (f.state === "spent") { speed = 1.5; amp = 0.25; tilt = -0.5; }
  if (f.state === "rest" && f.tell === "gap") { speed = 6; amp = 0.9; }
  h.facing = facing; h.tilt = (h.tilt || 0) + (tilt - (h.tilt || 0)) * Math.min(1, dt * 8); h.phase += dt * speed; h.amp = amp;
  if (f.state === "pull" && rnd() < dt * 6) bubbles.push({ x: h.x - 20 * h.scale, y: h.y, v: rand(12, 24), life: 2 });
  if (h.glint) h.glint -= dt;
}
function drawPondFish(f, alpha) {
  const x = f.x - camX; if (x < -40 || x > VW + 40) return;
  drawFish(ctx, pondArt(f), x, f.y, { scale: f.scale, facing: f.facing, phase: f.phase, amp: f.amp == null ? 0.8 : f.amp, tilt: f.tilt || 0, silhouette: true, alpha });
}
function drawHookedExtras(h, f) {
  const a = pondArt(h).anchors;
  if (a.lure) { const p = anchorWorld(h, a.lure, h.x, h.y, h.scale, h.facing), lit = f && f.state === "tell" && f.tell === "lure";
    const k = lit ? 0.6 + 0.4 * Math.sin(performance.now() / 60) : 0.35; ctx.globalAlpha = k; ctx.fillStyle = "#fff6b0";
    ctx.fillRect(Math.round(p.x - camX) - 1, Math.round(p.y) - 1, 2, 2); if (lit) { ctx.globalAlpha = k * 0.35; ctx.fillRect(Math.round(p.x - camX) - 3, Math.round(p.y) - 3, 6, 6); } ctx.globalAlpha = 1; }
  if (h.glint > 0 && a.eye) { const p = anchorWorld(h, a.eye, h.x, h.y, h.scale, h.facing); ctx.fillStyle = "#fff"; ctx.fillRect(Math.round(p.x - camX), Math.round(p.y) - 1, 1, 3); }
}
function mouthOf(f) { return anchorWorld(f, pondArt(f).anchors.mouth, f.x, f.y, f.scale, f.facing); }

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (!ART.ready) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now; pt += dt; msgT -= dt;
  const time = now / 1000;
  const pressed = justPressed, released = justReleased; justPressed = justReleased = false;
  const hold = holding && !anyModalOpen();
  let tension = 0, lineTo = null;
  updateAmbient(dt);
  pond.update(dt, pondCtx(bobber ? hookPos() : null));
  const busy = ["fight", "landing", "reveal"].includes(phase);
  cat.update(dt, busy, fight && phase === "fight" ? { resting: fight.state === "rest" && fight.tell !== "gap", timeToTell: fight.t } : null);

  switch (phase) {
    case "idle":
      camTarget = 0; setStatus("Hold to charge a cast, release to throw.");
      if (pressed) startCharge();
      break;
    case "charging": {
      power = 1 - Math.abs(((pt / 1.7) % 2) - 1);       // swings 0 → 1 → 0
      camTarget = castX(power) - VW * 0.62; setStatus("Release to cast.");
      if (!hold) releaseCast();
      break; }
    case "casting": {
      const t = Math.min(1, pt / (0.5 + (bobber.x1 - bobber.x0) / 900));
      bobber.x = bobber.x0 + (bobber.x1 - bobber.x0) * t; bobber.y = bobber.y0 + (SURF - 1 - bobber.y0) * t - Math.sin(t * Math.PI) * 40;
      lineTo = bobber; camTarget = bobber.x - VW * 0.62;
      if (t >= 1) { splash(bobber.x, 6); bobber.y = SURF - 1; pond.scare(bobber.x, 26); setPhase("waiting"); waitT = 0; holdT = 0; nibbler = null; }
      break; }
    case "waiting": {
      lineTo = bobber; camTarget = bobber.x - VW * 0.62; waitT += dt;
      const hook = hookPos(), mods = baitMods();
      if (!nibbler) {
        nibbler = pond.tryInterest(dt, hook, mods);
        if (!nibbler && waitT > 14 / (mods.speed || 1)) { nibbler = pond.bringNewcomer(pondCtx(hook)); }
        if (nibbler) nibbler.plan = null;
      }
      bobber.dip = 0;
      if (nibbler && nibbler.state === "approach" && Math.hypot(mouthOf(nibbler).x - hook.x, mouthOf(nibbler).y - hook.y) < 5) { nibbler.state = "nibble"; nibbler.plan = nibblePlan(nibbler); nibbler.pt = 0; }
      if (nibbler && nibbler.state === "nibble") {
        const plan = nibbler.plan; nibbler.pt += dt; const t = nibbler.pt;
        plan.times.forEach(t0 => { if (t > t0 && t < t0 + 0.22) bobber.dip = 2; });
        const dunk = t > plan.dunkAt && t < plan.dunkAt + plan.window;
        if (dunk) { bobber.dip = 6; if (!plan.splashed) { plan.splashed = true; ripples.push({ x: bobber.x, y: SURF, r: 0, a: 0.9, s: 12 }); } }
        setStatus(dunk ? "Now!" : t < plan.dunkAt ? "Something's nibbling…" : "It let go. It'll try again.");
        if (pressed) {
          if (dunk) { hookFish(nibbler); break; }
          if (t < plan.dunkAt) { nibbler.state = "flee"; nibbler.cool = 5; nibbler.tx = nibbler.x + (nibbler.x > hook.x ? 70 : -70); nibbler.ty = nibbler.y + 20; nibbler = null; say("Too soon. It startled.", 2.5); }
        }
        if (nibbler && t > plan.dunkAt + plan.window + 1.2) { nibbler.pt = 0; plan.splashed = false; }
      } else setStatus(nibbler ? "Something's coming over…" : "Waiting… (hold to reel in and recast)");
      if (hold && (!nibbler || nibbler.state !== "nibble")) { holdT += dt; if (holdT > 0.6) { if (nibbler) { nibbler.state = "wander"; nibbler = null; } setPhase("reeling"); } } else holdT = 0;
      break; }
    case "reeling": {
      bobber.x += (TIP0.x - bobber.x) * Math.min(1, dt * 4); bobber.y += (TIP0.y - bobber.y) * Math.min(1, dt * 4);
      lineTo = bobber; camTarget = 0; setStatus("Reeling in…");
      if (Math.abs(bobber.x - TIP0.x) < 4) { bobber = null; setPhase("idle"); }
      break; }
    case "fight": {
      const f = fight; stepFight(f, dt, hold);
      f.events.forEach(e => { if (e === "dig") { splash(hooked.x, 6, "#bfe3ff"); for (let i = 0; i < 8; i++) bubbles.push({ x: hooked.x + rand(-8, 8), y: hooked.y, v: rand(10, 30), life: 2 }); pond.scare(hooked.x, 70); cat.onDig(); } });
      f.events.length = 0; updateHooked(hooked, dt, f);
      tension = f.tension; lineTo = mouthOf(hooked); camTarget = hooked.x - VW * 0.6;
      setStatus((save.settings.hints ? HINT : PLAIN)[f.state === "rest" && f.tell === "gap" ? "gap" : f.state] || " ");
      if (f.state === "landed") { setPhase("landing"); splash(hooked.x, 14); }
      break; }
    case "landing": {
      const t = Math.min(1, pt / 0.6);
      hooked.x += (DOCK_END - 6 - hooked.x) * Math.min(1, dt * 8); hooked.y = SURF + 4 - Math.sin(t * Math.PI) * 26 - t * 10; hooked.tilt = -0.6; hooked.phase += dt * 10; hooked.amp = 1.5;
      lineTo = mouthOf(hooked); tension = 0.4; camTarget = 0;
      if (t >= 1) { setPhase("reveal"); openReveal(); }
      break; }
    case "reveal": camTarget = 0; break;
  }
  camTarget = Math.max(0, Math.min(WW - VW, camTarget)); camX += (camTarget - camX) * Math.min(1, dt * 2.2);
  if (Math.abs(camTarget - camX) < 0.3) camX = camTarget;

  // ---- draw ----
  const cx = Math.round(camX);
  ctx.drawImage(ART.bg, cx, 0, VW, VH, 0, 0, VW, VH);
  if (save.weather === "rain") { ctx.fillStyle = "rgba(60,70,85,0.28)"; ctx.fillRect(0, 0, VW, SURF); ctx.fillStyle = "rgba(20,30,50,0.18)"; ctx.fillRect(0, SURF, VW, VH - SURF); }
  else { ctx.fillStyle = "#fff6b8"; const sx = 330 - cx * 0.2; ctx.fillRect(sx, 12, 10, 10); ctx.fillRect(sx - 1, 13, 12, 8); ctx.fillRect(sx + 1, 11, 8, 12); }
  clouds.forEach(c => sprite(ctx, c.n, c.x - camX * 0.35, c.y));
  ctx.fillStyle = "#33404c"; birds.forEach(b => { const up = Math.sin(b.p) > 0 ? -1 : 0, x = Math.round(b.x - camX), y = Math.round(b.y);
    ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y + up, 1, 1); ctx.fillRect(x + 1, y + up, 1, 1); ctx.fillRect(x - 2, y + up * 2, 1, 1); ctx.fillRect(x + 2, y + up * 2, 1, 1); });
  drawWeeds(time);
  // fish in the lake: shadows (deeper = fainter)
  pond.fish.forEach(f => { if (f === hooked) return; const [t, b] = pond.waterBand(f.x); const k = (f.y - t) / Math.max(1, b - t); drawPondFish(f, 0.62 - 0.32 * k); });
  if (hooked && (phase === "fight" || phase === "landing")) { drawFish(ctx, pondArt(hooked), hooked.x - camX, hooked.y, { scale: hooked.scale, facing: hooked.facing, phase: hooked.phase, amp: hooked.amp, tilt: hooked.tilt, silhouette: true, alpha: 0.8 }); drawHookedExtras(hooked, fight); }
  ctx.fillStyle = "rgba(225,245,255,0.75)"; bubbles.forEach(b => ctx.fillRect(Math.round(b.x - camX), Math.round(b.y), 1, 1));
  drawSurfaceFX(time);
  // angler, cat, rod, line, bobber
  const A = ART.scene.angler; sprite(ctx, "angler", A.x - camX, A.y);
  cat.draw(ctx, camX);
  const tip = rodTip(tension); drawRod(tip);
  if (lineTo) drawLine(tip, lineTo, phase === "fight" || phase === "landing" ? tension : 0.15);
  if (bobber && phase !== "fight") {
    const bx = Math.round(bobber.x - camX), by = Math.round(bobber.y + (bobber.dip || 0));
    if (phase === "waiting") { ctx.fillStyle = "rgba(230,240,245,0.5)"; for (let y = SURF + 2; y < bobber.hookY; y += 2) ctx.fillRect(bx, y, 1, 1); sprite(ctx, "bait_worm", bx - 3, bobber.hookY - 3); }
    ctx.fillStyle = "#2b1d14"; ctx.fillRect(bx - 2, by - 3, 5, 5); ctx.fillStyle = "#f2f2f2"; ctx.fillRect(bx - 1, by - 2, 3, 2); ctx.fillStyle = "#d63a3a"; ctx.fillRect(bx - 1, by, 3, 2); ctx.fillStyle = "#222"; ctx.fillRect(bx, by - 4, 1, 1);
  }
  if (phase === "charging") drawCharge();
  parts.forEach(p => { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x - camX), Math.round(p.y), 1, 1); });
  if (save.weather === "rain") { ctx.fillStyle = "rgba(215,228,238,0.5)"; drops.forEach(d => ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 3)); }
  if (save.settings.hints && phase === "fight") drawHintPip(fight);
  if (save.settings.debug && fight && phase === "fight") drawDebug(fight);
}
function drawCharge() {
  const x = castX(power) - camX;
  // landing marker on the water
  ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(Math.round(x) - 2, SURF - 5, 5, 1); ctx.fillRect(Math.round(x) - 1, SURF - 4, 3, 1); ctx.fillRect(Math.round(x), SURF - 3, 1, 1);
  // power meter above the angler
  const A = ART.scene.angler, mx = A.x - camX - 2, my = A.y - 10;
  ctx.fillStyle = "#2b1d14"; ctx.fillRect(mx, my, 22, 5); ctx.fillStyle = "#3f4a55"; ctx.fillRect(mx + 1, my + 1, 20, 3);
  ctx.fillStyle = power > 0.85 ? "#ffd166" : "#7ed957"; ctx.fillRect(mx + 1, my + 1, Math.round(20 * power), 3);
}
function drawHintPip(f) {
  const key = f.state === "rest" && f.tell === "gap" ? "tell" : f.state, col = { rest: "#6fcf97", tell: "#f2c94c", pull: "#eb5757", dig: "#9aa5ae", spent: "#56ccf2" }[key];
  if (!col) return; ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(VW - 14, 4, 10, 10); ctx.fillStyle = col; ctx.fillRect(VW - 12, 6, 6, 6);
}
function drawDebug(f) {
  ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(2, 2, 150, 52); ctx.fillStyle = "#fff"; ctx.font = "7px monospace"; const sp = f.ind.sp;
  [`${sp.name} ${TIER_NAMES[sp.tier]} (${sp.score}) ${f.ind.lengthCm}cm`, `${f.state}${f.tell ? "/" + f.tell : ""} t=${f.t.toFixed(1)}`, `stam ${f.S.toFixed(0)}/${f.S0.toFixed(0)} dist ${f.D.toFixed(1)}m`,
   `tension ${f.tension.toFixed(2)} strain ${(f.strain || 0).toFixed(2)}`, `time ${f.elapsed.toFixed(1)}s digs ${f.mistakes}`, `cat trust ${cat.s.trust.toFixed(1)} stage ${cat.stage}`].forEach((s, i) => ctx.fillText(s, 5, 10 + i * 8));
}
function hookFish(f) {
  splash(bobber.x, 12); pond.remove(f); f.state = "hooked"; hooked = f; nibbler = null;
  if (save.baitSel !== "worm") { save.bait[save.baitSel] = Math.max(0, (save.bait[save.baitSel] || 0) - 1); if (!save.bait[save.baitSel]) save.baitSel = "worm"; refreshBait(); persist(); }
  fight = startFight(f.ind, save.up, save.fam, rnd, (bobber.x - DOCK_END - 8) / PX_PER_M);
  bobber = null; setPhase("fight");
}

// ---------- reveal ----------
const BUYER = {
  golden: "Gold… I'll need to sit down.", albino: "An albino! Haven't seen one in years.", melanistic: "Jet black. Collectors go quiet over these.",
  glow: "It's… glowing. Name your price. Well, here's mine.", antennae: "Feelers on a fish? Strange one. I like it.", redEyes: "Red eyes. Folks pay extra for those.",
  fangs: "Look at those fangs.", tallDorsal: "That dorsal stands tall. Nice.", stripes: "Good clean stripes.", spots: "Nice spotting on that one.", scar: "Bit scarred up. Knocks the price down.",
};
function buyerLine(ind) {
  if (ind.morph !== "normal") return BUYER[ind.morph];
  const best = ind.mods.filter(m => m !== "scar").sort((a, b) => MODIFIERS[b].grade - MODIFIERS[a].grade)[0];
  if (best && MODIFIERS[best].grade >= 1.5) return BUYER[best];
  if (ind.sizeF > 1.4) return "Now that's a big one.";
  if (best) return BUYER[best];
  if (ind.mods.includes("scar")) return BUYER.scar;
  if (ind.sizeF < 0.7) return "Bit of a tiddler.";
  if (ind.sp.tier >= 3) return "Never seen this kind before.";
  return "Fair catch.";
}
let current = null;
function openReveal() {
  const h = hooked, ind = h.ind, sp = ind.sp, art = pondArt(h);
  const j = save.journal[sp.id] || (save.journal[sp.id] = { n: 0, best: 0 }); const isNew = j.n === 0; j.n++; j.best = Math.max(j.best, ind.lengthCm);
  const before = { tail: famOf("tail", sp.tail), body: famOf("body", sp.body), head: famOf("head", sp.head) };
  save.fam.tail[sp.tail]++; save.fam.body[sp.body]++; save.fam.head[sp.head]++; save.catches++;
  const notes = [];
  if (isNew) notes.push("New species for your journal.");
  if (famOf("tail", sp.tail) > before.tail) notes.push(`You're getting a feel for ${TAIL_NAMES[sp.tail].toLowerCase()} tails.`);
  if (famOf("body", sp.body) > before.body) notes.push(`You understand ${BODY_NAMES[sp.body].toLowerCase()} bodies a little better.`);
  if (famOf("head", sp.head) > before.head) notes.push(`You're learning how ${HEAD_NAMES[sp.head].toLowerCase()} heads behave.`);
  persist(); current = { h, ind };
  const rc = $("revealCanvas").getContext("2d"); rc.imageSmoothingEnabled = false; rc.clearRect(0, 0, 256, 160); rc.drawImage(art.canvas, 0, 0, 64, 40, 0, 0, 256, 160);
  $("rvName").textContent = sp.name;
  const secs = fight ? fight.elapsed : 0;
  $("rvMeta").textContent = `${BIOMES[sp.biome].spot} · ${ind.lengthCm} cm · ${ind.weightKg} kg · landed in ${secs >= 60 ? Math.floor(secs / 60) + "m " : ""}${Math.round(secs % 60)}s`;
  const traits = []; if (ind.morph !== "normal") traits.push(ind.morph); ind.mods.forEach(m => traits.push(MODIFIERS[m].label));
  $("rvTraits").textContent = `${TAIL_NAMES[sp.tail]} tail · ${BODY_NAMES[sp.body]} body · ${HEAD_NAMES[sp.head]} head` + (traits.length ? `\nNotable: ${traits.join(", ")}` : "");
  $("rvBuyer").textContent = `Buyer: "${buyerLine(ind)}"`;
  $("rvNotes").innerHTML = notes.map(n => `<div>${n}</div>`).join("");
  $("sellBtn").textContent = `Sell for ${ind.value}`;
  const canFeed = cat.present && !["flee", "walkout", "away", "fetchout"].includes(cat.mode);
  $("feedBtn").classList.toggle("hidden", !canFeed);
  $("reveal").classList.remove("hidden");
}
function closeReveal(action) {
  if (!current) return;
  const ind = current.ind, sp = ind.sp;
  if (action === "sell") { save.coins += ind.value; say("Sold.", 2); }
  else if (action === "feed") { cat.onFed(ind); say(cat.companion ? "The cat eats happily beside you." : "The cat takes the fish and eats it, watching you.", 4); }
  else { save.fam.tail[sp.tail]++; save.fam.body[sp.body]++; save.fam.head[sp.head]++;
    const f = current.h; f.state = "flee"; f.cool = 8; f.x = DOCK_END + 20; f.y = SURF + 12; f.tx = f.x + 120; f.ty = f.y + 30; pond.fish.push(f);
    say("It swims off slowly. You watched how it moved.", 3); }
  persist(); refreshCoins(); $("reveal").classList.add("hidden");
  current = null; hooked = null; fight = null; setPhase("idle");
}
$("sellBtn").onclick = () => closeReveal("sell");
$("releaseBtn").onclick = () => closeReveal("release");
$("feedBtn").onclick = () => closeReveal("feed");

// ---------- tackle ----------
function refreshCoins() { $("coins").textContent = save.coins.toLocaleString(); }
function renderTackle() {
  $("tackleList").innerHTML = "";
  UPGRADES.forEach(u => {
    const lvl = save.up[u.key], max = lvl >= MAX_LEVEL, cost = max ? 0 : upgradeCost(u.key, lvl + 1);
    const row = document.createElement("div"); row.className = "upg";
    row.innerHTML = `<div><div class="name">${u.name} <span class="pips">${"■".repeat(lvl)}${"□".repeat(MAX_LEVEL - lvl)}</span></div><div class="desc">${u.desc}</div></div>`;
    const b = document.createElement("button"); b.textContent = max ? "Maxed" : `Upgrade · ${cost}`; b.disabled = max || save.coins < cost;
    b.onclick = () => { if (save.coins >= cost && !max) { save.coins -= cost; save.up[u.key]++; persist(); refreshCoins(); renderTackle(); } };
    row.appendChild(b); $("tackleList").appendChild(row);
  });
  const bl = document.createElement("div"); bl.innerHTML = "<h3>Bait</h3>";
  Object.entries(BAIT_TYPES).forEach(([k, b]) => { const n = k === "worm" ? "∞" : (save.bait[k] || 0); const d = document.createElement("div"); d.className = "upg"; d.innerHTML = `<div><div class="name">${b.name} <span class="muted">× ${n}</span></div><div class="desc">${b.desc}</div></div>`; bl.appendChild(d); });
  const note = document.createElement("p"); note.className = "muted"; note.textContent = "Special bait can't be bought.";
  bl.appendChild(note); $("tackleList").appendChild(bl);
}
$("tackleBtn").onclick = () => { renderTackle(); $("tackle").classList.remove("hidden"); };

// ---------- bait picker ----------
function refreshBait() {
  const sel = $("baitSelect"); sel.innerHTML = "";
  Object.entries(BAIT_TYPES).forEach(([k, b]) => { const n = k === "worm" ? null : (save.bait[k] || 0); if (n === 0 && save.baitSel !== k) return;
    const o = document.createElement("option"); o.value = k; o.textContent = n == null ? b.name : `${b.name} × ${n}`; sel.appendChild(o); });
  sel.value = save.baitSel; sel.style.display = sel.options.length > 1 ? "" : "none";
}
$("baitSelect").onchange = e => { save.baitSel = e.target.value; persist(); e.target.blur(); };

// ---------- journal ----------
const thumbCache = {};
function speciesThumb(sp) { return thumbCache[sp.id] || (thumbCache[sp.id] = composeFish({ sp, mods: [], morph: "normal", seed: 1 }).canvas); }
let jBiome = 2, jSel = null;
function renderJournal() {
  $("jCount").textContent = `${Object.keys(save.journal).length} / 1000 species`; $("jTabs").innerHTML = "";
  BIOMES.forEach((b, i) => { const n = SPECIES.filter(s => s.biome === i && save.journal[s.id]).length; const t = document.createElement("button"); t.textContent = `${b.spot} ${n}`;
    if (i === jBiome) t.className = "on"; t.onclick = () => { jBiome = i; jSel = null; renderJournal(); }; $("jTabs").appendChild(t); });
  const nb = document.createElement("button"); nb.textContent = "Field notes"; if (jBiome === -1) nb.className = "on"; nb.onclick = () => { jBiome = -1; jSel = null; renderJournal(); }; $("jTabs").appendChild(nb);
  const grid = $("jGrid"); grid.innerHTML = "";
  if (jBiome === -1) { grid.style.display = "block"; grid.innerHTML = fieldNotesHTML(); $("jDetail").innerHTML = "<p class='muted'>Notes fill in as you catch fish with each kind of tail, body and head. Releasing a fish teaches you a little too.</p>"; return; }
  grid.style.display = "grid";
  SPECIES.filter(s => s.biome === jBiome).forEach(sp => {
    const c = document.createElement("div"), e = save.journal[sp.id]; c.className = "cell" + (e ? " found" : "") + (jSel === sp.id ? " sel" : "");
    if (e) { const cn = document.createElement("canvas"); cn.width = 64; cn.height = 40; cn.getContext("2d").drawImage(speciesThumb(sp), 0, 0); c.appendChild(cn); c.onclick = () => { jSel = sp.id; renderJournal(); }; }
    else c.textContent = "?"; grid.appendChild(c);
  });
  const d = $("jDetail"); if (jSel == null) { d.innerHTML = "<p class='muted'>Pick a fish you've caught to read about it.</p>"; return; }
  const sp = SPECIES[jSel], e = save.journal[sp.id]; d.innerHTML = "";
  const big = document.createElement("canvas"); big.width = 64; big.height = 40; big.getContext("2d").drawImage(speciesThumb(sp), 0, 0); d.appendChild(big);
  const n = (k, i) => famOf(k, i) >= 1, info = document.createElement("div");
  info.innerHTML = `<h2>${sp.name}</h2><div class="meta">Most often in ${BIOMES[sp.biome].spot}</div><p>${TAIL_NAMES[sp.tail]} tail · ${BODY_NAMES[sp.body]} body · ${HEAD_NAMES[sp.head]} head</p><p>Caught ${e.n}× · biggest ${e.best} cm</p>
    ${n("tail", sp.tail) ? `<div class="note">${PART_NOTES.tail[sp.tail]}</div>` : ""}${n("body", sp.body) ? `<div class="note">${PART_NOTES.body[sp.body]}</div>` : ""}${n("head", sp.head) ? `<div class="note">${PART_NOTES.head[sp.head]}</div>` : ""}`;
  d.appendChild(info);
}
function fieldNotesHTML() {
  const sec = (title, kind, names) => { const rows = names.map((nm, i) => famOf(kind, i) >= 1 ? `<div class="note"><b>${nm}:</b> ${PART_NOTES[kind][i]}</div>` : "").join(""); return `<h3>${title}</h3>${rows || "<p class='muted'>Nothing yet.</p>"}`; };
  let catNote = "";
  if (cat && cat.s.met) catNote = `<h3>The cat</h3><div class="note">${["Watches from the grass. Bolts at the slightest splash.", "Sits on the bank now. Doesn't like it when fish thrash.", "Comes onto the dock. Might let you scratch its ears.", "Stays by your side. Its ears twitch just before a fish pulls. Brings you bait."][cat.stage]}</div>`;
  return sec("Tails", "tail", TAIL_NAMES) + sec("Bodies", "body", BODY_NAMES) + sec("Heads", "head", HEAD_NAMES) + catNote;
}
$("journalBtn").onclick = () => { jBiome = save.spot; jSel = null; renderJournal(); $("journal").classList.remove("hidden"); };

// ---------- settings ----------
$("settingsBtn").onclick = () => { $("optHints").checked = save.settings.hints; $("optDebug").checked = save.settings.debug; $("optTier").value = String(save.settings.tier); $("settings").classList.remove("hidden"); };
$("optHints").onchange = e => { save.settings.hints = e.target.checked; persist(); };
$("optDebug").onchange = e => { save.settings.debug = e.target.checked; persist(); };
$("optTier").onchange = e => { save.settings.tier = parseInt(e.target.value, 10); persist(); pond.populate(save.spot, save.weather, save.settings.tier); };
$("devCoins").onclick = () => { save.coins += 500; persist(); refreshCoins(); };
$("devMax").onclick = () => { UPGRADES.forEach(u => save.up[u.key] = MAX_LEVEL); persist(); };
$("devCat").onclick = () => { cat.adjust(25); persist(); };
$("devBait").onclick = () => { save.bait.grub += 3; save.bait.minnow += 3; save.bait.beetle += 3; persist(); refreshBait(); };
let resetArmed = false;
$("devReset").onclick = () => {
  if (!resetArmed) { resetArmed = true; $("devReset").textContent = "Press again to reset"; setTimeout(() => { resetArmed = false; $("devReset").textContent = "Reset save"; }, 3000); return; }
  resetArmed = false; $("devReset").textContent = "Reset save"; save = freshSave(); persist(); location.reload();
};
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => $(b.dataset.close).classList.add("hidden"));
document.querySelectorAll(".modal").forEach(m => m.addEventListener("pointerdown", e => { if (e.target === m && m.id !== "reveal") m.classList.add("hidden"); }));

// ---------- spot & weather ----------
BIOMES.forEach((b, i) => { const o = document.createElement("option"); o.value = i; o.textContent = b.spot; $("spotSelect").appendChild(o); });
$("spotSelect").value = save.spot;
$("spotSelect").onchange = e => { save.spot = parseInt(e.target.value, 10); persist(); e.target.blur(); if (!["fight", "landing", "reveal"].includes(phase)) { bobber = null; nibbler = null; setPhase("idle"); } pond.populate(save.spot, save.weather, save.settings.tier); };
function refreshWeather() { $("weatherBtn").textContent = save.weather === "rain" ? "Rain" : "Clear"; }
$("weatherBtn").onclick = e => { save.weather = save.weather === "rain" ? "clear" : "rain"; persist(); refreshWeather(); e.target.blur(); };

// ---------- boot ----------
loadArt().then(() => {
  const sc = ART.scene; WW = sc.world[0]; SURF = sc.surface; DOCK_END = sc.dock[1];
  HAND = { x: sc.angler.x + sc.angler.hand[0], y: sc.angler.y + sc.angler.hand[1] }; TIP0 = { x: HAND.x + 46, y: HAND.y - 40 };
  pond = new Pond(rnd); pond.populate(save.spot, save.weather, save.settings.tier);
  cat = new Cat(save, rnd, say); cat.offline(Date.now()); persist();
  initAmbient(); refreshCoins(); refreshWeather(); refreshBait(); setPhase("idle");
}).catch(err => { $("status").textContent = "Couldn't load the art: " + err; });
requestAnimationFrame(frame);
