// ============================================================
// museumview.js — the museum as a place: an illustrated hall, a wing
// for each fishing spot, a tank for every specimen you've donated.
// Tap a tank to see that fish swimming up close, with its plaque.
// ============================================================
const MV = { open: false, wing: 2, tanks: [], big: null, raf: 0 };

function drawHall(c, w, h, t) {
  const g = c.getContext("2d"), dpr = c.width / w; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineJoin = "round"; g.lineCap = "round";
  // warm wallpaper with stripes
  const wall = g.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, "#f3dcb5"); wall.addColorStop(1, "#e7c592"); g.fillStyle = wall; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(190,130,80,0.12)"; for (let x = 0; x < w; x += 22) g.fillRect(x, 0, 9, h * 0.72);
  // arched windows with sky
  [[w * 0.14], [w * 0.86]].forEach(([x]) => {
    g.fillStyle = "#7a5233"; g.beginPath(); g.moveTo(x - 30, h * 0.62); g.lineTo(x - 30, h * 0.24); g.arc(x, h * 0.24, 30, Math.PI, 0); g.lineTo(x + 30, h * 0.62); g.closePath(); g.fill();
    const sky = g.createLinearGradient(0, h * 0.1, 0, h * 0.6); sky.addColorStop(0, "#8fd3f4"); sky.addColorStop(1, "#e6f6fc"); g.fillStyle = sky;
    g.beginPath(); g.moveTo(x - 24, h * 0.6); g.lineTo(x - 24, h * 0.25); g.arc(x, h * 0.25, 24, Math.PI, 0); g.lineTo(x + 24, h * 0.6); g.closePath(); g.fill();
    g.fillStyle = "#fff"; [[x - 8, h * 0.3, 7], [x + 2, h * 0.28, 9], [x + 12, h * 0.31, 6]].forEach(([a, b, r]) => { g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); });
    g.strokeStyle = "#7a5233"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, h * 0.13); g.lineTo(x, h * 0.6); g.moveTo(x - 24, h * 0.42); g.lineTo(x + 24, h * 0.42); g.stroke();
  });
  // wainscot + floor
  g.fillStyle = "#8f5c36"; g.fillRect(0, h * 0.66, w, h * 0.06); g.fillStyle = "#a56c41"; g.fillRect(0, h * 0.72, w, h * 0.28);
  g.strokeStyle = "rgba(60,35,20,0.35)"; g.lineWidth = 1.5; for (let x = -20; x < w + 40; x += 34) { g.beginPath(); g.moveTo(x, h * 0.72); g.lineTo(x - 24, h); g.stroke(); }
  // hanging lamps
  [w * 0.32, w * 0.68].forEach(x => { g.strokeStyle = "#3a2a22"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * 0.12); g.stroke();
    g.fillStyle = "#2f5e4e"; g.beginPath(); g.moveTo(x - 14, h * 0.2); g.quadraticCurveTo(x, h * 0.06, x + 14, h * 0.2); g.closePath(); g.fill();
    const lg = g.createRadialGradient(x, h * 0.22, 2, x, h * 0.22, 60); lg.addColorStop(0, "rgba(255,230,150,0.55)"); lg.addColorStop(1, "rgba(255,230,150,0)"); g.fillStyle = lg; g.fillRect(x - 60, h * 0.1, 120, 120); });
  // big centre tank on a stand, with a fish from the collection
  const tx = w / 2, ty = h * 0.47, tw = Math.min(170, w * 0.46), th = h * 0.36;
  g.fillStyle = "#6b4528"; g.strokeStyle = "#3a2a22"; g.lineWidth = 2.5; rrect(g, tx - tw / 2 - 6, ty + th / 2, tw + 12, h * 0.2, 4); g.fill(); g.stroke();
  drawTank(g, tx - tw / 2, ty - th / 2, tw, th, MV.hero, t, 0.9);
  // sign
  g.fillStyle = "#7a5233"; g.strokeStyle = "#3a2a22"; rrect(g, tx - 70, 8, 140, 26, 6); g.fill(); g.stroke();
  g.fillStyle = "#fbe7c2"; g.font = "600 14px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Lakeside Museum", tx, 21.5);
  // potted plants either side
  [w * 0.1, w * 0.9].forEach(x => { g.fillStyle = "#4f9a44"; [[-8, -30, 10], [6, -36, 11], [0, -24, 10], [10, -24, 8], [-10, -20, 8]].forEach(([a, b, r]) => { g.beginPath(); g.arc(x + a, h * 0.86 + b, r, 0, 7); g.fill(); });
    g.fillStyle = "#c56d3f"; g.strokeStyle = "#3a2a22"; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 13, h * 0.84); g.lineTo(x + 13, h * 0.84); g.lineTo(x + 10, h * 0.96); g.lineTo(x - 10, h * 0.96); g.closePath(); g.fill(); g.stroke(); });
}
// a tank: wooden frame, water, sand, plant, bubbles, and a fish swimming back and forth
function drawTank(g, x, y, w, h, ind, t, fill = 0.7) {
  g.save(); g.lineJoin = "round";
  const wg = g.createLinearGradient(0, y, 0, y + h); wg.addColorStop(0, "#9fe0f6"); wg.addColorStop(1, "#3b8fcb");
  g.fillStyle = wg; rrect(g, x, y, w, h, 6); g.fill();
  g.save(); rrect(g, x, y, w, h, 6); g.clip();
  g.fillStyle = "#e9d3a0"; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + h * 0.84); g.quadraticCurveTo(x + w / 2, y + h * 0.78, x + w, y + h * 0.86); g.lineTo(x + w, y + h); g.closePath(); g.fill();
  g.strokeStyle = "#3f8f4a"; g.lineWidth = 3; g.lineCap = "round"; [[0.12, 0.42], [0.18, 0.3], [0.86, 0.36]].forEach(([a, k], i) => { g.beginPath(); const bx = x + w * a, by = y + h * 0.86;
    g.moveTo(bx, by); g.quadraticCurveTo(bx - 6 + Math.sin(t * 1.2 + i) * 3, by - h * k * 0.5, bx + Math.sin(t + i) * 4, by - h * k); g.stroke(); });
  g.fillStyle = "rgba(255,255,255,0.65)"; for (let i = 0; i < 4; i++) { const bt = (t * 0.25 + i * 0.27) % 1; g.beginPath(); g.arc(x + w * 0.8 + Math.sin(bt * 9 + i) * 3, y + h * (0.85 - bt * 0.8), 1.6, 0, 7); g.fill(); }
  if (ind) {
    const len = 130, sc = Math.min(w * fill / len, h * 0.7 / 70) * Math.min(1, 0.55 + displayScale(ind) * 0.5);
    const span = Math.max(0, w / 2 - len * sc * 0.5 - 6), p = (t * 0.18 + (ind.seed % 100) / 100) % 2, dir = p < 1 ? 1 : -1, u = p < 1 ? p : 2 - p, ease = (1 - Math.cos(u * Math.PI)) / 2;
    drawFishV(g, ind, { x: x + w / 2 - span + ease * 2 * span, y: y + h * 0.46 + Math.sin(t * 1.3) * h * 0.05, scale: sc, facing: dir, phase: t * 6, amp: 0.7 });
  }
  g.fillStyle = "rgba(255,255,255,0.18)"; g.beginPath(); g.moveTo(x + w * 0.08, y); g.lineTo(x + w * 0.2, y); g.lineTo(x + w * 0.05, y + h); g.lineTo(x - w * 0.07, y + h); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = "#3a2a22"; g.lineWidth = 2.5; rrect(g, x, y, w, h, 6); g.stroke();
  g.fillStyle = "#7a5233"; rrect(g, x - 3, y - 6, w + 6, 8, 3); g.fill(); g.stroke();
  g.restore();
}

