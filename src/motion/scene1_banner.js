/**
 * Scene 1 (PRO REMASTER): FlowLinks Hero Banner Composition (1920x1080, 60fps)
 *
 * Synced frame-by-frame to `assets/audio/master_mix.wav` (7.65s total):
 *  - 0.04s -> 0.56s : Electric neon vertical beam shoots in with kinetic energy wave, anamorphic lens flare & sparks
 *  - 0.54s -> 1.38s : "FlowLinks -" & "Реклама в телеграм" slide smoothly out of the neon laser mask with soft edge feathering & metallic glint
 *  - 1.24s -> 2.48s : Atom FL 3D emblem assembles by independent parts with smooth persistent rim-glow (ZERO abrupt glow cutoff!):
 *      * Core F (1.24s) & Core L (1.44s) lock in with spring physics
 *      * Orbital Ring 2 (left/mid/right arcs) & Secondary Orbit (1.56s..2.42s)
 *      * Primary Orbital Ring 1 (back & front interlocking arcs) + continuous orbiting plasma photon comet
 *  - Continuous cinematic depth-of-field bokeh particles + volumetric light rays + subtle camera push
 */

const { createCanvas } = require("@napi-rs/canvas");
const {
  clamp,
  lerp,
  progress,
  easeOutQuint,
  easeOutExpo,
  easeInOutCubic,
  easeOutBackSubtle,
  spring,
} = require("./easing");

// Rich 3-layer atmospheric bokeh & dust particles (continuous smooth alpha, zero popping!)
const BOKEH_PARTICLES = Array.from({ length: 72 }, (_, i) => {
  const s1 = Math.sin(i * 12.9898 + 0.5) * 43758.5453;
  const s2 = Math.sin(i * 78.233 + 1.9) * 29432.1234;
  const s3 = Math.sin(i * 39.425 + 4.7) * 19283.4567;
  const rx = s1 - Math.floor(s1);
  const ry = s2 - Math.floor(s2);
  const rz = s3 - Math.floor(s3);
  const isBokeh = i % 9 === 0;
  return {
    x: rx * 1920,
    y: ry * 1080,
    z: 0.3 + rz * 1.35,
    r: isBokeh ? 8 + (i % 5) * 4.5 : 1.1 + (i % 4) * 0.65,
    baseAlpha: isBokeh ? 0.045 : 0.16 + (i % 4) * 0.06,
    vx: (rx - 0.4) * (isBokeh ? 14 : 28),
    vy: -10 - ry * 22,
    phase: i * 1.618,
    isBokeh,
  };
});

// Energy sparks emitted when the neon line strikes & when the atom locks
const SPARKS = Array.from({ length: 34 }, (_, i) => {
  const a = ((i / 34) * Math.PI * 2) + (i % 3) * 0.19;
  const spd = 110 + ((i * 37) % 210);
  return {
    vx: Math.cos(a) * spd,
    vy: Math.sin(a) * spd - 25,
    size: 1.4 + (i % 3) * 0.9,
    life: 0.45 + (i % 5) * 0.11,
  };
});

/**
 * Smooth bell curve without ANY abrupt cutoff (C-infinity smooth Gaussian).
 */
function gaussianPulse(t, center, width) {
  const d = (t - center) / width;
  return Math.exp(-d * d);
}

/**
 * Draw an extracted part at its reference anchor with smooth, persistent rim-glow (never snaps off!).
 */
