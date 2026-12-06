/**
 * Scene 1 (CINEMA KINETIC REMASTER): FlowLinks Hero Banner Composition (1920x1080, 60fps)
 *
 * Key visual upgrades:
 *  1. Cinema Portal Energy Beam (Vertical Line):
 *     - Starts as a fast horizontal laser streak converging into an intense glowing plasma core at center-left,
 *       then splits symmetrically UP & DOWN from the core with tapered glowing end-caps, dual traveling plasma nodes,
 *       and anamorphic horizontal lens flares.
 *  2. Living Kinetic Per-Letter & Per-Word Stone/Metallic Text + Cohesive Rim Backlight:
 *     - Every letter of "FlowLinks -" (`glyph_fl_0_F` .. `glyph_fl_9_dash`) and every word of "Реклама в телеграм"
 *       (`word_sub_0` .. `word_sub_2`) animates independently out of the laser portal with staggered spring physics,
 *       elastic scaleX/scaleY, tilt settle, AND continuous living floating micro-wave!
 *     - Unified silver-ice rim backlight & inner specular rim glow matching the 3D Atom FL logo 1:1 so the stone text
 *       sits in the exact same lit 3D world!
 *  3. 3D Atom FL Assembly by Parts:
 *     - Core F, Core L, Orbital Ring 2 (3 arcs), Orbital Ring 1 (back & front interlocking arcs), Secondary Orbit,
 *       continuous C-infinity rim glow, and 8-step orbiting plasma photon comet.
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

function gaussianPulse(t, center, width) {
  const d = (t - center) / width;
  return Math.exp(-d * d);
}

/**
 * Draw any extracted RGBA layer with smooth persistent silver-ice rim backlight & C-infinity peak sheen.
 */
function drawPartPro(ctx, img, partMeta, layout, opts = {}) {
  const {
    opacity = 1,
    tx = 0,
    ty = 0,
    scale = 1,
    scaleX = null,
    scaleY = null,
    rotDeg = 0,
    rimGlow = 0.18,
    peakGlow = 0.0,
    glowBlur = 22,
    glowColor = "rgba(185, 220, 255, 0.78)",
  } = opts;

  const sx = scaleX !== null ? scaleX : scale;
  const sy = scaleY !== null ? scaleY : scale;
  if (opacity <= 0.002 || Math.abs(sx) <= 0.005 || Math.abs(sy) <= 0.005) return;

  const { ox, oy, s } = layout;
  const dstX = ox + partMeta.x * s;
  const dstY = oy + partMeta.y * s;
  const dstW = partMeta.width * s;
  const dstH = partMeta.height * s;
  const cx = dstX + dstW * 0.5;
  const cy = dstY + dstH * 0.5;

  const totalGlow = clamp(rimGlow + peakGlow, 0, 1.2);

  ctx.save();
  ctx.globalAlpha = clamp(opacity, 0, 1);
  ctx.translate(cx + tx, cy + ty);
  if (rotDeg !== 0) ctx.rotate((rotDeg * Math.PI) / 180);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);

  // Persistent silver-ice rim glow matching the 3D Atom
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = glowBlur * (0.62 + 0.68 * totalGlow);
  ctx.drawImage(img, -dstW * 0.5, -dstH * 0.5, dstW, dstH);

  // Smooth additive inner light bloom during kinetic arrival / wave
  if (peakGlow > 0.005) {
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = clamp(opacity * peakGlow * 0.42, 0, 1);
    ctx.drawImage(img, -dstW * 0.5, -dstH * 0.5, dstW, dstH);
  }

  ctx.restore();
}

/**
 * Cinema Energy Portal Slit (Vertical Neon Line):
 *  - Phase A (0.02s -> 0.18s): Fast horizontal anamorphic laser flash converges onto (lineX, midY)
 *  - Phase B (0.14s -> 0.56s): Symmetrical vertical plasma beam splits UP and DOWN from midY with tapered glowing tips!
 *  - Phase C (0.50s -> 3.80s): Living plasma beam with dual traveling energy nodes & volumetric light curtain!
 */
