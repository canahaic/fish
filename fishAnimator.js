// 10 Biome Palettes (maps 8 grayscale levels from dark outline -> bright highlight)
const BIOME_PALETTES = {
  arcane_ethereal:    ["#120b29", "#2a1b54", "#4b328a", "#7857c2", "#a985f0", "#d4b8ff", "#7ef9ff", "#ffffff"],
  deep_abyssal:       ["#070b12", "#111c2b", "#1d314a", "#2b4b70", "#3d6b9c", "#5891c9", "#38f2e6", "#d9ffff"],
  flora_reef:         ["#0f1f18", "#1d4231", "#2f6e4e", "#499c6b", "#72c788", "#a8e6a3", "#ff94b8", "#fff6d6"],
  clockwork_ruin:     ["#1c120c", "#3b2516", "#664023", "#946032", "#c48647", "#ebb165", "#ffe08c", "#ffffff"],
  swamp_bog:          ["#11170d", "#233019", "#3a4f26", "#567336", "#789949", "#9ec263", "#d4e87d", "#f7ffd4"],
  glacial_permafrost: ["#0d1b2a", "#1b3652", "#2e5a82", "#4b86b4", "#76b5de", "#a8dcf5", "#dcf5ff", "#ffffff"],
  sky_stream:         ["#14213d", "#264073", "#3d68ad", "#5e94e0", "#8ec0ff", "#bfe0ff", "#ffe699", "#ffffff"],
  alchemical_venom:   ["#170d24", "#2f1947", "#4d2773", "#6e389e", "#9352c7", "#bd7ef0", "#8cff3b", "#ebffd6"],
  singing_harmonic:   ["#240e1d", "#4a1b39", "#782b59", "#a83e79", "#d65c9c", "#f788be", "#ffd166", "#ffffff"],
  bone_ossuary:       ["#171412", "#302a25", "#4f463d", "#736759", "#998a78", "#bfb09b", "#e3d6c1", "#faf5eb"]
};

class ModularFish {
  constructor(sheetImg, { tail = 0, body = 0, head = 0, biome = "arcane_ethereal", rarity = 0 }) {
    this.cell = 128;
    this.rarity = rarity;
    this.time = Math.random() * Math.PI * 2;
    this.burst = 0; // 0..1 tail-flick speed boost

    // Pre-tint and cache the 3 parts once for 60fps mobile rendering
    const palette = BIOME_PALETTES[biome];
    this.tailCanvas = this.#tintPart(sheetImg, 0, tail, palette);
    this.bodyCanvas = this.#tintPart(sheetImg, 1, body, palette);
    this.headCanvas = this.#tintPart(sheetImg, 2, head, palette);
  }

  #tintPart(img, row, col, hexPalette) {
    const c = document.createElement("canvas");
    c.width = c.height = this.cell;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, col * this.cell, row * this.cell, this.cell, this.cell, 0, 0, this.cell, this.cell);

    const imgData = ctx.getImageData(0, 0, this.cell, this.cell);
    const d = imgData.data;
    const rgb = hexPalette.map(h => [
      parseInt(h.slice(1, 3), 16),
      parseInt(h.slice(3, 5), 16),
      parseInt(h.slice(5, 7), 16)
    ]);

    // Map the 8 quantized grayscale levels (16..250) to the biome palette
    const levels =;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue; // keep transparent
      const v = d[i];
      let best = 0, minDiff = 999;
      for (let j = 0; j < 8; j++) {
        const diff = Math.abs(v - levels[j]);
        if (diff < minDiff) { minDiff = diff; best = j; }
      }
      [d[i], d[i + 1], d[i + 2]] = rgb[best];
    }
    ctx.putImageData(imgData, 0, 0);
    return c;
  }

  triggerBurst() {
    this.burst = 1.0;
  }

  update(dt) {
    const speed = 4.2 + this.burst * 9.0;
    this.time += dt * speed;
    this.burst = Math.max(0, this.burst - dt * 1.6);
  }

  draw(ctx, x, y, scale = 1.5) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Gentle vertical buoyancy + forward surge on tail flick
    const bobY = Math.sin(this.time * 0.7) * 5 * scale;
    const surgeX = Math.cos(this.time * 2) * (2 + this.burst * 6) * scale;
    ctx.translate(x + surgeX, y + bobY);
    ctx.scale(scale, scale);

    // Optional mythic glow for high-rarity parts (Tier 7+)
    if (this.rarity >= 7) {
      ctx.shadowColor = "rgba(130, 245, 255, 0.55)";
      ctx.shadowBlur = 12;
    }

    // Overlap offsets so sockets lock tightly together (tail -> body -> head facing right)
    const parts = [
      { canvas: this.tailCanvas, offsetX: -92, amp: 5.5, freq: 0.065, phaseOffset: -1.8 },
      { canvas: this.bodyCanvas, offsetX: -12, amp: 2.2, freq: 0.045, phaseOffset: -0.7 },
      { canvas: this.headCanvas, offsetX:  68, amp: 1.2, freq: 0.030, phaseOffset:  0.0 }
    ];

    // Render each part in 2px vertical scanlines for fluid wave motion
    const sliceW = 2;
    for (const part of parts) {
      for (let sx = 0; sx < this.cell; sx += sliceW) {
        // Increase whip amplitude toward the rear of the tail
        const whip = part === parts[0] ? 1 + ((this.cell - sx) / this.cell) * 1.3 : 1;
        const waveY = Math.sin(this.time - sx * part.freq + part.phaseOffset)
                    * part.amp * whip * (1 + this.burst * 0.6);

        ctx.drawImage(
          part.canvas,
          sx, 0, sliceW, this.cell,
          part.offsetX + sx - 64, -64 + Math.round(waveY), sliceW, this.cell
        );
      }
    }

    ctx.restore();
  }
}
