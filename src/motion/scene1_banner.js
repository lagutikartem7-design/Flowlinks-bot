/**
 * Scene 1 (AD-INTEGRATION FLAGSHIP REMASTER): FlowLinks Hero Banner Composition (1920x1080, 60fps)
 *
 * Engineered as a high-converting YouTube / Telegram video ad integration bumper:
 *  1. Instant 0.00s Visual Hook:
 *     - Converging horizontal laser flash splits into a diamond-tapered vertical plasma portal slit
 *       with volumetric light rays and living plasma energy bead.
 *  2. 100% Vector Razor-Sharp 3D Brushed-Chrome Per-Character Kinetic Typography:
 *     - Replaces blurry JPEG stone-text crops with ultra-crisp programmatic 3D extruded chrome letters
 *       (`MontserratItalicBlack` & `MontserratItalicExtraBold`) matching the 3D marble/chrome `FL` Atom 1:1!
 *     - EVERY SINGLE LETTER of BOTH lines ("F-l-o-w-L-i-n-k-s -" = 10 chars, "Р-е-к-л-а-м-а  в  т-е-л-е-г-р-а-м" = 16 chars)
 *       animates independently with 3D depth extrusion, chrome gradient face, specular highlight bevel,
 *       spring overshoot, italic snap, living wave, and synchronized specular light sweep!
 *  3. Spectacular 3D Atom FL Multi-Stage Assembly & Energy Core:
 *     - Quantum Singularity Core flash & rotating HUD/orbital energy filaments ignite at Atom center BEFORE parts lock in!
 *     - Core `F` & `L` fly in on 3D perspective trajectories with spring snap & impact micro-impulse.
 *     - Orbital Ring 2 (3 modular arcs), Primary Orbital Ring 1 (interlocking back & front arcs), and Secondary Orbit
 *       whip around the core with dynamic gyroscopic sweep, dual-comet plasma trails, and continuous 3D parallax float!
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

const BOKEH_PARTICLES = Array.from({ length: 78 }, (_, i) => {
  const s1 = Math.sin(i * 12.9898 + 0.5) * 43758.5453;
  const s2 = Math.sin(i * 78.233 + 1.9) * 29432.1234;
  const s3 = Math.sin(i * 39.425 + 4.7) * 19283.4567;
  const rx = s1 - Math.floor(s1);
  const ry = s2 - Math.floor(s2);
  const rz = s3 - Math.floor(s3);
  const isBokeh = i % 8 === 0;
  return {
    x: rx * 1920,
    y: ry * 1080,
    z: 0.32 + rz * 1.35,
    r: isBokeh ? 9 + (i % 5) * 4.8 : 1.1 + (i % 4) * 0.65,
    baseAlpha: isBokeh ? 0.05 : 0.17 + (i % 4) * 0.06,
    vx: (rx - 0.4) * (isBokeh ? 16 : 32),
    vy: -12 - ry * 24,
    phase: i * 1.618,
    isBokeh,
  };
});

const SPARKS = Array.from({ length: 42 }, (_, i) => {
  const a = (i / 42) * Math.PI * 2 + (i % 3) * 0.17;
  const spd = 130 + ((i * 41) % 240);
  return {
    vx: Math.cos(a) * spd,
    vy: Math.sin(a) * spd - 20,
    size: 1.5 + (i % 3) * 0.95,
    life: 0.48 + (i % 5) * 0.12,
  };
});

function gaussianPulse(t, center, width) {
  const d = (t - center) / width;
  return Math.exp(-d * d);
}

/**
 * Compute and cache exact per-character advances with custom tracking so vector letters never shift kerning.
 */
let _cachedCharLayouts = null;
function getVectorTextLayouts(ctx) {
  if (_cachedCharLayouts) return _cachedCharLayouts;

  function measureLine(str, fontSpec, tracking) {
    ctx.font = fontSpec;
    const chars = Array.from(str);
    const items = [];
    let curX = 0;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const w = ctx.measureText(ch).width;
      items.push({
        ch,
        isSpace: ch === " ",
        x: curX,
        w,
        cx: curX + w * 0.5,
      });
      curX += w + tracking;
    }
    return { items, totalWidth: curX - tracking };
  }

  // Title: "FlowLinks -" (fits cleanly between neon line x~358 and atom left edge x~955 -> ~590px span)
  const line1 = measureLine("FlowLinks -", "102px MontserratItalicBlack", -1.5);
  // Subtitle: "Реклама в телеграм" (fits cleanly across ~575px span underneath)
  const line2 = measureLine("Реклама в телеграм", "52px MontserratItalicExtraBold", 0.6);

  _cachedCharLayouts = { line1, line2 };
  return _cachedCharLayouts;
}

/**
 * Draw a single ultra-crisp 3D extruded brushed-chrome character with rim glow, 3D depth bevel & live specular sheen!
 */