function renderNeonPortalLine(ctx, layout, t) {
  const lineX = layout.ox + 141.5 * layout.s;
  const topY = layout.oy + 196 * layout.s;
  const botY = layout.oy + 806 * layout.s;
  const midY = (topY + botY) * 0.5;
  const halfLen = (botY - topY) * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = "screen";

  // Phase A: Horizontal laser convergence spark at (lineX, midY) (t = 0.01s -> 0.34s)
  const sparkBell = gaussianPulse(t, 0.14, 0.10);
  if (sparkBell > 0.008) {
    const streakW = lerp(420, 95, progress(t, 0.01, 0.24)) * sparkBell;
    const hGrad = ctx.createLinearGradient(lineX - streakW, midY, lineX + streakW, midY);
    hGrad.addColorStop(0, "rgba(130, 195, 255, 0)");
    hGrad.addColorStop(0.5, `rgba(245, 252, 255, ${0.95 * sparkBell})`);
    hGrad.addColorStop(1, "rgba(130, 195, 255, 0)");
    ctx.fillStyle = hGrad;
    ctx.fillRect(lineX - streakW, midY - 2.5, streakW * 2, 5.0);

    const coreG = ctx.createRadialGradient(lineX, midY, 1, lineX, midY, 115 * sparkBell + 15);
    coreG.addColorStop(0, `rgba(255, 255, 255, ${0.98 * sparkBell})`);
    coreG.addColorStop(0.3, `rgba(155, 210, 255, ${0.62 * sparkBell})`);
    coreG.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = coreG;
    ctx.fillRect(lineX - 140, midY - 140, 280, 280);
  }

  // Phase B: Symmetrical vertical expansion from midY -> topY & botY (t = 0.12s -> 0.56s)
  const splitP = easeOutExpo(progress(t, 0.12, 0.56));
  if (splitP <= 0.002) {
    ctx.restore();
    return { lineX, topY, botY };
  }

  const curHalf = halfLen * splitP;
  const curTopY = midY - curHalf;
  const curBotY = midY + curHalf;

  const textEmit = gaussianPulse(t, 0.72, 0.28) * 0.35;
  const lockPulse = gaussianPulse(t, 2.34, 0.26) * 0.28;
  const breath = 0.08 * Math.sin(t * 4.8);
  const intensity = 1.0 + textEmit + lockPulse + breath;

  // 1. Directional volumetric light curtain projecting rightwards (full-canvas fill so ZERO box clipping!)
  const curtainAlpha = clamp(splitP * (0.20 + textEmit * 0.42 + 0.04 * Math.sin(t * 3.6)), 0, 0.50);
  const cGrad = ctx.createRadialGradient(lineX + 8, midY, 8, lineX + 45, midY, 275);
  cGrad.addColorStop(0, `rgba(185, 222, 255, ${curtainAlpha})`);
  cGrad.addColorStop(0.45, `rgba(115, 175, 255, ${curtainAlpha * 0.35})`);
  cGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = cGrad;
  ctx.fillRect(0, 0, 1920, 1080);

  // 2. Sculpted tapered neon beam (wide atmospheric bloom + crisp diamond-tapered white core)
  // Outer soft glow layers
  const glowLayers = [
    { w: 30, blur: 48, alpha: 0.34 * intensity, col: "130, 190, 255" },
    { w: 12, blur: 18, alpha: 0.65 * intensity, col: "205, 235, 255" },
  ];
  ctx.lineCap = "round";
  for (const gl of glowLayers) {
    ctx.save();
    const vGrad = ctx.createLinearGradient(lineX, curTopY, lineX, curBotY);
    vGrad.addColorStop(0, `rgba(${gl.col}, ${gl.alpha * 0.25})`);
    vGrad.addColorStop(0.12, `rgba(${gl.col}, ${gl.alpha})`);
    vGrad.addColorStop(0.5, `rgba(${gl.col}, ${Math.min(1, gl.alpha * 1.18)})`);
    vGrad.addColorStop(0.88, `rgba(${gl.col}, ${gl.alpha})`);
    vGrad.addColorStop(1, `rgba(${gl.col}, ${gl.alpha * 0.25})`);
    ctx.beginPath();
    ctx.moveTo(lineX, curTopY);
    ctx.lineTo(lineX, curBotY);
    ctx.strokeStyle = vGrad;
    ctx.lineWidth = gl.w;
    ctx.shadowColor = `rgba(${gl.col}, 0.9)`;
    ctx.shadowBlur = gl.blur;
    ctx.stroke();
    ctx.restore();
  }

  // Sculpted diamond-tapered white hot core (sleek pointed ends instead of blunt sausage caps!)
  ctx.save();
  const coreW = 3.4 + 0.8 * textEmit;
  ctx.beginPath();
  ctx.moveTo(lineX, curTopY - 6);
  ctx.quadraticCurveTo(lineX + coreW, midY, lineX, curBotY + 6);
  ctx.quadraticCurveTo(lineX - coreW, midY, lineX, curTopY - 6);
  ctx.closePath();
  ctx.shadowColor = "rgba(220, 242, 255, 0.95)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();

  // 3. Expanding tip flares during split + subtle living plasma pulses traveling along the line!
  const splitFlare = gaussianPulse(t, 0.28, 0.18);
  if (splitFlare > 0.01) {
    for (const tipY of [curTopY, curBotY]) {
      const tg = ctx.createRadialGradient(lineX, tipY, 1, lineX, tipY, 64);
      tg.addColorStop(0, `rgba(255, 255, 255, ${0.9 * splitFlare})`);
      tg.addColorStop(0.35, `rgba(160, 215, 255, ${0.48 * splitFlare})`);
      tg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = tg;
      ctx.fillRect(lineX - 70, tipY - 70, 140, 140);
    }
  }

  // Living plasma energy bead gliding smoothly along the neon line
  if (splitP > 0.65) {
    const pulsePos = 0.5 + 0.42 * Math.sin(t * 2.8);
    const py = lerp(curTopY, curBotY, pulsePos);
    const pg = ctx.createRadialGradient(lineX, py, 1, lineX, py, 56);
    pg.addColorStop(0, "rgba(255, 255, 255, 0.65)");
    pg.addColorStop(0.35, "rgba(165, 215, 255, 0.28)");
    pg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = pg;
    ctx.fillRect(lineX - 60, py - 60, 120, 120);
  }

  ctx.restore();
  return { lineX, topY, botY };
}

