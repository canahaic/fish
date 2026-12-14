// ============================================================
// main.js — portrait pixel game: camera, casting, bite, fight, clock & seasons,
// lighting, docks & mysteries, UI sheets, saves. View is 480 x 853 world pixels, drawn at 2x.
// ============================================================
const VW = 480, VH = 853, PXR = 2;   // canvas pixels per world pixel
const IDLE_CAM = 0, SKY_UP = 240;   // the camera can rise SKY_UP pixels above the painting into open sky
const cv = document.getElementById("view"), ctx = cv.getContext("2d"); ctx.imageSmoothingEnabled = false;
const $ = id => document.getElementById(id);
const rnd = mulberry32((Date.now() & 0x7fffffff) ^ 0x5f3759df);
const rand = (a, b) => a + (b - a) * rnd();
const CAST_MIN = 395, CAST_REF = 985;   // CAST_REF: the longest cast with a mid rod (distance 1.0)
const castMax = () => Math.min(POND_X1 - 30, 717 + (save.up.rod - 1) * 79);   // a fully upgraded rod reaches the deep end (but stays where fish can reach it)
let WW, WH, SURF, DOCK_END, HAND, TIP0, PX_PER_M;

// ---------- save ----------
const SAVE_KEY = "quietwaters_proto_v8";   // v8: real fish in real biomes, letters (older saves are not carried over)
function freshSave() {
  return { coins: 0, up: { rod: 1, drag: 1, line: 1, hooks: 1, net: 1 }, fam: { tail: Array(10).fill(0), body: Array(10).fill(0), head: Array(10).fill(0) },
    journal: {}, settings: { hints: true, debug: false, tier: -1, dev: false, fisher: null },
    tut: { step: 0, catCasts: 0, castHints: 5, sawTappable: false, rodTip: false }, spot: DOCK_ORDER[0], weather: "clear", rainUntil: 0, catches: 0, clock: 7 * 60,
    bait: { grub: 0, minnow: 0, beetle: 0 }, baitSel: "worm", cat: { trust: 0, visits: 0, baitAt: 0, met: false },
    museum: { specimens: {}, reached: [], decor: [] }, progress: freshProgress(), post: freshLetters() };
}
let save = freshSave();
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.up) { const f = freshSave(); save = Object.assign(f, s); save.settings = Object.assign(f.settings, s.settings); save.tut = Object.assign(freshSave().tut, s.tut); } } catch (e) {}
if (!save.progress.unlocked.includes(save.spot)) save.spot = save.progress.unlocked[0];
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
let when = clockInfo(save.clock);
function currentWhen() { return { season: when.season, tod: when.tod }; }

// ---------- messages ----------
let msgQ = [], msg = "", msgT = 0, lastStatus = null;
function say(t, secs = 5) { if (msgT > 0 && msg !== t) msgQ.push([t, secs]); else { msg = t; msgT = secs; } }
function setStatus(t) { if (msgT <= 0 && msgQ.length) { [msg, msgT] = msgQ.shift(); } const show = msgT > 0 ? msg : t; if (show !== lastStatus) { $("status").textContent = show; lastStatus = show; } }

// ---------- input ----------
// The bottom quarter of the screen is the fishing control: hold there to cast, tap for a bite, hold to reel.
// Above it you tap things (the cat, glints, bottles) and drag sideways to look along the lake.
// Once a line is out, a still press up there still counts as fishing (a quick tap, or a hold after a moment).
let holding = false, justPressed = false, drag = null, panX = 0;
const CAST_ZONE = 0.75;   // share of the screen height above the fishing control
const stage = $("stage");
function toView(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VW, y: (e.clientY - r.top) / r.height * VH }; }
stage.addEventListener("pointerdown", e => {
  if (e.target.closest("button")) return;   // HUD buttons (letters) handle their own taps
  e.preventDefault(); if (anyModalOpen() || phase === "loading") return;
  const v = toView(e), w = { x: v.x + cam.x, y: v.y + cam.y };
  try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  if (v.y >= VH * CAST_ZONE) { holding = true; justPressed = true; return; }
  if (phase !== "fight" && phase !== "charging" && phase !== "landing") {
    if (taps && taps.hit(w.x, w.y)) return;
    if ((cat && cat.hit(w.x, w.y)) || (!cat.present && inCallSpot(w))) { tapCatSpot(); return; }
  }
  const fishing = !["idle", "reveal"].includes(phase);
  drag = { id: e.pointerId, x0: v.x, pan0: panX, moved: false, fishing, pressed: false };
  if (fishing) drag.timer = setTimeout(() => { if (drag && !drag.moved) { drag.pressed = true; holding = true; justPressed = true; } }, 160);
});
stage.addEventListener("pointermove", e => {
  if (!drag || e.pointerId !== drag.id) return; const v = toView(e), dx = v.x - drag.x0;
  if (!drag.moved && Math.abs(dx) > 6 && !drag.pressed) drag.moved = true;
  if (drag.moved) panX = drag.pan0 - dx;
});
const up = () => {
  if (drag) { clearTimeout(drag.timer); if (drag.fishing && !drag.moved && !drag.pressed) justPressed = true; drag = null; }
  holding = false;
};
stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
stage.addEventListener("contextmenu", e => e.preventDefault());
window.addEventListener("keydown", e => { if (e.code === "Space") { e.preventDefault(); if (!anyModalOpen() && !holding) { holding = true; justPressed = true; } } });
window.addEventListener("keyup", e => { if (e.code === "Space") up(); });
window.addEventListener("blur", up);
document.addEventListener("gesturestart", e => e.preventDefault());
function anyModalOpen() { return [...document.querySelectorAll(".sheet, .place")].some(m => !m.classList.contains("hidden")); }

// ---------- state ----------
let phase = "loading", pt = 0;
const cam = { x: 0, y: 0 }, camT = { x: 0, y: 0 };
let bobber = null, hooked = null, fight = null, nibbler = null, power = 0, waitT = 0, holdT = 0;
let pond = null, cat = null, taps = null, world = null, worldKey = "";
const clouds = [], birds = [], drops = [], ripples = [], bubbles = [], parts = [], drift = [], starField = [];
function setPhase(p) { phase = p; pt = 0; }
function baitMods() { const b = BAIT_TYPES[save.baitSel], m = Object.assign({}, (b && b.mods) || {}), luck = bobber && taps ? taps.luckAt(bobber.x) : null;
  if (luck) { m.rare = (m.rare || 0) + luck.rare; m.speed = (m.speed || 1) * luck.speed; } return m; }
// tapping the empty bank (or the cat itself) calls / pets the cat
const CALL_SPOT = { x: 0, y: 150, w: 175, h: 60 };
const inRect = (w, r) => w.x >= r.x && w.x <= r.x + r.w && w.y >= r.y && w.y <= r.y + r.h;
function inCallSpot(w) { return inRect(w, CALL_SPOT); }
function tapCatSpot() {
  if (cat.present) cat.onPet();
  else if (save.catches >= 3) { cat.visitT = Math.max(0, cat.visitT - 12); say(cat.s.met ? "You make a soft little kissing sound towards the grass." : "You tap the dock. Nothing yet… but something might be listening.", 3); }
  persist();
}
function pondCtx(hook) { return { spot: save.spot, weather: save.weather, forceTier: save.settings.tier, baitMod: hook ? baitMods() : null, hook: hook || { x: 0, y: 0 } }; }
function ensureWorld() { const key = [when.seasonName, save.spot, save.museum.decor.join(",")].join("|"); if (key !== worldKey) { world = buildWorld(when.seasonName, save.spot, save.museum.decor); worldKey = key; } }
function focus(x, y) { camT.x = x - VW * 0.55; camT.y = y - VH * 0.5; }
function anglerSprite() { return save.settings.fisher === "f" ? "angler_f" : "angler"; }
const fishArt = f => composeFish(f.ind);
function mouthOf(f) { return anchorWorld(fishArt(f).anchors.mouth, f.x, f.y, f.scale, faceOf(f), f.tilt || 0); }

