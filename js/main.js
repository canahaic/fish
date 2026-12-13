// ============================================================
// main.js — scene, input, cast/bite, fight presentation, UI, saves
// ============================================================
const W = 320, H = 180, SURF = 66, DOCK_END = 82, PX_PER_M = 4;
const cv = document.getElementById("view"), ctx = cv.getContext("2d");
ctx.imageSmoothingEnabled = false;
const $ = id => document.getElementById(id);
const rnd = mulberry32((Date.now() & 0x7fffffff) ^ 0x5f3759df);
const rand = (a, b) => a + (b - a) * rnd();

// ---------- save ----------
const SAVE_KEY = "quietwaters_proto_v1";
function freshSave() {
  return { coins: 0, up: { rod: 1, drag: 1, line: 1, hooks: 1, net: 1 }, fam: { tail: Array(10).fill(0), body: Array(10).fill(0), head: Array(10).fill(0) },
    journal: {}, settings: { hints: true, debug: false, tier: -1 }, spot: 2, weather: "clear", catches: 0 };
}
let save = freshSave();
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.up) save = Object.assign(freshSave(), s); } catch (e) {}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

// ---------- input ----------
let holding = false, pressedAt = 0, justPressed = false;
function press() { if (!holding) { holding = true; justPressed = true; pressedAt = performance.now(); } }
function unpress() { holding = false; }
const stage = $("stage");
stage.addEventListener("pointerdown", e => { e.preventDefault(); try { stage.setPointerCapture(e.pointerId); } catch (_) {} press(); });
stage.addEventListener("pointerup", unpress); stage.addEventListener("pointercancel", unpress);
stage.addEventListener("contextmenu", e => e.preventDefault());
window.addEventListener("keydown", e => { if (e.code === "Space") { e.preventDefault(); if (!anyModalOpen()) press(); } });
window.addEventListener("keyup", e => { if (e.code === "Space") unpress(); });
window.addEventListener("blur", unpress);
function anyModalOpen() { return [...document.querySelectorAll(".modal")].some(m => !m.classList.contains("hidden")); }

// ---------- game state ----------
let phase = "idle";        // idle | casting | waiting | approach | nibble | fight | landing | reveal
let pt = 0;                 // time in phase
let bobber = null, hooked = null, fight = null, catchFx = null;
let lastStatus = "";
function setStatus(t) { if (t !== lastStatus) { $("status").textContent = t; lastStatus = t; } }
function setPhase(p) { phase = p; pt = 0; }

// ambient
const birds = [], clouds = [], drops = [], ripples = [], bubbles = [], parts = [], bgFish = [];
for (let i = 0; i < 4; i++) clouds.push({ x: rand(0, W), y: rand(6, 30), w: rand(18, 40), v: rand(0.8, 2) });
for (let i = 0; i < 5; i++) bgFish.push({ x: rand(90, 320), y: rand(95, 160), v: rand(3, 8) * (rnd() < 0.5 ? -1 : 1), s: rand(0.5, 1) });

