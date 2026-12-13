// ============================================================
// museumview.js — the museum as a place: an illustrated hall, a wing for each
// fishing spot (plus Mysteries), and shared tanks where similar species swim
// together. Tap a tank to watch it up close and read every plaque.
// ============================================================
const MV = { open: false, wing: 2, tanks: [], big: null, raf: 0 };
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function drawHall(c, w, h, t) {
  const g = c.getContext("2d"), dpr = c.width / w; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineJoin = "round"; g.lineCap = "round";
  const wall = g.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, "#f3dcb5"); wall.addColorStop(1, "#e7c592"); g.fillStyle = wall; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(190,130,80,0.12)"; for (let x = 0; x < w; x += 22) g.fillRect(x, 0, 9, h * 0.72);
  [w * 0.14, w * 0.86].forEach(x => {
    g.fillStyle = "#7a5233"; g.beginPath(); g.moveTo(x - 30, h * 0.62); g.lineTo(x - 30, h * 0.24); g.arc(x, h * 0.24, 30, Math.PI, 0); g.lineTo(x + 30, h * 0.62); g.closePath(); g.fill();
    const sky = g.createLinearGradient(0, h * 0.1, 0, h * 0.6); sky.addColorStop(0, "#8fd3f4"); sky.addColorStop(1, "#e6f6fc"); g.fillStyle = sky;
    g.beginPath(); g.moveTo(x - 24, h * 0.6); g.lineTo(x - 24, h * 0.25); g.arc(x, h * 0.25, 24, Math.PI, 0); g.lineTo(x + 24, h * 0.6); g.closePath(); g.fill();
    g.fillStyle = "#fff"; [[x - 8, h * 0.3, 7], [x + 2, h * 0.28, 9], [x + 12, h * 0.31, 6]].forEach(([a, b, r]) => { g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); });
    g.strokeStyle = "#7a5233"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, h * 0.13); g.lineTo(x, h * 0.6); g.moveTo(x - 24, h * 0.42); g.lineTo(x + 24, h * 0.42); g.stroke();
  });
  g.fillStyle = "#8f5c36"; g.fillRect(0, h * 0.66, w, h * 0.06); g.fillStyle = "#a56c41"; g.fillRect(0, h * 0.72, w, h * 0.28);
  g.strokeStyle = "rgba(60,35,20,0.35)"; g.lineWidth = 1.5; for (let x = -20; x < w + 40; x += 34) { g.beginPath(); g.moveTo(x, h * 0.72); g.lineTo(x - 24, h); g.stroke(); }
  [w * 0.32, w * 0.68].forEach(x => { g.strokeStyle = "#3a2a22"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h * 0.12); g.stroke();
    g.fillStyle = "#2f5e4e"; g.beginPath(); g.moveTo(x - 14, h * 0.2); g.quadraticCurveTo(x, h * 0.06, x + 14, h * 0.2); g.closePath(); g.fill();
    const lg = g.createRadialGradient(x, h * 0.22, 2, x, h * 0.22, 60); lg.addColorStop(0, "rgba(255,230,150,0.55)"); lg.addColorStop(1, "rgba(255,230,150,0)"); g.fillStyle = lg; g.fillRect(x - 60, h * 0.1, 120, 120); });
  const tx = w / 2, ty = h * 0.47, tw = Math.min(180, w * 0.48), th = h * 0.36;
  g.fillStyle = "#6b4528"; g.strokeStyle = "#3a2a22"; g.lineWidth = 2.5; rrect(g, tx - tw / 2 - 6, ty + th / 2, tw + 12, h * 0.2, 4); g.fill(); g.stroke();
  drawTank(g, tx - tw / 2, ty - th / 2, tw, th, MV.hero || [], t);
  g.fillStyle = "#7a5233"; g.strokeStyle = "#3a2a22"; rrect(g, tx - 70, 8, 140, 26, 6); g.fill(); g.stroke();
  g.fillStyle = "#fbe7c2"; g.font = "600 14px ui-rounded, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Lakeside Museum", tx, 21.5);
  [w * 0.1, w * 0.9].forEach(x => { g.fillStyle = "#4f9a44"; [[-8, -30, 10], [6, -36, 11], [0, -24, 10], [10, -24, 8], [-10, -20, 8]].forEach(([a, b, r]) => { g.beginPath(); g.arc(x + a, h * 0.86 + b, r, 0, 7); g.fill(); });
    g.fillStyle = "#c56d3f"; g.strokeStyle = "#3a2a22"; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 13, h * 0.84); g.lineTo(x + 13, h * 0.84); g.lineTo(x + 10, h * 0.96); g.lineTo(x - 10, h * 0.96); g.closePath(); g.fill(); g.stroke(); });
}
// a tank with several fish swimming back and forth in their own lanes
function drawTank(g, x, y, w, h, inds, t, mystery) {
  g.save(); g.lineJoin = "round";
  const wg = g.createLinearGradient(0, y, 0, y + h); wg.addColorStop(0, mystery ? "#b9b2e6" : "#9fe0f6"); wg.addColorStop(1, mystery ? "#4b3f8f" : "#3b8fcb");
  g.fillStyle = wg; rrect(g, x, y, w, h, 6); g.fill();
  g.save(); rrect(g, x, y, w, h, 6); g.clip();
  g.fillStyle = "#e9d3a0"; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + h * 0.86); g.quadraticCurveTo(x + w / 2, y + h * 0.8, x + w, y + h * 0.88); g.lineTo(x + w, y + h); g.closePath(); g.fill();
  g.strokeStyle = "#3f8f4a"; g.lineWidth = 3; g.lineCap = "round";
  [[0.1, 0.42], [0.16, 0.3], [0.88, 0.36], [0.6, 0.22]].forEach(([a, k], i) => { const bx = x + w * a, by = y + h * 0.88; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx - 6 + Math.sin(t * 1.2 + i) * 3, by - h * k * 0.5, bx + Math.sin(t + i) * 4, by - h * k); g.stroke(); });
  g.fillStyle = "rgba(255,255,255,0.65)"; for (let i = 0; i < 4; i++) { const bt = (t * 0.25 + i * 0.27) % 1; g.beginPath(); g.arc(x + w * 0.82 + Math.sin(bt * 9 + i) * 3, y + h * (0.86 - bt * 0.8), 1.6, 0, 7); g.fill(); }
  const n = inds.length, base = Math.min(w * 0.36, h * 0.5 / Math.max(1, Math.sqrt(n) * 0.75)) / FW;
  inds.forEach((ind, i) => {
    const sc = Math.max(0.35, base * (0.65 + displayScale(ind) * 0.45)), half = FW * sc / 2;
    const span = Math.max(0, w / 2 - half - 4), sp = 0.07 + ((ind.seed >> 3) % 7) * 0.012, p = (t * sp + ((ind.seed % 97) / 97) * 2) % 2, dir = p < 1 ? 1 : -1, u = p < 1 ? p : 2 - p, e = (1 - Math.cos(u * Math.PI)) / 2;
    const lane = n === 1 ? 0.46 : 0.18 + 0.62 * ((i + 0.5) / n);
    drawFish(g, composeFish(ind), x + w / 2 - span + e * 2 * span, y + h * lane + Math.sin(t * 1.3 + i) * h * 0.03, { scale: sc, facing: dir, phase: t * 6 + i, amp: 0.7 });
  });
  g.fillStyle = "rgba(255,255,255,0.16)"; g.beginPath(); g.moveTo(x + w * 0.08, y); g.lineTo(x + w * 0.2, y); g.lineTo(x + w * 0.05, y + h); g.lineTo(x - w * 0.07, y + h); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = "#3a2a22"; g.lineWidth = 2.5; rrect(g, x, y, w, h, 6); g.stroke();
  g.fillStyle = "#7a5233"; rrect(g, x - 3, y - 6, w + 6, 8, 3); g.fill(); g.stroke();
  g.restore();
}