// ---------- ambient ----------
function initAmbient() {
  for (let i = 0; i < 4; i++) clouds.push({ x: rand(-40, VW), y: rand(14, 100), v: rand(1.5, 4), n: i % 2 ? "cloud_a" : "cloud_b" });
  const sr = mulberry32(42); for (let i = 0; i < 110; i++) starField.push({ x: Math.floor(sr() * VW), y: Math.floor(sr() * (SURF - 20 + SKY_UP)) - SKY_UP, p: sr() * 6, b: sr() < 0.2 });
}
function splash(x, n = 10, col = "#e6f6ff") { for (let i = 0; i < n; i++) parts.push({ x, y: SURF, vx: rand(-28, 28), vy: rand(-75, -30), life: 0.9, col }); ripples.push({ x, y: SURF, r: 0, a: 0.9, s: 14 }); }
function precipKind() { return save.weather === "rain" ? (when.season === 3 ? "snow" : "rain") : null; }
function updateAmbient(dt) {
  clouds.forEach(c => { c.x += c.v * dt; if (c.x > VW + 10) { c.x = -60; c.y = rand(14, 100); } });
  if (when.tod !== 3 && birds.length < 2 && rnd() < dt * 0.08) { const d = rnd() < 0.5 ? 1 : -1; birds.push({ x: d > 0 ? -8 : VW + 8, y: rand(-160, 90), v: d * rand(14, 24), p: rand(0, 6) }); }
  for (let i = birds.length - 1; i >= 0; i--) { const b = birds[i]; b.x += b.v * dt; b.p += dt * 9; if (b.x < -30 || b.x > VW + 30) birds.splice(i, 1); }
  const pk = precipKind();
  if (pk) { while (drops.length < (pk === "snow" ? 70 : 110)) drops.push({ x: rand(0, VW + 40), y: rand(-VH, 0), v: pk === "snow" ? rand(14, 26) : rand(170, 220), s: rand(0, 6) });
    drops.forEach(d => { d.y += d.v * dt; d.x -= (pk === "snow" ? Math.sin(d.y * 0.05 + d.s) * 8 : d.v * 0.12) * dt;
      if (d.y + cam.y > SURF) { if (pk === "rain" && d.x + cam.x > 50 && rnd() < 0.3) ripples.push({ x: d.x + cam.x, y: SURF, r: 0, a: 0.5, s: 8 }); d.y = rand(-30, 0); d.x = rand(0, VW + 40); } });
  } else drops.length = 0;
  const kind = [when.season === 0 && "petal", when.season === 2 && "leaf", when.season === 3 && "snow", when.season === 1 && when.tod >= 2 && "firefly"].find(Boolean);
  if (kind && drift.length < (kind === "snow" ? 40 : 14) && rnd() < dt * (kind === "snow" ? 8 : 1.6)) {
    if (kind === "firefly") drift.push({ k: kind, x: rand(0, 140), y: rand(100, SURF - 4), p: rand(0, 6), life: rand(6, 12) });
    else if (kind === "snow") drift.push({ k: kind, x: rand(-20, WW), y: -4, vx: rand(-4, 4), vy: rand(10, 18), p: rand(0, 6), life: 30 });
    else drift.push({ k: kind, x: rand(-10, 80), y: rand(10, 70), vx: rand(4, 12), vy: rand(8, 14), p: rand(0, 6), life: 20 });
  }
  for (let i = drift.length - 1; i >= 0; i--) { const d = drift[i]; d.p += dt; d.life -= dt;
    if (d.k === "firefly") { d.x += Math.sin(d.p * 1.3) * dt * 6; d.y += Math.cos(d.p * 0.9) * dt * 4; } else { d.x += (d.vx + Math.sin(d.p * 2) * 6) * dt; d.y += d.vy * dt; }
    if (d.life <= 0 || d.y > SURF) { if (d.k !== "firefly" && d.y > SURF - 1 && d.x > 50) ripples.push({ x: d.x, y: SURF, r: 0, a: 0.4, s: 6 }); drift.splice(i, 1); } }
  for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.r += (r.s || 10) * dt; r.a -= dt * 0.9; if (r.a <= 0) ripples.splice(i, 1); }
  for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.y -= b.v * dt; b.x += Math.sin(b.y * 0.3) * dt * 3; b.life -= dt; if (b.y <= SURF + 1 || b.life <= 0) bubbles.splice(i, 1); }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; p.life -= dt; if (p.life <= 0 || (p.y > SURF && p.vy > 0)) parts.splice(i, 1); }
}

// ---------- drawing helpers ----------
let cx = 0, cy = 0;   // integer camera for crisp pixels
function pline(x0, y0, x1, y1, col, w = 1) { ctx.fillStyle = col; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), w, w); }
function pquad(x0, y0, qx, qy, x1, y1, col, segs = 24, wFn) { let px = x0, py = y0;
  for (let i = 1; i <= segs; i++) { const t = i / segs, u = 1 - t, x = u * u * x0 + 2 * u * t * qx + t * t * x1, y = u * u * y0 + 2 * u * t * qy + t * t * y1; pline(px, py, x, y, col, wFn ? wFn(t) : 1); px = x; py = y; } }