// ---------- background (cached per spot/weather) ----------
let bg = null, bgKey = "";
function mix(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
function buildBackground() {
  const key = save.spot + save.weather; if (key === bgKey) return; bgKey = key;
  bg = document.createElement("canvas"); bg.width = W; bg.height = H; const b = bg.getContext("2d");
  const pal = BIOMES[save.spot].pal, rain = save.weather === "rain";
  // sky
  const skyTop = rain ? "#5b6b78" : "#7fb6e0", skyBot = rain ? "#9aa8b2" : "#d8ecf3";
  for (let y = 0; y < SURF; y++) { b.fillStyle = mix(skyTop, skyBot, y / SURF); b.fillRect(0, y, W, 1); }
  // far hills + treeline
  const hr = mulberry32(save.spot * 99 + 1);
  b.fillStyle = rain ? "#6d7f86" : "#8fb3a8"; for (let x = 0; x < W; x++) { const h = 10 + Math.sin(x * 0.03 + save.spot) * 4 + Math.sin(x * 0.11) * 2; b.fillRect(x, SURF - h - 6, 1, h + 6); }
  b.fillStyle = rain ? "#3e5450" : "#3f6b4f"; for (let x = 0; x < W; x += 3) { const h = 3 + Math.floor(hr() * 6); b.fillRect(x, SURF - h, 3, h); }
  // water body
  const top = mix(pal[4], "#3d7fb0", 0.55), mid = mix(pal[3], "#245a8a", 0.5), deep = mix(pal[1], "#0b2338", 0.45);
  for (let y = SURF; y < H; y++) { const t = (y - SURF) / (H - SURF); b.fillStyle = t < 0.5 ? mix(top, mid, t * 2) : mix(mid, deep, (t - 0.5) * 2); b.fillRect(0, y, W, 1); }
  // light shafts
  b.globalAlpha = rain ? 0.03 : 0.07; b.fillStyle = "#ffffff";
  for (let k = 0; k < 5; k++) { const x0 = 110 + k * 45; for (let y = SURF; y < H; y++) b.fillRect(x0 + (y - SURF) * 0.35, y, 8, 1); }
  b.globalAlpha = 1;
  // lake bed
  const bed = mix(pal[2], "#4a3a28", 0.55), bedDark = mix(pal[1], "#2a2018", 0.5);
  for (let x = 0; x < W; x++) { const h = 14 + Math.sin(x * 0.05) * 3 + Math.sin(x * 0.17 + 2) * 1.5; b.fillStyle = bed; b.fillRect(x, H - h, 1, h); b.fillStyle = bedDark; b.fillRect(x, H - h + 4, 1, h); }
  for (let i = 0; i < 14; i++) { const x = hr() * W, y = H - 10 + hr() * 6, r = 2 + hr() * 4; b.fillStyle = mix(pal[2], "#6b6b6b", 0.5); b.beginPath(); b.ellipse(x, y, r * 1.5, r, 0, 0, 7); b.fill(); }
  // shore + earth bank on the left
  b.fillStyle = "#5c4127"; b.beginPath(); b.moveTo(0, 56); b.lineTo(30, 56); b.lineTo(34, 70); b.lineTo(46, 130); b.lineTo(70, H); b.lineTo(0, H); b.fill();
  b.fillStyle = "#3e2c1a"; for (let i = 0; i < 40; i++) b.fillRect(hr() * 40, 60 + hr() * 110, 2, 1);
  b.fillStyle = rain ? "#4f7a3a" : "#5f9e45"; b.fillRect(0, 53, 32, 4); for (let x = 0; x < 32; x += 2) b.fillRect(x, 51 + (x * 7 % 3), 1, 3);
  // reeds
  b.fillStyle = "#4b6b2e"; for (let x = 24; x < 36; x += 3) b.fillRect(x, 44 + (x % 5), 1, 22);
  b.fillStyle = "#6b4226"; for (let x = 24; x < 36; x += 6) b.fillRect(x, 43 + (x % 5), 2, 4);
  // dock posts
  b.fillStyle = "#3b2716"; [36, 58, 78].forEach(x => b.fillRect(x, 60, 3, 62));
  b.fillStyle = "rgba(0,0,0,0.18)"; [36, 58, 78].forEach(x => b.fillRect(x, SURF, 3, 56));
  // dock planks
  b.fillStyle = "#7a5430"; b.fillRect(22, 57, DOCK_END - 20, 4); b.fillStyle = "#5e3f22"; b.fillRect(22, 60, DOCK_END - 20, 1);
  b.fillStyle = "#8f6538"; for (let x = 22; x < DOCK_END + 2; x += 7) b.fillRect(x, 57, 6, 1);
  // tackle box + bucket
  b.fillStyle = "#b8403a"; b.fillRect(28, 51, 9, 6); b.fillStyle = "#8a2e2a"; b.fillRect(28, 51, 9, 1); b.fillStyle = "#d9d9d9"; b.fillRect(31, 50, 3, 1);
  b.fillStyle = "#6f7f8a"; b.fillRect(70, 51, 6, 6); b.fillStyle = "#8b9aa5"; b.fillRect(70, 51, 6, 1);
}

// ---------- pixel helpers ----------
function pline(x0, y0, x1, y1, col, w = 1) {
  ctx.fillStyle = col; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), w, w);
}
function pquad(x0, y0, cx, cy, x1, y1, col, segs = 24, wFn) {
  let px = x0, py = y0;
  for (let i = 1; i <= segs; i++) { const t = i / segs, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    pline(px, py, x, y, col, wFn ? wFn(t) : 1); px = x; py = y; }
}

// ---------- the angler ----------
const HAND = { x: 62, y: 49 }, TIP0 = { x: 108, y: 22 };
function drawAngler(tension, reeling) {
  const c = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
  c(52, 49, 6, 8, "#c0504d"); c(51, 50, 1, 6, "#9e3f3c");            // shirt / back
  c(56, 55, 9, 2, "#3b4a6b"); c(63, 57, 2, 7, "#3b4a6b"); c(63, 64, 3, 1, "#222"); // legs over the edge
  c(53, 43, 5, 5, "#e0a77a"); c(56, 45, 1, 1, "#3a2a20");             // head
  c(50, 42, 10, 1, "#c9a25b"); c(52, 39, 6, 3, "#d9b46a"); c(52, 41, 6, 1, "#a8813f"); // straw hat
  const bob = reeling ? Math.round(Math.sin(performance.now() / 70)) : 0;
  c(57, 50, 5, 2, "#e0a77a"); c(60 + bob, 48, 2, 2, "#e0a77a");     // arms
}
function rodTip(tension, target) {
  const dx = target ? Math.sign(target.x - TIP0.x) : 1;
  return { x: TIP0.x + dx * tension * 6 - tension * 4, y: TIP0.y + tension * 16 };
}
function drawRod(tip) {
  pquad(HAND.x, HAND.y, (HAND.x + tip.x) / 2 - 2, (HAND.y + tip.y) / 2 - 6 + (tip.y - TIP0.y) * 0.2, tip.x, tip.y, "#6b3f1f", 18, t => (t < 0.35 ? 2 : 1));
  ctx.fillStyle = "#c9a36b"; ctx.fillRect(HAND.x - 2, HAND.y, 3, 2);
  ctx.fillStyle = "#d8d8d8"; ctx.fillRect(HAND.x + 1, HAND.y - 2, 2, 2);  // reel
}
function drawLine(tip, to, tension) {
  const sag = (1 - Math.min(1, tension)) * 18;
  const col = tension > 0.75 ? mix("#eef3f6", "#ff9e80", Math.min(1, (tension - 0.75) * 4)) : "#dfe8ee";
  const mx = (tip.x + to.x) / 2, my = (tip.y + to.y) / 2 + sag;
  const shake = tension > 0.85 ? (rnd() - 0.5) * 1.5 : 0;
  pquad(tip.x, tip.y, mx + shake, my + shake, to.x, to.y, col, 30);
}