function openMuseumPlace() {
  MV.open = true; MV.wing = save.spot;
  const recs = Object.values(save.museum.specimens).filter(r => originKnown(r.id)).slice(-5); MV.hero = recs.map(specimenInd);
  $("museumPlace").classList.remove("hidden"); renderMuseumPlace(); loopMuseum();
}
function closeMuseumPlace() { MV.open = false; cancelAnimationFrame(MV.raf); $("museumPlace").classList.add("hidden"); $("tankView").classList.add("hidden"); MV.big = null; }
function sizeCanvas(c, w, h) { const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + "px"; c.style.height = h + "px"; }
function renderMuseumPlace() {
  const M = save.museum, count = Object.keys(M.specimens).length, nx = nextMilestone(M);
  const hall = $("hallCanvas"), hw = hall.parentElement.clientWidth || 360; sizeCanvas(hall, hw, Math.round(hw * 0.62));
  $("mvCount").textContent = `${count} specimens on display`;
  $("mvNext").textContent = nx ? `Next gift for your dock at ${nx.at} donations` : "Every gift has been given. Thank you!";
  const wings = $("mvWings"); wings.innerHTML = "";
  const mysteries = museumTanks("mystery").reduce((s, t) => s + t.recs.length, 0);
  const list = (mysteries ? ["mystery"] : []).concat(DOCK_ORDER);
  list.forEach(w => {
    const bt = document.createElement("button"), visited = w === "mystery" || save.progress.unlocked.includes(w);
    const n = w === "mystery" ? mysteries : Object.values(M.specimens).filter(r => SPECIES[r.id].biome === w && originKnown(r.id)).length;
    bt.className = "wing" + (w === MV.wing ? " on" : "") + (w === "mystery" ? " myst" : "");
    bt.innerHTML = w === "mystery" ? `Mysteries<small>${n} unplaced</small>` : visited ? `${BIOMES[w].spot}<small>${n} / 100</small>` : `Unknown waters<small>${n} / 100</small>`;
    bt.onclick = () => { MV.wing = w; renderMuseumPlace(); }; wings.appendChild(bt);
  });
  const on = wings.querySelector(".on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
  const grid = $("mvTanks"); grid.innerHTML = ""; MV.tanks = [];
  const tanks = museumTanks(MV.wing);
  tanks.forEach(tk => {
    const inds = tk.recs.map(specimenInd), card = document.createElement("button"); card.className = "tank" + (MV.wing === "mystery" ? " mysteryTank" : "");
    const cv2 = document.createElement("canvas"); card.appendChild(cv2);
    const label = document.createElement("div"); label.className = "plaque"; label.innerHTML = `${tk.name}<span>${inds.length} species</span>`; card.appendChild(label);
    card.onclick = () => openTank(tk); grid.appendChild(card); MV.tanks.push({ c: cv2, inds });
  });
  const empty = document.createElement("div"); empty.className = "tank empty";
  if (MV.wing === "mystery") empty.innerHTML = "<div>Fish you can't place yet.</div><small>Catch fish at their home dock and you'll start to recognise them.</small>";
  else { const fullTanks = 10 - tanks.length; empty.innerHTML = fullTanks ? `<div>${fullTanks} empty tanks</div><small>Each tank holds about ten related species.</small>` : "<div>Every tank has residents!</div>"; }
  grid.appendChild(empty);
  requestAnimationFrame(() => MV.tanks.forEach(tk => { const w = tk.c.parentElement.clientWidth - 12; sizeCanvas(tk.c, w, Math.round(w * 0.7)); }));
}
function openTank(tk) {
  const inds = tk.recs.map(specimenInd); MV.big = { inds, mystery: MV.wing === "mystery" };
  $("tvName").textContent = tk.name; $("tvSub").textContent = `${inds.length} species living together`;
  const list = $("tvList"); list.innerHTML = "";
  inds.sort((a, b) => b.grade - a.grade).forEach(ind => {
    const traits = []; if (ind.morph !== "normal") traits.push(ind.morph === "variant" ? "rare colouring" : ind.morph); ind.mods.forEach(m => traits.push(MODIFIERS[m].label));
    const row = document.createElement("div"); row.className = "plaqueRow"; row.appendChild(fishThumb(ind, 96, 60));
    const info = document.createElement("div");
    info.innerHTML = `<b>${displayName(ind.sp)}</b> <span class="stars">${starText(stars(ind.grade))}</span><div class="muted">${ind.lengthCm} cm · from ${displayHome(ind.sp)}${traits.length ? " · " + traits.join(", ") : ""}</div><div class="curator">${curatorNote(ind).replace(/^[★☆]+\s+/, "")}</div>`;
    row.appendChild(info); list.appendChild(row);
  });
  $("tankView").classList.remove("hidden"); $("tankView").scrollTop = 0;
  const c = $("tankCanvas"), w = c.parentElement.clientWidth; sizeCanvas(c, w, Math.round(w * 0.72));
}
function loopMuseum() {
  if (!MV.open) return;
  const t = performance.now() / 1000, hall = $("hallCanvas");
  if (hall.style.width) drawHall(hall, parseFloat(hall.style.width), parseFloat(hall.style.height), t);
  MV.tanks.forEach(tk => { if (!tk.c.style.width) return; const r = tk.c.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    const w = parseFloat(tk.c.style.width), h = parseFloat(tk.c.style.height), g = tk.c.getContext("2d"), d = tk.c.width / w; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); drawTank(g, 2, 6, w - 4, h - 8, tk.inds, t, MV.wing === "mystery"); });
  if (MV.big) { const c = $("tankCanvas"); if (c.style.width) { const w = parseFloat(c.style.width), h = parseFloat(c.style.height), g = c.getContext("2d"), d = c.width / w; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); drawTank(g, 4, 10, w - 8, h - 14, MV.big.inds, t, MV.big.mystery); } }
  MV.raf = requestAnimationFrame(loopMuseum);
}