function rodTip(tension) { return { x: TIP0.x - tension * 14, y: TIP0.y + tension * 44 }; }
function drawRod(tip) {
  const hx = HAND.x - cx, hy = HAND.y - cy, tx = tip.x - cx, ty = tip.y - cy;
  pquad(hx, hy, (hx + tx) / 2 - 6, (hy + ty) / 2 - 16 + (tip.y - TIP0.y) * 0.3, tx, ty, "#3a2414", 40, t => (t < 0.35 ? 3 : t < 0.7 ? 2 : 1.5));
  ctx.fillStyle = "#c9c9c9"; ctx.fillRect(hx + 2, hy - 4, 4, 4); ctx.fillStyle = "#8a8a8a"; ctx.fillRect(hx + 3, hy - 3, 2, 2);
}
function drawLine(tip, to, tension) {
  const sag = (1 - Math.min(1, tension)) * 22, col = tension > 0.75 ? mix("#eef3f6", "#ff9e80", Math.min(1, (tension - 0.75) * 4)) : "#e2eaef";
  const a = { x: tip.x - cx, y: tip.y - cy }, b = { x: to.x - cx, y: to.y - cy }, sh = tension > 0.85 ? (rnd() - 0.5) * 1.5 : 0;
  pquad(a.x, a.y, (a.x + b.x) / 2 + sh, (a.y + b.y) / 2 + sag + sh, b.x, b.y, col, 34);
}
function drawWeeds(time) {
  SC.layout.weeds.forEach(([wx, n], k) => { const r = SC.sprites[n], x0 = wx - cx; if (!r || x0 < -10 || x0 > VW + 10) return; const base = bedY(wx + 2) - cy;
    for (let row = 0; row < r[3]; row++) { const off = Math.round(Math.sin(time * 1.1 + k + row * 0.22) * (1 - row / r[3]) * 2.5); ctx.drawImage(ART.sceneImg, r[0], r[1] + row, r[2], 1, x0 + off, base - r[3] + row + 1, r[2], 1); } });
}
function drawSurfaceFX(time) {
  const y = SURF - cy; if (y < -10 || y > VH + 10) return;
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  for (let k = 0; k < 50; k++) { const wx = ((k * 41 + time * 6) % (WW - 200)) + 190, x = wx - cx; if (x < 0 || x > VW) continue; ctx.fillRect(Math.round(x), y + 3 + (k % 3) * 4, 3 + (k % 3), 1); }
  ripples.forEach(r => { const x = r.x - cx; if (x < -20 || x > VW + 20) return; ctx.strokeStyle = `rgba(235,248,255,${Math.max(0, r.a)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, r.y - cy + 0.5, r.r * 1.6 + 1, r.r * 0.35 + 0.5, 0, 0, 7); ctx.stroke(); });
  SC.layout.lily.forEach(([lx, n], i) => { const s = sprSize(n); spr(ctx, ART.sceneImg, n, lx - cx, y - s.h + 2 + (Math.sin(time * 1.3 + i) > 0.6 ? 1 : 0)); });
}
function drawSky(time) {
  const night = nightness(when.hour); drawPaintedSky(ctx, when.hour, cx, cy, VW);
  if (night > 0.2) { starField.forEach(s => { ctx.globalAlpha = Math.max(0, (night - 0.2) * (0.5 + 0.5 * Math.sin(time * 2 + s.p))); ctx.fillStyle = "#fff8e0"; const y = s.y - cy; ctx.fillRect(s.x, y, 1, 1);
    if (s.b) { ctx.fillRect(s.x - 1, y, 3, 1); ctx.fillRect(s.x, y - 1, 1, 3); } }); ctx.globalAlpha = 1; }
  const isDay = when.hour >= 5.5 && when.hour < 19.5, t = isDay ? (when.hour - 5.5) / 14 : ((when.hour + 24 - 19.5) % 24) / 10;
  if (save.weather !== "rain" && (!isDay || night > 0.05 || true)) { ctx.globalAlpha = isDay ? 0.85 : 1; spr(ctx, ART.sceneImg, isDay ? "sun" : "moon", Math.round(20 + t * (VW - 60) - (cx - IDLE_CAM) * 0.6), Math.round(150 - Math.sin(t * Math.PI) * 330 + SKY_UP * 0.85 - (cy + SKY_UP))); ctx.globalAlpha = 1; }
  if (save.weather === "rain") { ctx.fillStyle = "rgba(70,80,95,0.35)"; ctx.fillRect(0, 0, VW, Math.max(0, SURF - cy)); }
  ctx.fillStyle = "#33404c"; birds.forEach(b => { const u = Math.sin(b.p) > 0 ? -1 : 0, x = Math.round(b.x), y = Math.round(b.y - cy * 0.5);
    ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y + u, 1, 1); ctx.fillRect(x + 1, y + u, 1, 1); ctx.fillRect(x - 2, y + u * 2, 1, 1); ctx.fillRect(x + 2, y + u * 2, 1, 1); });
}
function glow(x, y, r, col, a) { ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let i = 3; i >= 1; i--) { ctx.globalAlpha = a * (0.22 * (4 - i)) / 3; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), r * i / 3, 0, 7); ctx.fill(); } ctx.restore(); }
function drawLighting(time) {
  const [r, g, b, a] = ambientTint(when.hour); if (a > 0.01) { ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${a})`; ctx.fillRect(0, 0, VW, VH); }
  const night = nightness(when.hour);
  if (night > 0.15) {
    if (save.museum.decor.includes("lantern")) { const L = SC.layout.decor.lantern, flick = 0.92 + 0.08 * Math.sin(time * 9) * Math.sin(time * 5.3);
      glow(L[1] + 3 - cx, L[2] + 4 - cy, 42, "#ffb85c", night * flick); ctx.fillStyle = "#ffe9a8"; ctx.fillRect(L[1] + 2 - cx, L[2] + 2 - cy, 3, 3); }
    else glow(HAND.x - 10 - cx, HAND.y - cy, 30, "#ffcf87", night * 0.5);
  }
  drift.forEach(d => { if (d.k !== "firefly" || Math.sin(d.p * 3) < 0) return; ctx.fillStyle = "#f6ff9a"; ctx.fillRect(Math.round(d.x - cx), Math.round(d.y - cy), 1, 1); glow(d.x - cx, d.y - cy, 4, "#e8ff70", 0.6); });
  if (hooked && (phase === "fight" || phase === "landing") && night > 0.15) { const a2 = fishArt(hooked).anchors; if (a2.lure) { const p = anchorWorld(a2.lure, hooked.x, hooked.y, hooked.scale, faceOf(hooked), hooked.tilt || 0); glow(p.x - cx, p.y - cy, 8, "#fff3a0", night); } }
}
function drawDrift() { drift.forEach(d => { if (d.k === "firefly") return; ctx.fillStyle = d.k === "petal" ? "#f8b8d0" : d.k === "leaf" ? (d.p % 2 > 1 ? "#e59a3c" : "#c86a26") : "#ffffff"; ctx.fillRect(Math.round(d.x - cx), Math.round(d.y - cy), d.k === "snow" ? 1 : 2, 1); }); }

// ---------- casting ----------
function castX(p) { return CAST_MIN + p * (castMax() - CAST_MIN); }
function releaseCast() { const x = castX(power); bobber = { x0: TIP0.x, y0: TIP0.y, x1: x, x: TIP0.x, y: TIP0.y, dip: 0, hookY: SURF + Math.max(14, (bedY(x) - SURF) * 0.55) }; setPhase("casting"); }
function hookPos() { return { x: bobber.x, y: bobber.hookY }; }
function nibblePlan(f) { const n = 1 + (f.ind.sp.head % 3), gap = 0.45 + TAIL_B[f.ind.sp.tail].tell * 0.35, times = []; let t = 0.5;
  for (let i = 0; i < n; i++) { times.push(t); t += gap + rand(0, 0.25); } return { times, dunkAt: t + 0.2, window: 1.15 }; }

// ---------- fight presentation ----------
function famOf(kind, idx) { return famLevel(save.fam[kind][idx]); }
const HINT = { rest: "Resting. Hold to reel.", tell: "Something's about to happen…", pull: "It's running! Let go.", dig: "It dug in. Give it a moment.", spent: "It's spent. Reel it in!", gap: "Wait, it's not done…" };
const PLAIN = { rest: "", tell: "", pull: "", dig: "It dug in.", spent: "It's tiring. Bring it in.", gap: "" };
function fishTarget(f) { const x = Math.min(WW - 14, DOCK_END + 8 + f.D * PX_PER_M), bed = bedY(x); let y = SURF + (bed - SURF) * 0.45;
  if (f.state === "dig") y = bed - 10; else if (f.state === "spent") y = SURF + 7; else if (f.state === "pull") y = SURF + (bed - SURF) * 0.6; return { x, y }; }
function updateHooked(h, dt, f) {
  const time = performance.now() / 1000, tg = fishTarget(f), wob = f.tail.style === "circle" && f.state === "pull" ? Math.sin(time * 5) * 14 : 0, yJ = f.state === "rest" || f.state === "tell" ? Math.sin(time * 0.9) * 4 : 0;
  h.x += (tg.x - h.x) * Math.min(1, dt * (f.state === "pull" ? 6 : 3)); h.y += (tg.y + yJ + wob - h.y) * Math.min(1, dt * 2.5);
  const tl = famOf("tail", h.ind.sp.tail), hl = famOf("head", h.ind.sp.head); let speed = 4, amp = 0.6, facing = -1, tilt = 0;
  if (f.state === "tell") {
    if (f.tell === "tail" || f.tell === "flare") { speed = 15; amp = 1.6 + 0.3 * tl; } else if (f.tell === "lunge") { tilt = 0.28; speed = 6; amp = 0.8; } else if (f.tell === "lure") { speed = 3; amp = 0.4; }
    if ((f.tell === "tail" || f.tell === "flare") && tl >= 2 && rnd() < dt * (4 + tl * 2)) bubbles.push({ x: h.x + 22 * h.scale, y: h.y, v: rand(10, 20), life: 2 });
    if (f.tell === "lunge" && hl >= 2 && f.t > f.tellDur - 0.12) h.glint = 0.12;
    if (tl >= 4 && f.t > f.tellDur - dt * 1.5) ripples.push({ x: h.x, y: SURF, r: 0, a: 0.5, s: 10 });
  } else if (f.state === "pull") { facing = 1; speed = 13; amp = 1.9; } else if (f.state === "dig") { facing = 1; speed = 9; amp = 1.3; tilt = -0.35; } else if (f.state === "spent") { speed = 1.5; amp = 0.25; tilt = -0.5; }
  if (f.state === "rest" && f.tell === "gap") { speed = 6; amp = 0.9; }
  h.facing = facing; h.tilt = (h.tilt || 0) + (tilt - (h.tilt || 0)) * Math.min(1, dt * 8); h.phase += dt * speed; h.amp = amp;
  if (f.state === "pull" && rnd() < dt * 6) bubbles.push({ x: h.x - 20 * h.scale, y: h.y, v: rand(12, 24), life: 2 });
  if (h.glint) h.glint -= dt;
}
// Fish turn round like real fish: they swing through head-on (narrow and a touch taller), bending into the turn,
// instead of flipping on the spot. turnA: 0 = facing right, PI = facing left.
function turnStep(f) {
  const now = performance.now() / 1000, dt = Math.min(0.1, f._tt ? now - f._tt : 0); f._tt = now;
  const target = f.facing > 0 ? 0 : Math.PI; if (f.turnA == null) f.turnA = target;
  const d = target - f.turnA; f.turnA += Math.sign(d) * Math.min(Math.abs(d), dt * 3.4);
}
function faceOf(f) { if (f.turnA == null) return f.facing; const c = Math.cos(f.turnA); return Math.sign(c || f.facing) * Math.max(0.1, Math.abs(c)); }
function drawShadow(f, alpha) { const x = f.x - cx, y = f.y - cy; if (x < -80 || x > VW + 80 || y < -40 || y > VH + 40) return;
  turnStep(f); const side = Math.sin(f.turnA || 0);
  drawFish(ctx, fishArt(f), x, y, { scale: f.scale, facing: faceOf(f), turn: side, phase: f.phase, amp: (f.amp == null ? 0.8 : f.amp) + side * 0.8, tilt: f.tilt || 0, silhouette: true, alpha: alpha * (1 - side * 0.15) }); }

// ---------- main loop ----------
let last = performance.now(), saveT = 0;
function frame(now) {
  requestAnimationFrame(frame); if (phase === "loading") return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now; pt += dt; msgT -= dt; const time = now / 1000;
  const prevSeason = when.season, prevHour = Math.floor(save.clock / 60); save.clock += dt; when = clockInfo(save.clock);
  if (Math.floor(save.clock / 60) !== prevHour) weatherTick();
  if (when.season !== prevSeason) say(["Spring has come to the lake.", "Summer. The water's warm.", "Autumn. The tree's turning.", "Winter. Your breath shows."][when.season], 5);
  saveT += dt; if (saveT > 10) { saveT = 0; persist(); }
  $("clock").textContent = `Day ${when.day} · ${when.seasonName[0].toUpperCase() + when.seasonName.slice(1)} · ${when.label}`;
  ensureWorld();
  const pressed = justPressed; justPressed = false; const hold = holding && !anyModalOpen();
  let tension = 0, lineTo = null;
  updateAmbient(dt); pond.update(dt, pondCtx(bobber ? hookPos() : null));
  taps.update(dt, { x: cam.x, w: VW }, phase === "idle" || phase === "waiting");
  if (cat.s.met && !save.tut.catIntro) { save.tut.catIntro = true; save.tut.catCasts = 5; say("A cat! Tap it to say hello. Tap the empty bank to call it back later.", 5); }
  cat.update(dt, ["fight", "landing", "reveal"].includes(phase), fight && phase === "fight" ? { resting: fight.state === "rest" && fight.tell !== "gap", timeToTell: fight.t } : null);

  switch (phase) {
    case "idle": camT.x = IDLE_CAM; camT.y = -SKY_UP; setStatus(save.tut.step === 0 ? "Welcome to Lily Pond! Hold the bottom of the screen to charge a cast." : "Hold the bottom of the screen to cast"); if (pressed) { setPhase("charging"); power = 0; } break;
    case "charging": { power = 1 - Math.abs(((pt / 1.9) % 2) - 1); const x = castX(power), d = castFrac(x); focus(x, SURF + 40 + Math.max(0, d - 1) * 120);
      setStatus(d < 0.35 ? "Near the dock · common fish" : d < 0.8 ? "Open water · deeper" : d < 1.2 ? "Far out · rarer fish" : "The deep · almost only rare fish"); if (!hold) releaseCast(); break; }
    case "casting": { const t = Math.min(1, pt / (0.5 + (bobber.x1 - bobber.x0) / 700));
      bobber.x = bobber.x0 + (bobber.x1 - bobber.x0) * t; bobber.y = bobber.y0 + (SURF - 1 - bobber.y0) * t - Math.sin(t * Math.PI) * 50;
      lineTo = bobber; focus(bobber.x, SURF + 40); setStatus("");
      if (t >= 1) { splash(bobber.x, 6); bobber.y = SURF - 1; pond.scare(bobber.x, 22); setPhase("waiting"); waitT = 0; holdT = 0; nibbler = null;
        if (save.tut.step === 0) save.tut.step = 1; if (save.tut.catCasts > 0) save.tut.catCasts--; if (save.tut.castHints > 0) save.tut.castHints--;
        if (taps.luckAt(bobber.x)) say("Lucky water…", 2); } break; }
    case "waiting": {
      lineTo = bobber; const hook = hookPos(), mods = baitMods(); waitT += dt; focus(bobber.x, Math.max(SURF + 40, hook.y - 20));
      if (!nibbler) { nibbler = pond.tryInterest(dt, hook, mods); if (!nibbler && waitT > 10 / (mods.speed || 1)) nibbler = pond.bringNewcomer(pondCtx(hook)); }
      bobber.dip = 0;
      if (nibbler && nibbler.state === "approach") { const m = mouthOf(nibbler), dd = Math.hypot(m.x - hook.x, m.y - hook.y); nibbler.appT = (nibbler.appT || 0) + dt;
        if (dd < 5 || (nibbler.appT > 4 && dd < 30)) { nibbler.state = "nibble"; nibbler.plan = nibblePlan(nibbler); nibbler.pt = 0; } }
      if (nibbler && nibbler.state === "nibble") {
        const plan = nibbler.plan; nibbler.pt += dt; const t = nibbler.pt; plan.times.forEach(t0 => { if (t > t0 && t < t0 + 0.22) bobber.dip = 2; });
        const dunk = t > plan.dunkAt && t < plan.dunkAt + plan.window;
        if (dunk) { bobber.dip = 6; if (!plan.splashed) { plan.splashed = true; ripples.push({ x: bobber.x, y: SURF, r: 0, a: 0.9, s: 12 }); if (navigator.vibrate) try { navigator.vibrate(40); } catch (_) {} } }
        setStatus(dunk ? "Now! Tap!" : t < plan.dunkAt ? "Something's nibbling…" : "It let go. It'll try again.");
        if (pressed) { if (dunk) { hookFish(nibbler); break; }
          if (t < plan.dunkAt) { nibbler.state = "flee"; nibbler.cool = 5; nibbler.tx = nibbler.x + (nibbler.x > hook.x ? 60 : -60); nibbler.ty = nibbler.y + 20; nibbler = null; say("Too soon. It startled.", 2.5); } }
        if (nibbler && t > plan.dunkAt + plan.window + 1.2) { nibbler.pt = 0; plan.splashed = false; }
      } else setStatus(save.tut.step === 1 ? "Watch the bobber. When it dips under, tap!" : nibbler ? "Something's coming over…" : "Waiting… (hold to reel in)");
      if (hold && (!nibbler || nibbler.state !== "nibble")) { holdT += dt; if (holdT > 0.6) { if (nibbler) { nibbler.state = "wander"; nibbler = null; } setPhase("reeling"); } } else holdT = 0;
      break; }
    case "reeling": bobber.x += (TIP0.x - bobber.x) * Math.min(1, dt * 4); bobber.y += (TIP0.y - bobber.y) * Math.min(1, dt * 4);
      lineTo = bobber; camT.x = IDLE_CAM; camT.y = -SKY_UP; setStatus("Reeling in…"); if (Math.abs(bobber.x - TIP0.x) < 4) { bobber = null; setPhase("idle"); } break;
    case "fight": { const f = fight; stepFight(f, dt, hold);
      f.events.forEach(e => { if (e === "dig") { splash(hooked.x, 6, "#bfe3ff"); for (let i = 0; i < 8; i++) bubbles.push({ x: hooked.x + rand(-8, 8), y: hooked.y, v: rand(10, 30), life: 2 }); pond.scare(hooked.x, 60); cat.onDig(); } });
      f.events.length = 0; updateHooked(hooked, dt, f); tension = f.tension; lineTo = mouthOf(hooked); focus(Math.max(hooked.x - 40, 300), hooked.y);
      setStatus((save.settings.hints || save.tut.step < 3 ? HINT : PLAIN)[f.state === "rest" && f.tell === "gap" ? "gap" : f.state] || "");
      if (f.state === "landed") { setPhase("landing"); splash(hooked.x, 14); } break; }
    case "landing": { const t = Math.min(1, pt / 0.6);
      hooked.x += (DOCK_END - 4 - hooked.x) * Math.min(1, dt * 8); hooked.y = SURF + 4 - Math.sin(t * Math.PI) * 26 - t * 10; hooked.tilt = -0.6; hooked.phase += dt * 10; hooked.amp = 1.5;
      lineTo = mouthOf(hooked); tension = 0.4; camT.x = IDLE_CAM; camT.y = -SKY_UP; setStatus(""); if (t >= 1) { setPhase("reveal"); openReveal(); } break; }
    case "reveal": camT.x = IDLE_CAM; camT.y = -SKY_UP; break;
  }
  if (phase === "idle" || phase === "waiting") { const base = camT.x; camT.x = Math.max(0, Math.min(WW - VW, base + panX)); panX = camT.x - base; } else panX = 0;
  camT.x = Math.max(0, Math.min(WW - VW, camT.x)); camT.y = Math.max(-SKY_UP, Math.min(WH - VH, camT.y));
  cam.x += (camT.x - cam.x) * Math.min(1, dt * (drag && drag.moved ? 12 : 2.4)); cam.y += (camT.y - cam.y) * Math.min(1, dt * 2.4);
  cx = Math.round(cam.x); cy = Math.round(cam.y);

  // ---- draw ----
  ctx.setTransform(PXR, 0, 0, PXR, 0, 0); ctx.imageSmoothingEnabled = false;
  drawSky(time);
  { const sy = Math.max(0, cy), dy = sy - cy; ctx.drawImage(world, cx, sy, VW, VH - dy, 0, dy, VW, VH - dy); }
  drawTree(ctx, cx, cy, when.seasonName);
  if (save.weather === "rain") { ctx.fillStyle = "rgba(20,30,50,0.15)"; ctx.fillRect(0, SURF - cy, VW, VH); }
  drawWeeds(time);
  pond.fish.forEach(f => { if (f === hooked) return; const [t, b] = pond.waterBand(f.x), k = (f.y - t) / Math.max(1, b - t); drawShadow(f, 0.62 - 0.3 * k); });
  if (hooked && (phase === "fight" || phase === "landing")) { drawShadow(hooked, 0.8);
    const a = fishArt(hooked).anchors;
    if (a.lure) { const p = anchorWorld(a.lure, hooked.x, hooked.y, hooked.scale, faceOf(hooked), hooked.tilt || 0), lit = fight && fight.state === "tell" && fight.tell === "lure", k = lit ? 0.6 + 0.4 * Math.sin(time * 16) : 0.35;
      ctx.globalAlpha = k; ctx.fillStyle = "#fff6b0"; ctx.fillRect(Math.round(p.x - cx) - 1, Math.round(p.y - cy) - 1, 2, 2); if (lit) { ctx.globalAlpha = k * 0.35; ctx.fillRect(Math.round(p.x - cx) - 3, Math.round(p.y - cy) - 3, 6, 6); } ctx.globalAlpha = 1; }
    if (hooked.glint > 0 && a.eye) { const p = anchorWorld(a.eye, hooked.x, hooked.y, hooked.scale, faceOf(hooked), hooked.tilt || 0); ctx.fillStyle = "#fff"; ctx.fillRect(Math.round(p.x - cx), Math.round(p.y - cy) - 1, 1, 3); } }
  ctx.fillStyle = "rgba(225,245,255,0.75)"; bubbles.forEach(b => ctx.fillRect(Math.round(b.x - cx), Math.round(b.y - cy), 1, 1));
  if (bobber && phase === "waiting") { const bx = Math.round(bobber.x - cx); ctx.fillStyle = "rgba(230,240,245,0.5)"; for (let y = SURF + 2; y < bobber.hookY; y += 2) ctx.fillRect(bx, y - cy, 1, 1);
    spr(ctx, ART.sceneImg, BAIT_TYPES[save.baitSel].icon, bx - 3, bobber.hookY - 3 - cy); }
  drawSurfaceFX(time);
  drawDockFront(ctx, cx, cy, when.seasonName);
  taps.draw(ctx, cx, cy, time);
  const A = SC.layout.angler; spr(ctx, ART.sceneImg, anglerSprite(), A[0] - cx, A[1] - cy);
  cat.draw(ctx, { x: cx, y: cy });
  const tip = rodTip(tension); drawRod(tip);
  if (lineTo) drawLine(tip, lineTo, phase === "fight" || phase === "landing" ? tension : 0.15);
  if (bobber && phase !== "fight") { const bx = Math.round(bobber.x - cx), by = Math.round(bobber.y + (bobber.dip || 0) - cy);
    ctx.fillStyle = "#2b1d14"; ctx.fillRect(bx - 3, by - 5, 7, 8); ctx.fillStyle = "#f2f2f2"; ctx.fillRect(bx - 2, by - 4, 5, 3); ctx.fillStyle = "#d63a3a"; ctx.fillRect(bx - 2, by - 1, 5, 3); ctx.fillStyle = "#222"; ctx.fillRect(bx, by - 7, 1, 2); }
  parts.forEach(p => { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), 1, 1); });
  drawDrift();
  const pk = precipKind(); if (pk) { ctx.fillStyle = pk === "snow" ? "rgba(255,255,255,0.9)" : "rgba(215,228,238,0.5)"; drops.forEach(d => ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, pk === "snow" ? 1 : 3)); }
  drawLighting(time);
  if (phase === "charging") drawCharge();
  if (phase === "idle" && save.tut.castHints > 0) {   // first few casts: show where the fishing control is
    const y0 = Math.round(VH * CAST_ZONE), a = 0.10 + 0.06 * Math.sin(time * 3), g = ctx.createLinearGradient(0, y0, 0, VH);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.25, `rgba(255,255,255,${a})`); g.addColorStop(1, `rgba(255,255,255,${a * 1.6})`);
    ctx.fillStyle = g; ctx.fillRect(0, y0, VW, VH - y0); ctx.fillStyle = `rgba(255,255,255,${0.35 + a})`; ctx.fillRect(VW / 2 - 40, y0 + 4, 80, 1); }
  if (save.settings.hints && phase === "fight") drawHintPip(fight);
  if (save.settings.debug && fight && phase === "fight") drawDebug(fight);
}
function drawCharge() {
  const x = Math.round(castX(power) - cx), y = SURF - cy;
  ctx.fillStyle = "rgba(255,255,255,0.95)"; ctx.fillRect(x - 2, y - 6, 5, 1); ctx.fillRect(x - 1, y - 5, 3, 1); ctx.fillRect(x, y - 4, 1, 1);
  const bx = 12, by = 34, bw = VW - 24, zone = d => d < 0.35 ? "#7ed957" : d < 0.8 ? "#f2c46d" : d < 1.2 ? "#f08a6a" : "#b48cf2";
  ctx.fillStyle = "#2b1d14"; ctx.fillRect(bx, by, bw, 7); ctx.fillStyle = "#3f4a55"; ctx.fillRect(bx + 1, by + 1, bw - 2, 5);
  for (let i = 0; i < bw - 2; i++) { const d = castFrac(castX(i / (bw - 2))); ctx.fillStyle = i < Math.round((bw - 2) * power) ? zone(d) : mix(zone(d), "#3f4a55", 0.75); ctx.fillRect(bx + 1 + i, by + 1, 1, 5); }
}
function drawHintPip(f) { const key = f.state === "rest" && f.tell === "gap" ? "tell" : f.state, col = { rest: "#6fcf97", tell: "#f2c94c", pull: "#eb5757", dig: "#9aa5ae", spent: "#56ccf2" }[key];
  if (!col) return; ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(VW / 2 - 5, 32, 10, 10); ctx.fillStyle = col; ctx.fillRect(VW / 2 - 3, 34, 6, 6); }