/**
 * Kinetic Per-Letter & Per-Word Stone/Metallic Typography with Full Rim Backlight & Living Wave!
 */
function renderKineticTypographyPro(ctx, assets, manifest, layout, lineX, t) {
  const glyphs = manifest.banner.parts.flowlinks_glyphs || [];
  const subWords = manifest.banner.parts.subtitle_words || [];
  const maskLeftX = lineX + 5;

  // Clip strictly to the right of the portal slit so letters emerge cleanly out of the beam
  ctx.save();
  ctx.beginPath();
  ctx.rect(maskLeftX, 0, 1920 - maskLeftX, 1080);
  ctx.clip();

  // Ambient soft rim-halo behind the text block (full-height fill so ZERO top/bottom rectangle clipping!)
  const blockHalo = easeOutQuint(progress(t, 0.52, 1.35));
  if (blockHalo > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const hx = layout.ox + 495 * layout.s;
    const hy = layout.oy + 485 * layout.s;
    const hg = ctx.createRadialGradient(hx, hy, 20, hx, hy, 350);
    hg.addColorStop(0, `rgba(175, 215, 255, ${0.14 * blockHalo})`);
    hg.addColorStop(0.55, `rgba(105, 160, 245, ${0.05 * blockHalo})`);
    hg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.restore();
  }

  // 1. Per-Letter Kinetic Choreography for "F-l-o-w-L-i-n-k-s -"
  for (let i = 0; i < glyphs.length; i++) {
    const gMeta = glyphs[i];
    const gImg = assets[`glyph_fl_${i}`];
    if (!gImg) continue;

    const startT = 0.44 + i * 0.044; // Staggered 44ms cascade across all 10 characters!
    if (t < startT) continue;

    const sp = spring(t, startT, { stiffness: 215, damping: 19, mass: 0.9 });
    const easeP = easeOutQuint(progress(t, startT, startT + 0.56));
    const fadeP = clamp(progress(t, startT, startT + 0.16), 0, 1);

    // Uniform horizontal travel distance (-92px) so adjacent letters NEVER pile up on each other mid-flight!
    const slideFromPortal = lerp(-92, 0, easeP);
    const dropY = lerp(22, 0, sp);
    // Continuous living motion wave AFTER landing so the text stays alive!
    const liveWaveY = Math.sin(t * 3.1 - i * 0.48) * 2.8 * easeP;
    const liveTilt = Math.cos(t * 2.6 - i * 0.42) * 0.55 * easeP;

    const scaleX = lerp(0.58, 1.0, sp);
    const scaleY = lerp(1.18, 1.0, sp);
    const rotDeg = lerp(-9.5, 0, easeP) + liveTilt;

    // Traveling light wave across letters (both on arrival AND a second living shimmer @ 2.2s..3.1s)
    const arrivalGlow = gaussianPulse(t, startT + 0.20, 0.18) * 0.55;
    const waveGlow = gaussianPulse(t, 1.95 + i * 0.065, 0.16) * 0.36;

    drawPartPro(ctx, gImg, gMeta, layout, {
      opacity: fadeP,
      tx: slideFromPortal,
      ty: dropY + liveWaveY,
      scaleX,
      scaleY,
      rotDeg,
      rimGlow: 0.17, // Clean silver-ice rim backlight matching the Atom while keeping dark stone contrast crisp!
      peakGlow: arrivalGlow + waveGlow,
      glowBlur: 18,
      glowColor: "rgba(175, 215, 255, 0.72)",
    });
  }

  // 2. Per-Word Kinetic Choreography for "Реклама" • "в" • "телеграм"
  for (let w = 0; w < subWords.length; w++) {
    const wMeta = subWords[w];
    const wImg = assets[`word_sub_${w}`];
    if (!wImg) continue;

    const startT = 0.72 + w * 0.105; // Crisp 3-beat word cascade ("Реклама" -> "в" -> "телеграм")
    if (t < startT) continue;

    const sp = spring(t, startT, { stiffness: 195, damping: 20, mass: 0.95 });
    const easeP = easeOutQuint(progress(t, startT, startT + 0.64));
    const fadeP = clamp(progress(t, startT, startT + 0.20), 0, 1);

    const slideX = lerp(-105, 0, easeP);
    const riseY = lerp(26, 0, sp);
    const liveWaveY = Math.sin(t * 2.9 - w * 0.85 + 1.1) * 2.4 * easeP;
    const liveTilt = Math.sin(t * 2.4 - w * 0.7) * 0.45 * easeP;

    const arrivalGlow = gaussianPulse(t, startT + 0.22, 0.20) * 0.50;
    const waveGlow = gaussianPulse(t, 2.25 + w * 0.14, 0.18) * 0.34;

    drawPartPro(ctx, wImg, wMeta, layout, {
      opacity: fadeP,
      tx: slideX,
      ty: riseY + liveWaveY,
      scaleX: lerp(0.72, 1.0, sp),
      scaleY: lerp(1.12, 1.0, sp),
      rotDeg: lerp(6.5, 0, easeP) + liveTilt,
      rimGlow: 0.16, // Matching silver-ice rim backlight!
      peakGlow: arrivalGlow + waveGlow,
      glowBlur: 16,
      glowColor: "rgba(175, 215, 255, 0.70)",
    });
  }

  ctx.restore();
}

