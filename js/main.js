// ============================================================
// main.js — the game: camera, casting, bite, fight, clock & seasons,
// lighting, UI sheets, saves. Everything is in scene units (view 360 x 640).
// ============================================================
const cv = document.getElementById("view"), ctx = cv.getContext("2d");
const $ = id => document.getElementById(id);
const rnd = mulberry32((Date.now() & 0x7fffffff) ^ 0x5f3759df);
const rand = (a, b) => a + (b - a) * rnd();
const CAST_MIN = 300, CAST_MAX = 1060, DOCK_END = DECK.x1 + 10, PX_PER_M = (CAST_MAX - DOCK_END) / 58;
let S = 2;   // device pixels per scene unit

// ---------- save ----------
const SAVE_KEY = "quietwaters_proto_v4";
function freshSave() {
  return { coins: 0, up: { rod: 1, drag: 1, line: 1, hooks: 1, net: 1 }, fam: { tail: Array(10).fill(0), body: Array(10).fill(0), head: Array(10).fill(0) },
    journal: {}, settings: { hints: true, debug: false, tier: -1 }, spot: 2, weather: "clear", catches: 0, clock: 7 * 60,
    bait: { grub: 0, minnow: 0, beetle: 0 }, baitSel: "worm", cat: { trust: 0, visits: 0, baitAt: 0, met: false },
    museum: { specimens: {}, reached: [], decor: [] } };
}
let save = freshSave();
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.up) save = Object.assign(freshSave(), s); } catch (e) {}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
let when = clockInfo(save.clock);
function currentWhen() { return { season: when.season, tod: when.tod }; }

// ---------- messages ----------
let msg = "", msgT = 0, lastStatus = null;
function say(t, secs = 5) { msg = t; msgT = secs; }
function setStatus(t) { const show = msgT > 0 ? msg : t; if (show !== lastStatus) { $("status").textContent = show; lastStatus = show; } }

// ---------- canvas sizing (crisp on phones) ----------
function resize() {
  const r = $("stage").getBoundingClientRect(), dpr = Math.min(2.25, window.devicePixelRatio || 1);
  const w = Math.round(r.width * dpr); S = w / VIEW_W; cv.width = w; cv.height = Math.round(VIEW_H * S); worldKey = "";
}
window.addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });

// ---------- input ----------
let holding = false, justPressed = false;
const stage = $("stage");
function toWorld(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * VIEW_W + cam.x, y: (e.clientY - r.top) / r.height * VIEW_H + cam.y }; }
stage.addEventListener("pointerdown", e => {
  e.preventDefault(); if (anyModalOpen() || phase === "loading") return;
  const w = toWorld(e);
  if (cat && cat.hit(w.x, w.y) && phase !== "fight" && phase !== "charging") { cat.onPet(); persist(); return; }
  try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  holding = true; justPressed = true;
});
const up = () => { holding = false; };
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
let pond = null, cat = null, world = null, worldKey = "";
const clouds = [], birds = [], drops = [], ripples = [], bubbles = [], parts = [], drift = [], starField = [];
function setPhase(p) { phase = p; pt = 0; }
function baitMods() { const b = BAIT_TYPES[save.baitSel]; return (b && b.mods) || {}; }
function pondCtx(hook) { return { spot: save.spot, weather: save.weather, forceTier: save.settings.tier, baitMod: hook ? baitMods() : null, hook: hook || { x: 0, y: 0 } }; }
function ensureWorld() {
  const key = [when.seasonName, save.spot, save.museum.decor.join(","), S.toFixed(3)].join("|");
  if (key !== worldKey) { world = buildWorld(when.seasonName, save.spot, save.museum.decor, S); worldKey = key; }
}
function focus(x, y) { camT.x = x - VIEW_W * 0.5; camT.y = y - VIEW_H * 0.55; }

// ---------- ambient ----------
function initAmbient() {
  for (let i = 0; i < 5; i++) clouds.push({ x: rand(-60, VIEW_W), y: rand(20, 190), v: rand(2, 5), w: rand(50, 95) });
  const sr = mulberry32(42); for (let i = 0; i < 80; i++) starField.push({ x: sr() * VIEW_W, y: sr() * 260, p: sr() * 6, b: sr() < 0.15 });
}
function splash(x, n = 10, col = "#e6f6ff") { for (let i = 0; i < n; i++) parts.push({ x, y: SURF, vx: rand(-40, 40), vy: rand(-110, -45), life: 0.9, col }); ripples.push({ x, y: SURF, r: 0, a: 0.9, s: 22 }); }
function precipKind() { return save.weather === "rain" ? (when.season === 3 ? "snow" : "rain") : null; }
function updateAmbient(dt) {
  clouds.forEach(c => { c.x += c.v * dt; if (c.x > VIEW_W + 20) { c.x = -110; c.y = rand(20, 190); } });
  if (when.tod !== 3 && birds.length < 2 && rnd() < dt * 0.08) { const d = rnd() < 0.5 ? 1 : -1; birds.push({ x: d > 0 ? -10 : VIEW_W + 10, y: rand(40, 200), v: d * rand(18, 30), p: rand(0, 6) }); }
  for (let i = birds.length - 1; i >= 0; i--) { const b = birds[i]; b.x += b.v * dt; b.p += dt * 8; if (b.x < -30 || b.x > VIEW_W + 30) birds.splice(i, 1); }
  const pk = precipKind();
  if (pk) {
    while (drops.length < (pk === "snow" ? 80 : 120)) drops.push({ x: rand(0, VIEW_W + 60), y: rand(-VIEW_H, 0), v: pk === "snow" ? rand(20, 40) : rand(300, 380), s: rand(0, 6) });
    drops.forEach(d => { d.y += d.v * dt; d.x -= (pk === "snow" ? Math.sin(d.y * 0.03 + d.s) * 12 : d.v * 0.12) * dt;
      if (d.y + cam.y > SURF) { if (pk === "rain" && d.x + cam.x > 130 && rnd() < 0.3) ripples.push({ x: d.x + cam.x, y: SURF, r: 0, a: 0.5, s: 12 }); d.y = rand(-40, 0) ; d.x = rand(0, VIEW_W + 60); } });
  } else drops.length = 0;
  const kind = [when.season === 0 && "petal", when.season === 2 && "leaf", when.season === 3 && "snow", when.season === 1 && when.tod >= 2 && "firefly"].find(Boolean);
  if (kind && drift.length < (kind === "snow" ? 40 : 16) && rnd() < dt * (kind === "snow" ? 6 : 1.8)) {
    if (kind === "firefly") drift.push({ k: kind, x: rand(-10, 240), y: rand(170, SURF - 6), p: rand(0, 6), life: rand(6, 12) });
    else if (kind === "snow") drift.push({ k: kind, x: rand(-20, WORLD_W), y: -6, vx: rand(-6, 6), vy: rand(16, 26), p: rand(0, 6), life: 40 });
    else drift.push({ k: kind, x: rand(-40, 200), y: rand(0, 140), vx: rand(8, 20), vy: rand(12, 22), p: rand(0, 6), life: 25 });
  }
  for (let i = drift.length - 1; i >= 0; i--) { const d = drift[i]; d.p += dt; d.life -= dt;
    if (d.k === "firefly") { d.x += Math.sin(d.p * 1.3) * dt * 10; d.y += Math.cos(d.p * 0.9) * dt * 7; } else { d.x += (d.vx + Math.sin(d.p * 2) * 10) * dt; d.y += d.vy * dt; }
    if (d.life <= 0 || d.y > SURF) { if (d.k !== "firefly" && d.y > SURF - 1 && d.x > 130) ripples.push({ x: d.x, y: SURF, r: 0, a: 0.4, s: 8 }); drift.splice(i, 1); } }
  for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.r += (r.s || 14) * dt; r.a -= dt * 0.9; if (r.a <= 0) ripples.splice(i, 1); }
  for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.y -= b.v * dt; b.x += Math.sin(b.y * 0.2) * dt * 5; b.life -= dt; if (b.y <= SURF + 1 || b.life <= 0) bubbles.splice(i, 1); }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; p.life -= dt; if (p.life <= 0 || (p.y > SURF && p.vy > 0)) parts.splice(i, 1); }
}