function drawDebug(f) { ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(2, 46, 150, 52); ctx.fillStyle = "#fff"; ctx.font = "7px monospace"; const sp = f.ind.sp;
  [`${sp.name} ${TIER_NAMES[sp.tier]} (${sp.score}) ${f.ind.lengthCm}cm`, `${f.state}${f.tell ? "/" + f.tell : ""} t=${f.t.toFixed(1)}`, `stam ${f.S.toFixed(0)}/${f.S0.toFixed(0)} dist ${f.D.toFixed(1)}m`,
   `tension ${f.tension.toFixed(2)} strain ${(f.strain || 0).toFixed(2)}`, `time ${f.elapsed.toFixed(1)}s digs ${f.mistakes}`, `cat trust ${cat.s.trust.toFixed(1)} stage ${cat.stage}`].forEach((s, i) => ctx.fillText(s, 5, 54 + i * 8)); }
function hookFish(f) {
  splash(bobber.x, 12); pond.remove(f); f.state = "hooked"; hooked = f; nibbler = null;
  if (navigator.vibrate) try { navigator.vibrate([20, 30, 20]); } catch (_) {}
  if (save.baitSel !== "worm") { save.bait[save.baitSel] = Math.max(0, (save.bait[save.baitSel] || 0) - 1); if (!save.bait[save.baitSel]) save.baitSel = "worm"; refreshBait(); persist(); }
  fight = startFight(f.ind, save.up, save.fam, rnd, (bobber.x - DOCK_END - 8) / PX_PER_M); bobber = null; setPhase("fight");
  if (save.tut.step === 1) { save.tut.step = 2; say("Hooked! Hold to reel while it rests. Let go when it runs!", 4); }
}

