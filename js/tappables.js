// ============================================================
// tappables.js — little things that turn up on screen now and then.
// Tap them before they're gone. They appear more often, and more kinds
// appear, as the museum sends you gifts.
//   glint      sparkles on the water           → coins
//   dragonfly  darts over the water            → coins (and the cat perks up)
//   bottle     drifts past (after 2 gifts)     → bait, sometimes a note with a tip
//   leaper     a fish jumps (after 3 gifts)    → lucky water: cast there for rarer fish
// ============================================================
const BOTTLE_NOTES = [
  "“The deep ones bite best at dusk.” — a smudged note",
  "“Lantern heads fake a rest. Watch the light.” — a faded note",
  "“A shy cat loves a quiet angler.” — a note in neat handwriting",
  "“Cast far with a good rod and the small fry stay behind.” — a scrawled note",
  "“Some fish only come out in one season.” — a water-stained note",
];
class Tappables {
  constructor(rnd, say) { this.rnd = rnd; this.say = say; this.items = []; this.t = 12; this.lucky = null; }
  rate() { return 1 + 0.35 * save.museum.reached.length; }   // museum gifts make them more frequent
  kinds() { const n = save.museum.reached.length; return ["glint", "glint", "dragonfly"].concat(n >= 2 ? ["bottle"] : [], n >= 3 ? ["leaper", "leaper"] : []); }
  update(dt, view, active) {
    const r = this.rnd;
    if (this.lucky) { this.lucky.t -= dt; if (this.lucky.t <= 0) this.lucky = null; }
    this.t -= dt * this.rate();
    if (active && this.t <= 0 && this.items.length < 2) {
      this.t = 35 + r() * 45;
      const k = this.kinds()[Math.floor(r() * this.kinds().length)], x = Math.max(140, view.x + 30 + r() * (view.w - 60));
      const it = { k, x, y: SURF - 2, life: 9 + r() * 5, age: 0, vx: 0 };
      if (k === "dragonfly") { it.y = SURF - 20 - r() * 40; it.vx = (r() < 0.5 ? -1 : 1) * 14; }
      if (k === "bottle") { it.vx = -4; it.life = 18; }
      if (k === "leaper") { it.life = 4; it.ind = makeIndividual(pickSpecies(spawnWeights(save.spot, save.weather, -1, castFrac(x) + 0.4), r), r); }
      this.items.push(it);
      if (!save.tut.sawTappable) { save.tut.sawTappable = true; this.say(k === "glint" ? "Something glints on the water. Tap it!" : "Something's moving out there. Tap it!", 4); }
    }
    for (let i = this.items.length - 1; i >= 0; i--) { const it = this.items[i]; it.age += dt; it.life -= dt; it.x += it.vx * dt;
      if (it.k === "dragonfly") { it.y += Math.sin(it.age * 4) * dt * 10; if (r() < dt * 0.6) it.vx *= -1; }
      if (it.life <= 0) this.items.splice(i, 1); }
  }
  hit(wx, wy) {
    for (let i = 0; i < this.items.length; i++) { const it = this.items[i], R = it.k === "leaper" ? 18 : 12;
      if (Math.abs(wx - it.x) < R && Math.abs(wy - it.y) < R) { this.items.splice(i, 1); this.reward(it); return true; } }
    return false;
  }
  reward(it) {
    const r = this.rnd, boost = 1 + save.museum.reached.length * 0.2;
    splash(it.x, 5, "#fff6c0");
    if (it.k === "glint") { const c = Math.round((4 + r() * 10) * boost); save.coins += c; this.say(`You scoop up ${c} coins someone dropped long ago.`, 3); }
    else if (it.k === "dragonfly") { const c = Math.round((2 + r() * 5) * boost); save.coins += c; if (cat.present) cat.adjust(1); this.say(cat.present ? "The dragonfly zips off. The cat watches it, delighted." : `A dragonfly lands on your hand for a moment. (+${c} coins)`, 3); }
    else if (it.k === "bottle") { const b = ["grub", "minnow", "beetle"][Math.floor(r() * 3)]; save.bait[b] = (save.bait[b] || 0) + 1 + (r() < 0.3 ? 1 : 0); refreshBait();
      this.say(r() < 0.5 ? BOTTLE_NOTES[Math.floor(r() * BOTTLE_NOTES.length)] : `Inside the bottle: ${BAIT_TYPES[b].name.toLowerCase()} bait!`, 5); }
    else if (it.k === "leaper") { this.lucky = { x: it.x, t: 60 }; this.say("That was a big one! The water there will be lucky for a minute.", 4); }
    refreshCoins(); persist();
  }
  // bait-like boost if the hook lands near lucky water
  luckAt(x) { return this.lucky && Math.abs(x - this.lucky.x) < 40 ? { rare: 0.18, speed: 1.5 } : null; }
  draw(ctx, cx, cy, time) {
    for (const it of this.items) {
      const x = Math.round(it.x - cx), y = Math.round(it.y - cy), fade = Math.min(1, it.life, it.age * 2);
      ctx.globalAlpha = fade;
      if (it.k === "glint") { if (Math.sin(time * 8 + it.x) > -0.3) spr(ctx, ART.sceneImg, "sparkle", x - 2, y - 3); if (Math.sin(time * 6 + it.x * 2) > 0.2) spr(ctx, ART.sceneImg, "sparkle", x + 5, y - 1); }
      else if (it.k === "dragonfly") spr(ctx, ART.sceneImg, Math.floor(time * 20) % 2 ? "dragonfly1" : "dragonfly2", x - 4, y - 2, it.vx < 0);
      else if (it.k === "bottle") spr(ctx, ART.sceneImg, "bottle", x - 4, y - 7 + Math.round(Math.sin(time * 2)));
      else if (it.k === "leaper") { const u = it.age / 1.1; if (u < 1) drawFish(ctx, composeFish(it.ind), x, y - Math.sin(u * Math.PI) * 26, { scale: displayScale(it.ind) * 0.9, facing: 1, phase: time * 10, amp: 1.5, tilt: -0.8 + u * 1.6, silhouette: true, alpha: 0.85 });
        if (u > 0.95 && !it.splashed) { it.splashed = true; splash(it.x, 8); } }
      ctx.globalAlpha = 1;
    }
    if (this.lucky) { const x = Math.round(this.lucky.x - cx), y = SURF - cy, k = 0.4 + 0.3 * Math.sin(time * 3);
      ctx.fillStyle = `rgba(255,240,170,${k})`; for (let i = -12; i <= 12; i += 3) ctx.fillRect(x + i, y + 2 + ((i / 3) & 1), 2, 1); }
  }
}
