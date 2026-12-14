// ============================================================
// letters.js — post from the people around the lake, and what you learn about fish.
//   Dr. Marigold Finwhistle, the museum curator: opens the museum, thanks you for donations,
//     sends gifts and tells you about rumours of new waters.
//   Barnaby Bucketsworth, the fish buyer: buys your catch, and every couple of days sends
//     a list of fish he'll pay extra for.
// Facts: each species has three. You learn the first when you catch it, the second when you
//   donate one, and the third once the museum has a ★★★ specimen (or you've caught six).
// Biome lore: the curator shares four notes about each biome as its wing fills up.
// ============================================================
const CURATOR = { key: "curator", name: "Dr. Marigold Finwhistle", title: "Curator, Quiet Waters Museum of Fishes", seal: "🐚" };
const BUYER = { key: "buyer", name: "Barnaby Bucketsworth", title: "Bucketsworth's Fine Fish & Sundries", seal: "🪣" };
const BUYER_AT = 3, MUSEUM_AT = 5;                 // catches before each of them writes
const WANTED_DAYS = 2, WANTED_BONUS = 3;           // a new wanted list every 2 in-game days; listed fish sell for 3x
const LORE_AT = [1, 4, 8, 14];                     // donations from a biome that unlock each lore note
const FACT3_CATCHES = 6;

function freshLetters() { return { list: [], buyerMet: false, museumOpen: false, wanted: null, lore: {}, opened: [] }; }
function mail() { return save.post || (save.post = freshLetters()); }

// ---------- letters ----------
const letterQueue = [];
function sendLetter(who, subject, body, extra) {
  const L = { id: Date.now() + Math.floor(Math.random() * 1000), from: who.key, subject, body, day: when.day, read: false, ...(extra || {}) };
  mail().list.unshift(L); persist(); refreshMail(); letterQueue.push(L); showNextLetter();
}
function personOf(key) { return key === "buyer" ? BUYER : CURATOR; }
function showNextLetter() {
  if (!$("letter").classList.contains("hidden") || !letterQueue.length) return;
  openLetter(letterQueue.shift());
}
function openLetter(L) {
  const P = personOf(L.from); L.read = true; persist(); refreshMail();
  $("ltSeal").textContent = P.seal; $("ltFrom").textContent = P.name; $("ltTitle").textContent = P.title;
  $("ltSubject").textContent = L.subject; $("ltDay").textContent = `Day ${L.day}`;
  $("ltBody").innerHTML = L.body;
  $("letter").classList.remove("hidden");
}
function refreshMail() {
  const n = mail().list.filter(l => !l.read).length, b = $("mailBtn");
  b.classList.toggle("hidden", !mail().list.length); b.classList.toggle("unread", n > 0); $("mailCount").textContent = n ? n : "";
}
function renderMail() {
  const box = $("mailList"); box.innerHTML = "";
  const w = mail().wanted;
  if (w && mail().buyerMet) {
    const d = document.createElement("div"); d.className = "wantedBox";
    d.innerHTML = `<b>Barnaby's wanted list</b> <span class="muted">pays ${WANTED_BONUS}× · until day ${w.until}</span>` +
      w.ids.map(id => `<div class="${w.done.includes(id) ? "done" : ""}">${w.done.includes(id) ? "✓" : "•"} ${SPECIES[id].name} <span class="muted">· ${BIOMES[SPECIES[id].biome].spot}</span></div>`).join("");
    box.appendChild(d);
  }
  mail().list.forEach(L => { const r = document.createElement("button"), P = personOf(L.from); r.className = "mailRow" + (L.read ? "" : " new");
    r.innerHTML = `<span class="seal">${P.seal}</span><span><b>${L.subject}</b><small>${P.name} · day ${L.day}</small></span>`;
    r.onclick = () => openLetter(L); box.appendChild(r); });
  if (!mail().list.length) box.innerHTML = "<p class='muted'>No post yet.</p>";
}
function initLetters() {
  $("ltClose").onclick = () => { $("letter").classList.add("hidden"); showNextLetter(); };
  $("mailBtn").onclick = e => { e.stopPropagation(); renderMail(); $("mail").classList.remove("hidden"); };
  refreshMail();
}