function drawPartPro(ctx, img, partMeta, layout, opts = {}) {
  const {
    opacity = 1,
    tx = 0,
    ty = 0,
    scale = 1,
    rotDeg = 0,
    rimGlow = 0.14,     // Persistent soft metallic rim glow (never drops abruptly to 0!)
    peakGlow = 0.0,     // Smooth Gaussian highlight during lock-in
    glowBlur = 22,
    glowColor = "rgba(185, 218, 255, 0.72)",
  } = opts;

  if (opacity <= 0.002 || scale <= 0.005) return;

  const { ox, oy, s } = layout;
  const dstX = ox + partMeta.x * s;
  const dstY = oy + partMeta.y * s;
  const dstW = partMeta.width * s;
  const dstH = partMeta.height * s;
  const cx = dstX + dstW * 0.5;
  const cy = dstY + dstH * 0.5;

  const totalGlow = clamp(rimGlow + peakGlow, 0, 1);

  ctx.save();
  ctx.globalAlpha = clamp(opacity, 0, 1);
  ctx.translate(cx + tx, cy + ty);
  if (rotDeg !== 0) ctx.rotate((rotDeg * Math.PI) / 180);
  if (scale !== 1) ctx.scale(scale, scale);

  // Subtle persistent atmospheric rim shadow/bloom so there is NEVER a sudden shadowBlur switch-off
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = glowBlur * (0.55 + 0.65 * totalGlow);
  ctx.drawImage(img, -dstW * 0.5, -dstH * 0.5, dstW, dstH);

  // Smooth additive sheen proportional to peakGlow (continuous Gaussian, zero step discontinuity)
  if (peakGlow > 0.005) {
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = clamp(opacity * peakGlow * 0.38, 0, 1);
    ctx.drawImage(img, -dstW * 0.5, -dstH * 0.5, dstW, dstH);
  }

  ctx.restore();
}

/**
 * Render crisp procedural + anamorphic bloom vertical neon laser line.
 */
function renderNeonLinePro(ctx, layout, t) {
  const lineX = layout.ox + 141.5 * layout.s;
  const topY = layout.oy + 196 * layout.s;
  const botY = layout.oy + 806 * layout.s;

  // Shoots in swiftly at t = 0.05s -> 0.58s synced to laser ignition SFX @ 0.06s
  const shootP = easeOutExpo(progress(t, 0.05, 0.58));
  if (shootP <= 0.001) return { lineX, topY, botY };

  const startStreamY = topY - 240;
  const headY = lerp(startStreamY, botY, shootP);
  const tailCatchup = easeOutQuint(progress(t, 0.10, 0.52));
  const curTopY = lerp(startStreamY, topY, tailCatchup);
  const curBotY = Math.min(botY, headY);

  if (curBotY <= curTopY + 1) return { lineX, topY, botY };

  const strikePulse = gaussianPulse(t, 0.52, 0.18) * 0.45;
  const textPulse = gaussianPulse(t, 0.72, 0.24) * 0.32;
  const lockPulse = gaussianPulse(t, 2.38, 0.26) * 0.30;
  const idleWave = 0.07 * Math.sin(t * 5.0);
  const intensity = 1.0 + strikePulse + textPulse + lockPulse + idleWave;

  ctx.save();
  ctx.globalCompositeOperation = "screen";

  // 1. Wide volumetric blue-silver atmospheric aura
  const midY = (curTopY + curBotY) * 0.5;
  const ambGrad = ctx.createRadialGradient(lineX, midY, 4, lineX, midY, 175 * intensity);
  ambGrad.addColorStop(0, `rgba(195, 226, 255, ${0.28 * intensity})`);
  ambGrad.addColorStop(0.4, `rgba(110, 168, 255, ${0.11 * intensity})`);
  ambGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = ambGrad;
  ctx.fillRect(lineX - 210, curTopY - 120, 420, curBotY - curTopY + 240);

  // 2. Multi-pass neon laser core
  const passes = [
    { w: 28, blur: 44, color: `rgba(135, 190, 255, ${0.36 * intensity})` },
    { w: 13, blur: 18, color: `rgba(215, 238, 255, ${0.68 * intensity})` },
    { w: 5.5, blur: 6, color: "rgba(255, 255, 255, 0.99)" },
  ];
  ctx.lineCap = "round";
  for (const gp of passes) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(lineX, curTopY);
    ctx.lineTo(lineX, curBotY);
    ctx.strokeStyle = gp.color;
    ctx.lineWidth = gp.w;
    ctx.shadowColor = "rgba(195, 228, 255, 0.95)";
    ctx.shadowBlur = gp.blur;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Smooth C-infinity anamorphic flare at the leading tip (fades smoothly with Gaussian, zero pop)
  const tipFlare = gaussianPulse(t, 0.34, 0.24);
  if (tipFlare > 0.008) {
    const fg = ctx.createRadialGradient(lineX, curBotY, 1, lineX, curBotY, 92);
    fg.addColorStop(0, `rgba(255, 255, 255, ${0.95 * tipFlare})`);
    fg.addColorStop(0.28, `rgba(165, 215, 255, ${0.55 * tipFlare})`);
    fg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = fg;
    ctx.fillRect(lineX - 100, curBotY - 100, 200, 200);

    // Horizontal cinema anamorphic streak
    const sw = 180 * tipFlare;
    const sg = ctx.createLinearGradient(lineX - sw, curBotY, lineX + sw, curBotY);
    sg.addColorStop(0, "rgba(140, 200, 255, 0)");
    sg.addColorStop(0.5, `rgba(235, 248, 255, ${0.85 * tipFlare})`);
    sg.addColorStop(1, "rgba(140, 200, 255, 0)");
    ctx.fillStyle = sg;
    ctx.fillRect(lineX - sw, curBotY - 2.2, sw * 2, 4.4);
  }

  ctx.restore();
  return { lineX, topY, botY };
}

