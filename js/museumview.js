// ============================================================
// museumview.js — the museum as a place, in pixel art.
// A hall with wallpaper, windows, lamps and a display tank; a wing for each
// dock (plus Mysteries); shared tanks where related species swim together.
// Everything is drawn at low resolution and scaled up crisply.
// ============================================================
const MV = { open: false, wing: 2, tanks: [], big: null, raf: 0, hero: [], wig: {}, hits: [] };
// The hall is your painting (art/museum_hall.png): a start piece with two tanks, then a
// middle piece with two more, repeated so every wing has room for all ten tanks.
// Each tank gets a style (water, gravel, frame, decor) drawn over it from art/tank_styles.png.
const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
const BIG_W = 300, BIG_H = 190, TANKS_PER_WING = 10;
const BODY_STYLE = ["classic", "tropical", "river", "wreck", "weedy", "tropical", "deep", "river", "treasure", "deep"];
function hallSlots() {   // tank i -> where it sits in the hall and which slot of the art it uses
  const H = ART.museum, mid = H.pieces.middle, out = [];
  for (let i = 0; i < TANKS_PER_WING; i++) {
    if (i < 2) out.push({ slot: i, dx: 0 });
    else { const k = (i - 2) >> 1; out.push({ slot: 2 + ((i - 2) & 1), dx: H.pieces.start[1] + k * (mid[1] - mid[0]) - mid[0] }); }
  }
  return out;
}
function hallWidth() { const H = ART.museum, mid = H.pieces.middle; return H.pieces.start[1] + Math.ceil((TANKS_PER_WING - 2) / 2) * (mid[1] - mid[0]); }
function buildHall(wing, tanks) {
  const H = ART.museum, img = ART.img.museum_hall, W = hallWidth(), Hh = img.height, c = document.createElement("canvas"); c.width = W; c.height = Hh;
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, H.pieces.start[1], Hh, 0, 0, H.pieces.start[1], Hh);
  const mid = H.pieces.middle, mw = mid[1] - mid[0];
  for (let x = H.pieces.start[1]; x < W; x += mw) g.drawImage(img, mid[0], 0, mw, Hh, x, 0, mw, Hh);
  const [cw, ch] = H.style_cell;
  hallSlots().forEach((s, i) => {
    const tk = tanks[i], style = wing === "mystery" ? "mystery" : tk ? BODY_STYLE[tk.body] : "classic", si = H.styles.indexOf(style), at = H.style_at[s.slot];
    if (si > 0) g.drawImage(ART.img.tank_styles, si * cw, s.slot * ch, cw, ch, at[0] + s.dx, at[1], cw, ch);
    // name card on the cabinet
    const T = H.tanks[s.slot], [plx, ply] = T.plaque, name = tk ? tk.name.replace(" tank", "") : "Empty";
    // a little wooden plaque with a cream card, lettered in the game's pixel font
    g.font = "600 22px 'Pixelify Sans', 'Courier New', monospace"; g.textAlign = "center"; const w = Math.min(200, g.measureText(name).width + 26);
    const x0 = Math.round(plx + s.dx - w / 2), y0 = ply + 12;
    px(g, x0, y0, w, 36, "#4a2f1c"); px(g, x0 + 2, y0 + 2, w - 4, 32, "#9a6a3e"); px(g, x0 + 5, y0 + 5, w - 10, 26, tk ? "#f6e7c1" : "#cdbf9f");
    px(g, x0 + 5, y0 + 5, w - 10, 3, tk ? "#fff6dc" : "#ddd0b2"); px(g, x0 + 3, y0 + 3, 3, 3, "#d9b36a"); px(g, x0 + w - 6, y0 + 3, 3, 3, "#d9b36a");
    g.fillStyle = tk ? "#5a3a22" : "#7a6a52"; g.fillText(name, plx + s.dx, ply + 39, w - 14);
  });
  return c;
}
function tankRect(i) { const s = hallSlots()[i], r = ART.museum.tanks[s.slot].swim; return [r[0] + s.dx, r[1], r[2] + s.dx, r[3]]; }
function drawTankFish(g, rect, inds, t, k = 1, hits) {
  const [x0, y0, x1, y1] = rect, w = x1 - x0, h = y1 - y0, n = inds.length; if (!n) return;
  const base = Math.min(w * 0.3 / FW, h / (FH * Math.max(1.3, Math.sqrt(n) * 1.05)));
  g.save(); g.beginPath(); g.rect(x0, y0 - 4, w, h + 8); g.clip();
  inds.forEach((ind, i) => {
    const sc = Math.max(0.12, base * (0.7 + displayScale(ind) / FISH_SCALE * 0.35)) * k, half = FW * sc / 2, span = Math.max(0, w / 2 - half - 2);
    const sp = 0.05 + ((ind.seed >> 3) % 7) * 0.01, p = (t * sp + ((ind.seed % 97) / 97) * 2) % 2, dir = p < 1 ? 1 : -1, u = p < 1 ? p : 2 - p, e = (1 - Math.cos(u * Math.PI)) / 2;
    const lane = n === 1 ? 0.5 : 0.12 + 0.76 * ((i + 0.5) / n);
    const wig = Math.max(0, (MV.wig[ind.seed] || 0) - t), fx = x0 + w / 2 - span + e * 2 * span, fy = y0 + h * lane + Math.sin(t * 1.3 + i) * 2;
    drawFish(g, composeFish(ind), fx, fy, { scale: sc, facing: dir, phase: t * (2.2 + wig * 10) + i * 1.7, amp: 0.7 + wig * 1.8, tilt: wig > 0 ? Math.sin(t * 14) * 0.15 * wig : 0 });
    if (hits) hits.push({ x: fx, y: fy, r: FW * sc * 0.45, seed: ind.seed });
  });
  g.restore();
}
function drawHall(g, t) {
  g.imageSmoothingEnabled = false; g.drawImage(MV.hallImg, 0, 0);
  const box = $("hallScroll"), vis0 = box.scrollLeft / box.clientWidth * 0, sx = box.scrollLeft * (MV.hallImg.width / box.scrollWidth), sw = box.clientWidth * (MV.hallImg.width / box.scrollWidth);
  MV.hallHits = []; MV.tanks.forEach((tk, i) => { const r = tankRect(i); if (r[2] < sx - 20 || r[0] > sx + sw + 20) return; drawTankFish(g, r, tk.inds, t, 1, MV.hallHits); });
}