// ---------- reveal ----------
const BUYER_LINES = { golden: "Gold… I'll need to sit down.", albino: "An albino! Haven't seen one in years.", melanistic: "Jet black. Collectors go quiet over these.", variant: "Never seen colours like that on one of these.",
  glow: "It's… glowing. Name your price. Well, here's mine.", stripes: "Good clean stripes.", spots: "Nice spotting on that one.", scar: "Bit scarred up. Knocks the price down." };
function buyerLine(ind) {
  if (ind.morph !== "normal") return BUYER_LINES[ind.morph];
  const best = ind.mods.filter(m => m !== "scar").sort((a, b) => MODIFIERS[b].grade - MODIFIERS[a].grade)[0];
  if (best && MODIFIERS[best].grade >= 1.5) return BUYER_LINES[best]; if (ind.sizeF > 1.4) return "Now that's a big one."; if (best) return BUYER_LINES[best];
  if (ind.mods.includes("scar")) return BUYER_LINES.scar; if (ind.sizeF < 0.7) return "Bit of a tiddler."; if (!originKnown(ind.sp.id)) return "Not from around here, this one."; if (ind.sp.tier >= 3) return "Never seen this kind before."; return "Fair catch.";
}
let current = null;
function openReveal() {
  const h = hooked, ind = h.ind, sp = ind.sp;
  const j = save.journal[sp.id] || (save.journal[sp.id] = { n: 0, best: 0, seen: 0 }); const isNew = j.n === 0; j.n++; j.best = Math.max(j.best, ind.lengthCm);
  j.seen = (j.seen || 0) | (1 << when.season) | (1 << (4 + when.tod));
  const before = { tail: famOf("tail", sp.tail), body: famOf("body", sp.body), head: famOf("head", sp.head) };
  save.fam.tail[sp.tail]++; save.fam.body[sp.body]++; save.fam.head[sp.head]++; save.catches++;
  const factsBefore = factsKnown(sp), docksBefore = save.progress.unlocked.length;
  const progressMsgs = afterCatch(ind, save.spot), known = originKnown(sp.id), notes = [];
  if (isNew) notes.push(known ? "New species for your journal." : "A fish you can't place. It's not from these waters.");
  const factsNow = factsKnown(sp);
  if (factsNow[0] && !factsBefore[0]) notes.push(`<span class="fact">Did you know? ${sp.facts[0]}</span>`);
  if (factsNow[2] && !factsBefore[2]) notes.push(`<span class="fact">Field study: ${sp.facts[2]}</span>`);
  if (famOf("tail", sp.tail) > before.tail) notes.push(`You're getting a feel for ${TAIL_NAMES[sp.tail].toLowerCase()} tails.`);
  if (famOf("body", sp.body) > before.body) notes.push(`You understand ${BODY_NAMES[sp.body].toLowerCase()} bodies a little better.`);
  if (famOf("head", sp.head) > before.head) notes.push(`You're learning how ${HEAD_NAMES[sp.head].toLowerCase()} heads behave.`);
  progressMsgs.forEach(m => notes.push(m));
  if (save.tut.step < 3) { save.tut.step = 3; notes.unshift("Your first fish! Let it go for now. Releasing a fish teaches you how its kind fights. Somebody around here is bound to want fish soon…"); }
  refreshSpots(); persist(); current = { h, ind };
  save.progress.unlocked.slice(docksBefore).forEach(b => newDockLetter(b));
  checkPost();
  const box = $("revealArt"); box.innerHTML = ""; box.appendChild(fishThumb(ind, 256, 160, null, true));
  $("rvName").textContent = displayName(sp);
  const secs = fight ? fight.elapsed : 0;
  $("rvMeta").textContent = `${ind.lengthCm} cm · ${ind.weightKg} kg · from ${displayHome(sp)} · landed in ${secs >= 60 ? Math.floor(secs / 60) + "m " : ""}${Math.round(secs % 60)}s`;
  const traits = []; if (ind.morph !== "normal") traits.push(ind.morph === "variant" ? "unusual colouring" : ind.morph); ind.mods.forEach(m => traits.push(MODIFIERS[m].label));
  $("rvTraits").textContent = `${TAIL_NAMES[sp.tail]} tail · ${BODY_NAMES[sp.body]} body · ${HEAD_NAMES[sp.head]} head` + (traits.length ? `\nNotable: ${traits.join(", ")}` : "");
  const bonus = wantedBonus(ind), price = ind.value * bonus;
  $("rvBuyer").textContent = buyerMet() ? `Barnaby: "${bonus > 1 ? "That's one off my list! Triple pay, as promised!" : buyerLine(ind)}"` : "";
  $("rvBuyer").classList.toggle("hidden", !buyerMet()); $("sellBtn").classList.toggle("hidden", !buyerMet());
  const st = donationStatus(save.museum, ind);
  $("rvMuseum").classList.toggle("hidden", !museumOpen()); $("donateBtn").classList.toggle("hidden", !museumOpen());
  $("rvMuseum").textContent = st === "new" ? (known ? "Museum: they'd love one of these." : "Museum: they'd put it in the mystery tanks.") : st === "finer" ? "Museum: finer than the one in their tank." : "Museum: their tank already has a finer one.";
  $("donateBtn").disabled = st === "worse"; $("donateBtn").textContent = st === "worse" ? "Donate (have better)" : "Donate";
  $("rvNotes").innerHTML = notes.map(n => `<div>${n}</div>`).join("");
  $("sellBtn").textContent = `Sell for ${price}${bonus > 1 ? " ★" : ""}`; current.price = price;
  $("feedBtn").classList.toggle("hidden", !(cat.present && !["flee", "walkout", "away", "fetchout"].includes(cat.mode)));
  $("reveal").classList.remove("hidden");
}
function closeReveal(action) {
  if (!current) return; const ind = current.ind, sp = ind.sp;
  if (action === "sell") { save.coins += current.price; markWantedSold(ind); say(current.price > ind.value ? `Barnaby pays ${current.price} coins, beaming.` : "Sold.", 2.5); }
  else if (action === "feed") { cat.onFed(ind); say(cat.companion ? "The cat eats happily beside you." : "The cat takes the fish and eats it, watching you.", 4); }
  else if (action === "donate") { const fb = factsKnown(sp), r = donate(save.museum, ind);
    if (r.ok) { say(`Curator: ${curatorNote(ind)}`, 6); const fa = factsKnown(sp);
      if (fa[1] && !fb[1]) say(`Curator: "${sp.facts[1]}"`, 7);
      if (fa[2] && !fb[2]) say(`Curator: "${sp.facts[2]}"`, 7);
      checkLore().forEach(l => say(`The curator writes about ${BIOMES[l.b].spot}: ${l.text}`, 8));
      r.unlocked.forEach(m => giftLetter(m)); } }
  else { save.fam.tail[sp.tail]++; save.fam.body[sp.body]++; save.fam.head[sp.head]++;
    const f = current.h; f.state = "flee"; f.cool = 8; f.x = DOCK_END + 20; f.y = SURF + 12; f.tx = f.x + 100; f.ty = f.y + 30; f.home = 300; pond.fish.push(f); say("It swims off slowly. You watched how it moved.", 3); }
  if (save.tut.step === 3) { save.tut.step = 4; say("Tackle has upgrades. A better rod casts farther, into deeper water with rarer fish.", 6); }
  if (!save.tut.rodTip && save.up.rod < MAX_LEVEL && save.coins >= upgradeCost("rod", save.up.rod + 1)) { save.tut.rodTip = true; say("You can afford a better rod! Open Tackle.", 5); }
  persist(); refreshCoins(); $("reveal").classList.add("hidden"); current = null; hooked = null; fight = null; setPhase("idle");
}
$("sellBtn").onclick = () => closeReveal("sell"); $("releaseBtn").onclick = () => closeReveal("release");
$("feedBtn").onclick = () => closeReveal("feed"); $("donateBtn").onclick = () => closeReveal("donate");