// ---------- drawing ----------
function drawSky(g, time) {
  const [top, mid, hor] = skyColors(when.hour), horizonY = SURF - cam.y;
  const sg = g.createLinearGradient(0, -cam.y, 0, horizonY); sg.addColorStop(0, top); sg.addColorStop(0.65, mid); sg.addColorStop(1, hor);
  g.fillStyle = sg; g.fillRect(0, 0, VIEW_W, Math.max(0, horizonY));
  const night = nightness(when.hour);
  if (night > 0.2) starField.forEach(s => { const a = (night - 0.2) * (0.5 + 0.5 * Math.sin(time * 2 + s.p)); g.globalAlpha = Math.max(0, a); g.fillStyle = "#fff8e0";
    const y = s.y - cam.y * 0.3; g.beginPath(); g.arc(s.x, y, s.b ? 1.4 : 0.8, 0, 7); g.fill(); }); g.globalAlpha = 1;
  const isDay = when.hour >= 5.5 && when.hour < 19.5, t = isDay ? (when.hour - 5.5) / 14 : ((when.hour + 24 - 19.5) % 24) / 10;
  const bx = 30 + t * (VIEW_W - 60), by = 230 - Math.sin(t * Math.PI) * 190 - cam.y * 0.3;
  if (save.weather !== "rain") {
    const halo = g.createRadialGradient(bx, by, 4, bx, by, 46); halo.addColorStop(0, isDay ? "rgba(255,240,180,0.6)" : "rgba(220,230,255,0.35)"); halo.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = halo; g.fillRect(bx - 46, by - 46, 92, 92);
    g.fillStyle = isDay ? "#fff1b0" : "#f3f0e2"; g.beginPath(); g.arc(bx, by, isDay ? 15 : 12, 0, 7); g.fill();
    if (!isDay) { g.fillStyle = mix(top, mid, 0.4); g.beginPath(); g.arc(bx + 6, by - 3, 10, 0, 7); g.fill(); }
  }
  const cloudCol = save.weather === "rain" ? ["#c9d2da", "#a9b6c2"] : night > 0.5 ? ["#4a5680", "#38436a"] : ["#ffffff", "#d8e8f2"];
  clouds.forEach(c => drawCloud(g, c.x, c.y - cam.y * 0.5, c.w, cloudCol[0], cloudCol[1]));
  if (save.weather === "rain") { g.fillStyle = "rgba(90,100,115,0.35)"; g.fillRect(0, 0, VIEW_W, Math.max(0, horizonY)); }
  // open water to the horizon: haze and a distant sailboat
  const hz = g.createLinearGradient(0, horizonY - 40, 0, horizonY); hz.addColorStop(0, "rgba(255,255,255,0)"); hz.addColorStop(1, "rgba(255,255,255,0.35)"); g.fillStyle = hz; g.fillRect(0, horizonY - 40, VIEW_W, 40);
  const sx = ((time * 3) % (WORLD_W + 200)) - 100 - cam.x * 0.15 + 300;
  g.fillStyle = night > 0.5 ? "rgba(40,50,80,0.8)" : "rgba(90,100,120,0.55)"; g.beginPath(); g.moveTo(sx - 8, horizonY - 2); g.lineTo(sx + 8, horizonY - 2); g.lineTo(sx + 5, horizonY + 1); g.lineTo(sx - 5, horizonY + 1); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(sx, horizonY - 3); g.lineTo(sx, horizonY - 18); g.lineTo(sx + 8, horizonY - 4); g.closePath(); g.fill();
  g.fillStyle = night > 0.5 ? "#2b3560" : "#3b4450"; birds.forEach(b => { const y = b.y - cam.y * 0.5, f = Math.sin(b.p) * 3; g.beginPath(); g.moveTo(b.x - 5, y + f); g.quadraticCurveTo(b.x - 2, y - 2, b.x, y); g.quadraticCurveTo(b.x + 2, y - 2, b.x + 5, y + f); g.lineWidth = 1.4; g.strokeStyle = g.fillStyle; g.stroke(); });
}
function drawSurface(g, time) {
  const y = SURF - cam.y; if (y < -10 || y > VIEW_H + 10) return;
  g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = 1.6; g.beginPath();
  for (let sx = 0; sx <= VIEW_W; sx += 6) { const wx = sx + cam.x; if (wx < 126) { g.moveTo(sx + 6, y); continue; } g.lineTo(sx, y + Math.sin(wx * 0.05 + time * 1.6) * 1.2); } g.stroke();
  g.fillStyle = "rgba(255,255,255,0.35)"; for (let k = 0; k < 30; k++) { const wx = ((k * 53 + time * 9) % (WORLD_W - 140)) + 140, x = wx - cam.x; if (x < 0 || x > VIEW_W) continue; g.fillRect(x, y + 5 + (k % 4) * 5, 5 + (k % 3) * 2, 1.2); }
  ripples.forEach(r => { const x = r.x - cam.x; if (x < -30 || x > VIEW_W + 30) return; g.strokeStyle = `rgba(240,250,255,${Math.max(0, r.a)})`; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, r.y - cam.y + 1, r.r * 1.6 + 1, r.r * 0.35 + 0.5, 0, 0, 7); g.stroke(); });
  // lily pads bobbing
  [[300, 1], [372, 0], [455, 1], [560, 0], [690, 1]].forEach(([lx, f], i) => { const x = lx - cam.x, by = y + 1 + Math.sin(time * 1.3 + i) * 0.8; if (x < -30 || x > VIEW_W + 30) return;
    g.fillStyle = "#4caf50"; g.strokeStyle = "#2e6b34"; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, by, 14, 4, 0, 0.25, Math.PI * 2 - 0.05); g.lineTo(x, by); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.25)"; g.beginPath(); g.ellipse(x - 4, by - 1, 6, 1.4, 0, 0, 7); g.fill();
    if (f && when.season !== 3) { g.fillStyle = "#f8b8d0"; [[-2, -4], [2, -4], [0, -6]].forEach(([a, b]) => { g.beginPath(); g.ellipse(x + a, by + b, 2.6, 3.6, a * 0.2, 0, 7); g.fill(); }); g.fillStyle = "#ffe27a"; g.beginPath(); g.arc(x, by - 4, 1.4, 0, 7); g.fill(); } });
}
function drawKelp(g, time) {
  [[262, 0], [330, 1], [418, 0], [500, 1], [585, 0], [660, 1], [740, 0], [820, 1], [960, 0], [1040, 1]].forEach(([wx, k], i) => {
    const x0 = wx - cam.x; if (x0 < -40 || x0 > VIEW_W + 40) return; const base = bedY(wx) - cam.y, h = 60 + (i % 3) * 26;
    g.strokeStyle = k ? "#3f9a52" : "#2f7f56"; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.moveTo(x0, base);
    for (let s = 1; s <= 8; s++) { const t = s / 8; g.lineTo(x0 + Math.sin(time * 1.1 + i + t * 3) * 8 * t, base - h * t); } g.stroke();
    g.fillStyle = k ? "#5fb86a" : "#4c9c6a"; for (let s = 2; s <= 7; s += 2) { const t = s / 8, x = x0 + Math.sin(time * 1.1 + i + t * 3) * 8 * t; g.beginPath(); g.ellipse(x + (s % 4 ? 5 : -5), base - h * t, 6, 2.4, s % 4 ? -0.5 : 0.5, 0, 7); g.fill(); }
  });
}
function glow(g, x, y, r, col, a) { const rg = g.createRadialGradient(x, y, 1, x, y, r); rg.addColorStop(0, col.replace("A", a)); rg.addColorStop(1, col.replace("A", 0)); g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2); }
function drawLighting(g, time) {
  const [r, gg, b, a] = ambientTint(when.hour);
  if (a > 0.01) { g.fillStyle = `rgba(${r | 0},${gg | 0},${b | 0},${a})`; g.fillRect(0, 0, VIEW_W, VIEW_H); }
  const night = nightness(when.hour);
  g.save(); g.globalCompositeOperation = "lighter";
  if (night > 0.12) {
    if (save.museum.decor.includes("lantern")) { const flick = 0.9 + 0.1 * Math.sin(time * 9) * Math.sin(time * 5.3); glow(g, DECOR_POS.lantern - cam.x, DECK.y - 50 - cam.y, 110, "rgba(255,190,100,A)", 0.55 * night * flick); }
    const h = anglerHand(time, false); glow(g, h.x - 14 - cam.x, h.y - 10 - cam.y, 40, "rgba(255,210,140,A)", 0.25 * night);
  }
  drift.forEach(d => { if (d.k !== "firefly" || Math.sin(d.p * 3) < 0) return; glow(g, d.x - cam.x, d.y - cam.y, 8, "rgba(230,255,120,A)", 0.9); });
  if (hooked && (phase === "fight" || phase === "landing") && hasLure(hooked.ind)) { const p = fishAnchor(hooked.ind, "lure", hookedOpts()); if (p) glow(g, p.x - cam.x, p.y - cam.y, 16, "rgba(255,240,160,A)", 0.4 + 0.6 * night); }
  g.restore();
  drift.forEach(d => { if (d.k !== "firefly" || Math.sin(d.p * 3) < 0) return; g.fillStyle = "#f6ff9a"; g.beginPath(); g.arc(d.x - cam.x, d.y - cam.y, 1.3, 0, 7); g.fill(); });
}
function drawDrift(g) {
  drift.forEach(d => { if (d.k === "firefly") return; const x = d.x - cam.x, y = d.y - cam.y;
    if (d.k === "snow") { g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, y, 1.4, 0, 7); g.fill(); }
    else { g.fillStyle = d.k === "petal" ? "#f8b8d0" : (d.p % 2 > 1 ? "#e59a3c" : "#c86a26"); g.beginPath(); g.ellipse(x, y, 3, 1.6, d.p * 2, 0, 7); g.fill(); } });
}
// rod from the angler's hand, line, bobber
function rodTip(time, tension, reeling) { const h = anglerHand(time, reeling); return { x: h.x + 64 - tension * 14, y: h.y - 96 + tension * 34 }; }
function drawRod(g, time, tension, reeling) {
  const h = anglerHand(time, reeling), tip = rodTip(time, tension, reeling);
  g.strokeStyle = "#3a2a22"; g.lineCap = "round"; g.lineWidth = 4; g.beginPath(); g.moveTo(h.x - 8 - cam.x, h.y + 6 - cam.y); g.quadraticCurveTo(h.x + 30 - cam.x, h.y - 70 - cam.y + tension * 30, tip.x - cam.x, tip.y - cam.y); g.stroke();
  g.strokeStyle = "#8a5a32"; g.lineWidth = 2.4; g.stroke();
  g.fillStyle = "#c9c9c9"; g.strokeStyle = "#3a2a22"; g.lineWidth = 1.2; g.beginPath(); g.arc(h.x + 2 - cam.x, h.y - 6 - cam.y, 3.4, 0, 7); g.fill(); g.stroke();
  return tip;
}
function drawLine(g, tip, to, tension) {
  const sag = (1 - Math.min(1, tension)) * 30, col = tension > 0.75 ? mix("#f4f8fa", "#ff8a70", Math.min(1, (tension - 0.75) * 4)) : "rgba(245,250,252,0.9)";
  const a = { x: tip.x - cam.x, y: tip.y - cam.y }, b = { x: to.x - cam.x, y: to.y - cam.y }, sh = tension > 0.85 ? (rnd() - 0.5) * 2 : 0;
  g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + b.x) / 2 + sh, (a.y + b.y) / 2 + sag + sh, b.x, b.y); g.stroke();
}
function drawBobber(g, b) {
  const x = b.x - cam.x, y = b.y + (b.dip || 0) - cam.y;
  g.strokeStyle = "#3a2a22"; g.lineWidth = 1.4; g.fillStyle = "#e24a3f"; g.beginPath(); g.arc(x, y, 4.5, 0, Math.PI); g.fill(); g.stroke();
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, y, 4.5, Math.PI, 0); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - 4.5); g.lineTo(x, y - 8); g.stroke();
}