function draw3DChromeGlyph(ctx, ch, opts) {
  const {
    fontSpec,
    fontSize,
    anchorX,
    baselineY,
    charW,
    tx = 0,
    ty = 0,
    scaleX = 1,
    scaleY = 1,
    rotDeg = 0,
    opacity = 1,
    extrudeDepth = 6,
    arrivalGlow = 0,
    shimmerGlow = 0,
    accentBlue = false,
  } = opts;

  if (opacity <= 0.004) return;

  const pivotX = anchorX + charW * 0.5;
  const pivotY = baselineY - fontSize * 0.36;

  ctx.save();
  ctx.globalAlpha = clamp(opacity, 0, 1);
  ctx.translate(pivotX + tx, pivotY + ty);
  if (rotDeg !== 0) ctx.rotate((rotDeg * Math.PI) / 180);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);

  const localX = -charW * 0.5;
  const localY = fontSize * 0.36;
  ctx.font = fontSpec;

  // 1. Ambient atmospheric silver-blue rim halo behind the letter (matches the 3D Atom 1:1!)
  const glowBoost = clamp(arrivalGlow + shimmerGlow, 0, 1.2);
  ctx.save();
  ctx.shadowColor = accentBlue
    ? `rgba(120, 185, 255, ${0.42 + 0.45 * glowBoost})`
    : `rgba(175, 215, 255, ${0.34 + 0.45 * glowBoost})`;
  ctx.shadowBlur = 18 + 20 * glowBoost;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = "rgba(180, 215, 255, 0.15)";
  ctx.fillText(ch, localX, localY);
  ctx.restore();

  // 2. Sculpted 3D metallic extrusion stack (gives genuine Cinema4D/AfterEffects 3D depth!)
  for (let d = extrudeDepth; d >= 1; d--) {
    const shade = Math.round(lerp(24, 78, 1 - d / extrudeDepth));
    const blueTint = Math.round(shade * 1.28);
    ctx.fillStyle = `rgb(${shade}, ${Math.round(shade * 1.08)}, ${Math.min(255, blueTint)})`;
    ctx.fillText(ch, localX - d * 0.75, localY + d * 0.95);
  }

  // 3. Brushed silver-marble chrome front face gradient
  const topY = localY - fontSize * 0.85;
  const botY = localY + fontSize * 0.12;
  const faceGrad = ctx.createLinearGradient(localX, topY, localX + charW * 0.35, botY);
  if (accentBlue) {
    // Subtle icy platinum-blue tint for "Links" / accent or subtitle harmony
    faceGrad.addColorStop(0.0, "#FFFFFF");
    faceGrad.addColorStop(0.28, "#EAF3FF");
    faceGrad.addColorStop(0.54, "#B8CFEA");
    faceGrad.addColorStop(0.76, "#F4F9FF");
    faceGrad.addColorStop(1.0, "#8DA8CA");
  } else {
    faceGrad.addColorStop(0.0, "#FFFFFF");
    faceGrad.addColorStop(0.26, "#F4F7FC");
    faceGrad.addColorStop(0.52, "#BAC5D6");
    faceGrad.addColorStop(0.74, "#EEF3FA");
    faceGrad.addColorStop(1.0, "#8E9BB0");
  }
  ctx.fillStyle = faceGrad;
  ctx.fillText(ch, localX, localY);

  // 4. Crisp 1px specular top-left rim bevel stroke
  ctx.lineWidth = fontSize > 70 ? 1.5 : 1.0;
  const rimGrad = ctx.createLinearGradient(localX, topY, localX, botY);
  rimGrad.addColorStop(0, `rgba(255, 255, 255, ${0.88 + 0.12 * glowBoost})`);
  rimGrad.addColorStop(0.5, "rgba(210, 232, 255, 0.35)");
  rimGrad.addColorStop(1, "rgba(130, 165, 210, 0.55)");
  ctx.strokeStyle = rimGrad;
  ctx.strokeText(ch, localX, localY);

  // 5. Additive energy flash on arrival & traveling light wave!
  if (glowBoost > 0.02) {
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = `rgba(225, 242, 255, ${clamp(glowBoost * 0.52, 0, 0.75)})`;
    ctx.fillText(ch, localX, localY);
  }

  ctx.restore();
}

/**
 * Draw any extracted RGBA Atom layer with smooth persistent silver-ice rim backlight & C-infinity peak sheen.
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

  const totalGlow = clamp(rimGlow + peakGlow, 0, 1.25);

  ctx.save();
  ctx.globalAlpha = clamp(opacity, 0, 1);
  ctx.translate(cx + tx, cy + ty);
  if (rotDeg !== 0) ctx.rotate((rotDeg * Math.PI) / 180);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);

  ctx.shadowColor = glowColor;
  ctx.shadowBlur = glowBlur * (0.62 + 0.68 * totalGlow);
  ctx.drawImage(img, -dstW * 0.5, -dstH * 0.5, dstW, dstH);

  if (peakGlow > 0.005) {
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = clamp(opacity * peakGlow * 0.44, 0, 1);
    ctx.drawImage(img, -dstW * 0.5, -dstH * 0.5, dstW, dstH);
  }

  ctx.restore();
}

/**
 * Cinema Energy Portal Slit (Vertical Neon Line) — Instant 0.00s Ad Hook!
 */