// ---------- ambient update/draw ----------
function updateAmbient(dt) {
  clouds.forEach(c => { c.x += c.v * dt; if (c.x > W + 40) { c.x = -c.w - 10; c.y = rand(6, 30); } });
  if (birds.length < 3 && rnd() < dt * 0.12) { const dir = rnd() < 0.5 ? 1 : -1; birds.push({ x: dir > 0 ? -6 : W + 6, y: rand(8, 34), v: dir * rand(10, 18), p: rand(0, 6) }); }
  for (let i = birds.length - 1; i >= 0; i--) { const b = birds[i]; b.x += b.v * dt; b.p += dt * 9; b.y += Math.sin(b.p * 0.3) * dt * 2; if (b.x < -10 || b.x > W + 10) birds.splice(i, 1); }
  bgFish.forEach(f => { f.x += f.v * dt; if (f.x < 86) f.v = Math.abs(f.v); if (f.x > W + 10) { f.v = -Math.abs(f.v); } });
  if (save.weather === "rain") {
    while (drops.length < 90) drops.push({ x: rand(0, W + 30), y: rand(-H, 0), v: rand(140, 190) });
    drops.forEach(d => { d.y += d.v * dt; d.x -= d.v * dt * 0.15; if (d.y > SURF && d.x > 30) { if (rnd() < 0.25) ripples.push({ x: d.x, y: SURF, r: 0, a: 0.6, s: 8 }); d.y = rand(-40, 0); d.x = rand(0, W + 30); } else if (d.y > SURF) { d.y = rand(-40, 0); d.x = rand(0, W + 30); } });
  } else drops.length = 0;
  for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.r += (r.s || 10) * dt; r.a -= dt * 0.9; if (r.a <= 0) ripples.splice(i, 1); }
  for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.y -= b.v * dt; b.x += Math.sin(b.y * 0.3) * dt * 3; b.life -= dt; if (b.y <= SURF + 1 || b.life <= 0) bubbles.splice(i, 1); }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; p.life -= dt; if (p.life <= 0 || (p.y > SURF && p.vy > 0)) parts.splice(i, 1); }
}
function splash(x, n = 10, col = "#dff3ff") { for (let i = 0; i < n; i++) parts.push({ x, y: SURF, vx: rand(-25, 25), vy: rand(-70, -30), life: 0.8, col }); ripples.push({ x, y: SURF, r: 0, a: 0.9, s: 14 }); }
function drawAmbientBack(time) {
  ctx.fillStyle = save.weather === "rain" ? "#c3ccd3" : "#f4f8fb";
  clouds.forEach(c => { ctx.fillRect(Math.round(c.x), Math.round(c.y), Math.round(c.w), 3); ctx.fillRect(Math.round(c.x + c.w * 0.2), Math.round(c.y - 2), Math.round(c.w * 0.5), 2); });
  if (save.weather !== "rain") { ctx.fillStyle = "#fff3b0"; ctx.fillRect(282, 10, 8, 8); ctx.fillRect(281, 11, 10, 6); ctx.fillRect(283, 9, 6, 10); }
  ctx.fillStyle = "#2d3640";
  birds.forEach(b => { const up = Math.sin(b.p) > 0 ? -1 : 0, x = Math.round(b.x), y = Math.round(b.y);
    ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y + up, 1, 1); ctx.fillRect(x + 1, y + up, 1, 1); ctx.fillRect(x - 2, y + up * 2, 1, 1); ctx.fillRect(x + 2, y + up * 2, 1, 1); });
  // distant ambient fish
  ctx.fillStyle = "rgba(10,25,40,0.25)";
  bgFish.forEach(f => { const x = Math.round(f.x), y = Math.round(f.y + Math.sin(time + f.x * 0.05) * 2), l = Math.round(7 * f.s);
    ctx.fillRect(x - l, y, l * 2, 2); ctx.fillRect(x + (f.v > 0 ? -l - 2 : l), y - 1, 2, 4); });
  // swaying weeds
  const pal = BIOMES[save.spot].pal;
  for (let k = 0; k < 16; k++) { const x0 = 95 + k * 14 + (k * 37 % 9), h = 10 + (k * 13 % 14);
    ctx.fillStyle = mix(pal[3], "#2f5d3a", 0.5);
    for (let i = 0; i < h; i++) ctx.fillRect(Math.round(x0 + Math.sin(time * 1.2 + k + i * 0.25) * (i / h) * 3), H - 12 - i, 1, 1); }
}
function drawSurface(time) {
  ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(34, SURF, W - 34, 1);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  for (let k = 0; k < 18; k++) { const x = ((k * 53 + time * 8) % (W - 40)) + 40; ctx.fillRect(Math.round(x), SURF + 2 + (k % 3) * 3, 4 + (k % 3), 1); }
  ripples.forEach(r => { ctx.strokeStyle = `rgba(230,245,255,${Math.max(0, r.a)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(r.x, r.y + 0.5, r.r * 1.6 + 1, r.r * 0.35 + 0.5, 0, 0, 7); ctx.stroke(); });
}
function drawFront() {
  ctx.fillStyle = "rgba(220,240,255,0.7)"; bubbles.forEach(b => ctx.fillRect(Math.round(b.x), Math.round(b.y), 1, 1));
  parts.forEach(p => { ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); });
  if (save.weather === "rain") { ctx.fillStyle = "rgba(210,225,235,0.5)"; drops.forEach(d => { ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 3); }); }
}

// ---------- casting & bite ----------
function startCast() {
  setPhase("casting");
  bobber = { x0: TIP0.x, y0: TIP0.y, x1: rand(170, 230), y: TIP0.y, x: TIP0.x, dip: 0 };
  setStatus("…");
}
function rollFish() {
  const weights = spawnWeights(save.spot, save.weather, save.settings.tier);
  const sp = pickSpecies(weights, rnd);
  const ind = makeIndividual(sp, rnd);
  const art = composeFish(ind);
  const scale = 0.5 + 0.3 * ind.sizeF;
  return { ind, art, scale, x: W + 40, y: 150, tx: 0, ty: 0, facing: -1, phase: 0, tilt: 0 };
}
function nibblePlan(h) {
  const n = 1 + (h.ind.sp.head % 3), gap = 0.45 + TAIL_B[h.ind.sp.tail].tell * 0.35, times = [];
  let t = 0.6; for (let i = 0; i < n; i++) { times.push(t); t += gap + rand(0, 0.25); }
  return { times, dunkAt: t + 0.2, window: 1.15 };
}

// ---------- fight presentation ----------
function famOf(kind, idx) { return famLevel(save.fam[kind][idx]); }
function fishWorldTarget(f) {
  const x = DOCK_END + 8 + f.D * PX_PER_M;
  let y = 108;
  if (f.state === "dig") y = 150; else if (f.state === "spent") y = SURF + 8; else if (f.state === "pull") y = 116;
  return { x: Math.min(W - 18, x), y };
}
const STATE_TEXT_HINT = {
  rest: "It's resting. Hold to reel.", tell: "Something's about to happen…", pull: "It's running! Let go.",
  dig: "It dug in. Give it a moment.", spent: "It's spent. Reel it in!", gap: "Wait, it's not done…" };
const STATE_TEXT_PLAIN = { rest: "…", tell: "…", pull: "…", dig: "It dug in.", spent: "It's tiring. Bring it in.", gap: "…" };

function updateHooked(h, dt, f) {
  const time = performance.now() / 1000;
  const tgt = fishWorldTarget(f);
  let wob = 0;
  if (f.tail.style === "circle" && f.state === "pull") wob = Math.sin(time * 5) * 14;
  const yJ = f.state === "rest" || f.state === "tell" ? Math.sin(time * 0.9) * 5 : 0;
  h.x += (tgt.x - h.x) * Math.min(1, dt * (f.state === "pull" ? 6 : 3));
  h.y += (tgt.y + yJ + wob - h.y) * Math.min(1, dt * 2.5);
  const tailLvl = famOf("tail", h.ind.sp.tail), headLvl = famOf("head", h.ind.sp.head);
  let speed = 4, amp = 0.6, facing = -1, tilt = 0;
  if (f.state === "tell") {
    if (f.tell === "tail" || f.tell === "flare") { speed = 15; amp = 1.6 + 0.3 * tailLvl; }
    else if (f.tell === "lunge") { tilt = 0.28; speed = 6; amp = 0.8; }
    else if (f.tell === "lure") { speed = 3; amp = 0.4; }
    // familiarity makes tells easier to see
    if ((f.tell === "tail" || f.tell === "flare") && tailLvl >= 2 && rnd() < dt * (4 + tailLvl * 2)) bubbles.push({ x: h.x + 22 * h.scale, y: h.y, v: rand(10, 20), life: 2 });
    if (f.tell === "lunge" && headLvl >= 2 && f.t > f.tellDur - 0.12) h.glint = 0.12;
    if (tailLvl >= 4 && f.t > f.tellDur - dt * 1.5) ripples.push({ x: h.x, y: SURF, r: 0, a: 0.5, s: 10 });
  } else if (f.state === "pull") { facing = 1; speed = 13; amp = 1.9; }
  else if (f.state === "dig") { facing = 1; speed = 9; amp = 1.3; tilt = -0.35; }
  else if (f.state === "spent") { speed = 1.5; amp = 0.25; tilt = -0.5; }
  if (f.state === "rest" && f.tell === "gap") { speed = 6; amp = 0.9; }
  h.facing = facing; h.tilt += (tilt - h.tilt) * Math.min(1, dt * 8); h.phase += dt * speed; h.amp = amp;
  if (f.state === "pull" && rnd() < dt * 6) bubbles.push({ x: h.x - 20 * h.scale, y: h.y, v: rand(12, 24), life: 2 });
  if (h.glint) h.glint -= dt;
}
function drawHooked(h, f) {
  drawFish(ctx, h.art, h.x, h.y, { scale: h.scale, facing: h.facing, phase: h.phase, amp: h.amp, tilt: h.tilt });
  // lantern lure brightens during a fake rest
  const lure = h.art.anchors && h.art.anchors.lure;
  if (lure && f) {
    const lx = h.x + (lure.x - 32) * h.scale * h.facing, ly = h.y + (lure.y - 20) * h.scale;
    const lit = f.state === "tell" && f.tell === "lure";
    const k = lit ? 0.6 + 0.4 * Math.sin(performance.now() / 60) : 0.25;
    ctx.globalAlpha = k * (lit ? 1 : 0.6); ctx.fillStyle = "#fff6b0";
    ctx.fillRect(Math.round(lx) - 1, Math.round(ly) - 1, 3, 3); if (lit) { ctx.globalAlpha = k * 0.4; ctx.fillRect(Math.round(lx) - 3, Math.round(ly) - 3, 7, 7); }
    ctx.globalAlpha = 1;
  }
  if (h.glint > 0) { const e = h.art.anchors.eye; ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(h.x + (e.x - 32) * h.scale * h.facing), Math.round(h.y + (e.y - 20) * h.scale) - 1, 1, 3); }
}
function mouthWorld(h) { const m = mouthOffset(h.art); return { x: h.x + m.x * h.scale * h.facing, y: h.y + m.y * h.scale }; }

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; pt += dt;
  const time = now / 1000;
  buildBackground();
  updateAmbient(dt);
  const press = justPressed; justPressed = false;
  const hold = holding && !anyModalOpen();
  let tension = 0, lineTo = null;

  switch (phase) {
    case "idle":
      setStatus("Hold anywhere on the water to cast.");
      if (press && !anyModalOpen()) startCast();
      break;
    case "casting": {
      const t = Math.min(1, pt / 0.7);
      bobber.x = bobber.x0 + (bobber.x1 - bobber.x0) * t; bobber.y = bobber.y0 + (SURF - 1 - bobber.y0) * t - Math.sin(t * Math.PI) * 30;
      lineTo = bobber;
      if (t >= 1) { splash(bobber.x, 6); bobber.y = SURF - 1; setPhase("waiting"); bobber.wait = rand(2.5, 6) * (save.weather === "rain" ? 0.75 : 1); setStatus("Waiting…"); }
      break; }
    case "waiting":
      lineTo = bobber;
      if (pt > bobber.wait) { hooked = rollFish(); hooked.x = W + 30; hooked.y = 150; setPhase("approach"); }
      break;
    case "approach": {
      lineTo = bobber;
      const tx = bobber.x + 18, ty = SURF + 26;
      hooked.x += (tx - hooked.x) * Math.min(1, dt * 1.4); hooked.y += (ty - hooked.y) * Math.min(1, dt * 1.4); hooked.phase += dt * 4; hooked.facing = -1;
      if (pt > 2.2) { setPhase("nibble"); hooked.plan = nibblePlan(hooked); }
      break; }
    case "nibble": {
      lineTo = bobber; const plan = hooked.plan; hooked.phase += dt * 5;
      bobber.dip = 0;
      plan.times.forEach(t0 => { if (pt > t0 && pt < t0 + 0.22) bobber.dip = 2; });
      const dunk = pt > plan.dunkAt && pt < plan.dunkAt + plan.window;
      if (dunk) { bobber.dip = 6; if (!plan.splashed) { plan.splashed = true; ripples.push({ x: bobber.x, y: SURF, r: 0, a: 0.9, s: 12 }); } setStatus("Now!"); }
      else setStatus(pt < plan.dunkAt ? "Something's nibbling…" : "It let go. It'll try again.");
      if (press) {
        if (dunk) {
          splash(bobber.x, 12);
          const startD = (bobber.x - DOCK_END - 8) / PX_PER_M;
          fight = startFight(hooked.ind, save.up, save.fam, rnd, startD);
          setPhase("fight"); bobber = null;
        } else if (pt < plan.dunkAt) {   // struck too early: it startles and comes back
          hooked.x += 25; hooked.y += 10; setStatus("Too soon, it startled."); pt = -1.4;
        }
      }
      if (phase === "nibble" && pt > plan.dunkAt + plan.window + 1.2) { pt = 0; plan.splashed = false; }
      break; }
    case "fight": {
      const f = fight;
      stepFight(f, dt, hold);
      f.events.forEach(e => {
        if (e === "dig") { splash(hooked.x, 6, "#bfe3ff"); for (let i = 0; i < 8; i++) bubbles.push({ x: hooked.x + rand(-8, 8), y: hooked.y, v: rand(10, 30), life: 2 }); }
      });
      f.events.length = 0;
      updateHooked(hooked, dt, f);
      tension = f.tension; lineTo = mouthWorld(hooked);
      const key = f.state === "rest" && f.tell === "gap" ? "gap" : f.state;
      setStatus((save.settings.hints ? STATE_TEXT_HINT : STATE_TEXT_PLAIN)[key] || "…");
      if (f.state === "landed") { setPhase("landing"); splash(hooked.x, 14); }
      break; }
    case "landing": {
      const t = Math.min(1, pt / 0.6);
      hooked.x += (DOCK_END + 4 - hooked.x) * Math.min(1, dt * 8); hooked.y = SURF + 4 - Math.sin(t * Math.PI) * 22 - t * 8; hooked.tilt = -0.6; hooked.phase += dt * 10; hooked.amp = 1.5;
      lineTo = mouthWorld(hooked); tension = 0.4;
      if (t >= 1) { setPhase("reveal"); openReveal(); }
      break; }
  }

  // ---- draw ----
  ctx.drawImage(bg, 0, 0);
  drawAmbientBack(time);
  if (hooked && phase !== "reveal") {
    if (phase === "approach" || phase === "nibble") drawFish(ctx, hooked.art, hooked.x, hooked.y, { scale: hooked.scale, facing: -1, phase: hooked.phase, amp: 0.8, silhouette: true, alpha: 0.55 });
    else drawHooked(hooked, fight);
  }
  drawSurface(time);
  const tip = rodTip(tension, lineTo);
  drawAngler(tension, hold && (phase === "fight" || phase === "landing"));
  drawRod(tip);
  if (lineTo) drawLine(tip, lineTo, phase === "fight" || phase === "landing" ? tension : 0.15);
  if (bobber && phase !== "casting" || (bobber && phase === "casting")) {
    const bx = Math.round(bobber.x), by = Math.round(bobber.y + (bobber.dip || 0));
    ctx.fillStyle = "#f2f2f2"; ctx.fillRect(bx - 1, by - 2, 3, 2); ctx.fillStyle = "#d63a3a"; ctx.fillRect(bx - 1, by, 3, 2); ctx.fillStyle = "#222"; ctx.fillRect(bx, by - 3, 1, 1);
  }
  drawFront();
  if (save.settings.hints && phase === "fight") drawHintPip(fight);
  if (save.settings.debug && fight && phase === "fight") drawDebug(fight);
  requestAnimationFrame(frame);
}
function drawHintPip(f) {
  const key = f.state === "rest" && f.tell === "gap" ? "tell" : f.state;
  const col = { rest: "#6fcf97", tell: "#f2c94c", pull: "#eb5757", dig: "#9aa5ae", spent: "#56ccf2" }[key];
  if (!col) return;
  ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(W - 14, 4, 10, 10); ctx.fillStyle = col; ctx.fillRect(W - 12, 6, 6, 6);
}
function drawDebug(f) {
  ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(2, 2, 132, 44); ctx.fillStyle = "#fff"; ctx.font = "6px monospace";
  const sp = f.ind.sp;
  [`${sp.name} ${TIER_NAMES[sp.tier]} (${sp.score})`, `${f.state}${f.tell ? "/" + f.tell : ""} t=${f.t.toFixed(1)}`,
   `stam ${f.S.toFixed(0)}/${f.S0.toFixed(0)} dist ${f.D.toFixed(1)}m`, `tension ${f.tension.toFixed(2)} strain ${(f.strain || 0).toFixed(2)}`,
   `time ${f.elapsed.toFixed(1)}s digs ${f.mistakes}`].forEach((s, i) => ctx.fillText(s, 5, 10 + i * 8));
}

// ---------- reveal ----------
const BUYER = {
  golden: "Gold… I'll need to sit down.", albino: "An albino! Haven't seen one in years.", melanistic: "Jet black. Collectors go quiet over these.",
  glow: "It's… glowing. Name your price. Well, here's mine.", antennae: "Feelers on a fish? Strange one. I like it.", redEyes: "Red eyes. Folks pay extra for those.",
  fangs: "Look at those fangs.", tallDorsal: "That dorsal stands tall. Nice.", stripes: "Good clean stripes.", spots: "Nice spotting on that one.",
  scar: "Bit scarred up. Knocks the price down.",
};
function buyerLine(ind) {
  if (ind.morph !== "normal") return BUYER[ind.morph];
  const best = ind.mods.filter(m => m !== "scar").sort((a, b) => MODIFIERS[b].grade - MODIFIERS[a].grade)[0];
  if (best && MODIFIERS[best].grade >= 1.5) return BUYER[best];
  if (ind.sizeF > 1.4) return "Now that's a big one.";
  if (best) return BUYER[best];
  if (ind.mods.includes("scar")) return BUYER.scar;
  if (ind.sizeF < 0.75) return "Bit of a tiddler.";
  if (ind.sp.tier >= 3) return "Never seen this kind before.";
  return "Fair catch.";
}
let current = null;
function openReveal() {
  const h = hooked, ind = h.ind, sp = ind.sp;
  // record catch: journal + familiarity
  const j = save.journal[sp.id] || (save.journal[sp.id] = { n: 0, best: 0 });
  const isNew = j.n === 0; j.n++; j.best = Math.max(j.best, ind.lengthCm);
  const before = { tail: famOf("tail", sp.tail), body: famOf("body", sp.body), head: famOf("head", sp.head) };
  save.fam.tail[sp.tail]++; save.fam.body[sp.body]++; save.fam.head[sp.head]++; save.catches++;
  const notes = [];
  if (isNew) notes.push("New species for your journal.");
  if (famOf("tail", sp.tail) > before.tail) notes.push(`You're getting a feel for ${TAIL_NAMES[sp.tail].toLowerCase()} tails.`);
  if (famOf("body", sp.body) > before.body) notes.push(`You understand ${BODY_NAMES[sp.body].toLowerCase()} bodies a little better.`);
  if (famOf("head", sp.head) > before.head) notes.push(`You're learning how ${HEAD_NAMES[sp.head].toLowerCase()} heads behave.`);
  persist();
  current = { h, ind };
  const rc = $("revealCanvas").getContext("2d"); rc.imageSmoothingEnabled = false; rc.clearRect(0, 0, 256, 160);
  rc.drawImage(h.art.canvas, 0, 0, 64, 40, 0, 0, 256, 160);
  $("rvName").textContent = sp.name;
  const secs = fight ? fight.elapsed : 0;
  $("rvMeta").textContent = `${BIOMES[sp.biome].spot} · ${ind.lengthCm} cm · ${ind.weightKg} kg · landed in ${secs >= 60 ? Math.floor(secs / 60) + "m " : ""}${Math.round(secs % 60)}s`;
  const traits = [];
  if (ind.morph !== "normal") traits.push(ind.morph);
  ind.mods.forEach(m => traits.push(MODIFIERS[m].label));
  $("rvTraits").textContent = `${TAIL_NAMES[sp.tail]} tail · ${BODY_NAMES[sp.body]} body · ${HEAD_NAMES[sp.head]} head` + (traits.length ? `\nNotable: ${traits.join(", ")}` : "");
  $("rvTraits").style.whiteSpace = "pre-line";
  $("rvBuyer").textContent = `Buyer: "${buyerLine(ind)}"`;
  $("rvNotes").innerHTML = notes.map(n => `<div>${n}</div>`).join("");
  $("sellBtn").textContent = `Sell for ${ind.value}`;
  $("reveal").classList.remove("hidden");
}
function closeReveal(sold) {
  if (!current) return;
  if (sold) { save.coins += current.ind.value; }
  else { const sp = current.ind.sp; save.fam.tail[sp.tail]++; save.fam.body[sp.body]++; save.fam.head[sp.head]++; } // watching it swim off teaches you a little
  persist(); refreshCoins();
  $("reveal").classList.add("hidden");
  current = null; hooked = null; fight = null; setPhase("idle");
  setStatus(sold ? "Sold." : "It swims off slowly. You watched how it moved.");
  lastStatus = "__"; setTimeout(() => { if (phase === "idle") lastStatus = ""; }, 1800);
}
$("sellBtn").onclick = () => closeReveal(true);
$("releaseBtn").onclick = () => closeReveal(false);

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
}
$("tackleBtn").onclick = () => { renderTackle(); $("tackle").classList.remove("hidden"); };

// ---------- journal ----------
const thumbCache = {};
function speciesThumb(sp) {
  if (thumbCache[sp.id]) return thumbCache[sp.id];
  return (thumbCache[sp.id] = composeFish({ sp, mods: [], morph: "normal", seed: 1 }).canvas);
}
let jBiome = 2, jSel = null;
function renderJournal() {
  const found = Object.keys(save.journal).length;
  $("jCount").textContent = `${found} / 1000 species`;
  $("jTabs").innerHTML = "";
  BIOMES.forEach((b, i) => {
    const n = SPECIES.filter(s => s.biome === i && save.journal[s.id]).length;
    const t = document.createElement("button"); t.textContent = `${b.spot} ${n}`; if (i === jBiome) t.className = "on";
    t.onclick = () => { jBiome = i; jSel = null; renderJournal(); }; $("jTabs").appendChild(t);
  });
  const notesBtn = document.createElement("button"); notesBtn.textContent = "Field notes"; if (jBiome === -1) notesBtn.className = "on";
  notesBtn.onclick = () => { jBiome = -1; jSel = null; renderJournal(); }; $("jTabs").appendChild(notesBtn);
  const grid = $("jGrid"); grid.innerHTML = "";
  if (jBiome === -1) { grid.style.display = "block"; grid.innerHTML = fieldNotesHTML(); $("jDetail").innerHTML = "<p class='muted'>Notes fill in as you catch fish with each kind of tail, body and head. Releasing a fish teaches you a little too.</p>"; return; }
  grid.style.display = "grid";
  SPECIES.filter(s => s.biome === jBiome).forEach(sp => {
    const c = document.createElement("div"); const e = save.journal[sp.id];
    c.className = "cell" + (e ? " found" : "") + (jSel === sp.id ? " sel" : "");
    if (e) { const cnv = document.createElement("canvas"); cnv.width = 64; cnv.height = 40; cnv.getContext("2d").drawImage(speciesThumb(sp), 0, 0); c.appendChild(cnv); c.onclick = () => { jSel = sp.id; renderJournal(); }; }
    else c.textContent = "?";
    grid.appendChild(c);
  });
  const d = $("jDetail");
  if (jSel == null) { d.innerHTML = "<p class='muted'>Pick a fish you've caught to read about it.</p>"; return; }
  const sp = SPECIES[jSel], e = save.journal[sp.id];
  d.innerHTML = "";
  const big = document.createElement("canvas"); big.width = 64; big.height = 40; big.getContext("2d").drawImage(speciesThumb(sp), 0, 0); d.appendChild(big);
  const info = document.createElement("div");
  const n = (k, i) => famOf(k, i) >= 1;
  info.innerHTML = `<h2>${sp.name}</h2><div class="meta">Most often in ${BIOMES[sp.biome].spot}</div>
    <p>${TAIL_NAMES[sp.tail]} tail · ${BODY_NAMES[sp.body]} body · ${HEAD_NAMES[sp.head]} head</p>
    <p>Caught ${e.n}× · biggest ${e.best} cm</p>
    ${n("tail", sp.tail) ? `<div class="note">${PART_NOTES.tail[sp.tail]}</div>` : ""}
    ${n("body", sp.body) ? `<div class="note">${PART_NOTES.body[sp.body]}</div>` : ""}
    ${n("head", sp.head) ? `<div class="note">${PART_NOTES.head[sp.head]}</div>` : ""}`;
  d.appendChild(info);
}
function fieldNotesHTML() {
  const sec = (title, kind, names) => {
    const rows = names.map((nm, i) => famOf(kind, i) >= 1 ? `<div class="note"><b>${nm}:</b> ${PART_NOTES[kind][i]}</div>` : "").join("");
    return `<h3>${title}</h3>${rows || "<p class='muted'>Nothing yet.</p>"}`;
  };
  return sec("Tails", "tail", TAIL_NAMES) + sec("Bodies", "body", BODY_NAMES) + sec("Heads", "head", HEAD_NAMES);
}
$("journalBtn").onclick = () => { jBiome = save.spot; jSel = null; renderJournal(); $("journal").classList.remove("hidden"); };

// ---------- settings ----------
$("settingsBtn").onclick = () => {
  $("optHints").checked = save.settings.hints; $("optDebug").checked = save.settings.debug; $("optTier").value = String(save.settings.tier);
  $("settings").classList.remove("hidden");
};
$("optHints").onchange = e => { save.settings.hints = e.target.checked; persist(); };
$("optDebug").onchange = e => { save.settings.debug = e.target.checked; persist(); };
$("optTier").onchange = e => { save.settings.tier = parseInt(e.target.value, 10); persist(); };
$("devCoins").onclick = () => { save.coins += 500; persist(); refreshCoins(); };
$("devMax").onclick = () => { UPGRADES.forEach(u => save.up[u.key] = MAX_LEVEL); persist(); };
let resetArmed = false;
$("devReset").onclick = () => {
  if (!resetArmed) { resetArmed = true; $("devReset").textContent = "Press again to reset"; setTimeout(() => { resetArmed = false; $("devReset").textContent = "Reset save"; }, 3000); return; }
  resetArmed = false; $("devReset").textContent = "Reset save"; save = freshSave(); persist(); refreshCoins(); bgKey = ""; $("spotSelect").value = save.spot; refreshWeather();
};
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => $(b.dataset.close).classList.add("hidden"));
document.querySelectorAll(".modal").forEach(m => m.addEventListener("pointerdown", e => { if (e.target === m && m.id !== "reveal") m.classList.add("hidden"); }));

// ---------- spot & weather ----------
BIOMES.forEach((b, i) => { const o = document.createElement("option"); o.value = i; o.textContent = b.spot; $("spotSelect").appendChild(o); });
$("spotSelect").value = save.spot;
$("spotSelect").onchange = e => { save.spot = parseInt(e.target.value, 10); persist(); e.target.blur(); };
function refreshWeather() { $("weatherBtn").textContent = save.weather === "rain" ? "Rain" : "Clear"; }
$("weatherBtn").onclick = e => { save.weather = save.weather === "rain" ? "clear" : "rain"; persist(); refreshWeather(); e.target.blur(); };

refreshCoins(); refreshWeather();
requestAnimationFrame(frame);
