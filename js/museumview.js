// ============================================================
// museumview.js — the museum as a place, in pixel art.
// A hall with wallpaper, windows, lamps and a display tank; a wing for each
// dock (plus Mysteries); shared tanks where related species swim together.
// Everything is drawn at low resolution and scaled up crisply.
// ============================================================
const MV = { open: false, wing: 2, tanks: [], big: null, raf: 0, hero: [] };
const HALL_W = 216, HALL_H = 136, CARD_W = 104, CARD_H = 74, BIG_W = 200, BIG_H = 136;
const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };

// tiny 3x5 pixel font for the sign
const FONT = { L: "100100100100111", A: "010101111101101", K: "101101110101101", E: "111100110100111", S: "011100010001110", I: "111010010010111", D: "110101101101110", M: "101111111101101", U: "101101101101111", " ": "000000000000000" };
function pixText(g, text, x, y, col) { [...text].forEach((ch, i) => { const f = FONT[ch] || FONT[" "]; for (let k = 0; k < 15; k++) if (f[k] === "1") px(g, x + i * 4 + (k % 3), y + ((k / 3) | 0), 1, 1, col); }); }

function drawHall(g, t) {
  g.imageSmoothingEnabled = false;
  // wallpaper with stripes and a little diamond motif
  px(g, 0, 0, HALL_W, 88, "#e2c08f");
  for (let x = 0; x < HALL_W; x += 12) px(g, x + 8, 4, 3, 72, "#d8b27e");
  for (let y = 10; y < 74; y += 12) for (let x = 2; x < HALL_W; x += 12) { px(g, x + 1, y, 1, 1, "#c4955c"); px(g, x, y + 1, 3, 1, "#c4955c"); px(g, x + 1, y + 2, 1, 1, "#c4955c"); }
  px(g, 0, 0, HALL_W, 3, "#5a3a22"); px(g, 0, 3, HALL_W, 1, "#8f6440"); for (let x = 0; x < HALL_W; x += 2) px(g, x, 4, 1, 1, "#c29b6b");
  // windows, pictures, lamps
  spr(g, ART.sceneImg, "m_window", 8, 18); spr(g, ART.sceneImg, "m_window", 184, 18);
  spr(g, ART.sceneImg, "m_pic", 42, 26); spr(g, ART.sceneImg, "m_pic2", 158, 26);
  [64, 146].forEach(x => { spr(g, ART.sceneImg, "m_lamp", x, 4);
    for (let dy = -14; dy <= 14; dy++) for (let dx = -16; dx <= 16; dx++) { const r = Math.hypot(dx, dy * 1.3); if (r < 16 && ((dx + dy) & 1) === 0 && r > 3) { g.globalAlpha = 0.18 * (1 - r / 16); px(g, x + 4 + dx, 18 + dy, 1, 1, "#fff2b0"); } }
    g.globalAlpha = 1; });
  // sign
  px(g, 70, 6, 76, 13, "#3a2a20"); px(g, 71, 7, 74, 11, "#8f6440"); px(g, 71, 7, 74, 1, "#b07a48"); px(g, 71, 17, 74, 1, "#6b4528");
  pixText(g, "LAKESIDE MUSEUM", 78, 10, "#fbe7c2");
  // wainscot panels
  px(g, 0, 74, HALL_W, 16, "#6b4528"); px(g, 0, 74, HALL_W, 2, "#3a2a20");
  for (let x = 4; x < HALL_W; x += 26) { px(g, x, 78, 22, 9, "#7a5233"); px(g, x, 78, 22, 1, "#946640"); px(g, x, 86, 22, 1, "#5a3a22"); }
  // plank floor with nails
  for (let y = 90, r = 0; y < HALL_H; y += 6, r++) { px(g, 0, y, HALL_W, 6, r % 2 ? "#a56c41" : "#9a643c"); px(g, 0, y, HALL_W, 1, "#7d5030");
    for (let x = (r * 17) % 40; x < HALL_W; x += 40) { px(g, x, y, 1, 6, "#6b4528"); px(g, x + 3, y + 2, 1, 1, "#5a3a22"); px(g, x - 4, y + 2, 1, 1, "#5a3a22"); } }
  // rug
  px(g, 56, 112, 104, 22, "#3a2a20"); px(g, 57, 113, 102, 20, "#a8403a"); px(g, 59, 115, 98, 16, "#c25048");
  for (let x = 59; x < 157; x += 3) { px(g, x, 115, 1, 1, "#e8c45a"); px(g, x + 1, 130, 1, 1, "#e8c45a"); }
  for (let i = 0; i < 7; i++) { px(g, 108 - i, 117 + i, 1, 1, "#e8c45a"); px(g, 108 + i, 117 + i, 1, 1, "#e8c45a"); px(g, 108 - i, 129 - i, 1, 1, "#e8c45a"); px(g, 108 + i, 129 - i, 1, 1, "#e8c45a"); }
  // ferns and benches
  spr(g, ART.sceneImg, "m_fern", 28, 78); spr(g, ART.sceneImg, "m_fern", 174, 78);
  spr(g, ART.sceneImg, "m_bench", 8, 104); spr(g, ART.sceneImg, "m_bench", 180, 104);
  // display tank on its stand
  px(g, 64, 80, 88, 18, "#3a2a20"); px(g, 65, 81, 86, 16, "#6b4528"); px(g, 65, 81, 86, 1, "#8f6440");
  [[70, 86], [110, 86]].forEach(([x, y]) => { px(g, x, y, 36, 8, "#5a3a22"); px(g, x + 1, y + 1, 34, 6, "#7a5233"); px(g, x + 16, y + 3, 4, 1, "#e8c45a"); });
  drawTankPx(g, 68, 36, 80, 44, MV.hero, t, false, 0);
}