function sizeCanvas(c, w, h) { c.width = w; c.height = h; c.classList.add("px"); }
function openMuseumPlace() {
  MV.open = true; MV.wing = save.spot; MV.hero = Object.values(save.museum.specimens).filter(r => originKnown(r.id)).slice(-5).map(specimenInd);
  $("museumPlace").classList.remove("hidden"); renderMuseumPlace(); loopMuseum();
}
function closeMuseumPlace() { MV.open = false; cancelAnimationFrame(MV.raf); $("museumPlace").classList.add("hidden"); $("tankView").classList.add("hidden"); MV.big = null; }
function renderMuseumPlace() {
  const M = save.museum, count = Object.keys(M.specimens).length, nx = nextMilestone(M);
  const hc = $("hallCanvas");
  $("mvCount").textContent = `${count} specimens on display`;
  $("mvNext").textContent = nx ? `Next gift for your dock at ${nx.at} donations · gifts also bring more surprises to the lake` : "Every gift has been given. Thank you!";
  const wings = $("mvWings"); wings.innerHTML = "";
  const mysteries = museumTanks("mystery").reduce((s, t) => s + t.recs.length, 0);
  // a wing for every biome you've discovered (undiscovered waters stay hidden until a dock opens there)
  if (MV.wing !== "mystery" && !save.progress.unlocked.includes(MV.wing)) MV.wing = save.progress.unlocked[0];
  (mysteries ? ["mystery"] : []).concat(DOCK_ORDER.filter(b => save.progress.unlocked.includes(b))).forEach(w => {
    const bt = document.createElement("button");
    const n = w === "mystery" ? mysteries : Object.values(M.specimens).filter(r => SPECIES[r.id].biome === w && originKnown(r.id)).length;
    bt.className = "wing" + (w === MV.wing ? " on" : "") + (w === "mystery" ? " myst" : "");
    bt.innerHTML = w === "mystery" ? `Mysteries<small>${n} unplaced</small>` : `${BIOMES[w].spot}<small>${n} / ${SPECIES.filter(s => s.biome === w).length}</small>`;
    bt.onclick = () => { MV.wing = w; renderMuseumPlace(); }; wings.appendChild(bt);
  });
  const on = wings.querySelector(".on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" });
  $("mvTanks").innerHTML = "";
  const tanks = museumTanks(MV.wing).slice(0, TANKS_PER_WING); MV.tanks = tanks.map(tk => ({ tk, inds: tk.recs.map(specimenInd) }));
  MV.hallImg = buildHall(MV.wing, tanks); hc.width = MV.hallImg.width; hc.height = MV.hallImg.height;
  hc.onclick = e => { const r = hc.getBoundingClientRect(), x = (e.clientX - r.left) * hc.width / r.width, y = (e.clientY - r.top) * hc.height / r.height;
    const fishHit = (MV.hallHits || []).find(h => Math.hypot(h.x - x, h.y - y) < h.r + 6); if (fishHit) { MV.wig[fishHit.seed] = performance.now() / 1000 + 1.1; return; }
    MV.tanks.forEach((t, i) => { const q = tankRect(i); if (x >= q[0] - 10 && x <= q[2] + 10 && y >= q[1] - 40 && y <= q[3] + 110) openTank(t.tk, i); }); };
  $("mvLore").innerHTML = MV.wing === "mystery" ? "" : `<b>About ${BIOMES[MV.wing].spot}</b>${loreHtml(MV.wing)}`;
  $("mvTip").textContent = MV.wing === "mystery" ? "Fish you can't place yet. Catch fish at their home dock and you'll start to recognise them." : tanks.length ? "Swipe along the hall · tap a tank to look closer" : "No residents in this wing yet.";
}
function openTank(tk, idx) {
  const inds = tk.recs.map(specimenInd); MV.big = { inds, idx };
  $("tvName").textContent = tk.name; $("tvSub").innerHTML = `${inds.length} species living together<div class="tankWhy">${TANK_INFO[tk.body][1]}</div>`;
  const list = $("tvList"); list.innerHTML = "";
  inds.slice().sort((a, b) => b.grade - a.grade).forEach(ind => {
    const traits = []; if (ind.morph !== "normal") traits.push(ind.morph === "variant" ? "rare colouring" : ind.morph); ind.mods.forEach(m => traits.push(MODIFIERS[m].label));
    const row = document.createElement("div"); row.className = "plaqueRow"; row.appendChild(fishThumb(ind, 96, 60));
    const info = document.createElement("div");
    info.innerHTML = `<b>${displayName(ind.sp)}</b> <span class="stars">${starText(stars(ind.grade))}</span><div class="muted">${ind.lengthCm} cm · from ${displayHome(ind.sp)}${traits.length ? " · " + traits.join(", ") : ""}</div><div class="curator">${curatorNote(ind).replace(/^[★☆]+\s+/, "")}</div>${originKnown(ind.sp.id) ? factsHtml(ind.sp) : ""}`;
    row.appendChild(info); list.appendChild(row);
  });
  sizeCanvas($("tankCanvas"), BIG_W, BIG_H); $("tankCanvas").onpointerdown = tankTap;
  $("tankView").classList.remove("hidden"); $("tankView").scrollTop = 0;
}
function tankTap(e) {
  const c = $("tankCanvas"), r = c.getBoundingClientRect(), m = MV.bigMap; if (!m) return;
  const x = (e.clientX - r.left) * c.width / r.width / m.kx + m.sx, y = (e.clientY - r.top) * c.height / r.height / m.ky + m.sy, t = performance.now() / 1000;
  let best = null; MV.hits.forEach(h => { const d = Math.hypot(h.x - x, h.y - y); if (d < h.r + 8 && (!best || d < best.d)) best = { d, h }; });
  if (best) MV.wig[best.h.seed] = t + 1.1;
}
function loopMuseum() {
  if (!MV.open) return;
  const t = performance.now() / 1000;
  if (MV.hallImg) drawHall($("hallCanvas").getContext("2d"), t);
  if (MV.big) {   // the tank you tapped, cut from the hall and shown large
    const g = $("tankCanvas").getContext("2d"), s = hallSlots()[MV.big.idx], H = ART.museum, sl = ART.museum.style_at[s.slot], [cw, ch] = H.style_cell;
    const sx = sl[0] + s.dx - 6, sy = sl[1] - 18, sw = cw + 12, sh = ch + 70; g.imageSmoothingEnabled = false;
    g.drawImage(MV.hallImg, sx, sy, sw, sh, 0, 0, BIG_W, BIG_H);
    const r = tankRect(MV.big.idx), kx = BIG_W / sw, ky = BIG_H / sh;
    MV.hits = []; MV.bigMap = { sx, sy, kx, ky };
    g.save(); g.scale(kx, ky); g.translate(-sx, -sy); drawTankFish(g, r, MV.big.inds, t, 1, MV.hits); g.restore();
  }
  MV.raf = requestAnimationFrame(loopMuseum);
}
