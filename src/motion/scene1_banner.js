/**
 * Scene 1: FlowLinks Hero Banner Composition (1920x1080, 60fps)
 *
 * Choreographs:
 *  1. Neon vertical line entrance (shoots/draws in with smooth deceleration, light trail & bloom)
 *  2. Masked slide/reveal of "FlowLinks -" and "Реклама в телеграм" emerging out of the neon line
 *  3. Atom logo assembly by independent parts (staggered timing, rotation, scale, depth/parallax & glow):
 *     - Secondary background molecular orbit
 *     - Core metallic letter "F"
 *     - Core metallic letter "L"
 *     - Orbital Ring 2 (tilted horizontal-ish arc: left, mid, right parts)
 *     - Orbital Ring 1 (tilted primary front/back interlocking orbital ring + traveling light glint)
 */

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

// Deterministic ambient dust particles in 3D space
const PARTICLES = Array.from({ length: 58 }, (_, i) => {
  const s1 = Math.sin(i * 12.9898) * 43758.5453;
  const s2 = Math.sin(i * 78.233 + 1.7) * 29432.1234;
  const s3 = Math.sin(i * 39.425 + 4.2) * 19283.4567;
  const rx = s1 - Math.floor(s1);
  const ry = s2 - Math.floor(s2);
  const rz = s3 - Math.floor(s3);
  return {
    x: 120 + rx * 1740,
    y: 70 + ry * 940,
    z: 0.35 + rz * 1.15, // parallax depth multiplier
    r: 1.0 + (i % 4) * 0.65,
    alpha: 0.14 + (i % 5) * 0.08,
    vx: (rx - 0.35) * 22,
    vy: -8 - ry * 18,
    twinklePhase: i * 1.37,
  };
});

/**
 * Draw an extracted part at its exact reference anchor, transformed around its own center.
 */
function drawPartTransformed(ctx, img, partMeta, layout, opts = {}) {
  const {
    opacity = 1,
    tx = 0,
    ty = 0,
    scale = 1,
    rotDeg = 0,
    glowAlpha = 0,
    glowBlur = 28,
    glowColor = "rgba(215, 232, 255, 0.85)",
  } = opts;

  if (opacity <= 0.002 || scale <= 0.005) return;

  const { ox, oy, s } = layout;
  const dstX = ox + partMeta.x * s;
  const dstY = oy + partMeta.y * s;
  const dstW = partMeta.width * s;
  const dstH = partMeta.height * s;
  const cx = dstX + dstW * 0.5;
  const cy = dstY + dstH * 0.5;

  ctx.save();
  ctx.globalAlpha = clamp(opacity, 0, 1);
  ctx.translate(cx + tx, cy + ty);
  if (rotDeg !== 0) ctx.rotate((rotDeg * Math.PI) / 180);
  if (scale !== 1) ctx.scale(scale, scale);

  if (glowAlpha > 0.01) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glowBlur;
  }

  ctx.drawImage(img, -dstW * 0.5, -dstH * 0.5, dstW, dstH);

  // Optional additive highlight pass during entrance peak
  if (glowAlpha > 0.04) {
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = clamp(opacity * glowAlpha * 0.55, 0, 1);
    ctx.drawImage(img, -dstW * 0.5, -dstH * 0.5, dstW, dstH);
  }
  ctx.restore();
}

/**
 * Render crisp procedural + bloom vertical neon line at exact reference position.
 */