// ---------- casting ----------
function castX(p) { return CAST_MIN + p * (CAST_MAX - CAST_MIN); }
function releaseCast(time) {
  const x = castX(power), tip = rodTip(time, 0, false);
  bobber = { x0: tip.x, y0: tip.y, x1: x, x: tip.x, y: tip.y, dip: 0, hookY: SURF + Math.max(24, (bedY(x) - SURF) * 0.55) };
  setPhase("casting");
}
function hookPos() { return { x: bobber.x, y: bobber.hookY }; }
function nibblePlan(f) {
  const n = 1 + (f.ind.sp.head % 3), gap = 0.45 + TAIL_B[f.ind.sp.tail].tell * 0.35, times = []; let t = 0.5;
  for (let i = 0; i < n; i++) { times.push(t); t += gap + rand(0, 0.25); }
  return { times, dunkAt: t + 0.2, window: 1.15 };
}

// ---------- fish presentation ----------
function famOf(kind, idx) { return famLevel(save.fam[kind][idx]); }
const HINT = { rest: "Resting. Hold to reel.", tell: "Something's about to happen…", pull: "It's running! Let go.", dig: "It dug in. Give it a moment.", spent: "It's spent. Reel it in!", gap: "Wait, it's not done…" };
const PLAIN = { rest: "", tell: "", pull: "", dig: "It dug in.", spent: "It's tiring. Bring it in.", gap: "" };
function fishTarget(f) {
  const x = Math.min(WORLD_W - 30, DOCK_END + 10 + f.D * PX_PER_M), bed = bedY(x);
  let y = SURF + (bed - SURF) * 0.45;
  if (f.state === "dig") y = bed - 18; else if (f.state === "spent") y = SURF + 14; else if (f.state === "pull") y = SURF + (bed - SURF) * 0.6;
  return { x, y };
}
function updateHooked(h, dt, f) {
  const time = performance.now() / 1000, tg = fishTarget(f);
  const wob = f.tail.style === "circle" && f.state === "pull" ? Math.sin(time * 5) * 24 : 0;
  const yJ = f.state === "rest" || f.state === "tell" ? Math.sin(time * 0.9) * 6 : 0;
  h.x += (tg.x - h.x) * Math.min(1, dt * (f.state === "pull" ? 6 : 3)); h.y += (tg.y + yJ + wob - h.y) * Math.min(1, dt * 2.5);
  const tl = famOf("tail", h.ind.sp.tail), hl = famOf("head", h.ind.sp.head);
  let speed = 4, amp = 0.6, facing = -1, tilt = 0;
  if (f.state === "tell") {
    if (f.tell === "tail" || f.tell === "flare") { speed = 16; amp = 1.4 + 0.25 * tl; }
    else if (f.tell === "lunge") { tilt = 0.3; speed = 6; amp = 0.8; }
    else if (f.tell === "lure") { speed = 3; amp = 0.4; }
    if ((f.tell === "tail" || f.tell === "flare") && tl >= 2 && rnd() < dt * (4 + tl * 2)) bubbles.push({ x: h.x + 40 * h.scale, y: h.y, v: rand(14, 28), life: 3 });
    if (f.tell === "lunge" && hl >= 2 && f.t > f.tellDur - 0.12) h.glint = 0.12;
    if (tl >= 4 && f.t > f.tellDur - dt * 1.5) ripples.push({ x: h.x, y: SURF, r: 0, a: 0.5, s: 14 });
  } else if (f.state === "pull") { facing = 1; speed = 14; amp = 1.6; }
  else if (f.state === "dig") { facing = 1; speed = 10; amp = 1.2; tilt = 0.4; }
  else if (f.state === "spent") { speed = 1.5; amp = 0.25; tilt = -0.5; }
  if (f.state === "rest" && f.tell === "gap") { speed = 7; amp = 0.9; }
  h.facing = facing; h.tilt = (h.tilt || 0) + (tilt * facing * -1 - (h.tilt || 0)) * Math.min(1, dt * 8); h.phase += dt * speed; h.amp = amp;
  if (f.state === "pull" && rnd() < dt * 6) bubbles.push({ x: h.x - 40 * h.scale, y: h.y, v: rand(16, 32), life: 3 });
  if (h.glint) h.glint -= dt;
}
const SIL = "#0a2a48";
function fishOpts(f) { return { x: f.x, y: f.y, scale: f.scale, facing: f.facing, phase: f.phase, amp: f.amp == null ? 0.8 : f.amp, tilt: f.tilt || 0 }; }
function hookedOpts() { return fishOpts(hooked); }
function drawPondFish(g, f, alpha) {
  const o = fishOpts(f); if (o.x - cam.x < -80 || o.x - cam.x > VIEW_W + 80 || o.y - cam.y < -60 || o.y - cam.y > VIEW_H + 60) return;
  o.x -= cam.x; o.y -= cam.y; o.silhouette = SIL; o.alpha = alpha; drawFishV(g, f.ind, o);
}
function mouthOf(f) { return fishAnchor(f.ind, "mouth", fishOpts(f)); }