// a pixel tank: wooden frame, banded water, gravel, decor, weed, bubbles, fish
function drawTankPx(g, x, y, w, h, inds, t, mystery, decor) {
  g.imageSmoothingEnabled = false;
  const W = mystery ? ["#c2b6f0", "#9a8ae0", "#7464c4", "#54469e"] : ["#a6e4f8", "#73c6ee", "#4aa2dc", "#2f7fc0"];
  // frame + lid
  px(g, x - 2, y - 4, w + 4, h + 6, "#3a2a20"); px(g, x - 1, y - 3, w + 2, 2, "#8f6440"); px(g, x - 1, y - 3, w + 2, 1, "#b07a48");
  // water bands with checker dither between them
  const bh = Math.ceil(h / W.length);
  for (let i = 0; i < W.length; i++) px(g, x, y + i * bh, w, bh, W[i]);
  for (let i = 1; i < W.length; i++) for (let xx = 0; xx < w; xx += 2) px(g, x + xx + (i & 1), y + i * bh - 1, 1, 1, W[i]);
  // light rays
  g.globalAlpha = 0.12; for (let k = 0; k < 2; k++) for (let yy = 0; yy < h - 8; yy++) px(g, x + 8 + k * w * 0.45 + yy * 0.4, y + yy, 5, 1, "#ffffff"); g.globalAlpha = 1;
  // gravel
  const r = mulberry32(decor * 31 + 7), gy = y + h - 7;
  px(g, x, gy, w, 7, "#c9ae7c"); px(g, x, gy, w, 1, "#e6d3a8");
  for (let i = 0; i < w * 1.4; i++) px(g, x + r() * w, gy + 1 + r() * 6, 1, 1, ["#e6d3a8", "#9a7a52", "#7d8a96", "#b56a4a", "#5e6670"][Math.floor(r() * 5)]);
  // decoration
  const deco = ["t_castle", "t_rock", "t_shipwreck"][decor % 3], ds = sprSize(deco);
  if (w > 60) spr(g, ART.sceneImg, deco, x + (decor % 2 ? w - ds.w - 6 : 6), gy - ds.h + 2);
  // weed
  [[0.22, 14, "#3f8f4a"], [0.3, 10, "#5fae5a"], [0.72, 12, "#3f8f4a"], [0.8, 8, "#5fae5a"]].forEach(([fx, hh, col], i) => {
    const bx = Math.round(x + w * fx), H = Math.min(hh * h / 44, h - 10);
    for (let yy = 0; yy < H; yy++) { const o = Math.round(Math.sin(t * 1.5 + i + yy * 0.3) * (yy / H) * 1.6); px(g, bx + o, gy - yy, 1, 1, col); if (yy % 4 === 2) px(g, bx + o + (i % 2 ? 1 : -1), gy - yy, 1, 1, col); } });
  // bubbles
  for (let i = 0; i < 3; i++) { const bt = (t * 0.3 + i * 0.33) % 1; px(g, x + w * 0.86 + Math.round(Math.sin(bt * 9 + i)), y + (h - 8) * (1 - bt), 1, 1, "#ffffff"); }
  // fish, each in its own lane
  const n = inds.length, base = Math.min(w * 0.42 / FW, (h - 12) / (FH * Math.max(1.2, Math.sqrt(n) * 0.9)));
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  inds.forEach((ind, i) => {
    const sc = Math.max(0.22, base * (0.7 + displayScale(ind) * 0.35)), half = FW * sc / 2, span = Math.max(0, w / 2 - half - 2);
    const sp = 0.06 + ((ind.seed >> 3) % 7) * 0.012, p = (t * sp + ((ind.seed % 97) / 97) * 2) % 2, dir = p < 1 ? 1 : -1, u = p < 1 ? p : 2 - p, e = (1 - Math.cos(u * Math.PI)) / 2;
    const lane = n === 1 ? 0.42 : 0.16 + 0.6 * ((i + 0.5) / n);
    drawFish(g, composeFish(ind), x + w / 2 - span + e * 2 * span, y + h * lane + Math.sin(t * 1.3 + i) * 1.5, { scale: sc, facing: dir, phase: t * 6 + i, amp: 0.7 });
  });
  g.restore();
  // glass glint and front rim with a little brass plate
  g.globalAlpha = 0.35; px(g, x + 2, y + 2, 1, h - 10, "#ffffff"); for (let k = 0; k < 6; k++) px(g, x + w - 10 + k, y + 2 + k * 2, 1, 2, "#ffffff"); g.globalAlpha = 1;
  px(g, x - 2, y + h, w + 4, 3, "#3a2a20"); px(g, x - 1, y + h, w + 2, 1, "#6b4528"); px(g, x + w / 2 - 6, y + h + 1, 12, 1, "#e8c45a");
}