function renderNeonLine(ctx, layout, t) {
  // Reference neon line center x = 141.5, y = 200..804 in 1532x1027 space
  const lineX = layout.ox + 141.5 * layout.s;
  const topY = layout.oy + 196 * layout.s;
  const botY = layout.oy + 806 * layout.s;
  const fullLen = botY - topY;

  // Entrance: shoots down from above into place (t = 0.12s -> 0.92s)
  const shootP = easeOutExpo(progress(t, 0.12, 0.92));
  if (shootP <= 0.001) return { lineX, topY, botY, shootP: 0 };

  // Start head above topY and draw down smoothly with trailing tail catching up
  const startStreamY = topY - 210;
  const headY = lerp(startStreamY, botY, shootP);
  const tailCatchup = easeOutQuint(progress(t, 0.20, 0.85));
  const curTopY = lerp(startStreamY, topY, tailCatchup);
  const curBotY = Math.min(botY, headY);

  if (curBotY <= curTopY + 1) return { lineX, topY, botY, shootP };

  // Subtle breathing + pulse when text emerges (t ~ 0.82s) and atom locks (t ~ 2.95s)
  const textPulse = Math.exp(-Math.pow((t - 0.88) / 0.22, 2)) * 0.45;
  const lockPulse = Math.exp(-Math.pow((t - 2.95) / 0.28, 2)) * 0.28;
  const idlePulse = 0.06 * Math.sin(t * 4.2);
  const intensity = 1.0 + textPulse + lockPulse + idlePulse;

  ctx.save();
  ctx.globalCompositeOperation = "screen";

  // 1. Wide atmospheric ambient bloom around the neon bar
  const ambGrad = ctx.createRadialGradient(
    lineX,
    (curTopY + curBotY) * 0.5,
    4,
    lineX,
    (curTopY + curBotY) * 0.5,
    135 * intensity
  );
  ambGrad.addColorStop(0, `rgba(210, 232, 255, ${0.26 * intensity})`);
  ambGrad.addColorStop(0.35, `rgba(150, 195, 255, ${0.10 * intensity})`);
  ambGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = ambGrad;
  ctx.fillRect(lineX - 160, curTopY - 90, 320, curBotY - curTopY + 180);

  // 2. Multi-pass Gaussian-like neon glow strokes
  const glowPasses = [
    { w: 26, blur: 42, color: `rgba(175, 212, 255, ${0.34 * intensity})` },
    { w: 12, blur: 18, color: `rgba(225, 240, 255, ${0.62 * intensity})` },
    { w: 5.5, blur: 6, color: "rgba(255, 255, 255, 0.98)" },
  ];
  ctx.lineCap = "round";
  for (const gp of glowPasses) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(lineX, curTopY);
    ctx.lineTo(lineX, curBotY);
    ctx.strokeStyle = gp.color;
    ctx.lineWidth = gp.w;
    ctx.shadowColor = "rgba(215, 235, 255, 0.95)";
    ctx.shadowBlur = gp.blur;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Leading-edge shooting flare / light trail while drawing in (0.12s -> 0.98s)
  const flareFade = 1 - progress(t, 0.72, 1.05);
  if (flareFade > 0.01) {
    const fGrad = ctx.createRadialGradient(lineX, curBotY, 1, lineX, curBotY, 72);
    fGrad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * flareFade})`);
    fGrad.addColorStop(0.28, `rgba(195, 228, 255, ${0.55 * flareFade})`);
    fGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = fGrad;
    ctx.fillRect(lineX - 80, curBotY - 80, 160, 160);

    // Subtle horizontal anamorphic streak at leading tip
    const streakW = 95 * flareFade;
    const sGrad = ctx.createLinearGradient(lineX - streakW, curBotY, lineX + streakW, curBotY);
    sGrad.addColorStop(0, "rgba(255,255,255,0)");
    sGrad.addColorStop(0.5, `rgba(235, 246, 255, ${0.75 * flareFade})`);
    sGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sGrad;
    ctx.fillRect(lineX - streakW, curBotY - 2, streakW * 2, 4);
  }

  ctx.restore();
  return { lineX, topY, botY, shootP };
}

/**
 * Render masked slide/reveal of "FlowLinks -" and "Реклама в телеграм" emerging out of the neon line.
 */
function renderMaskedTextFromLine(ctx, assets, manifest, layout, lineX, t) {
  const parts = manifest.banner.parts;

  // Clip everything to the right of the neon line's inner edge so text emerges cleanly OUT of the line
  const maskLeftX = lineX + 6;

  // 1. "FlowLinks -" emerges at t = 0.76s -> 1.62s
  const p1 = easeOutQuint(progress(t, 0.76, 1.62));
  if (p1 > 0.001) {
    const meta1 = parts.text_flowlinks;
    const dstX = layout.ox + meta1.x * layout.s;
    const dstY = layout.oy + meta1.y * layout.s;
    const dstW = meta1.width * layout.s;
    const dstH = meta1.height * layout.s;

    const slideOffset = lerp(-(dstW + 45), 0, p1);

    ctx.save();
    ctx.beginPath();
    ctx.rect(maskLeftX, dstY - 40, 1920 - maskLeftX, dstH + 80);
    ctx.clip();

    ctx.globalAlpha = clamp(progress(t, 0.76, 0.96), 0, 1);
    ctx.drawImage(assets.text_flowlinks, dstX + slideOffset, dstY, dstW, dstH);

    // Subtle specular light sweep across metallic letters as they settle (1.15s -> 1.85s)
    // Use an offscreen buffer for text_flowlinks so source-atop NEVER touches the background canvas!
    const sweepP = progress(t, 1.10, 1.88);
    if (sweepP > 0 && sweepP < 1) {
      if (!assets._text1Scratch || assets._text1Scratch.width !== Math.ceil(dstW) || assets._text1Scratch.height !== Math.ceil(dstH)) {
        const { createCanvas } = require("@napi-rs/canvas");
        assets._text1Scratch = createCanvas(Math.ceil(dstW), Math.ceil(dstH));
      }
      const sc = assets._text1Scratch;
      const sctx = sc.getContext("2d");
      sctx.clearRect(0, 0, sc.width, sc.height);
      sctx.drawImage(assets.text_flowlinks, 0, 0, dstW, dstH);
      sctx.globalCompositeOperation = "source-in";
      const sx = lerp(-120, dstW + 120, easeInOutCubic(sweepP));
      const sg = sctx.createLinearGradient(sx - 85, 0, sx + 85, 30);
      sg.addColorStop(0, "rgba(255,255,255,0)");
      sg.addColorStop(0.5, "rgba(235, 246, 255, 0.32)");
      sg.addColorStop(1, "rgba(255,255,255,0)");
      sctx.fillStyle = sg;
      sctx.fillRect(0, 0, sc.width, sc.height);
      sctx.globalCompositeOperation = "source-over";

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(sc, dstX + slideOffset, dstY);
      ctx.restore();
    }
    ctx.restore();

    // Soft light emission around the neon line while text slides out (vertical-faded radial gradient so zero hard corners!)
    const emitFade = Math.sin(clamp(progress(t, 0.76, 1.55), 0, 1) * Math.PI);
    if (emitFade > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const cyEmit = dstY + dstH * 0.72;
      const eg = ctx.createRadialGradient(lineX + 4, cyEmit, 4, lineX + 18, cyEmit, 135);
      eg.addColorStop(0, `rgba(215, 236, 255, ${0.26 * emitFade})`);
      eg.addColorStop(0.5, `rgba(175, 212, 255, ${0.09 * emitFade})`);
      eg.addColorStop(1, "rgba(210, 235, 255, 0)");
      ctx.fillStyle = eg;
      ctx.fillRect(lineX, cyEmit - 145, 165, 290);
      ctx.restore();
    }
  }

  // 2. "Реклама в телеграм" emerges with staggered delay at t = 0.96s -> 1.82s
  const p2 = easeOutQuint(progress(t, 0.96, 1.82));
  if (p2 > 0.001) {
    const meta2 = parts.text_subtitle;
    const dstX = layout.ox + meta2.x * layout.s;
    const dstY = layout.oy + meta2.y * layout.s;
    const dstW = meta2.width * layout.s;
    const dstH = meta2.height * layout.s;

    const slideOffset = lerp(-(dstW + 45), 0, p2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(maskLeftX, dstY - 30, 1920 - maskLeftX, dstH + 60);
    ctx.clip();

    ctx.globalAlpha = clamp(progress(t, 0.96, 1.18), 0, 1);
    ctx.drawImage(assets.text_subtitle, dstX + slideOffset, dstY, dstW, dstH);
    ctx.restore();
  }
}

/**
 * Render Atom Logo assembly by independent parts with staggered timing, rotation, depth/parallax & glow.
 */
function renderAtomAssembly(ctx, assets, manifest, layout, t, camParallaxX, camParallaxY) {
  const parts = manifest.banner.parts;

  // Subtle continuous floating micro-motion once assembled so the 3D emblem feels alive
  const floatSin = Math.sin(t * 2.1);
  const floatCos = Math.cos(t * 1.7);

  // Ambient volumetric back-glow behind the atom core as parts assemble (starts ~1.55s)
  const coreGlowP = easeOutQuint(progress(t, 1.55, 2.85));
  if (coreGlowP > 0.01) {
    const atomCx = layout.ox + 1095 * layout.s + camParallaxX * 0.5;
    const atomCy = layout.oy + 505 * layout.s + camParallaxY * 0.5;
    const lockFlash = Math.exp(-Math.pow((t - 2.95) / 0.25, 2)) * 0.35;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const rg = ctx.createRadialGradient(atomCx, atomCy, 15, atomCx, atomCy, 390);
    rg.addColorStop(0, `rgba(200, 226, 255, ${(0.18 + lockFlash) * coreGlowP})`);
    rg.addColorStop(0.45, `rgba(120, 165, 230, ${(0.08 + lockFlash * 0.4) * coreGlowP})`);
    rg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = rg;
    ctx.fillRect(atomCx - 420, atomCy - 420, 840, 840);
    ctx.restore();
  }

  // Layer 1 (Deepest background): Secondary upper-right orbital structure (t = 2.15s -> 3.20s)
  const pSec = easeOutQuint(progress(t, 2.15, 3.20));
  if (pSec > 0.001) {
    drawPartTransformed(ctx, assets.atom_secondary_orbit, parts.atom_secondary_orbit, layout, {
      opacity: clamp(progress(t, 2.15, 2.75), 0, 1) * 0.95,
      tx: lerp(135, 0, pSec) + camParallaxX * 0.35 + floatCos * 2.2,
      ty: lerp(-95, 0, pSec) + camParallaxY * 0.35 + floatSin * 1.8,
      scale: lerp(1.18, 1.0, pSec),
      rotDeg: lerp(16, 0, pSec) + floatSin * 0.45,
      glowAlpha: (1 - pSec) * 0.35,
    });
  }

  // Layer 2: Primary Orbital Ring 1 — BACK arc (behind F and L) (t = 1.92s -> 2.95s)
  const pRing1 = easeOutBackSubtle(progress(t, 1.92, 2.98));
  const ring1Fade = clamp(progress(t, 1.92, 2.32), 0, 1);
  const ring1Rot = lerp(-34, 0, easeOutQuint(progress(t, 1.92, 2.98))) + floatCos * 0.55;
  const ring1Scale = lerp(1.26, 1.0, pRing1);
  const ring1Tx = lerp(55, 0, easeOutQuint(progress(t, 1.92, 2.98))) + camParallaxX * 0.85;
  const ring1Ty = lerp(-40, 0, easeOutQuint(progress(t, 1.92, 2.98))) + camParallaxY * 0.85 + floatSin * 2.0;
  const ring1Glow = Math.exp(-Math.pow((t - 2.88) / 0.32, 2)) * 0.55;

  if (ring1Fade > 0.001) {
    drawPartTransformed(ctx, assets.atom_ring1_back, parts.atom_ring1_back, layout, {
      opacity: ring1Fade,
      tx: ring1Tx,
      ty: ring1Ty,
      scale: ring1Scale,
      rotDeg: ring1Rot,
      glowAlpha: ring1Glow,
      glowBlur: 24,
    });
  }

  // Layer 3: Secondary Orbital Ring 2 — 3 modular arc segments entering from opposite vectors (t = 1.78s -> 2.85s)
  const pR2L = easeOutQuint(progress(t, 1.78, 2.76));
  if (pR2L > 0.001) {
    drawPartTransformed(ctx, assets.atom_ring2_left, parts.atom_ring2_left, layout, {
      opacity: clamp(progress(t, 1.78, 2.18), 0, 1),
      tx: lerp(-85, 0, pR2L) + camParallaxX * 0.72,
      ty: lerp(42, 0, pR2L) + camParallaxY * 0.72 - floatSin * 1.6,
      scale: lerp(0.84, 1.0, pR2L),
      rotDeg: lerp(22, 0, pR2L) - floatSin * 0.4,
      glowAlpha: (1 - pR2L) * 0.5,
    });
  }

  const pR2M = easeOutQuint(progress(t, 1.88, 2.82));
  if (pR2M > 0.001) {
    drawPartTransformed(ctx, assets.atom_ring2_mid, parts.atom_ring2_mid, layout, {
      opacity: clamp(progress(t, 1.88, 2.25), 0, 1),
      tx: lerp(20, 0, pR2M) + camParallaxX * 0.72,
      ty: lerp(65, 0, pR2M) + camParallaxY * 0.72 - floatSin * 1.6,
      scale: lerp(0.86, 1.0, pR2M),
      rotDeg: lerp(16, 0, pR2M),
      glowAlpha: (1 - pR2M) * 0.45,
    });
  }

  const pR2R = easeOutQuint(progress(t, 1.82, 2.84));
  if (pR2R > 0.001) {
    drawPartTransformed(ctx, assets.atom_ring2_right, parts.atom_ring2_right, layout, {
      opacity: clamp(progress(t, 1.82, 2.22), 0, 1),
      tx: lerp(115, 0, pR2R) + camParallaxX * 0.72,
      ty: lerp(-38, 0, pR2R) + camParallaxY * 0.72 - floatSin * 1.6,
      scale: lerp(1.16, 1.0, pR2R),
      rotDeg: lerp(24, 0, pR2R) - floatSin * 0.4,
      glowAlpha: (1 - pR2R) * 0.5,
    });
  }

  // Layer 4: Core Metallic Emblem Letter "F" (t = 1.46s -> 2.48s)
  const fSpring = spring(t, 1.46, { stiffness: 165, damping: 21, mass: 1.0 });
  const fFade = clamp(progress(t, 1.46, 1.82), 0, 1);
  if (fFade > 0.001) {
    const fEase = easeOutQuint(progress(t, 1.46, 2.45));
    drawPartTransformed(ctx, assets.atom_core_F, parts.atom_core_F, layout, {
      opacity: fFade,
      tx: lerp(-58, 0, fEase) + camParallaxX * 0.6 + floatSin * 1.2,
      ty: lerp(52, 0, fEase) + camParallaxY * 0.6 + floatCos * 1.4,
      scale: lerp(0.76, 1.0, fSpring),
      rotDeg: lerp(-11, 0, fEase),
      glowAlpha: Math.exp(-Math.pow((t - 1.95) / 0.30, 2)) * 0.48,
      glowBlur: 30,
    });
  }

  // Layer 5: Core Metallic Emblem Letter "L" (staggered after F: t = 1.64s -> 2.66s)
  const lSpring = spring(t, 1.64, { stiffness: 165, damping: 21, mass: 1.0 });
  const lFade = clamp(progress(t, 1.64, 2.00), 0, 1);
  if (lFade > 0.001) {
    const lEase = easeOutQuint(progress(t, 1.64, 2.62));
    drawPartTransformed(ctx, assets.atom_core_L, parts.atom_core_L, layout, {
      opacity: lFade,
      tx: lerp(72, 0, lEase) + camParallaxX * 0.65 + floatSin * 1.2,
      ty: lerp(64, 0, lEase) + camParallaxY * 0.65 + floatCos * 1.4,
      scale: lerp(0.76, 1.0, lSpring),
      rotDeg: lerp(12, 0, lEase),
      glowAlpha: Math.exp(-Math.pow((t - 2.15) / 0.30, 2)) * 0.48,
      glowBlur: 30,
    });
  }

  // Layer 6 (Foreground interlocking ring): Primary Orbital Ring 1 — FRONT crossing arc
  // Note: Because atom_ring1_front and atom_ring1_back have different bounding-box centers,
  // compute exact offset so front & back stay locked together during rotation/scale!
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
    if (ring1Glow > 0.01) {
      ctx.shadowColor = "rgba(220, 238, 255, 0.9)";
      ctx.shadowBlur = 24;
    }
    ctx.drawImage(assets.atom_ring1_front, dstX - pivotX, dstY - pivotY, dstW, dstH);

    if (ring1Glow > 0.04) {
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = clamp(ring1Fade * ring1Glow * 0.55, 0, 1);
      ctx.drawImage(assets.atom_ring1_front, dstX - pivotX, dstY - pivotY, dstW, dstH);
    }
    ctx.restore();
  }

  // Layer 7: Orbiting specular photon glint traveling along Ring 1 after assembly (t = 2.65s -> 3.95s)
  const glintP = progress(t, 2.65, 3.95);
  if (glintP > 0 && glintP < 1) {
    const angle = lerp(-2.3, 1.85, easeInOutCubic(glintP));
    const tilt = (54.5 * Math.PI) / 180;
    const rx = 332 * layout.s;
    const ry = 156 * layout.s;
    const cx = layout.ox + 1058 * layout.s + ring1Tx;
    const cy = layout.oy + 492 * layout.s + ring1Ty;
    const ex = rx * Math.cos(angle);
    const ey = ry * Math.sin(angle);
    const gx = cx + ex * Math.cos(tilt) - ey * Math.sin(tilt);
    const gy = cy + ex * Math.sin(tilt) + ey * Math.cos(tilt);
    const gAlpha = Math.sin(glintP * Math.PI) * 0.85;

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const gg = ctx.createRadialGradient(gx, gy, 1, gx, gy, 54);
    gg.addColorStop(0, `rgba(255, 255, 255, ${gAlpha})`);
    gg.addColorStop(0.3, `rgba(190, 225, 255, ${gAlpha * 0.5})`);
    gg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gg;
    ctx.fillRect(gx - 60, gy - 60, 120, 120);
    ctx.restore();
  }
}

/**
 * Full Scene 1 renderer onto a 1920x1080 context.
 */
function renderHeroBannerScene(ctx, assets, manifest, t) {
  const W = 1920;
  const H = 1080;

  // Deep obsidian cinematic dark canvas
  const bgGrad = ctx.createRadialGradient(W * 0.58, H * 0.5, 60, W * 0.52, H * 0.5, 1180);
  bgGrad.addColorStop(0, "#0b0d13");
  bgGrad.addColorStop(0.55, "#050609");
  bgGrad.addColorStop(1, "#020204");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle slow cinematic camera push-in (1.00 -> 1.048) + gentle parallax drift
  const camScale = lerp(0.985, 1.042, easeInOutCubic(progress(t, 0, 4.4)));
  const camParallaxX = lerp(-14, 12, easeInOutCubic(progress(t, 0, 4.4)));
  const camParallaxY = lerp(6, -6, easeInOutCubic(progress(t, 0, 4.4)));

  // Reference 1532x1027 layout mapped harmoniously into 1920x1080
  const layout = {
    s: 1.03,
    ox: 178,
    oy: 12,
  };

  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(camScale, camScale);
  ctx.translate(-W * 0.5, -H * 0.5);

  // Ambient depth dust particles
  const partFade = clamp(progress(t, 0.2, 1.4), 0, 1);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (const p of PARTICLES) {
    const px = ((p.x + p.vx * t + camParallaxX * p.z + W) % W);
    const py = ((p.y + p.vy * t + camParallaxY * p.z + H) % H);
    const tw = 0.65 + 0.35 * Math.sin(t * 3.1 + p.twinklePhase);
    ctx.fillStyle = `rgba(215, 232, 255, ${p.alpha * tw * partFade})`;
    ctx.beginPath();
    ctx.arc(px, py, p.r * p.z, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 1. Neon vertical line entrance & glow
  const { lineX } = renderNeonLine(ctx, layout, t);

  // 2. Masked slide/reveal of "FlowLinks - Реклама в телеграм" out of the neon line
  renderMaskedTextFromLine(ctx, assets, manifest, layout, lineX, t);

  // 3. Modular Atom FL assembly (separate rings + core F & L + orbiting light)
  renderAtomAssembly(ctx, assets, manifest, layout, t, camParallaxX, camParallaxY);

  ctx.restore();
}

module.exports = {
  renderHeroBannerScene,
};