// ---------- main loop ----------
let last = performance.now(), saveT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (phase === "loading") return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now; pt += dt; msgT -= dt;
  const time = now / 1000;
  const prevSeason = when.season; save.clock += dt; when = clockInfo(save.clock);
  if (when.season !== prevSeason) say(["Spring has come to the lake.", "Summer. The water's warm.", "Autumn. The tree's turning.", "Winter. Your breath shows."][when.season], 5);
  saveT += dt; if (saveT > 10) { saveT = 0; persist(); }
  $("clock").textContent = `Day ${when.day} · ${when.seasonName[0].toUpperCase() + when.seasonName.slice(1)} · ${when.label}`;
  ensureWorld();

  const pressed = justPressed; justPressed = false;
  const hold = holding && !anyModalOpen();
  let tension = 0, lineTo = null;
  updateAmbient(dt);
  pond.update(dt, pondCtx(bobber ? hookPos() : null));
  const busy = ["fight", "landing", "reveal"].includes(phase);
  cat.update(dt, busy, fight && phase === "fight" ? { resting: fight.state === "rest" && fight.tell !== "gap", timeToTell: fight.t } : null);

  switch (phase) {
    case "idle": camT.x = 0; camT.y = 0; setStatus("Hold to charge a cast"); if (pressed) { setPhase("charging"); power = 0; } break;
    case "charging": power = 1 - Math.abs(((pt / 1.9) % 2) - 1); focus(castX(power), SURF + 60); setStatus(`Let go to cast · ${Math.round(power * 100)}%`); if (!hold) releaseCast(time); break;
    case "casting": {
      const t = Math.min(1, pt / (0.6 + (bobber.x1 - bobber.x0) / 900));
      bobber.x = bobber.x0 + (bobber.x1 - bobber.x0) * t; bobber.y = bobber.y0 + (SURF - 2 - bobber.y0) * t - Math.sin(t * Math.PI) * 90;
      lineTo = bobber; focus(bobber.x, SURF + 60); setStatus("");
      if (t >= 1) { splash(bobber.x, 8); bobber.y = SURF - 2; pond.scare(bobber.x, 40); setPhase("waiting"); waitT = 0; holdT = 0; nibbler = null; }
      break; }
    case "waiting": {
      lineTo = bobber; const hook = hookPos(), mods = baitMods(); waitT += dt;
      focus(bobber.x, Math.max(SURF + 60, hook.y - 40));
      if (!nibbler) { nibbler = pond.tryInterest(dt, hook, mods); if (!nibbler && waitT > 14 / (mods.speed || 1)) nibbler = pond.bringNewcomer(pondCtx(hook)); }
      bobber.dip = 0;
      if (nibbler && nibbler.state === "approach") { const m = mouthOf(nibbler); if (Math.hypot(m.x - hook.x, m.y - hook.y) < 8) { nibbler.state = "nibble"; nibbler.plan = nibblePlan(nibbler); nibbler.pt = 0; } }
      if (nibbler && nibbler.state === "nibble") {
        const plan = nibbler.plan; nibbler.pt += dt; const t = nibbler.pt;
        plan.times.forEach(t0 => { if (t > t0 && t < t0 + 0.22) bobber.dip = 3; });
        const dunk = t > plan.dunkAt && t < plan.dunkAt + plan.window;
        if (dunk) { bobber.dip = 9; if (!plan.splashed) { plan.splashed = true; ripples.push({ x: bobber.x, y: SURF, r: 0, a: 0.9, s: 18 }); if (navigator.vibrate) try { navigator.vibrate(40); } catch (_) {} } }
        setStatus(dunk ? "Now! Tap!" : t < plan.dunkAt ? "Something's nibbling…" : "It let go. It'll try again.");
        if (pressed) {
          if (dunk) { hookFish(nibbler); break; }
          if (t < plan.dunkAt) { nibbler.state = "flee"; nibbler.cool = 5; nibbler.tx = nibbler.x + (nibbler.x > hook.x ? 90 : -90); nibbler.ty = nibbler.y + 30; nibbler = null; say("Too soon. It startled.", 2.5); }
        }
        if (nibbler && t > plan.dunkAt + plan.window + 1.2) { nibbler.pt = 0; plan.splashed = false; }
      } else setStatus(nibbler ? "Something's coming over…" : "Waiting… (hold to reel in)");
      if (hold && (!nibbler || nibbler.state !== "nibble")) { holdT += dt; if (holdT > 0.6) { if (nibbler) { nibbler.state = "wander"; nibbler = null; } setPhase("reeling"); } } else holdT = 0;
      break; }
    case "reeling": { const tip = rodTip(time, 0, true); bobber.x += (tip.x - bobber.x) * Math.min(1, dt * 4); bobber.y += (tip.y - bobber.y) * Math.min(1, dt * 4);
      lineTo = bobber; camT.x = 0; camT.y = 0; setStatus("Reeling in…"); if (Math.abs(bobber.x - tip.x) < 6) { bobber = null; setPhase("idle"); } break; }
    case "fight": {
      const f = fight; stepFight(f, dt, hold);
      f.events.forEach(e => { if (e === "dig") { splash(hooked.x, 6, "#bfe3ff"); for (let i = 0; i < 8; i++) bubbles.push({ x: hooked.x + rand(-12, 12), y: hooked.y, v: rand(14, 40), life: 3 }); pond.scare(hooked.x, 90); cat.onDig(); } });
      f.events.length = 0; updateHooked(hooked, dt, f);
      tension = f.tension; lineTo = mouthOf(hooked); focus(Math.max(hooked.x - 40, 200), hooked.y);
      setStatus((save.settings.hints ? HINT : PLAIN)[f.state === "rest" && f.tell === "gap" ? "gap" : f.state] || "");
      if (f.state === "landed") { setPhase("landing"); splash(hooked.x, 14); }
      break; }
    case "landing": {
      const t = Math.min(1, pt / 0.7);
      hooked.x += (DOCK_END + 4 - hooked.x) * Math.min(1, dt * 8); hooked.y = SURF + 6 - Math.sin(t * Math.PI) * 50 - t * 30; hooked.tilt = -0.6; hooked.phase += dt * 10; hooked.amp = 1.5;
      lineTo = mouthOf(hooked); tension = 0.4; camT.x = 0; camT.y = 0; setStatus("");
      if (t >= 1) { setPhase("reveal"); openReveal(); }
      break; }
    case "reveal": camT.x = 0; camT.y = 0; break;
  }
  camT.x = Math.max(0, Math.min(WORLD_W - VIEW_W, camT.x)); camT.y = Math.max(0, Math.min(WORLD_H - VIEW_H, camT.y));
  cam.x += (camT.x - cam.x) * Math.min(1, dt * 2.4); cam.y += (camT.y - cam.y) * Math.min(1, dt * 2.4);

  // ---- draw ----
  const g = ctx; g.setTransform(S, 0, 0, S, 0, 0); g.lineJoin = "round"; g.lineCap = "round";
  drawSky(g, time);
  g.drawImage(world, cam.x * S, cam.y * S, VIEW_W * S, VIEW_H * S, 0, 0, VIEW_W, VIEW_H);
  if (save.weather === "rain") { g.fillStyle = "rgba(20,30,50,0.15)"; g.fillRect(0, SURF - cam.y, VIEW_W, VIEW_H); }
  drawKelp(g, time);
  pond.fish.forEach(f => { if (f === hooked) return; const [t, b] = pond.waterBand(f.x); const k = (f.y - t) / Math.max(1, b - t); drawPondFish(g, f, 0.55 - 0.25 * k); });
  if (hooked && (phase === "fight" || phase === "landing")) { const o = hookedOpts(); o.x -= cam.x; o.y -= cam.y; o.silhouette = SIL; o.alpha = 0.82; drawFishV(g, hooked.ind, o);
    if (hooked.glint > 0) { const e = fishAnchor(hooked.ind, "eye", hookedOpts()); g.fillStyle = "#fff"; g.beginPath(); g.arc(e.x - cam.x, e.y - cam.y, 2, 0, 7); g.fill(); }
    if (fight && fight.state === "tell" && fight.tell === "lure") { const p = fishAnchor(hooked.ind, "lure", hookedOpts()); if (p) { g.fillStyle = "#fff6b0"; g.beginPath(); g.arc(p.x - cam.x, p.y - cam.y, 3.5 + Math.sin(time * 20), 0, 7); g.fill(); } } }
  g.fillStyle = "rgba(230,248,255,0.8)"; bubbles.forEach(b => { g.beginPath(); g.arc(b.x - cam.x, b.y - cam.y, 1.4, 0, 7); g.fill(); });
  if (bobber && phase === "waiting") { const x = bobber.x - cam.x; g.strokeStyle = "rgba(240,248,252,0.6)"; g.lineWidth = 0.8; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(x, SURF - cam.y); g.lineTo(x, bobber.hookY - cam.y); g.stroke(); g.setLineDash([]);
    drawBaitIcon(g, save.baitSel, x, bobber.hookY - cam.y + 3); }
  drawSurface(g, time);
  const reeling = hold && (phase === "fight" || phase === "landing");
  drawAngler(g, cam, time, reeling, when.seasonName, save.museum.decor.includes("cushion"));
  cat.draw(g, cam);
  const tip = drawRod(g, time, tension, reeling);
  if (lineTo) drawLine(g, tip, lineTo, phase === "fight" || phase === "landing" ? tension : 0.15);
  if (bobber && phase !== "fight") drawBobber(g, bobber);
  parts.forEach(p => { g.fillStyle = p.col; g.beginPath(); g.arc(p.x - cam.x, p.y - cam.y, 1.5, 0, 7); g.fill(); });
  drawDrift(g);
  const pk = precipKind(); if (pk) { g.fillStyle = pk === "snow" ? "rgba(255,255,255,0.9)" : "rgba(215,228,238,0.6)"; drops.forEach(d => pk === "snow" ? (g.beginPath(), g.arc(d.x, d.y, 1.4, 0, 7), g.fill()) : g.fillRect(d.x, d.y, 1, 6)); }
  drawLighting(g, time);
  if (phase === "charging") drawCharge(g, time);
  if (save.settings.hints && phase === "fight") drawHintPip(g, fight);
  if (save.settings.debug && fight && phase === "fight") drawDebug(g, fight);
}
function drawCharge(g, time) {
  const x = castX(power) - cam.x, y = SURF - cam.y;
  g.fillStyle = "rgba(255,255,255,0.95)"; g.beginPath(); g.moveTo(x - 6, y - 14); g.lineTo(x + 6, y - 14); g.lineTo(x, y - 5); g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y + 1, 9, 2.5, 0, 0, 7); g.stroke();
  const bx = 24, by = 70, bw = VIEW_W - 48;
  g.fillStyle = "rgba(15,25,35,0.55)"; rrect(g, bx, by, bw, 12, 6); g.fill();
  const grd = g.createLinearGradient(bx, 0, bx + bw, 0); grd.addColorStop(0, "#8fe0a8"); grd.addColorStop(0.6, "#f2c46d"); grd.addColorStop(1, "#f08a6a");
  g.fillStyle = grd; rrect(g, bx + 2, by + 2, Math.max(8, (bw - 4) * power), 8, 4); g.fill();
  g.fillStyle = "#ffffff"; g.font = "600 10px ui-rounded, system-ui, sans-serif"; g.textAlign = "left"; g.fillText("near · common", bx + 2, by + 24); g.textAlign = "right"; g.fillText("far · deep · rare", bx + bw - 2, by + 24);
}
function drawHintPip(g, f) {
  const key = f.state === "rest" && f.tell === "gap" ? "tell" : f.state, col = { rest: "#6fcf97", tell: "#f2c94c", pull: "#eb5757", dig: "#9aa5ae", spent: "#56ccf2" }[key];
  if (!col) return; g.fillStyle = "rgba(10,20,30,0.45)"; g.beginPath(); g.arc(VIEW_W / 2, 64, 10, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(VIEW_W / 2, 64, 6.5, 0, 7); g.fill();
}
function drawDebug(g, f) {
  g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(6, 44, 190, 74); g.fillStyle = "#fff"; g.font = "9px monospace"; g.textAlign = "left"; const sp = f.ind.sp;
  [`${sp.name} ${TIER_NAMES[sp.tier]} (${sp.score}) ${f.ind.lengthCm}cm`, `${f.state}${f.tell ? "/" + f.tell : ""} t=${f.t.toFixed(1)}`, `stam ${f.S.toFixed(0)}/${f.S0.toFixed(0)} dist ${f.D.toFixed(1)}m`,
   `tension ${f.tension.toFixed(2)} strain ${(f.strain || 0).toFixed(2)}`, `time ${f.elapsed.toFixed(1)}s digs ${f.mistakes}`, `cat trust ${cat.s.trust.toFixed(1)} stage ${cat.stage}`].forEach((s, i) => g.fillText(s, 10, 56 + i * 11));
}
function hookFish(f) {
  splash(bobber.x, 12); pond.remove(f); f.state = "hooked"; hooked = f; nibbler = null;
  if (navigator.vibrate) try { navigator.vibrate([20, 30, 20]); } catch (_) {}
  if (save.baitSel !== "worm") { save.bait[save.baitSel] = Math.max(0, (save.bait[save.baitSel] || 0) - 1); if (!save.bait[save.baitSel]) save.baitSel = "worm"; refreshBait(); persist(); }
  fight = startFight(f.ind, save.up, save.fam, rnd, (bobber.x - DOCK_END - 10) / PX_PER_M);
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
  const h = hooked, ind = h.ind, sp = ind.sp;
  const j = save.journal[sp.id] || (save.journal[sp.id] = { n: 0, best: 0, seen: 0 }); const isNew = j.n === 0; j.n++; j.best = Math.max(j.best, ind.lengthCm);
  j.seen = (j.seen || 0) | (1 << when.season) | (1 << (4 + when.tod));
  const before = { tail: famOf("tail", sp.tail), body: famOf("body", sp.body), head: famOf("head", sp.head) };
  save.fam.tail[sp.tail]++; save.fam.body[sp.body]++; save.fam.head[sp.head]++; save.catches++;
  const notes = [];
  if (isNew) notes.push("New species for your journal.");
  if (famOf("tail", sp.tail) > before.tail) notes.push(`You're getting a feel for ${TAIL_NAMES[sp.tail].toLowerCase()} tails.`);
  if (famOf("body", sp.body) > before.body) notes.push(`You understand ${BODY_NAMES[sp.body].toLowerCase()} bodies a little better.`);
  if (famOf("head", sp.head) > before.head) notes.push(`You're learning how ${HEAD_NAMES[sp.head].toLowerCase()} heads behave.`);
  persist(); current = { h, ind };
  const box = $("revealArt"); box.innerHTML = ""; const w = box.clientWidth || 320; box.appendChild(fishPortrait(ind, w, Math.round(w * 0.56)));
  $("rvName").textContent = sp.name;
  const secs = fight ? fight.elapsed : 0;
  $("rvMeta").textContent = `${ind.lengthCm} cm · ${ind.weightKg} kg · landed in ${secs >= 60 ? Math.floor(secs / 60) + "m " : ""}${Math.round(secs % 60)}s`;
  const traits = []; if (ind.morph !== "normal") traits.push(ind.morph); ind.mods.forEach(m => traits.push(MODIFIERS[m].label));
  $("rvTraits").textContent = `${TAIL_NAMES[sp.tail]} tail · ${BODY_NAMES[sp.body]} body · ${HEAD_NAMES[sp.head]} head` + (traits.length ? `\nNotable: ${traits.join(", ")}` : "");
  $("rvBuyer").textContent = `Buyer: "${buyerLine(ind)}"`;
  const st = donationStatus(save.museum, ind);
  $("rvMuseum").textContent = st === "new" ? "Museum: they don't have one of these yet." : st === "finer" ? "Museum: finer than the one in its tank." : "Museum: their tank already has a finer one.";
  $("donateBtn").disabled = st === "worse"; $("donateBtn").textContent = st === "worse" ? "Donate (have better)" : "Donate";
  $("rvNotes").innerHTML = notes.map(n => `<div>${n}</div>`).join("");
  $("sellBtn").textContent = `Sell for ${ind.value}`;
  $("feedBtn").classList.toggle("hidden", !(cat.present && !["flee", "walkout", "away", "fetchout"].includes(cat.mode)));
  $("reveal").classList.remove("hidden");
}
function closeReveal(action) {
  if (!current) return;
  const ind = current.ind, sp = ind.sp;
  if (action === "sell") { save.coins += ind.value; say("Sold.", 2); }
  else if (action === "feed") { cat.onFed(ind); say(cat.companion ? "The cat eats happily beside you." : "The cat takes the fish and eats it, watching you.", 4); }
  else if (action === "donate") { const r = donate(save.museum, ind); if (r.ok) { say(`Curator: ${curatorNote(ind)}`, 6); r.unlocked.forEach((m, i) => setTimeout(() => say(m.text, 6), 6200 * (i + 1))); } }
  else { save.fam.tail[sp.tail]++; save.fam.body[sp.body]++; save.fam.head[sp.head]++;
    const f = current.h; f.state = "flee"; f.cool = 8; f.x = DOCK_END + 30; f.y = SURF + 20; f.tx = f.x + 160; f.ty = f.y + 60; f.home = 500; pond.fish.push(f);
    say("It swims off slowly. You watched how it moved.", 3); }
  persist(); refreshCoins(); $("reveal").classList.add("hidden");
  current = null; hooked = null; fight = null; setPhase("idle");
}
$("sellBtn").onclick = () => closeReveal("sell");
$("releaseBtn").onclick = () => closeReveal("release");
$("feedBtn").onclick = () => closeReveal("feed");
$("donateBtn").onclick = () => closeReveal("donate");

// ---------- tackle ----------
function refreshCoins() { $("coins").textContent = save.coins.toLocaleString(); }
function renderTackle() {
  $("tackleList").innerHTML = "";
  UPGRADES.forEach(u => {
    const lvl = save.up[u.key], max = lvl >= MAX_LEVEL, cost = max ? 0 : upgradeCost(u.key, lvl + 1);
    const row = document.createElement("div"); row.className = "upg";
    row.innerHTML = `<div><div>${u.name} <span class="pips">${"●".repeat(lvl)}${"○".repeat(MAX_LEVEL - lvl)}</span></div><div class="desc">${u.desc}</div></div>`;
    const b = document.createElement("button"); b.textContent = max ? "Maxed" : `${cost}`; b.disabled = max || save.coins < cost;
    b.onclick = () => { if (save.coins >= cost && !max) { save.coins -= cost; save.up[u.key]++; persist(); refreshCoins(); renderTackle(); } };
    row.appendChild(b); $("tackleList").appendChild(row);
  });
  const bl = document.createElement("div"); bl.innerHTML = "<h3>Bait</h3>";
  Object.entries(BAIT_TYPES).forEach(([k, b]) => { const n = k === "worm" ? "∞" : (save.bait[k] || 0); const d = document.createElement("div"); d.className = "upg"; d.innerHTML = `<div><div>${b.name} <span class="muted">× ${n}</span></div><div class="desc">${b.desc}</div></div>`; bl.appendChild(d); });
  const note = document.createElement("p"); note.className = "muted"; note.textContent = "Special bait can't be bought."; bl.appendChild(note); $("tackleList").appendChild(bl);
}
$("tackleBtn").onclick = () => { renderTackle(); $("tackle").classList.remove("hidden"); };
function refreshBait() {
  const sel = $("baitSelect"); sel.innerHTML = "";
  Object.entries(BAIT_TYPES).forEach(([k, b]) => { const n = k === "worm" ? null : (save.bait[k] || 0); if (n === 0 && save.baitSel !== k) return;
    const o = document.createElement("option"); o.value = k; o.textContent = n == null ? b.name : `${b.name} × ${n}`; sel.appendChild(o); });
  sel.value = save.baitSel;
}
$("baitSelect").onchange = e => { save.baitSel = e.target.value; persist(); };

// ---------- journal ----------
const thumbCache = {};
function speciesThumb(sp, w = 64, h = 40) { const k = sp.id + ":" + w; return thumbCache[k] || (thumbCache[k] = fishPortrait({ sp, mods: [], morph: "normal", seed: 1, sizeF: 1, lengthCm: 40 }, w, h)); }
function cloneCanvas(src) { const c = document.createElement("canvas"); c.width = src.width; c.height = src.height; c.getContext("2d").drawImage(src, 0, 0); return c; }
function tabs(el, active, onPick, extra) {
  el.innerHTML = "";
  BIOMES.forEach((b, i) => { const t = document.createElement("button"); t.textContent = b.spot; if (i === active) t.className = "on"; t.onclick = () => onPick(i); el.appendChild(t); });
  if (extra) { const t = document.createElement("button"); t.textContent = extra; if (active === -1) t.className = "on"; t.onclick = () => onPick(-1); el.appendChild(t); }
  const on = el.querySelector(".on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
}
let jBiome = 2, jSel = null;
function renderJournal() {
  $("jCount").textContent = `${Object.keys(save.journal).length} / 1000`;
  tabs($("jTabs"), jBiome, i => { jBiome = i; jSel = null; renderJournal(); }, "Field notes");
  const grid = $("jGrid"), d = $("jDetail"); grid.innerHTML = ""; d.innerHTML = "";
  if (jBiome === -1) { grid.style.display = "block"; grid.innerHTML = fieldNotesHTML(); return; }
  grid.style.display = "grid";
  SPECIES.filter(s => s.biome === jBiome).forEach(sp => {
    const c = document.createElement("div"), e = save.journal[sp.id]; c.className = "cell" + (e ? " found" : "") + (jSel === sp.id ? " sel" : "");
    if (e) { c.appendChild(cloneCanvas(speciesThumb(sp))); c.onclick = () => { jSel = sp.id; renderJournal(); }; } else c.textContent = "?"; grid.appendChild(c);
  });
  if (jSel == null) { d.innerHTML = "<p class='muted'>Tap a fish you've caught to read about it.</p>"; return; }
  const sp = SPECIES[jSel], e = save.journal[sp.id], n = (k, i) => famOf(k, i) >= 1;
  const seasons = SEASON_NAMES.filter((_, i) => e.seen & (1 << i)), tods = TIMES.filter((_, i) => e.seen & (1 << (4 + i)));
  const row = document.createElement("div"); row.className = "row"; row.appendChild(cloneCanvas(speciesThumb(sp)));
  const info = document.createElement("div");
  info.innerHTML = `<h4>${sp.name}</h4><div class="muted">${TAIL_NAMES[sp.tail]} tail · ${BODY_NAMES[sp.body]} body · ${HEAD_NAMES[sp.head]} head</div>
    <div class="muted">Caught ${e.n}× · biggest ${e.best} cm${seasons.length ? ` · seen in ${seasons.join(", ")}, at ${tods.join(", ")}` : ""}</div>
    ${n("tail", sp.tail) ? `<div class="note">${PART_NOTES.tail[sp.tail]}</div>` : ""}${n("body", sp.body) ? `<div class="note">${PART_NOTES.body[sp.body]}</div>` : ""}${n("head", sp.head) ? `<div class="note">${PART_NOTES.head[sp.head]}</div>` : ""}`;
  row.appendChild(info); d.appendChild(row);
}
function fieldNotesHTML() {
  const sec = (title, kind, names) => { const rows = names.map((nm, i) => famOf(kind, i) >= 1 ? `<div class="note"><b>${nm}:</b> ${PART_NOTES[kind][i]}</div>` : "").join(""); return `<h3>${title}</h3>${rows || "<p class='muted'>Nothing yet.</p>"}`; };
  let catNote = "";
  if (cat && cat.s.met) catNote = `<h3>The cat</h3><div class="note">${["Watches from the grass. Bolts at the slightest splash.", "Sits by the tree now. Doesn't like it when fish thrash.", "Comes onto the dock. Might let you scratch its ears.", "Stays by your side. Its ears twitch just before a fish pulls. Brings you bait."][cat.stage]}</div>`;
  return `<h3>Casting</h3><div class="note">The farther you cast, the deeper the water and the rarer the fish. Common fish stay close to the dock.</div>` + sec("Tails", "tail", TAIL_NAMES) + sec("Bodies", "body", BODY_NAMES) + sec("Heads", "head", HEAD_NAMES) + catNote;
}
$("journalBtn").onclick = () => { jBiome = save.spot; jSel = null; $("journal").classList.remove("hidden"); renderJournal(); };
$("museumBtn").onclick = () => openMuseumPlace();
$("mvBack").onclick = () => closeMuseumPlace();
$("tvBack").onclick = () => { $("tankView").classList.add("hidden"); MV.big = null; };

// ---------- more / settings ----------
$("moreBtn").onclick = () => { $("optHints").checked = save.settings.hints; $("optDebug").checked = save.settings.debug; $("optTier").value = String(save.settings.tier); refreshBait(); $("more").classList.remove("hidden"); };
$("optHints").onchange = e => { save.settings.hints = e.target.checked; persist(); };
$("optDebug").onchange = e => { save.settings.debug = e.target.checked; persist(); };
$("optTier").onchange = e => { save.settings.tier = parseInt(e.target.value, 10); persist(); pond.populate(pondCtx()); };
$("devCoins").onclick = () => { save.coins += 500; persist(); refreshCoins(); };
$("devMax").onclick = () => { UPGRADES.forEach(u => save.up[u.key] = MAX_LEVEL); persist(); };
$("devCat").onclick = () => { cat.adjust(25); persist(); };
$("devBait").onclick = () => { save.bait.grub += 3; save.bait.minnow += 3; save.bait.beetle += 3; persist(); refreshBait(); };
$("devTime").onclick = () => { save.clock += 180; when = clockInfo(save.clock); persist(); };
$("devSeason").onclick = () => { save.clock += SEASON_DAYS * DAY_MIN; persist(); };
$("devDonate").onclick = () => { for (let i = 0; i < 5; i++) { const sp = pickSpecies(spawnWeights(save.spot, "clear", -1, 700), rnd); donate(save.museum, makeIndividual(sp, rnd)); } persist(); say("Five specimens arrived at the museum.", 3); };
let resetArmed = false;
$("devReset").onclick = () => {
  if (!resetArmed) { resetArmed = true; $("devReset").textContent = "Tap again to reset"; setTimeout(() => { resetArmed = false; $("devReset").textContent = "Reset save"; }, 3000); return; }
  save = freshSave(); persist(); location.reload();
};
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => $(b.dataset.close).classList.add("hidden"));
document.querySelectorAll(".sheet").forEach(m => m.addEventListener("pointerdown", e => { if (e.target === m && m.id !== "reveal") m.classList.add("hidden"); }));
BIOMES.forEach((b, i) => { const o = document.createElement("option"); o.value = i; o.textContent = b.spot; $("spotSelect").appendChild(o); });
$("spotSelect").value = save.spot;
$("spotSelect").onchange = e => { save.spot = parseInt(e.target.value, 10); persist(); if (!["fight", "landing", "reveal"].includes(phase)) { bobber = null; nibbler = null; setPhase("idle"); } pond.populate(pondCtx()); };
function refreshWeather() { $("weatherBtn").textContent = save.weather === "rain" ? (when.season === 3 ? "Snow" : "Rain") : "Clear"; }
$("weatherBtn").onclick = e => { e.preventDefault(); save.weather = save.weather === "rain" ? "clear" : "rain"; persist(); refreshWeather(); };

// ---------- boot ----------
resize();
pond = new Pond(rnd); pond.populate(pondCtx());
cat = new Cat(save, rnd, say); cat.offline(Date.now()); persist();
initAmbient(); refreshCoins(); refreshWeather(); refreshBait(); setPhase("idle");
requestAnimationFrame(frame);