/**
 * Render Atom FL 3D Assembly by independent parts with smooth C-infinity glow & energy wave.
 */
function renderAtomAssemblyPro(ctx, assets, manifest, layout, t, camParallaxX, camParallaxY) {
  const parts = manifest.banner.parts;

  const floatSin = Math.sin(t * 2.5);
  const floatCos = Math.cos(t * 2.0);

  const atomCx = layout.ox + 1085 * layout.s + camParallaxX * 0.55;
  const atomCy = layout.oy + 500 * layout.s + camParallaxY * 0.55;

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

    if (t >= 2.34 && t <= 3.25) {
      const dt = t - 2.34;
      for (const sp of SPARKS) {
        if (dt > sp.life) continue;
        const u = dt / sp.life;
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

  // Layer 1: Secondary upper-right 3D orbital structure
  const pSec = easeOutQuint(progress(t, 1.72, 2.58));
  if (pSec > 0.001) {
    drawPartPro(ctx, assets.atom_secondary_orbit, parts.atom_secondary_orbit, layout, {
      opacity: clamp(progress(t, 1.72, 2.20), 0, 1) * 0.94,
      tx: lerp(125, 0, pSec) + camParallaxX * 0.35 + floatCos * 3.2,
      ty: lerp(-85, 0, pSec) + camParallaxY * 0.35 + floatSin * 2.6,
      scale: lerp(1.16, 1.0, pSec),
      rotDeg: lerp(15, 0, pSec) + floatSin * 0.75,
      rimGlow: 0.14,
      peakGlow: gaussianPulse(t, 2.22, 0.28) * 0.25,
    });
  }

  // Layer 2: Primary Orbital Ring 1 — BACK arc
  const pRing1 = easeOutBackSubtle(progress(t, 1.54, 2.42));
  const ring1Fade = clamp(progress(t, 1.54, 1.90), 0, 1);
  const ring1Ease = easeOutQuint(progress(t, 1.54, 2.42));
  const ring1Rot = lerp(-38, 0, ring1Ease) + floatCos * 0.85;
  const ring1Scale = lerp(1.25, 1.0, pRing1);
  const ring1Tx = lerp(52, 0, ring1Ease) + camParallaxX * 0.88;
  const ring1Ty = lerp(-36, 0, ring1Ease) + camParallaxY * 0.88 + floatSin * 2.8;
  const ring1Peak = gaussianPulse(t, 2.38, 0.28) * 0.42;

  if (ring1Fade > 0.001) {
    drawPartPro(ctx, assets.atom_ring1_back, parts.atom_ring1_back, layout, {
      opacity: ring1Fade,
      tx: ring1Tx,
      ty: ring1Ty,
      scale: ring1Scale,
      rotDeg: ring1Rot,
      rimGlow: 0.18,
      peakGlow: ring1Peak,
    });
  }

  // Layer 3: Orbital Ring 2 — 3 independent modular arcs
  const pR2L = easeOutQuint(progress(t, 1.44, 2.28));
  if (pR2L > 0.001) {
    drawPartPro(ctx, assets.atom_ring2_left, parts.atom_ring2_left, layout, {
      opacity: clamp(progress(t, 1.44, 1.80), 0, 1),
      tx: lerp(-82, 0, pR2L) + camParallaxX * 0.74,
      ty: lerp(38, 0, pR2L) + camParallaxY * 0.74 - floatSin * 2.2,
      scale: lerp(0.84, 1.0, pR2L),
      rotDeg: lerp(22, 0, pR2L) - floatSin * 0.6,
      rimGlow: 0.16,
      peakGlow: gaussianPulse(t, 2.10, 0.28) * 0.32,
    });
  }

  const pR2M = easeOutQuint(progress(t, 1.52, 2.34));
  if (pR2M > 0.001) {
    drawPartPro(ctx, assets.atom_ring2_mid, parts.atom_ring2_mid, layout, {
      opacity: clamp(progress(t, 1.52, 1.86), 0, 1),
      tx: lerp(18, 0, pR2M) + camParallaxX * 0.74,
      ty: lerp(62, 0, pR2M) + camParallaxY * 0.74 - floatSin * 2.2,
      scale: lerp(0.86, 1.0, pR2M),
      rotDeg: lerp(16, 0, pR2M),
      rimGlow: 0.16,
      peakGlow: gaussianPulse(t, 2.18, 0.28) * 0.30,
    });
  }

  const pR2R = easeOutQuint(progress(t, 1.48, 2.36));
  if (pR2R > 0.001) {
    drawPartPro(ctx, assets.atom_ring2_right, parts.atom_ring2_right, layout, {
      opacity: clamp(progress(t, 1.48, 1.84), 0, 1),
      tx: lerp(110, 0, pR2R) + camParallaxX * 0.74,
      ty: lerp(-34, 0, pR2R) + camParallaxY * 0.74 - floatSin * 2.2,
      scale: lerp(1.16, 1.0, pR2R),
      rotDeg: lerp(24, 0, pR2R) - floatSin * 0.6,
      rimGlow: 0.16,
      peakGlow: gaussianPulse(t, 2.20, 0.28) * 0.32,
    });
  }

  // Layer 4: Core Metallic Emblem Letter "F"
  const fSpring = spring(t, 1.18, { stiffness: 185, damping: 20, mass: 1.0 });
  const fFade = clamp(progress(t, 1.18, 1.50), 0, 1);
  if (fFade > 0.001) {
    const fEase = easeOutQuint(progress(t, 1.18, 2.05));
    drawPartPro(ctx, assets.atom_core_F, parts.atom_core_F, layout, {
      opacity: fFade,
      tx: lerp(-62, 0, fEase) + camParallaxX * 0.60 + floatSin * 1.8,
      ty: lerp(48, 0, fEase) + camParallaxY * 0.60 + floatCos * 2.0,
      scale: lerp(0.74, 1.0, fSpring),
      rotDeg: lerp(-12, 0, fEase) + floatSin * 0.35,
      rimGlow: 0.20,
      peakGlow: gaussianPulse(t, 1.58, 0.28) * 0.38,
      glowBlur: 26,
    });
  }

  // Layer 5: Core Metallic Emblem Letter "L"
  const lSpring = spring(t, 1.36, { stiffness: 185, damping: 20, mass: 1.0 });
  const lFade = clamp(progress(t, 1.36, 1.68), 0, 1);
  if (lFade > 0.001) {
    const lEase = easeOutQuint(progress(t, 1.36, 2.22));
    drawPartPro(ctx, assets.atom_core_L, parts.atom_core_L, layout, {
      opacity: lFade,
      tx: lerp(68, 0, lEase) + camParallaxX * 0.65 + floatSin * 1.8,
      ty: lerp(58, 0, lEase) + camParallaxY * 0.65 + floatCos * 2.0,
      scale: lerp(0.74, 1.0, lSpring),
      rotDeg: lerp(13, 0, lEase) - floatCos * 0.35,
      rimGlow: 0.20,
      peakGlow: gaussianPulse(t, 1.78, 0.28) * 0.38,
      glowBlur: 26,
    });
  }

  // Layer 6: Primary Orbital Ring 1 — FRONT crossing arc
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

    ctx.shadowColor = "rgba(185, 220, 255, 0.78)";
    ctx.shadowBlur = 22 * (0.62 + 0.68 * (0.18 + ring1Peak));
    ctx.drawImage(assets.atom_ring1_front, dstX - pivotX, dstY - pivotY, dstW, dstH);

    if (ring1Peak > 0.005) {
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = clamp(ring1Fade * ring1Peak * 0.40, 0, 1);
      ctx.drawImage(assets.atom_ring1_front, dstX - pivotX, dstY - pivotY, dstW, dstH);
    }
    ctx.restore();
  }

  // Layer 7: Orbiting plasma photon comet along Ring 1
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

function renderHeroBannerScene(ctx, assets, manifest, t) {
  const W = 1920;
  const H = 1080;

  const bgGrad = ctx.createRadialGradient(W * 0.54, H * 0.48, 50, W * 0.5, H * 0.5, 1220);
  bgGrad.addColorStop(0, "#0d121f");
  bgGrad.addColorStop(0.52, "#06080f");
  bgGrad.addColorStop(1, "#020306");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const camScale = lerp(0.975, 1.052, easeInOutCubic(progress(t, 0, 3.85)));
  const camParallaxX = lerp(-18, 16, easeInOutCubic(progress(t, 0, 3.85))) + Math.sin(t * 1.6) * 3.0;
  const camParallaxY = lerp(8, -8, easeInOutCubic(progress(t, 0, 3.85))) + Math.cos(t * 1.3) * 2.4;

  const layout = { s: 1.03, ox: 178, oy: 12 };

  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(camScale, camScale);
  ctx.translate(-W * 0.5, -H * 0.5);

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

  // 1. Cinema Energy Portal Slit (replaces plain vertical bar)
  const { lineX } = renderNeonPortalLine(ctx, layout, t);

  // 2. Kinetic Per-Letter & Per-Word Typography with Cohesive Rim Backlight & Living Wave
  renderKineticTypographyPro(ctx, assets, manifest, layout, lineX, t);

  // 3. Modular 3D Atom FL Assembly
  renderAtomAssemblyPro(ctx, assets, manifest, layout, t, camParallaxX, camParallaxY);

  ctx.restore();
}

module.exports = {
  renderHeroBannerScene,
};
