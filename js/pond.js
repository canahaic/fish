// ============================================================
// pond.js — the fish that live in the lake.
// They swim around as shadows. When the hook is in the water,
// nearby fish may notice it, come over, nibble and take it.
// ============================================================
const POND_SIZE = 12;

function makePondFish(spot, weather, rnd, baitMod, forceTier, x) {
  const w = spawnWeights(spot, weather, forceTier);
  if (baitMod && baitMod.rare) SPECIES.forEach((s, i) => (w[i] *= 1 + s.score * baitMod.rare));
  const sp = pickSpecies(w, rnd), ind = makeIndividual(sp, rnd);
  const scale = displayScale(ind);
  return { ind, art: null, scale, x: x != null ? x : 130 + rnd() * 290, y: 0, vx: 0, vy: 0, facing: rnd() < 0.5 ? 1 : -1, phase: rnd() * 6,
    depth: 0.15 + 0.7 * Math.min(1, sp.score / 24) * (0.6 + 0.4 * rnd()) + (rnd() - 0.5) * 0.2,   // rarer fish sit deeper
    tx: 0, ty: 0, retarget: 0, state: "wander", cool: 0, shy: 1 + sp.score * 0.06 + (scale > 0.8 ? 0.5 : 0) };
}
function pondArt(f) { if (!f.art) f.art = composeFish(f.ind); return f.art; }

class Pond {
  constructor(rnd) { this.rnd = rnd; this.fish = []; this.spawnT = 0; }
  waterBand(x) {   // [top, bottom] y for a fish at x
    return [SC.surface + 8, bedY(x) - 7];
  }
  populate(spot, weather, forceTier) {
    this.fish = [];
    for (let i = 0; i < POND_SIZE; i++) { const f = makePondFish(spot, weather, this.rnd, null, forceTier); this.place(f); this.fish.push(f); }
  }
  place(f) { const [t, b] = this.waterBand(f.x); f.y = t + (b - t) * Math.max(0.05, Math.min(0.95, f.depth)); this.pickTarget(f); }
  pickTarget(f) {
    const r = this.rnd; f.tx = Math.max(126, Math.min(424, f.x + (r() - 0.5) * 110));
    const [t, b] = this.waterBand(f.tx); f.ty = t + (b - t) * Math.max(0.05, Math.min(0.95, f.depth + (r() - 0.5) * 0.2));
    f.retarget = 3 + r() * 6;
  }
  // refill the lake slowly after catches; fish arrive from the right edge
  update(dt, ctx) {
    const r = this.rnd;
    this.spawnT -= dt;
    if (this.fish.length < POND_SIZE && this.spawnT <= 0) {
      const f = makePondFish(ctx.spot, ctx.weather, r, ctx.baitMod, ctx.forceTier, 445); this.place(f); f.x = 445; this.fish.push(f); this.spawnT = 12 + r() * 16;
    }
    this.rotateT = (this.rotateT || 30) - dt;
    if (this.rotateT <= 0) { this.rotateT = 30 + r() * 20; const w = this.fish.filter(f => f.state === "wander"); if (w.length) { const f = w[Math.floor(r() * w.length)]; f.state = "leave"; } }
    this.fish = this.fish.filter(f => !(f.state === "leave" && f.x > 440));
    for (const f of this.fish) {
      if (f.state === "hooked") continue;
      if (f.state === "leave") { f.tx = 460; f.ty = f.y; }
      f.cool = Math.max(0, f.cool - dt);
      let tx = f.tx, ty = f.ty, speed = 6 + 10 * (1 - f.scale * 0.5);
      if (f.state === "approach" || f.state === "nibble") { tx = ctx.hook.x + 10 * f.scale * (f.x > ctx.hook.x ? 1 : -1) * 2.4; ty = ctx.hook.y; speed *= 0.9; }
      if (f.state === "flee") { speed *= 3.2; }
      if (f.state === "wander") { f.retarget -= dt; if (f.retarget <= 0 || Math.hypot(tx - f.x, ty - f.y) < 3) this.pickTarget(f); }
      const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1;
      const want = Math.min(speed, d * 1.5);
      f.vx += (dx / d * want - f.vx) * Math.min(1, dt * 2); f.vy += (dy / d * want * 0.6 - f.vy) * Math.min(1, dt * 2);
      f.x += f.vx * dt; f.y += f.vy * dt;
      const [t, b] = this.waterBand(f.x); f.y = Math.max(t, Math.min(b, f.y));
      if (f.state === "nibble") f.facing = ctx.hook.x < f.x ? -1 : 1;
      else if (Math.abs(f.vx) > 0.8) f.facing = f.vx > 0 ? 1 : -1;
      f.phase += dt * (3 + Math.abs(f.vx) * 0.4);
      if (f.state === "flee" && f.cool <= 0) { f.state = "wander"; this.pickTarget(f); }
      if (f.x > 460) f.x = 460;
    }
  }
  // While the hook waits: maybe one nearby fish gets interested. Returns that fish or null.
  tryInterest(dt, hook, mods) {
    if (this.fish.some(f => f.state === "approach" || f.state === "nibble")) return null;
    const R = 100, r = this.rnd;
    let best = null;
    for (const f of this.fish) {
      if (f.state !== "wander" || f.cool > 0) continue;
      const d = Math.hypot(f.x - hook.x, (f.y - hook.y) * 0.8); if (d > R) continue;
      let p = 0.22 * (1 - d / R) / f.shy * (mods.speed || 1);
      if (mods.rare) p *= 1 + f.ind.sp.score * mods.rare;
      if (mods.big) p *= Math.pow(f.ind.sizeF, 2) * mods.big;
      if (r() < p * dt) best = f;
    }
    if (best) best.state = "approach";
    return best;
  }
  // nobody came for a while: someone new wanders in towards the hook
  bringNewcomer(ctx) {
    const f = makePondFish(ctx.spot, ctx.weather, this.rnd, ctx.baitMod, ctx.forceTier, ctx.hook.x > 280 ? ctx.hook.x - 120 : ctx.hook.x + 120);
    this.place(f); f.state = "approach"; this.fish.push(f); return f;
  }
  remove(f) { this.fish = this.fish.filter(x => x !== f); }
  scare(x, radius) { for (const f of this.fish) if (f.state === "wander" && Math.abs(f.x - x) < radius) { f.state = "flee"; f.cool = 1.5; f.tx = f.x + (f.x > x ? 80 : -80); } }
}
