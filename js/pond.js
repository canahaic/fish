// ============================================================
// pond.js — the fish living in the lake. Each fish is picked for the
// spot where it lives, so far, deep water holds rarer fish. They swim
// around as shadows; nearby fish may notice the hook, nibble and take it.
// ============================================================
const POND_SIZE = 22, POND_X0 = 440, POND_X1 = 1435;
const castFrac = x => (x - 390) / 595;   // 0 near the dock, 1 = a good cast, up to ~1.75 with a maxed rod

function makePondFish(ctx, rnd, x) {
  if (x == null) x = POND_X0 + rnd() * (POND_X1 - POND_X0);
  const w = spawnWeights(ctx.spot, ctx.weather, ctx.forceTier, castFrac(x));
  if (ctx.baitMod && ctx.baitMod.rare) SPECIES.forEach((s, i) => (w[i] *= 1 + s.score * ctx.baitMod.rare));
  const sp = pickSpecies(w, rnd), ind = makeIndividual(sp, rnd);
  return { ind, scale: displayScale(ind), x, y: 0, vx: 0, vy: 0, facing: rnd() < 0.5 ? 1 : -1, phase: rnd() * 6, home: x,
    depth: Math.max(0.08, Math.min(0.95, 0.2 + 0.6 * Math.min(1, sp.score / 22) + (rnd() - 0.5) * 0.3)),
    tx: 0, ty: 0, retarget: 0, state: "wander", cool: 0, shy: 1 + sp.score * 0.05 + (ind.sizeF > 1.3 ? 0.5 : 0) };
}

class Pond {
  constructor(rnd) { this.rnd = rnd; this.fish = []; this.spawnT = 0; this.rotateT = 30; }
  waterBand(x) { return [SURF + 8, bedY(x) - 8]; }
  populate(ctx) { this.fish = []; for (let i = 0; i < POND_SIZE; i++) { const f = makePondFish(ctx, this.rnd); this.place(f); this.fish.push(f); } }
  place(f) { const [t, b] = this.waterBand(f.x); f.y = t + (b - t) * f.depth; this.pickTarget(f); }
  pickTarget(f) {
    const r = this.rnd; f.tx = Math.max(POND_X0 - 10, Math.min(POND_X1 + 10, f.home + (r() - 0.5) * 160));
    const [t, b] = this.waterBand(f.tx); f.ty = t + (b - t) * Math.max(0.05, Math.min(0.95, f.depth + (r() - 0.5) * 0.15));
    f.retarget = 3 + r() * 6;
  }
  update(dt, ctx) {
    const r = this.rnd;
    // the lake slowly refills; newcomers swim in from open water
    this.spawnT -= dt;
    if (this.fish.length < POND_SIZE && this.spawnT <= 0) { const f = makePondFish(ctx, r); this.place(f); f.x = SC.world[0] + 20; this.fish.push(f); this.spawnT = 10 + r() * 14; }
    // and now and then someone swims off, so the lake follows the time of day
    this.rotateT -= dt;
    if (this.rotateT <= 0) { this.rotateT = 25 + r() * 20; const w = this.fish.filter(f => f.state === "wander"); if (w.length) w[Math.floor(r() * w.length)].state = "leave"; }
    this.fish = this.fish.filter(f => !(f.state === "leave" && f.x > SC.world[0] + 14));
    for (const f of this.fish) {
      if (f.state === "hooked") continue;
      f.cool = Math.max(0, f.cool - dt);
      let tx = f.tx, ty = f.ty, speed = 10 + 12 * (1 - Math.min(1, f.scale / 0.62));
      if (f.state === "leave") { tx = SC.world[0] + 30; ty = f.y; }
      if (f.state === "approach" || f.state === "nibble") {   // swim so the mouth (not the middle of the fish) meets the hook
        const m = composeFish(f.ind).anchors.mouth, dir = f.x > ctx.hook.x ? -1 : 1;
        tx = ctx.hook.x - (m.x - FW / 2) * f.scale * dir; ty = ctx.hook.y - (m.y - FH / 2) * f.scale; speed *= 1.6; }
      if (f.state === "flee") speed *= 3;
      if (f.state === "wander") { f.retarget -= dt; if (f.retarget <= 0 || Math.hypot(tx - f.x, ty - f.y) < 3) this.pickTarget(f); }
      const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1, want = Math.min(speed, d * 1.5);
      const vyk = (f.state === "approach" || f.state === "nibble") ? 1.4 : 0.6;   // fish heading for the hook swim straight there
      f.vx += (dx / d * want - f.vx) * Math.min(1, dt * 2); f.vy += (dy / d * want * vyk - f.vy) * Math.min(1, dt * 2);
      f.x += f.vx * dt; f.y += f.vy * dt;
      const [t, b] = this.waterBand(f.x); f.y = Math.max(t, Math.min(b, f.y));
      if (f.state === "nibble" || f.state === "approach") f.facing = ctx.hook.x < f.x ? -1 : 1; else if (Math.abs(f.vx) > 1) f.facing = f.vx > 0 ? 1 : -1;
      f.phase += dt * (3 + Math.abs(f.vx) * 0.3);
      if (f.state === "flee" && f.cool <= 0) { f.state = "wander"; this.pickTarget(f); }
    }
  }
  tryInterest(dt, hook, mods) {
    if (this.fish.some(f => f.state === "approach" || f.state === "nibble")) return null;
    const R = 100, r = this.rnd; let best = null;
    for (const f of this.fish) {
      if (f.state !== "wander" || f.cool > 0) continue;
      const d = Math.hypot(f.x - hook.x, (f.y - hook.y) * 0.7); if (d > R) continue;
      let p = 0.22 * (1 - d / R) / f.shy * (mods.speed || 1);
      if (mods.rare) p *= 1 + f.ind.sp.score * mods.rare;
      if (mods.big) p *= Math.pow(f.ind.sizeF, 2) * mods.big;
      if (r() < p * dt) best = f;
    }
    if (best) best.state = "approach";
    return best;
  }
  bringNewcomer(ctx) { const x = ctx.hook.x + (ctx.hook.x > 700 ? -90 : 90); const f = makePondFish(ctx, this.rnd, ctx.hook.x); this.place(f); f.x = x; f.y = ctx.hook.y + 14; f.state = "approach"; this.fish.push(f); return f; }
  remove(f) { this.fish = this.fish.filter(x => x !== f); }
  scare(x, radius) { for (const f of this.fish) if (f.state === "wander" && Math.abs(f.x - x) < radius) { f.state = "flee"; f.cool = 1.5; f.tx = f.x + (f.x > x ? 60 : -60); f.ty = f.y; } }
}