// ---------- tackle & bait ----------
function refreshCoins() { $("coins").textContent = save.coins.toLocaleString(); }
function renderTackle() {
  $("tackleList").innerHTML = "";
  UPGRADES.forEach(u => { const lvl = save.up[u.key], max = lvl >= MAX_LEVEL, cost = max ? 0 : upgradeCost(u.key, lvl + 1), row = document.createElement("div"); row.className = "upg";
    row.innerHTML = `<div><div>${u.name} <span class="pips">${"■".repeat(lvl)}${"□".repeat(MAX_LEVEL - lvl)}</span></div><div class="desc">${u.desc}</div></div>`;
    const b = document.createElement("button"); b.textContent = max ? "Maxed" : `${cost}`; b.disabled = max || save.coins < cost;
    b.onclick = () => { if (save.coins >= cost && !max) { save.coins -= cost; save.up[u.key]++; persist(); refreshCoins(); renderTackle(); } }; row.appendChild(b); $("tackleList").appendChild(row); });
  const bl = document.createElement("div"); bl.innerHTML = "<h3>Bait</h3>";
  Object.entries(BAIT_TYPES).forEach(([k, b]) => { const n = k === "worm" ? "∞" : (save.bait[k] || 0), d = document.createElement("div"); d.className = "upg"; d.innerHTML = `<div><div>${b.name} <span class="muted">× ${n}</span></div><div class="desc">${b.desc}</div></div>`; bl.appendChild(d); });
  const note = document.createElement("p"); note.className = "muted"; note.textContent = "Special bait can't be bought."; bl.appendChild(note); $("tackleList").appendChild(bl);
}
$("tackleBtn").onclick = () => { renderTackle(); $("tackle").classList.remove("hidden"); };
function refreshBait() { const sel = $("baitSelect"); sel.innerHTML = "";
  Object.entries(BAIT_TYPES).forEach(([k, b]) => { const n = k === "worm" ? null : (save.bait[k] || 0); if (n === 0 && save.baitSel !== k) return; const o = document.createElement("option"); o.value = k; o.textContent = n == null ? b.name : `${b.name} × ${n}`; sel.appendChild(o); });
  sel.value = save.baitSel; }