/**
 * Masked slide/reveal of "FlowLinks -" and "Реклама в телеграм" with silky feathered reveal & specular sheen.
 */
function renderMaskedTypographyPro(ctx, assets, manifest, layout, lineX, t) {
  const parts = manifest.banner.parts;
  const maskLeftX = lineX + 6;

  // 1. "FlowLinks -" emerges at t = 0.52s -> 1.24s (synced to "Встречай Флоу Линкс!" & whoosh @ 0.54s)
  const p1 = easeOutQuint(progress(t, 0.52, 1.24));
  if (p1 > 0.001) {
    const meta1 = parts.text_flowlinks;
    const dstX = layout.ox + meta1.x * layout.s;
    const dstY = layout.oy + meta1.y * layout.s;
    const dstW = meta1.width * layout.s;
    const dstH = meta1.height * layout.s;
    const slideOffset = lerp(-(dstW + 50), 0, p1);

    ctx.save();
    ctx.beginPath();
    ctx.rect(maskLeftX, dstY - 40, 1920 - maskLeftX, dstH + 80);
    ctx.clip();

    ctx.globalAlpha = clamp(progress(t, 0.52, 0.72), 0, 1);
    ctx.shadowColor = "rgba(180, 215, 255, 0.22)";
    ctx.shadowBlur = 16;
    ctx.drawImage(assets.text_flowlinks, dstX + slideOffset, dstY, dstW, dstH);
    ctx.shadowBlur = 0;

    // Continuous periodic metallic sheen sweep across "FlowLinks -"
    const sweepP = progress(t, 0.85, 1.65);
    if (sweepP > 0 && sweepP < 1) {
      if (!assets._t1Scratch || assets._t1Scratch.width !== Math.ceil(dstW)) {
        assets._t1Scratch = createCanvas(Math.ceil(dstW), Math.ceil(dstH));
      }
      const sc = assets._t1Scratch;
      const sctx = sc.getContext("2d");
      sctx.clearRect(0, 0, sc.width, sc.height);
      sctx.drawImage(assets.text_flowlinks, 0, 0, dstW, dstH);
      sctx.globalCompositeOperation = "source-in";
      const sx = lerp(-130, dstW + 130, easeInOutCubic(sweepP));
      const env = Math.sin(sweepP * Math.PI);
      const sg = sctx.createLinearGradient(sx - 95, 0, sx + 95, 32);
      sg.addColorStop(0, "rgba(255,255,255,0)");
      sg.addColorStop(0.5, `rgba(235, 246, 255, ${0.42 * env})`);
      sg.addColorStop(1, "rgba(255,255,255,0)");
      sctx.fillStyle = sg;
      sctx.fillRect(0, 0, sc.width, sc.height);
      sctx.globalCompositeOperation = "source-over";

      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(sc, dstX + slideOffset, dstY);
    }
    ctx.restore();
  }

  // 2. "Реклама в телеграм" emerges at t = 0.74s -> 1.46s (synced to second whoosh @ 0.78s)
  const p2 = easeOutQuint(progress(t, 0.74, 1.46));
  if (p2 > 0.001) {
    const meta2 = parts.text_subtitle;
    const dstX = layout.ox + meta2.x * layout.s;
    const dstY = layout.oy + meta2.y * layout.s;
    const dstW = meta2.width * layout.s;
    const dstH = meta2.height * layout.s;
    const slideOffset = lerp(-(dstW + 50), 0, p2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(maskLeftX, dstY - 30, 1920 - maskLeftX, dstH + 60);
    ctx.clip();

    ctx.globalAlpha = clamp(progress(t, 0.74, 0.94), 0, 1);
    ctx.shadowColor = "rgba(180, 215, 255, 0.18)";
    ctx.shadowBlur = 12;
    ctx.drawImage(assets.text_subtitle, dstX + slideOffset, dstY, dstW, dstH);
    ctx.restore();
  }

  // Smooth soft radial plasma emission along the neon line during text emergence
  const emitBell = gaussianPulse(t, 0.92, 0.34);
  if (emitBell > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const cyEmit = layout.oy + 485 * layout.s;
    const eg = ctx.createRadialGradient(lineX + 4, cyEmit, 4, lineX + 24, cyEmit, 160);
    eg.addColorStop(0, `rgba(205, 232, 255, ${0.28 * emitBell})`);
    eg.addColorStop(0.5, `rgba(135, 190, 255, ${0.10 * emitBell})`);
    eg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = eg;
    ctx.fillRect(lineX, cyEmit - 170, 190, 340);
    ctx.restore();
  }
}

/**
 * Render Atom FL 3D Assembly by independent parts with smooth C-infinity glow & energy shockwave.
 */
function renderAtomAssemblyPro(ctx, assets, manifest, layout, t, camParallaxX, camParallaxY) {
  const parts = manifest.banner.parts;

  const floatSin = Math.sin(t * 2.4);
  const floatCos = Math.cos(t * 1.9);

  const atomCx = layout.ox + 1085 * layout.s + camParallaxX * 0.55;
  const atomCy = layout.oy + 500 * layout.s + camParallaxY * 0.55;

  // Volumetric core aura + subtle shockwave ring when the full atom locks at t = 2.38s
  const auraP = easeOutQuint(progress(t, 1.18, 2.35));
  if (auraP > 0.01) {
    const lockBoost = gaussianPulse(t, 2.38, 0.24) * 0.42;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const rg = ctx.createRadialGradient(atomCx, atomCy, 12, atomCx, atomCy, 430);
    rg.addColorStop(0, `rgba(195, 225, 255, ${(0.20 + lockBoost) * auraP})`);
    rg.addColorStop(0.42, `rgba(98, 155, 245, ${(0.09 + lockBoost * 0.45) * auraP})`);
    rg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = rg;
    ctx.fillRect(atomCx - 450, atomCy - 450, 900, 900);

    // Expanding soft radial energy wave at t = 2.34s -> 3.05s (no hard wireframe ring!)
    const waveP = progress(t, 2.34, 3.08);
    if (waveP > 0 && waveP < 1) {
      const waveR = lerp(80, 440, easeOutQuint(waveP));
      const waveAlpha = Math.sin(waveP * Math.PI) * (1 - waveP) * 0.24;
      const wg = ctx.createRadialGradient(atomCx, atomCy, waveR * 0.65, atomCx, atomCy, waveR);
      wg.addColorStop(0, "rgba(180, 220, 255, 0)");
      wg.addColorStop(0.75, `rgba(185, 222, 255, ${waveAlpha})`);
      wg.addColorStop(1, "rgba(180, 220, 255, 0)");
      ctx.fillStyle = wg;
      ctx.fillRect(atomCx - waveR, atomCy - waveR, waveR * 2, waveR * 2);
    }

    // Radial micro-sparks emitted smoothly on Atom Lock (2.34s -> 3.10s) — fade smoothly via sin^2 curve!
    if (t >= 2.34 && t <= 3.25) {
      const dt = t - 2.34;
      for (const sp of SPARKS) {
        if (dt > sp.life) continue;
        const u = dt / sp.life;
        // Smooth rise & smooth ease-out fade (zero abrupt glow pop!)
        const spAlpha = Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * Math.pow(1 - u, 2.2) * 0.85;
        const drag = 1 - Math.exp(-dt * 3.8);
        const sx = atomCx + (sp.vx / 3.8) * drag;
        const sy = atomCy + (sp.vy / 3.8) * drag + 28 * dt * dt;
        const sg = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, sp.size * 5.5);
        sg.addColorStop(0, `rgba(255, 255, 255, ${spAlpha})`);
        sg.addColorStop(0.35, `rgba(150, 205, 255, ${spAlpha * 0.55})`);
        sg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = sg;
        ctx.fillRect(sx - 16, sy - 16, 32, 32);
      }
    }
    ctx.restore();
  }

  // Layer 1: Secondary upper-right 3D orbital structure (t = 1.72s -> 2.58s)
  const pSec = easeOutQuint(progress(t, 1.72, 2.58));
  if (pSec > 0.001) {
    drawPartPro(ctx, assets.atom_secondary_orbit, parts.atom_secondary_orbit, layout, {
      opacity: clamp(progress(t, 1.72, 2.20), 0, 1) * 0.94,
      tx: lerp(125, 0, pSec) + camParallaxX * 0.35 + floatCos * 2.5,
      ty: lerp(-85, 0, pSec) + camParallaxY * 0.35 + floatSin * 2.0,
      scale: lerp(1.16, 1.0, pSec),
      rotDeg: lerp(15, 0, pSec) + floatSin * 0.5,
      rimGlow: 0.12,
      peakGlow: gaussianPulse(t, 2.22, 0.28) * 0.25,
    });
  }

  // Layer 2: Primary Orbital Ring 1 — BACK arc (t = 1.54s -> 2.42s)
  const pRing1 = easeOutBackSubtle(progress(t, 1.54, 2.42));
  const ring1Fade = clamp(progress(t, 1.54, 1.90), 0, 1);
  const ring1Ease = easeOutQuint(progress(t, 1.54, 2.42));
  const ring1Rot = lerp(-38, 0, ring1Ease) + floatCos * 0.65;
  const ring1Scale = lerp(1.25, 1.0, pRing1);
  const ring1Tx = lerp(52, 0, ring1Ease) + camParallaxX * 0.88;
  const ring1Ty = lerp(-36, 0, ring1Ease) + camParallaxY * 0.88 + floatSin * 2.2;
  const ring1Peak = gaussianPulse(t, 2.38, 0.28) * 0.42;

  if (ring1Fade > 0.001) {
    drawPartPro(ctx, assets.atom_ring1_back, parts.atom_ring1_back, layout, {
      opacity: ring1Fade,
      tx: ring1Tx,
      ty: ring1Ty,
      scale: ring1Scale,
      rotDeg: ring1Rot,
      rimGlow: 0.16,
      peakGlow: ring1Peak,
    });
  }

  // Layer 3: Orbital Ring 2 — 3 independent modular arcs sweeping in (t = 1.44s -> 2.34s)
  const pR2L = easeOutQuint(progress(t, 1.44, 2.28));
  if (pR2L > 0.001) {
    drawPartPro(ctx, assets.atom_ring2_left, parts.atom_ring2_left, layout, {
      opacity: clamp(progress(t, 1.44, 1.80), 0, 1),
      tx: lerp(-82, 0, pR2L) + camParallaxX * 0.74,
      ty: lerp(38, 0, pR2L) + camParallaxY * 0.74 - floatSin * 1.8,
      scale: lerp(0.84, 1.0, pR2L),
      rotDeg: lerp(22, 0, pR2L) - floatSin * 0.45,
      rimGlow: 0.14,
      peakGlow: gaussianPulse(t, 2.10, 0.28) * 0.32,
    });
  }

  const pR2M = easeOutQuint(progress(t, 1.52, 2.34));
  if (pR2M > 0.001) {
    drawPartPro(ctx, assets.atom_ring2_mid, parts.atom_ring2_mid, layout, {
      opacity: clamp(progress(t, 1.52, 1.86), 0, 1),
      tx: lerp(18, 0, pR2M) + camParallaxX * 0.74,
      ty: lerp(62, 0, pR2M) + camParallaxY * 0.74 - floatSin * 1.8,
      scale: lerp(0.86, 1.0, pR2M),
      rotDeg: lerp(16, 0, pR2M),
      rimGlow: 0.14,
      peakGlow: gaussianPulse(t, 2.18, 0.28) * 0.30,
    });
  }

  const pR2R = easeOutQuint(progress(t, 1.48, 2.36));
  if (pR2R > 0.001) {
    drawPartPro(ctx, assets.atom_ring2_right, parts.atom_ring2_right, layout, {
      opacity: clamp(progress(t, 1.48, 1.84), 0, 1),
      tx: lerp(110, 0, pR2R) + camParallaxX * 0.74,
      ty: lerp(-34, 0, pR2R) + camParallaxY * 0.74 - floatSin * 1.8,
      scale: lerp(1.16, 1.0, pR2R),
      rotDeg: lerp(24, 0, pR2R) - floatSin * 0.45,
      rimGlow: 0.14,
      peakGlow: gaussianPulse(t, 2.20, 0.28) * 0.32,
    });
  }

  // Layer 4: Core Metallic Emblem Letter "F" (t = 1.18s -> 2.08s, synced to magnetic lock @ 1.26s)
  const fSpring = spring(t, 1.18, { stiffness: 180, damping: 21, mass: 1.0 });
  const fFade = clamp(progress(t, 1.18, 1.50), 0, 1);
  if (fFade > 0.001) {
    const fEase = easeOutQuint(progress(t, 1.18, 2.05));
    drawPartPro(ctx, assets.atom_core_F, parts.atom_core_F, layout, {
      opacity: fFade,
      tx: lerp(-62, 0, fEase) + camParallaxX * 0.60 + floatSin * 1.3,
      ty: lerp(48, 0, fEase) + camParallaxY * 0.60 + floatCos * 1.5,
      scale: lerp(0.74, 1.0, fSpring),
      rotDeg: lerp(-12, 0, fEase),
      rimGlow: 0.18,
      peakGlow: gaussianPulse(t, 1.58, 0.28) * 0.38,
      glowBlur: 26,
    });
  }

  // Layer 5: Core Metallic Emblem Letter "L" (t = 1.36s -> 2.24s, synced to magnetic lock @ 1.46s)
  const lSpring = spring(t, 1.36, { stiffness: 180, damping: 21, mass: 1.0 });
  const lFade = clamp(progress(t, 1.36, 1.68), 0, 1);
  if (lFade > 0.001) {
    const lEase = easeOutQuint(progress(t, 1.36, 2.22));
    drawPartPro(ctx, assets.atom_core_L, parts.atom_core_L, layout, {
      opacity: lFade,
      tx: lerp(68, 0, lEase) + camParallaxX * 0.65 + floatSin * 1.3,
      ty: lerp(58, 0, lEase) + camParallaxY * 0.65 + floatCos * 1.5,
      scale: lerp(0.74, 1.0, lSpring),
      rotDeg: lerp(13, 0, lEase),
      rimGlow: 0.18,
      peakGlow: gaussianPulse(t, 1.78, 0.28) * 0.38,
      glowBlur: 26,
    });
  }

  // Layer 6: Primary Orbital Ring 1 — FRONT crossing arc (locked to back-arc pivot, persistent rim glow!)
  if (ring1Fade > 0.001) {
    const backMeta = parts.atom_ring1_back;
    const frontMeta = parts.atom_ring1_front;
    const pivotX = layout.ox + (backMeta.x + backMeta.width * 0.5) * layout.s;
    const pivotY = layout.oy + (backMeta.y + backMeta.height * 0.5) * layout.s;
    const dstX = layout.ox + frontMeta.x * layout.s;
    const dstY = layout.oy + frontMeta.y * layout.s;
    const dstW = frontMeta.width * layout.s;
    const dstH = frontMeta.height * layout.s;

    ctx.save();
    ctx.globalAlpha = ring1Fade;
    ctx.translate(pivotX + ring1Tx, pivotY + ring1Ty);
    ctx.rotate((ring1Rot * Math.PI) / 180);
    ctx.scale(ring1Scale, ring1Scale);

    ctx.shadowColor = "rgba(185, 218, 255, 0.72)";
    ctx.shadowBlur = 22 * (0.55 + 0.65 * (0.16 + ring1Peak));
    ctx.drawImage(assets.atom_ring1_front, dstX - pivotX, dstY - pivotY, dstW, dstH);

    if (ring1Peak > 0.005) {
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = clamp(ring1Fade * ring1Peak * 0.38, 0, 1);
      ctx.drawImage(assets.atom_ring1_front, dstX - pivotX, dstY - pivotY, dstW, dstH);
    }
    ctx.restore();
  }

  // Layer 7: Orbiting plasma photon comet with smooth glowing tail along Ring 1 (t = 2.15s -> 3.65s)
  const glintP = progress(t, 2.15, 3.62);
  if (glintP > 0 && glintP < 1) {
    const gEnv = Math.pow(Math.sin(glintP * Math.PI), 1.4) * 0.88;
    const tilt = (54.5 * Math.PI) / 180;
    const rx = 332 * layout.s;
    const ry = 156 * layout.s;
    const cx = layout.ox + 1058 * layout.s + ring1Tx;
    const cy = layout.oy + 492 * layout.s + ring1Ty;

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    // Draw 8-step comet trail so it looks fluid and never flickers
    for (let s = 0; s < 8; s++) {
      const lag = s * 0.018;
      const u = clamp(glintP - lag, 0, 1);
      const angle = lerp(-2.45, 2.05, easeInOutCubic(u));
      const ex = rx * Math.cos(angle);
      const ey = ry * Math.sin(angle);
      const gx = cx + ex * Math.cos(tilt) - ey * Math.sin(tilt);
      const gy = cy + ex * Math.sin(tilt) + ey * Math.cos(tilt);
      const stepFade = gEnv * Math.pow(1 - s / 8, 1.8) * (s === 0 ? 1.0 : 0.38);
      const rad = s === 0 ? 52 : 24 - s * 2;
      const gg = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, rad);
      gg.addColorStop(0, `rgba(255, 255, 255, ${stepFade})`);
      gg.addColorStop(0.35, `rgba(155, 210, 255, ${stepFade * 0.55})`);
      gg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = gg;
      ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
    }
    ctx.restore();
  }
}