function openMuseumPlace() {
  MV.open = true; MV.wing = save.spot;
  const recs = Object.values(save.museum.specimens); MV.hero = recs.length ? specimenInd(recs[recs.length - 1]) : null;
  $("museumPlace").classList.remove("hidden"); renderMuseumPlace(); loopMuseum();
}
function closeMuseumPlace() { MV.open = false; cancelAnimationFrame(MV.raf); $("museumPlace").classList.add("hidden"); $("tankView").classList.add("hidden"); MV.big = null; }
function sizeCanvas(c, w, h) { const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + "px"; c.style.height = h + "px"; }
function renderMuseumPlace() {
  const M = save.museum, count = Object.keys(M.specimens).length, nx = nextMilestone(M);
  const hall = $("hallCanvas"), hw = hall.parentElement.clientWidth || 360; sizeCanvas(hall, hw, Math.round(hw * 0.62));
  $("mvCount").textContent = `${count} of 1000 species on display`;
  $("mvNext").textContent = nx ? `Next gift for your dock at ${nx.at} donations` : "Every gift has been given. Thank you!";
  const wings = $("mvWings"); wings.innerHTML = "";
  BIOMES.forEach((b, i) => { const n = SPECIES.filter(s => s.biome === i && M.specimens[s.id]).length; const bt = document.createElement("button"); bt.className = "wing" + (i === MV.wing ? " on" : "");
    bt.innerHTML = `${b.spot}<small>${n} / 100</small>`; bt.onclick = () => { MV.wing = i; renderMuseumPlace(); }; wings.appendChild(bt); });
  const on = wings.querySelector(".on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
  const grid = $("mvTanks"); grid.innerHTML = ""; MV.tanks = [];
  const recs = SPECIES.filter(s => s.biome === MV.wing && M.specimens[s.id]).map(s => M.specimens[s.id]);
  recs.forEach(rec => {
    const ind = specimenInd(rec), card = document.createElement("button"); card.className = "tank";
    const cv2 = document.createElement("canvas"); card.appendChild(cv2);
    const label = document.createElement("div"); label.className = "plaque"; label.innerHTML = `${ind.sp.name}<span>${starText(stars(ind.grade))}</span>`; card.appendChild(label);
    card.onclick = () => openTank(rec); grid.appendChild(card); MV.tanks.push({ c: cv2, ind });
  });
  const empty = document.createElement("div"); empty.className = "tank empty";
  empty.innerHTML = recs.length < 100 ? `<div>${100 - recs.length} empty tanks</div><small>Catch and donate fish from ${BIOMES[MV.wing].spot} to fill them.</small>` : "<div>This wing is complete!</div>";
  grid.appendChild(empty);
  requestAnimationFrame(() => MV.tanks.forEach(tk => { const w = tk.c.parentElement.clientWidth - 12; sizeCanvas(tk.c, w, Math.round(w * 0.66)); }));
}
function openTank(rec) {
  const ind = specimenInd(rec); MV.big = ind;
  const traits = []; if (ind.morph !== "normal") traits.push(ind.morph); ind.mods.forEach(m => traits.push(MODIFIERS[m].label));
  $("tvName").textContent = ind.sp.name; $("tvStars").textContent = starText(stars(ind.grade));
  $("tvMeta").textContent = `${ind.lengthCm} cm · ${ind.weightKg} kg · from ${BIOMES[ind.sp.biome].spot}`;
  $("tvParts").textContent = `${TAIL_NAMES[ind.sp.tail]} tail · ${BODY_NAMES[ind.sp.body]} body · ${HEAD_NAMES[ind.sp.head]} head${traits.length ? " · " + traits.join(", ") : ""}`;
  $("tvNote").textContent = "Curator: " + curatorNote(ind).replace(/^[★☆]+\s+/, "");
  const p = speciesPrefs(ind.sp), j = save.journal[ind.sp.id];
  $("tvHabits").textContent = j && j.seen ? `You've caught it in ${SEASON_NAMES.filter((_, i) => j.seen & (1 << i)).join(", ")}, at ${TIMES.filter((_, i) => j.seen & (1 << (4 + i))).join(", ")}.` : "";
  $("tankView").classList.remove("hidden");
  const c = $("tankCanvas"), w = c.parentElement.clientWidth; sizeCanvas(c, w, Math.round(w * 0.7));
}
function loopMuseum() {
  if (!MV.open) return;
  const t = performance.now() / 1000;
  const hall = $("hallCanvas"); if (hall.style.width) drawHall(hall, parseFloat(hall.style.width), parseFloat(hall.style.height), t);
  MV.tanks.forEach(tk => { if (!tk.c.style.width) return; const r = tk.c.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    const w = parseFloat(tk.c.style.width), h = parseFloat(tk.c.style.height), g = tk.c.getContext("2d"), d = tk.c.width / w; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); drawTank(g, 2, 6, w - 4, h - 8, tk.ind, t); });
  if (MV.big) { const c = $("tankCanvas"), w = parseFloat(c.style.width), h = parseFloat(c.style.height), g = c.getContext("2d"), d = c.width / w; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); drawTank(g, 4, 10, w - 8, h - 14, MV.big, t, 0.75); }
  MV.raf = requestAnimationFrame(loopMuseum);
}