$("baitSelect").onchange = e => { save.baitSel = e.target.value; persist(); };

// ---------- journal ----------
function speciesThumb(sp) { return fishThumb({ sp, mods: [], morph: "normal", seed: 1 }, 64, 40); }
function cloneCanvas(src) { const c = document.createElement("canvas"); c.width = src.width; c.height = src.height; const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0); c.className = "px"; return c; }
let jTab = null, jSel = null;
function renderJournal() {
  const ids = Object.keys(save.journal).map(Number), mysteries = ids.filter(id => !originKnown(id));
  $("jCount").textContent = `${ids.length} species`;
  const tabsEl = $("jTabs"); tabsEl.innerHTML = "";
  const tabs = save.progress.unlocked.map(b => [b, BIOMES[b].spot]).concat(mysteries.length ? [["mystery", `Mysteries (${mysteries.length})`]] : []).concat([["notes", "Field notes"]]);
  if (jTab == null || !tabs.some(t => t[0] === jTab)) jTab = save.spot;
  tabs.forEach(([k, label]) => { const t = document.createElement("button"); t.textContent = label; if (k === jTab) t.className = "on"; t.onclick = () => { jTab = k; jSel = null; renderJournal(); }; tabsEl.appendChild(t); });
  const grid = $("jGrid"), d = $("jDetail"); grid.innerHTML = ""; d.innerHTML = "";
  if (jTab === "notes") { grid.style.display = "block"; grid.innerHTML = fieldNotesHTML(); return; }
  grid.style.display = "grid";
  const list = jTab === "mystery" ? mysteries.map(id => SPECIES[id]) : SPECIES.filter(s => s.biome === jTab);
  list.forEach(sp => { const c = document.createElement("div"), e = save.journal[sp.id] && (jTab === "mystery" || originKnown(sp.id)); c.className = "cell" + (e ? " found" : "") + (jSel === sp.id ? " sel" : "");
    if (e) { c.appendChild(cloneCanvas(speciesThumb(sp))); c.onclick = () => { jSel = sp.id; renderJournal(); }; } else c.textContent = "?"; grid.appendChild(c); });
  if (jSel == null) { d.innerHTML = jTab === "mystery" ? "<p class='muted'>Fish you've caught but can't place. Fish more docks and you'll start recognising them.</p>"
    : `<h4>${BIOMES[jTab].spot}</h4>${loreHtml(jTab)}<p class='muted'>Tap a fish you've caught to read about it.</p>`; return; }
  const sp = SPECIES[jSel], e = save.journal[sp.id], n = (k, i) => famOf(k, i) >= 1, seasons = SEASON_NAMES.filter((_, i) => e.seen & (1 << i)), tods = TIMES.filter((_, i) => e.seen & (1 << (4 + i)));
  const row = document.createElement("div"); row.className = "row"; row.appendChild(cloneCanvas(speciesThumb(sp)));
  const info = document.createElement("div");
  info.innerHTML = `<h4>${displayName(sp)}</h4><div class="muted">${TAIL_NAMES[sp.tail]} tail · ${BODY_NAMES[sp.body]} body · ${HEAD_NAMES[sp.head]} head · home: ${displayHome(sp)}</div>
    <div class="muted">Caught ${e.n}× · biggest ${e.best} cm${seasons.length ? ` · seen in ${seasons.join(", ")}, at ${tods.join(", ")}` : ""}</div>
    ${originKnown(sp.id) ? factsHtml(sp) : ""}
    ${n("tail", sp.tail) ? `<div class="note">${PART_NOTES.tail[sp.tail]}</div>` : ""}${n("body", sp.body) ? `<div class="note">${PART_NOTES.body[sp.body]}</div>` : ""}${n("head", sp.head) ? `<div class="note">${PART_NOTES.head[sp.head]}</div>` : ""}`;
  row.appendChild(info); d.appendChild(row);
}
function fieldNotesHTML() {
  const sec = (title, kind, names) => { const rows = names.map((nm, i) => famOf(kind, i) >= 1 ? `<div class="note"><b>${nm}:</b> ${PART_NOTES[kind][i]}</div>` : "").join(""); return `<h3>${title}</h3>${rows || "<p class='muted'>Nothing yet.</p>"}`; };
  const nx = nextDock(), docks = `<h3>Docks</h3><div class="note">${nx ? `Find ${nx.need - speciesFound()} more species to open a new dock.` : "Every dock is open."} Fish from docks you haven't worked are mysteries until you've caught ${IDENTIFY_AT} fish at their home dock.</div>`;
  let catNote = ""; if (cat && cat.s.met) catNote = `<h3>The cat</h3><div class="note">${["Watches from the grass. Bolts at the slightest splash.", "Sits by the tree now. Doesn't like it when fish thrash.", "Comes onto the dock. Might let you scratch its ears.", "Stays by your side. Its ears twitch just before a fish pulls. Brings you bait."][cat.stage]}</div>`;
  const lore = save.progress.unlocked.map(b => `<h3>${BIOMES[b].spot}</h3>${loreHtml(b)}`).join("");
  return `<h3>Casting</h3><div class="note">The farther you cast, the deeper the water and the rarer the fish. Common fish stay close to the dock. Any fish can turn up anywhere, but most stick to their home waters.</div>` + docks + lore + sec("Tails", "tail", TAIL_NAMES) + sec("Bodies", "body", BODY_NAMES) + sec("Heads", "head", HEAD_NAMES) + catNote;
}
$("journalBtn").onclick = () => { jTab = save.spot; jSel = null; $("journal").classList.remove("hidden"); renderJournal(); };
$("museumBtn").onclick = () => { if (!museumOpen()) { say(save.catches >= 2 ? "The museum's shutters are still down. A sign says: 'Opening soon!'" : "The museum's shutters are down.", 3); return; } openMuseumPlace(); }; $("mvBack").onclick = () => closeMuseumPlace();
$("tvBack").onclick = () => { $("tankView").classList.add("hidden"); MV.big = null; };