// ---------- who writes, and when ----------
function museumOpen() { return mail().museumOpen; }
function buyerMet() { return mail().buyerMet; }
function checkPost() {
  const M = mail();
  if (!M.buyerMet && save.catches >= BUYER_AT) {
    M.buyerMet = true;
    sendLetter(BUYER, "Fish wanted! Fair prices!", `<p>Dear Angler,</p>
      <p>Word travels fast along the shore, and word is that <i>someone</i> on the old dock is pulling up very fine fish indeed.
      Allow me to introduce myself: Barnaby Bucketsworth, purveyor of fish, fixings and the occasional rubber boot.</p>
      <p>I'll buy whatever you catch, from the humblest minnow up, and pay you fairly on the spot. Bring 'em by the bucketful!</p>
      <p>And every couple of days I'll send along a little list of fish my customers are clamouring for. Catch one of those and I'll pay <b>three times</b> the going rate.</p>
      <p class="sign">Yours in fishy commerce,<br>Barnaby Bucketsworth</p>`);
    newWantedList();
  }
  if (!M.museumOpen && save.catches >= MUSEUM_AT) {
    M.museumOpen = true;
    sendLetter(CURATOR, "A new exhibit, and a favour to ask", `<p>Dear friend of the water,</p>
      <p>I'm delighted to tell you that the Quiet Waters Museum of Fishes is opening a brand-new exhibit, with a tank for every kind of fish that swims in these parts, and, we hope, a few from much farther away.</p>
      <p>I'm afraid our little museum can't pay for specimens. We run on tea, biscuits and good will. But every fish you donate will be looked after lovingly, labelled properly and admired by schoolchildren for years to come.
      And as the collection grows, I'll send along a few thank-you gifts for your dock, and share what we learn about each fish.</p>
      <p>The doors are open whenever you are. Just tap <b>Museum</b>.</p>
      <p class="sign">With warm regards and great anticipation,<br>Dr. Marigold Finwhistle</p>`);
  }
  if (M.buyerMet && (!M.wanted || when.day >= M.wanted.until)) newWantedList();
}
function newDockLetter(b) {
  const B = BIOMES[b];
  sendLetter(CURATOR, `Rumours from ${B.spot}`, `<p>Dear friend,</p><p>${B.rumor}</p>
    <p>${B.blurb} The museum has nothing from there yet, so anything you find would be a marvel. You can fish there now: pick it from the dock list under <b>More</b>.</p>
    <p class="sign">Ever curious,<br>Dr. Marigold Finwhistle</p>`);
}
function giftLetter(m) {
  sendLetter(CURATOR, "A small thank-you", `<p>Dear friend,</p><p>Your donations have made the museum the talk of the shore. ${m.text}</p>
    <p>We now have ${m.at} specimens on display. Thank you, truly.</p><p class="sign">Gratefully,<br>Dr. Marigold Finwhistle</p>`);
}

// ---------- the wanted list ----------
function newWantedList() {
  const M = mail(), r = mulberry32((save.clock | 0) + 77), pool = SPECIES.filter(s => save.progress.unlocked.includes(s.biome));
  const old = M.wanted ? M.wanted.ids : [], pick = [];
  [[0, 0], [1, 2], [2, 4]].forEach(([lo, hi]) => { const c = pool.filter(s => s.tier >= lo && s.tier <= hi && !old.includes(s.id) && !pick.includes(s.id));
    if (c.length) pick.push(c[Math.floor(r() * c.length)].id); });
  while (pick.length < 3) { const s = pool[Math.floor(r() * pool.length)]; if (!pick.includes(s.id)) pick.push(s.id); }
  M.wanted = { ids: pick, done: [], until: when.day + WANTED_DAYS };
  const items = pick.map(id => `<li><b>${SPECIES[id].name}</b> <span class="muted">(${BIOMES[SPECIES[id].biome].spot})</span></li>`).join("");
  const intro = ["My customers have been asking for these. Any you can land, I'll pay handsomely.", "Fresh orders in! The fancy restaurant up the hill wants these, and they pay well.",
    "A collector from the city is in town, and he's after these three. Name your price. Well, I'll name it: triple!"][Math.floor(r() * 3)];
  sendLetter(BUYER, "This week's wanted list", `<p>Dear Angler,</p><p>${intro}</p><ul>${items}</ul><p>Paying <b>${WANTED_BONUS}× the usual</b> until day ${M.wanted.until}.</p>
    <p class="sign">Your friend in the fish trade,<br>Barnaby B.</p>`);
}
function wantedBonus(ind) { const w = mail().wanted; return w && w.ids.includes(ind.sp.id) && !w.done.includes(ind.sp.id) && when.day < w.until ? WANTED_BONUS : 1; }
function markWantedSold(ind) { const w = mail().wanted; if (w && w.ids.includes(ind.sp.id) && !w.done.includes(ind.sp.id)) w.done.push(ind.sp.id); }

// ---------- what you know ----------
function factsKnown(sp) {
  const j = save.journal[sp.id], rec = save.museum.specimens[sp.id];
  return [!!j && originKnown(sp.id), !!rec, !!rec && (stars(rec.grade) >= 3 || (j && j.n >= FACT3_CATCHES))];
}
const FACT_LOCK = ["Catch one to learn about it.", "Donate one to the museum and the curator will tell you more.", "A ★★★ specimen in the museum (or a few more catches) will teach you more."];
function factsHtml(sp) {
  const k = factsKnown(sp), lab = ["", "Curator's note: ", "Field study: "];
  return sp.facts.map((f, i) => k[i] ? `<div class="fact">${lab[i]}${f}</div>` : `<div class="fact locked">🔒 ${FACT_LOCK[i]}</div>`).join("");
}
function biomeDonations(b) { return Object.values(save.museum.specimens).filter(r => SPECIES[r.id].biome === b && originKnown(r.id)).length; }
function loreKnown(b) { return LORE_AT.filter(n => biomeDonations(b) >= n).length; }
// after a donation: any new lore notes to share?
function checkLore() {
  const M = mail(), out = [];
  save.progress.unlocked.forEach(b => { const k = loreKnown(b), had = M.lore[b] || 0;
    for (let i = had; i < k; i++) out.push({ b, text: BIOMES[b].lore[i] }); M.lore[b] = Math.max(had, k); });
  return out;
}
function loreHtml(b) {
  const k = loreKnown(b), L = BIOMES[b].lore;
  return `<div class="lore"><div class="muted">${BIOMES[b].blurb}</div>` + L.map((t, i) => i < k ? `<div class="fact">${t}</div>` : `<div class="fact locked">🔒 Donate ${LORE_AT[i]} ${BIOMES[b].spot} fish to learn more.</div>`).join("") + "</div>";
}