function renderNeonPortalLine(ctx, layout, t) {
  const lineX = layout.ox + 141.5 * layout.s;
  const topY = layout.oy + 196 * layout.s;
  const botY = layout.oy + 806 * layout.s;
  const midY = (topY + botY) * 0.5;
  const halfLen = (botY - topY) * 0.5;

  ctx.save();
  ctx.globalCompositeOperation = "screen";

  // Instant 0.00s horizontal anamorphic flash converging into (lineX, midY)
  const sparkBell = gaussianPulse(t, 0.11, 0.11);
  if (sparkBell > 0.008) {
    const streakW = lerp(520, 110, progress(t, 0.0, 0.22)) * sparkBell;
    const hGrad = ctx.createLinearGradient(lineX - streakW, midY, lineX + streakW, midY);
    hGrad.addColorStop(0, "rgba(130, 195, 255, 0)");
    hGrad.addColorStop(0.5, `rgba(245, 252, 255, ${0.96 * sparkBell})`);
    hGrad.addColorStop(1, "rgba(130, 195, 255, 0)");
    ctx.fillStyle = hGrad;
    ctx.fillRect(lineX - streakW, midY - 3, streakW * 2, 6);

    const coreG = ctx.createRadialGradient(lineX, midY, 1, lineX, midY, 125 * sparkBell + 15);
    coreG.addColorStop(0, `rgba(255, 255, 255, ${0.98 * sparkBell})`);
    coreG.addColorStop(0.3, `rgba(155, 210, 255, ${0.65 * sparkBell})`);
    coreG.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = coreG;
    ctx.fillRect(lineX - 150, midY - 150, 300, 300);
  }

  const splitP = easeOutExpo(progress(t, 0.08, 0.52));
  if (splitP <= 0.002) {
    ctx.restore();
    return { lineX, topY, botY };
  }

  const curHalf = halfLen * splitP;
  const curTopY = midY - curHalf;
  const curBotY = midY + curHalf;

  const textEmit = gaussianPulse(t, 0.72, 0.28) * 0.36;
  const lockPulse = gaussianPulse(t, 2.34, 0.26) * 0.28;
  const breath = 0.08 * Math.sin(t * 4.8);
  const intensity = 1.0 + textEmit + lockPulse + breath;

  // Full-canvas volumetric light curtain projecting rightwards
  const curtainAlpha = clamp(splitP * (0.20 + textEmit * 0.42 + 0.04 * Math.sin(t * 3.6)), 0, 0.50);
  const cGrad = ctx.createRadialGradient(lineX + 8, midY, 8, lineX + 45, midY, 275);
  cGrad.addColorStop(0, `rgba(185, 222, 255, ${curtainAlpha})`);
  cGrad.addColorStop(0.45, `rgba(115, 175, 255, ${curtainAlpha * 0.35})`);
  cGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = cGrad;
  ctx.fillRect(0, 0, 1920, 1080);

  const glowLayers = [
    { w: 30, blur: 48, alpha: 0.35 * intensity, col: "130, 190, 255" },
    { w: 12, blur: 18, alpha: 0.66 * intensity, col: "205, 235, 255" },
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

  // Sculpted diamond-tapered white hot core
  ctx.save();
  const coreW = 3.5 + 0.8 * textEmit;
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

  const splitFlare = gaussianPulse(t, 0.26, 0.17);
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

  if (splitP > 0.65) {
    const pulsePos = 0.5 + 0.42 * Math.sin(t * 2.9);
    const py = lerp(curTopY, curBotY, pulsePos);
    const pg = ctx.createRadialGradient(lineX, py, 1, lineX, py, 56);
    pg.addColorStop(0, "rgba(255, 255, 255, 0.68)");
    pg.addColorStop(0.35, "rgba(165, 215, 255, 0.30)");
    pg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = pg;
    ctx.fillRect(lineX - 60, py - 60, 120, 120);
  }

  ctx.restore();
  return { lineX, topY, botY };
}

/**
 * 100% Vector Per-Character 3D Chrome Kinetic Typography ("FlowLinks -" & "Реклама в телеграм")
 * Every single letter animates individually!
 */
function renderPerLetter3DTypography(ctx, layout, lineX, t) {
  const { line1, line2 } = getVectorTextLayouts(ctx);
  const maskLeftX = lineX + 6;

  // Clip strictly to the right of the portal slit so every letter shoots cleanly out of the laser portal!
  ctx.save();
  ctx.beginPath();
  ctx.rect(maskLeftX, 0, 1920 - maskLeftX, 1080);
  ctx.clip();

  // Soft volumetric glow behind the typography zone
  const blockHalo = easeOutQuint(progress(t, 0.45, 1.30));
  if (blockHalo > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const hx = lineX + 330;
    const hy = layout.oy + 495 * layout.s;
    const hg = ctx.createRadialGradient(hx, hy, 20, hx, hy, 360);
    hg.addColorStop(0, `rgba(160, 205, 255, ${0.14 * blockHalo})`);
    hg.addColorStop(0.55, `rgba(95, 150, 240, ${0.05 * blockHalo})`);
    hg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.restore();
  }

  // Fit line1 ("FlowLinks -") to ~556px width so there is generous breathing room before the 3D Atom!
  const startX1 = lineX + 40;
  const baseLineY1 = layout.oy + 478 * layout.s;
  const fitScale1 = 556 / line1.totalWidth;

  let visibleIdx1 = 0;
  for (let i = 0; i < line1.items.length; i++) {
    const item = line1.items[i];
    if (item.isSpace) continue;

    const k = visibleIdx1++;
    const startT = 0.40 + k * 0.042; // Fast, crisp 42ms per-letter cascade!
    if (t < startT) continue;

    const sp = spring(t, startT, { stiffness: 235, damping: 18.5, mass: 0.85 });
    const easeP = easeOutQuint(progress(t, startT, startT + 0.52));
    const fadeP = clamp(progress(t, startT, startT + 0.14), 0, 1);

    // 3D kinetic flip + portal slide + elastic squash-and-stretch + continuous living wave!
    const slideX = lerp(-96, 0, easeP);
    const popY = lerp(34, 0, sp);
    const liveWaveY = Math.sin(t * 3.2 - k * 0.45) * 3.0 * easeP;
    const liveTilt = Math.cos(t * 2.7 - k * 0.38) * 0.65 * easeP;

    // 3D horizontal flip-unfold (scaleX from 0.25 -> overshoot -> 1.0)
    const sx = lerp(0.28, 1.0, sp) * fitScale1;
    const sy = lerp(1.26, 1.0, sp);
    const rot = lerp(-14, 0, easeP) + liveTilt;

    const arrivalGlow = gaussianPulse(t, startT + 0.16, 0.16) * 0.72;
    const shimmerGlow = gaussianPulse(t, 1.92 + k * 0.055, 0.14) * 0.48;

    // Subtle icy-blue chrome accent on "Links" (chars 4..8) to distinguish Flow | Links visually!
    const isLinksPart = i >= 4 && i <= 8;

    draw3DChromeGlyph(ctx, item.ch, {
      fontSpec: "102px MontserratItalicBlack",
      fontSize: 102,
      anchorX: startX1 + item.x * fitScale1,
      baselineY: baseLineY1,
      charW: item.w * fitScale1,
      tx: slideX,
      ty: popY + liveWaveY,
      scaleX: sx,
      scaleY: sy,
      rotDeg: rot,
      opacity: fadeP,
      extrudeDepth: 7,
      arrivalGlow,
      shimmerGlow,
      accentBlue: isLinksPart,
    });
  }

  // Line 2: "Реклама в телеграм" — EVERY SINGLE CYRILLIC LETTER (all 16 characters!) animates individually!
  const startX2 = lineX + 42;
  const baseLineY2 = layout.oy + 574 * layout.s;
  const fitScale2 = Math.min(1.0, 548 / line2.totalWidth);

  let visibleIdx2 = 0;
  for (let j = 0; j < line2.items.length; j++) {
    const item = line2.items[j];
    if (item.isSpace) continue;

    const m = visibleIdx2++;
    const startT = 0.68 + m * 0.026; // High-craft 26ms per-letter wave across all 16 letters!
    if (t < startT) continue;

    const sp = spring(t, startT, { stiffness: 245, damping: 19, mass: 0.82 });
    const easeP = easeOutQuint(progress(t, startT, startT + 0.48));
    const fadeP = clamp(progress(t, startT, startT + 0.13), 0, 1);

    const slideX = lerp(-75, 0, easeP);
    const riseY = lerp(26, 0, sp);
    const liveWaveY = Math.sin(t * 3.2 - m * 0.34 + 1.2) * 2.2 * easeP;
    const liveTilt = Math.sin(t * 2.5 - m * 0.30) * 0.5 * easeP;

    const sx = lerp(0.35, 1.0, sp) * fitScale2;
    const sy = lerp(1.20, 1.0, sp) * fitScale2;
    const rot = lerp(11, 0, easeP) + liveTilt;

    const arrivalGlow = gaussianPulse(t, startT + 0.14, 0.15) * 0.65;
    const shimmerGlow = gaussianPulse(t, 2.18 + m * 0.036, 0.14) * 0.44;

    draw3DChromeGlyph(ctx, item.ch, {
      fontSpec: "52px MontserratItalicExtraBold",
      fontSize: 52,
      anchorX: startX2 + item.x * fitScale2,
      baselineY: baseLineY2,
      charW: item.w * fitScale2,
      tx: slideX,
      ty: riseY + liveWaveY,
      scaleX: sx,
      scaleY: sy,
      rotDeg: rot,
      opacity: fadeP,
      extrudeDepth: 4,
      arrivalGlow,
      shimmerGlow,
      accentBlue: true,
    });
  }

  // Subtle glowing accent underline bar + traveling photon bead beneath the subtitle for extra motion-design polish!
  const barP = easeOutExpo(progress(t, 1.02, 1.78));
  if (barP > 0.01) {
    const barY = baseLineY2 + 24;
    const barW = 295 * barP;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const bg = ctx.createLinearGradient(startX2, barY, startX2 + barW, barY);
    bg.addColorStop(0, "rgba(175, 220, 255, 0.90)");
    bg.addColorStop(0.65, "rgba(120, 175, 255, 0.42)");
    bg.addColorStop(1, "rgba(120, 175, 255, 0)");
    ctx.fillStyle = bg;
    ctx.fillRect(startX2, barY, barW, 2.5);

    const beadPos = 0.5 + 0.46 * Math.sin(t * 2.8);
    const bx = startX2 + barW * beadPos;
    const bGrad = ctx.createRadialGradient(bx, barY + 1, 0.5, bx, barY + 1, 24);
    bGrad.addColorStop(0, `rgba(255, 255, 255, ${0.75 * barP})`);
    bGrad.addColorStop(0.4, `rgba(145, 205, 255, ${0.35 * barP})`);
    bGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = bGrad;
    ctx.fillRect(bx - 26, barY - 25, 52, 52);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Spectacular 3D Atom FL Multi-Stage Quantum Core & Gyroscopic Assembly!
 */
function renderAtomAssemblyFlagship(ctx, assets, manifest, layout, t, camParallaxX, camParallaxY) {
  const parts = manifest.banner.parts;

  const floatSin = Math.sin(t * 2.6);
  const floatCos = Math.cos(t * 2.1);

  const atomCx = layout.ox + 1085 * layout.s + camParallaxX * 0.55;
  const atomCy = layout.oy + 500 * layout.s + camParallaxY * 0.55;

  // Stage 0: Quantum Energy Singularity & Rotating Procedural Energy Orbits igniting at t = 0.96s!
  const coreIgnite = easeOutQuint(progress(t, 0.96, 1.45));
  if (coreIgnite > 0.01) {
    const lockFlash = gaussianPulse(t, 2.34, 0.22) * 0.55;
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // Deep volumetric plasma core behind FL
    const rg = ctx.createRadialGradient(atomCx, atomCy, 8, atomCx, atomCy, 440);
    rg.addColorStop(0, `rgba(205, 232, 255, ${(0.22 + lockFlash) * coreIgnite})`);
    rg.addColorStop(0.38, `rgba(95, 160, 255, ${(0.11 + lockFlash * 0.5) * coreIgnite})`);
    rg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = rg;
    ctx.fillRect(atomCx - 460, atomCy - 460, 920, 920);

    // Pre-assembly Quantum Singularity Starburst (peaks at t = 1.18s right as Core F materializes!)
    const singBell = gaussianPulse(t, 1.18, 0.22);
    if (singBell > 0.01) {
      const sg = ctx.createRadialGradient(atomCx, atomCy, 1, atomCx, atomCy, 155 * singBell + 20);
      sg.addColorStop(0, `rgba(255, 255, 255, ${0.95 * singBell})`);
      sg.addColorStop(0.3, `rgba(145, 205, 255, ${0.58 * singBell})`);
      sg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = sg;
      ctx.fillRect(atomCx - 190, atomCy - 190, 380, 380);

      // Anamorphic horizontal cross-flare on core ignition
      const fw = 290 * singBell;
      const fg = ctx.createLinearGradient(atomCx - fw, atomCy, atomCx + fw, atomCy);
      fg.addColorStop(0, "rgba(140, 200, 255, 0)");
      fg.addColorStop(0.5, `rgba(240, 250, 255, ${0.85 * singBell})`);
      fg.addColorStop(1, "rgba(140, 200, 255, 0)");
      ctx.fillStyle = fg;
      ctx.fillRect(atomCx - fw, atomCy - 2.2, fw * 2, 4.4);
    }

    // Subtle continuously rotating thin energy filaments behind the 3D Atom (makes the logo feel truly alive!)
    const filAlpha = coreIgnite * 0.22;
    for (let o = 0; o < 2; o++) {
      ctx.save();
      ctx.translate(atomCx, atomCy);
      ctx.rotate(((o === 0 ? 54.5 : -16.5) * Math.PI) / 180 + Math.sin(t * 1.5 + o) * 0.05);
      const sweepAngle = t * (o === 0 ? 3.2 : -2.6);
      ctx.beginPath();
      ctx.ellipse(0, 0, o === 0 ? 365 : 390, o === 0 ? 172 : 132, 0, sweepAngle, sweepAngle + 1.85);
      ctx.strokeStyle = `rgba(155, 212, 255, ${filAlpha})`;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();
    }

    // Soft radial volumetric wave at full Atom lock (t = 2.34s -> 3.08s)
    const waveP = progress(t, 2.32, 3.08);
    if (waveP > 0 && waveP < 1) {
      const waveR = lerp(80, 460, easeOutQuint(waveP));
      const waveAlpha = Math.sin(waveP * Math.PI) * (1 - waveP) * 0.28;
      const wg = ctx.createRadialGradient(atomCx, atomCy, waveR * 0.62, atomCx, atomCy, waveR);
      wg.addColorStop(0, "rgba(180, 220, 255, 0)");
      wg.addColorStop(0.75, `rgba(185, 225, 255, ${waveAlpha})`);
      wg.addColorStop(1, "rgba(180, 220, 255, 0)");
      ctx.fillStyle = wg;
      ctx.fillRect(atomCx - waveR, atomCy - waveR, waveR * 2, waveR * 2);
    }

    // Smooth energy sparks on Atom Lock (2.32s -> 3.25s)
    if (t >= 2.32 && t <= 3.25) {
      const dt = t - 2.32;
      for (const sp of SPARKS) {
        if (dt > sp.life) continue;
        const u = dt / sp.life;
        const spAlpha = Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * Math.pow(1 - u, 2.2) * 0.88;
        const drag = 1 - Math.exp(-dt * 3.8);
        const sx = atomCx + (sp.vx / 3.8) * drag;
        const sy = atomCy + (sp.vy / 3.8) * drag + 26 * dt * dt;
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

  // Layer 1: Secondary upper-right 3D orbital structure (gyroscopic entrance + continuous 3D float)
  const pSec = easeOutQuint(progress(t, 1.66, 2.54));
  if (pSec > 0.001) {
    drawPartPro(ctx, assets.atom_secondary_orbit, parts.atom_secondary_orbit, layout, {
      opacity: clamp(progress(t, 1.66, 2.12), 0, 1) * 0.94,
      tx: lerp(155, 0, pSec) + camParallaxX * 0.35 + floatCos * 4.0,
      ty: lerp(-105, 0, pSec) + camParallaxY * 0.35 + floatSin * 3.2,
      scale: lerp(1.24, 1.0, pSec),
      rotDeg: lerp(24, 0, pSec) + floatSin * 1.1,
      rimGlow: 0.15,
      peakGlow: gaussianPulse(t, 2.20, 0.26) * 0.30,
    });
  }

  // Layer 2: Primary Orbital Ring 1 — BACK arc (dramatic gyroscopic whip-in from -68 deg + scaleX unfold!)
  const pRing1 = easeOutBackSubtle(progress(t, 1.48, 2.40));
  const ring1Fade = clamp(progress(t, 1.48, 1.82), 0, 1);
  const ring1Ease = easeOutQuint(progress(t, 1.48, 2.40));
  const ring1Rot = lerp(-68, 0, ring1Ease) + floatCos * 1.15;
  const ring1ScaleX = lerp(0.68, 1.0, pRing1) + Math.sin(t * 2.2) * 0.008;
  const ring1ScaleY = lerp(1.32, 1.0, pRing1) - Math.sin(t * 2.2) * 0.008;
  const ring1Tx = lerp(75, 0, ring1Ease) + camParallaxX * 0.92;
  const ring1Ty = lerp(-48, 0, ring1Ease) + camParallaxY * 0.92 + floatSin * 3.4;
  const ring1Peak = gaussianPulse(t, 2.34, 0.25) * 0.50;

  if (ring1Fade > 0.001) {
    drawPartPro(ctx, assets.atom_ring1_back, parts.atom_ring1_back, layout, {
      opacity: ring1Fade,
      tx: ring1Tx,
      ty: ring1Ty,
      scaleX: ring1ScaleX,
      scaleY: ring1ScaleY,
      rotDeg: ring1Rot,
      rimGlow: 0.19,
      peakGlow: ring1Peak,
    });
  }

  // Layer 3: Orbital Ring 2 — 3 modular arcs sweeping in with 3D counter-rotation
  const pR2L = easeOutBackSubtle(progress(t, 1.38, 2.26));
  if (pR2L > 0.001) {
    const eL = easeOutQuint(progress(t, 1.38, 2.26));
    drawPartPro(ctx, assets.atom_ring2_left, parts.atom_ring2_left, layout, {
      opacity: clamp(progress(t, 1.38, 1.72), 0, 1),
      tx: lerp(-115, 0, eL) + camParallaxX * 0.76,
      ty: lerp(54, 0, eL) + camParallaxY * 0.76 - floatSin * 2.8,
      scale: lerp(0.76, 1.0, pR2L),
      rotDeg: lerp(34, 0, eL) - floatSin * 0.85,
      rimGlow: 0.17,
      peakGlow: gaussianPulse(t, 2.08, 0.25) * 0.36,
    });
  }

  const pR2M = easeOutQuint(progress(t, 1.46, 2.32));
  if (pR2M > 0.001) {
    drawPartPro(ctx, assets.atom_ring2_mid, parts.atom_ring2_mid, layout, {
      opacity: clamp(progress(t, 1.46, 1.80), 0, 1),
      tx: lerp(24, 0, pR2M) + camParallaxX * 0.76,
      ty: lerp(82, 0, pR2M) + camParallaxY * 0.76 - floatSin * 2.8,
      scale: lerp(0.80, 1.0, pR2M),
      rotDeg: lerp(24, 0, pR2M),
      rimGlow: 0.17,
      peakGlow: gaussianPulse(t, 2.16, 0.25) * 0.34,
    });
  }

  const pR2R = easeOutBackSubtle(progress(t, 1.42, 2.34));
  if (pR2R > 0.001) {
    const eR = easeOutQuint(progress(t, 1.42, 2.34));
    drawPartPro(ctx, assets.atom_ring2_right, parts.atom_ring2_right, layout, {
      opacity: clamp(progress(t, 1.42, 1.76), 0, 1),
      tx: lerp(145, 0, eR) + camParallaxX * 0.76,
      ty: lerp(-46, 0, eR) + camParallaxY * 0.76 - floatSin * 2.8,
      scale: lerp(1.24, 1.0, pR2R),
      rotDeg: lerp(36, 0, eR) - floatSin * 0.85,
      rimGlow: 0.17,
      peakGlow: gaussianPulse(t, 2.18, 0.25) * 0.36,
    });
  }

  // Layer 4: Core Metallic Emblem Letter "F" (3D perspective scale-down lock + magnetic snap!)
  const fSpring = spring(t, 1.14, { stiffness: 205, damping: 18.5, mass: 0.95 });
  const fFade = clamp(progress(t, 1.14, 1.42), 0, 1);
  if (fFade > 0.001) {
    const fEase = easeOutQuint(progress(t, 1.14, 1.98));
    drawPartPro(ctx, assets.atom_core_F, parts.atom_core_F, layout, {
      opacity: fFade,
      tx: lerp(-88, 0, fEase) + camParallaxX * 0.62 + floatSin * 2.2,
      ty: lerp(64, 0, fEase) + camParallaxY * 0.62 + floatCos * 2.4,
      scaleX: lerp(0.55, 1.0, fSpring),
      scaleY: lerp(1.22, 1.0, fSpring),
      rotDeg: lerp(-18, 0, fEase) + floatSin * 0.45,
      rimGlow: 0.22,
      peakGlow: gaussianPulse(t, 1.42, 0.24) * 0.48 + gaussianPulse(t, 2.34, 0.22) * 0.28,
      glowBlur: 28,
    });
  }

  // Layer 5: Core Metallic Emblem Letter "L" (staggered magnetic counter-lock!)
  const lSpring = spring(t, 1.32, { stiffness: 205, damping: 18.5, mass: 0.95 });
  const lFade = clamp(progress(t, 1.32, 1.60), 0, 1);
  if (lFade > 0.001) {
    const lEase = easeOutQuint(progress(t, 1.32, 2.15));
    drawPartPro(ctx, assets.atom_core_L, parts.atom_core_L, layout, {
      opacity: lFade,
      tx: lerp(96, 0, lEase) + camParallaxX * 0.67 + floatSin * 2.2,
      ty: lerp(72, 0, lEase) + camParallaxY * 0.67 + floatCos * 2.4,
      scaleX: lerp(0.55, 1.0, lSpring),
      scaleY: lerp(1.22, 1.0, lSpring),
      rotDeg: lerp(19, 0, lEase) - floatCos * 0.45,
      rimGlow: 0.22,
      peakGlow: gaussianPulse(t, 1.60, 0.24) * 0.48 + gaussianPulse(t, 2.34, 0.22) * 0.28,
      glowBlur: 28,
    });
  }

  // Layer 6: Primary Orbital Ring 1 — FRONT crossing arc (exact lock to back-arc pivot + 3D gyroscopic scaleX/Y)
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
    ctx.scale(ring1ScaleX, ring1ScaleY);

    ctx.shadowColor = "rgba(185, 220, 255, 0.80)";
    ctx.shadowBlur = 22 * (0.62 + 0.68 * (0.19 + ring1Peak));
    ctx.drawImage(assets.atom_ring1_front, dstX - pivotX, dstY - pivotY, dstW, dstH);

    if (ring1Peak > 0.005) {
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = clamp(ring1Fade * ring1Peak * 0.44, 0, 1);
      ctx.drawImage(assets.atom_ring1_front, dstX - pivotX, dstY - pivotY, dstW, dstH);
    }
    ctx.restore();
  }

  // Layer 7: Dual Orbiting Plasma Photon Comets racing continuously along BOTH Ring 1 and Ring 2!
  const glintP = progress(t, 1.88, 3.68);
  if (glintP > 0 && glintP < 1) {
    const gEnv = clamp(progress(t, 1.88, 2.25), 0, 1) * clamp(1 - progress(t, 3.45, 3.68), 0, 1) * 0.92;
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // Comet A along Ring 1 (tilted 54.5 deg) — smooth continuous orbit!
    const tilt1 = (54.5 * Math.PI) / 180;
    const rx1 = 332 * layout.s;
    const ry1 = 156 * layout.s;
    const cx1 = layout.ox + 1058 * layout.s + ring1Tx;
    const cy1 = layout.oy + 492 * layout.s + ring1Ty;

    for (let s = 0; s < 10; s++) {
      const angle = (t - 1.88) * 3.8 - s * 0.09 - 2.2;
      const ex = rx1 * Math.cos(angle);
      const ey = ry1 * Math.sin(angle);
      const gx = cx1 + ex * Math.cos(tilt1) - ey * Math.sin(tilt1);
      const gy = cy1 + ex * Math.sin(tilt1) + ey * Math.cos(tilt1);
      const stepFade = gEnv * Math.pow(1 - s / 10, 1.7) * (s === 0 ? 1.0 : 0.42);
      const rad = s === 0 ? 54 : Math.max(6, 26 - s * 2);
      const gg = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, rad);
      gg.addColorStop(0, `rgba(255, 255, 255, ${stepFade})`);
      gg.addColorStop(0.35, `rgba(145, 208, 255, ${stepFade * 0.58})`);
      gg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = gg;
      ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
    }

    // Comet B counter-orbiting along Ring 2 (tilted -16 deg)
    const tilt2 = (-16.0 * Math.PI) / 180;
    const rx2 = 345 * layout.s;
    const ry2 = 105 * layout.s;
    const cx2 = layout.ox + 1118 * layout.s + camParallaxX * 0.76;
    const cy2 = layout.oy + 502 * layout.s + camParallaxY * 0.76;
    for (let s = 0; s < 7; s++) {
      const angle = 2.6 - (t - 1.88) * 3.4 + s * 0.095;
      const ex = rx2 * Math.cos(angle);
      const ey = ry2 * Math.sin(angle);
      const gx = cx2 + ex * Math.cos(tilt2) - ey * Math.sin(tilt2);
      const gy = cy2 + ex * Math.sin(tilt2) + ey * Math.cos(tilt2);
      const stepFade = gEnv * 0.74 * Math.pow(1 - s / 7, 1.8) * (s === 0 ? 1.0 : 0.38);
      const rad = s === 0 ? 40 : Math.max(5, 20 - s * 2);
      const gg = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, rad);
      gg.addColorStop(0, `rgba(255, 255, 255, ${stepFade})`);
      gg.addColorStop(0.4, `rgba(135, 198, 255, ${stepFade * 0.52})`);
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

  const bgGrad = ctx.createRadialGradient(W * 0.55, H * 0.48, 50, W * 0.5, H * 0.5, 1220);
  bgGrad.addColorStop(0, "#0e1424");
  bgGrad.addColorStop(0.52, "#060810");
  bgGrad.addColorStop(1, "#020306");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle tactile camera micro-punch when Core F/L & Atom lock in (gives real Cinema4D impact weight!)
  const impactKick1 = gaussianPulse(t, 1.25, 0.06) * 0.006;
  const impactKick2 = gaussianPulse(t, 2.34, 0.08) * 0.010;
  const camScale = lerp(0.975, 1.052, easeInOutCubic(progress(t, 0, 3.85))) + impactKick1 + impactKick2;
  const camParallaxX = lerp(-18, 16, easeInOutCubic(progress(t, 0, 3.85))) + Math.sin(t * 1.6) * 3.0;
  const camParallaxY = lerp(8, -8, easeInOutCubic(progress(t, 0, 3.85))) + Math.cos(t * 1.3) * 2.4;

  const layout = { s: 1.03, ox: 178, oy: 12 };

  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(camScale, camScale);
  ctx.translate(-W * 0.5, -H * 0.5);

  const partFade = easeInOutCubic(progress(t, 0.02, 0.75));
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (const p of BOKEH_PARTICLES) {
    const px = (((p.x + p.vx * t + camParallaxX * p.z) % W) + W) % W;
    const py = (((p.y + p.vy * t + camParallaxY * p.z) % H) + H) % H;
    const tw = 0.72 + 0.28 * Math.sin(t * 2.3 + p.phase);
    const a = p.baseAlpha * tw * partFade;
    const rad = p.r * p.z;

    const dg = ctx.createRadialGradient(px, py, 0, px, py, rad * 2.3);
    if (p.isBokeh) {
      dg.addColorStop(0, `rgba(165, 205, 255, ${a})`);
      dg.addColorStop(0.55, `rgba(115, 165, 245, ${a * 0.45})`);
      dg.addColorStop(1, "rgba(0, 0, 0, 0)");
    } else {
      dg.addColorStop(0, `rgba(235, 245, 255, ${a})`);
      dg.addColorStop(0.45, `rgba(170, 210, 255, ${a * 0.4})`);
      dg.addColorStop(1, "rgba(0, 0, 0, 0)");
    }
    ctx.fillStyle = dg;
    ctx.fillRect(px - rad * 2.4, py - rad * 2.4, rad * 4.8, rad * 4.8);
  }
  ctx.restore();

  // 1. Cinema Energy Portal Slit
  const { lineX } = renderNeonPortalLine(ctx, layout, t);

  // 2. 100% Vector Razor-Sharp 3D Chrome Per-Character Kinetic Typography (ALL 26 letters animate individually!)
  renderPerLetter3DTypography(ctx, layout, lineX, t);

  // 3. Spectacular 3D Atom FL Assembly with Quantum Core & Dual Comets
  renderAtomAssemblyFlagship(ctx, assets, manifest, layout, t, camParallaxX, camParallaxY);

  ctx.restore();
}

module.exports = {
  renderHeroBannerScene,
};