// ---------- docks, weather, settings ----------
function refreshSpots() {
  const sel = $("spotSelect"); sel.innerHTML = "";
  DOCK_ORDER.forEach((b, i) => { const o = document.createElement("option"), open = save.progress.unlocked.includes(b); o.value = b;
    o.textContent = open ? BIOMES[b].spot : `Locked · find ${UNLOCK_AT[i]} species`; o.disabled = !open; sel.appendChild(o); });
  sel.value = save.spot;
}
$("spotSelect").onchange = e => { save.spot = parseInt(e.target.value, 10); persist(); if (!["fight", "landing", "reveal"].includes(phase)) { bobber = null; nibbler = null; setPhase("idle"); } pond.populate(pondCtx()); say(`You walk over to ${BIOMES[save.spot].spot}.`, 3); };
// Rain (snow in winter) comes and goes on its own: each in-game hour of clear weather there's a small chance of a shower lasting 1-4 hours.
const RAIN_CHANCE = 0.06;
function setWeather(w, hours) { save.weather = w; save.rainUntil = w === "rain" ? save.clock + 60 * hours : 0; persist(); refreshWeather(); }
function weatherTick() {
  if (save.weather === "rain") { if (save.clock >= save.rainUntil) { setWeather("clear"); say(when.season === 3 ? "The snow stops." : "The rain eases off.", 2.5); } }
  else if (rnd() < RAIN_CHANCE) { setWeather("rain", 1 + rnd() * 3); say(when.season === 3 ? "It's starting to snow." : "It's starting to rain. Rarer fish come up in the rain.", 3); }
}
function refreshWeather() { $("devRain").textContent = save.weather === "rain" ? "Stop rain" : "Start rain"; }
$("devRain").onclick = () => { if (save.weather === "rain") setWeather("clear"); else setWeather("rain", 2); };
$("moreBtn").onclick = () => { $("optHints").checked = save.settings.hints; $("optDebug").checked = save.settings.debug; $("optTier").value = String(save.settings.tier);
  $("optFisher").value = save.settings.fisher || "m"; $("optDev").checked = save.settings.dev; $("devSection").classList.toggle("hidden", !save.settings.dev); refreshBait(); refreshSpots(); $("more").classList.remove("hidden"); };
$("optFisher").onchange = e => { save.settings.fisher = e.target.value; persist(); };
function drawPortrait(id, name) { const c = $(id), r = SC.sprites[name]; c.width = r[2] * 2; c.height = r[3] * 2; const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(ART.img.characters, r[0], r[1], r[2], r[3], 0, 0, r[2] * 2, r[3] * 2); }
function askFisher() { drawPortrait("pickMc", "angler"); drawPortrait("pickFc", "angler_f"); $("pickFisher").classList.remove("hidden"); }
["m", "f"].forEach(k => $(k === "m" ? "pickM" : "pickF").onclick = () => { save.settings.fisher = k; persist(); $("pickFisher").classList.add("hidden"); });
$("optDev").onchange = e => { save.settings.dev = e.target.checked; if (!e.target.checked) { save.settings.debug = false; save.settings.tier = -1; } $("devSection").classList.toggle("hidden", !e.target.checked); persist(); };
$("replayTut").onclick = () => { save.tut = Object.assign(freshSave().tut, { catIntro: false, castHints: 5 }); persist(); $("more").classList.add("hidden"); if (phase === "idle") lastStatus = null; say("Tutorial restarted.", 2); };
$("optHints").onchange = e => { save.settings.hints = e.target.checked; persist(); };
$("optDebug").onchange = e => { save.settings.debug = e.target.checked; persist(); };
$("optTier").onchange = e => { save.settings.tier = parseInt(e.target.value, 10); persist(); pond.populate(pondCtx()); };
$("devCoins").onclick = () => { save.coins += 500; persist(); refreshCoins(); };
$("devMax").onclick = () => { UPGRADES.forEach(u => save.up[u.key] = MAX_LEVEL); persist(); };
$("devCat").onclick = () => { cat.adjust(25); persist(); };
$("devBait").onclick = () => { save.bait.grub += 3; save.bait.minnow += 3; save.bait.beetle += 3; persist(); refreshBait(); };
$("devTime").onclick = () => { save.clock += 180; when = clockInfo(save.clock); persist(); };
$("devSeason").onclick = () => { save.clock += SEASON_DAYS * DAY_MIN; persist(); };
$("devDocks").onclick = () => { save.progress.unlocked = DOCK_ORDER.slice(); persist(); refreshSpots(); say("Every dock is open.", 3); };
$("devDonate").onclick = () => { for (let i = 0; i < 10; i++) { const sp = pickSpecies(spawnWeights(save.spot, "clear", -1, 0.6), rnd), ind = makeIndividual(sp, rnd);
  const j = save.journal[sp.id] || (save.journal[sp.id] = { n: 1, best: ind.lengthCm, seen: 0 }); if (sp.biome === save.spot) j.home = true; donate(save.museum, ind); } persist(); say("Ten specimens arrived at the museum.", 3); };
let resetArmed = false;
$("devReset").onclick = () => { if (!resetArmed) { resetArmed = true; $("devReset").textContent = "Tap again to reset"; setTimeout(() => { resetArmed = false; $("devReset").textContent = "Reset save"; }, 3000); return; } save = freshSave(); persist(); location.reload(); };
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => $(b.dataset.close).classList.add("hidden"));
document.querySelectorAll(".sheet").forEach(m => m.addEventListener("pointerdown", e => { if (e.target === m && m.id !== "reveal") m.classList.add("hidden"); }));

// ---------- boot ----------
loadArt().then(() => {
  WW = SC.world[0]; WH = SC.world[1]; SURF = SC.surface; DOCK_END = SC.deck[1] + 4; PX_PER_M = (CAST_REF - DOCK_END - 8) / 58;
  HAND = { x: SC.layout.angler[0] + 47, y: SC.layout.angler[1] + 47 }; TIP0 = { x: HAND.x + 88, y: HAND.y - 118 };
  pond = new Pond(rnd); pond.populate(pondCtx()); taps = new Tappables(rnd, say);
  cat = new Cat(save, rnd, say); cat.offline(Date.now()); persist();
  initAmbient(); refreshCoins(); refreshWeather(); refreshBait(); refreshSpots(); initLetters(); setPhase("idle");
  if (!save.settings.fisher) askFisher();
}).catch(err => { $("status").textContent = "Couldn't load the art: " + err; });
requestAnimationFrame(frame);