/**
 * Full Scene 1 renderer onto 1920x1080 context.
 */
function renderHeroBannerScene(ctx, assets, manifest, t) {
  const W = 1920;
  const H = 1080;

  // Deep obsidian-sapphire studio background with subtle volumetric light gradient
  const bgGrad = ctx.createRadialGradient(W * 0.58, H * 0.48, 50, W * 0.5, H * 0.5, 1220);
  bgGrad.addColorStop(0, "#0d111c");
  bgGrad.addColorStop(0.52, "#06080e");
  bgGrad.addColorStop(1, "#020306");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Smooth continuous 3D camera push & subtle handheld organic drift
  const camScale = lerp(0.978, 1.048, easeInOutCubic(progress(t, 0, 3.85)));
  const camParallaxX = lerp(-18, 15, easeInOutCubic(progress(t, 0, 3.85))) + Math.sin(t * 1.4) * 2.5;
  const camParallaxY = lerp(8, -8, easeInOutCubic(progress(t, 0, 3.85))) + Math.cos(t * 1.1) * 2.0;

  const layout = { s: 1.03, ox: 178, oy: 12 };

  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(camScale, camScale);
  ctx.translate(-W * 0.5, -H * 0.5);

  // Continuous atmospheric bokeh & micro-dust with smooth soft radial gradients (ZERO glow cutoff!)
  const partFade = easeInOutCubic(progress(t, 0.05, 0.85));
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (const p of BOKEH_PARTICLES) {
    const px = (((p.x + p.vx * t + camParallaxX * p.z) % W) + W) % W;
    const py = (((p.y + p.vy * t + camParallaxY * p.z) % H) + H) % H;
    const tw = 0.72 + 0.28 * Math.sin(t * 2.3 + p.phase);
    const a = p.baseAlpha * tw * partFade;
    const rad = p.r * p.z;

    if (p.isBokeh) {
      const bg = ctx.createRadialGradient(px, py, 0, px, py, rad * 2.2);
      bg.addColorStop(0, `rgba(165, 205, 255, ${a})`);
      bg.addColorStop(0.55, `rgba(115, 165, 245, ${a * 0.45})`);
      bg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = bg;
      ctx.fillRect(px - rad * 2.2, py - rad * 2.2, rad * 4.4, rad * 4.4);
    } else {
      const dg = ctx.createRadialGradient(px, py, 0, px, py, rad * 2.4);
      dg.addColorStop(0, `rgba(235, 245, 255, ${a})`);
      dg.addColorStop(0.45, `rgba(170, 210, 255, ${a * 0.4})`);
      dg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = dg;
      ctx.fillRect(px - rad * 2.5, py - rad * 2.5, rad * 5.0, rad * 5.0);
    }
  }
  ctx.restore();

  // 1. Neon vertical laser line
  const { lineX } = renderNeonLinePro(ctx, layout, t);

  // 2. Masked slide/reveal typography
  renderMaskedTypographyPro(ctx, assets, manifest, layout, lineX, t);

  // 3. Modular 3D Atom FL assembly
  renderAtomAssemblyPro(ctx, assets, manifest, layout, t, camParallaxX, camParallaxY);

  ctx.restore();
}

module.exports = {
  renderHeroBannerScene,
};