function sizeCanvas(c, w, h) { c.width = w; c.height = h; c.classList.add("px"); }
function openMuseumPlace() {
  MV.open = true; MV.wing = save.spot; MV.hero = Object.values(save.museum.specimens).filter(r => originKnown(r.id)).slice(-5).map(specimenInd);
  $("museumPlace").classList.remove("hidden"); renderMuseumPlace(); loopMuseum();
}
function closeMuseumPlace() { MV.open = false; cancelAnimationFrame(MV.raf); $("museumPlace").classList.add("hidden"); $("tankView").classList.add("hidden"); MV.big = null; }
function renderMuseumPlace() {
  const M = save.museum, count = Object.keys(M.specimens).length, nx = nextMilestone(M);
  sizeCanvas($("hallCanvas"), HALL_W, HALL_H);
  $("mvCount").textContent = `${count} specimens on display`;
  $("mvNext").textContent = nx ? `Next gift for your dock at ${nx.at} donations · gifts also bring more surprises to the lake` : "Every gift has been given. Thank you!";
  const wings = $("mvWings"); wings.innerHTML = "";
  const mysteries = museumTanks("mystery").reduce((s, t) => s + t.recs.length, 0);
  (mysteries ? ["mystery"] : []).concat(DOCK_ORDER).forEach(w => {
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
    const cv2 = document.createElement("canvas"); sizeCanvas(cv2, CARD_W, CARD_H); card.appendChild(cv2);
    const label = document.createElement("div"); label.className = "plaque"; label.innerHTML = `${tk.name}<span>${inds.length} species</span>`; card.appendChild(label);
    card.onclick = () => openTank(tk); grid.appendChild(card); MV.tanks.push({ c: cv2, inds, decor: tk.body });
  });
  const empty = document.createElement("div"); empty.className = "tank empty";
  if (MV.wing === "mystery") empty.innerHTML = "<div>Fish you can't place yet.</div><small>Catch fish at their home dock and you'll start to recognise them.</small>";
  else { const left = 10 - tanks.length; empty.innerHTML = left ? `<div>${left} empty tanks</div><small>Each tank holds about ten related species.</small>` : "<div>Every tank has residents!</div>"; }
  grid.appendChild(empty);
}
function openTank(tk) {
  const inds = tk.recs.map(specimenInd); MV.big = { inds, mystery: MV.wing === "mystery", decor: tk.body };
  $("tvName").textContent = tk.name; $("tvSub").textContent = `${inds.length} species living together`;
  const list = $("tvList"); list.innerHTML = "";
  inds.slice().sort((a, b) => b.grade - a.grade).forEach(ind => {
    const traits = []; if (ind.morph !== "normal") traits.push(ind.morph === "variant" ? "rare colouring" : ind.morph); ind.mods.forEach(m => traits.push(MODIFIERS[m].label));
    const row = document.createElement("div"); row.className = "plaqueRow"; row.appendChild(fishThumb(ind, 96, 60));
    const info = document.createElement("div");
    info.innerHTML = `<b>${displayName(ind.sp)}</b> <span class="stars">${starText(stars(ind.grade))}</span><div class="muted">${ind.lengthCm} cm · from ${displayHome(ind.sp)}${traits.length ? " · " + traits.join(", ") : ""}</div><div class="curator">${curatorNote(ind).replace(/^[★☆]+\s+/, "")}</div>`;
    row.appendChild(info); list.appendChild(row);
  });
  sizeCanvas($("tankCanvas"), BIG_W, BIG_H);
  $("tankView").classList.remove("hidden"); $("tankView").scrollTop = 0;
}
function loopMuseum() {
  if (!MV.open) return;
  const t = performance.now() / 1000;
  drawHall($("hallCanvas").getContext("2d"), t);
  MV.tanks.forEach(tk => { const r = tk.c.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    const g = tk.c.getContext("2d"); px(g, 0, 0, CARD_W, CARD_H, "#e8cfa6"); drawTankPx(g, 4, 8, CARD_W - 8, CARD_H - 13, tk.inds, t, MV.wing === "mystery", tk.decor); });
  if (MV.big) { const g = $("tankCanvas").getContext("2d"); px(g, 0, 0, BIG_W, BIG_H, "#f3e3c6"); drawTankPx(g, 6, 10, BIG_W - 12, BIG_H - 16, MV.big.inds, t, MV.big.mystery, MV.big.decor); }
  MV.raf = requestAnimationFrame(loopMuseum);
}
