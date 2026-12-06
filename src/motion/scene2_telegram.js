/**
 * Scene 2 (PRO REMASTER): Sleek Dark Telegram Chat Search Interface in 16:9 Framing (1920x1080, 60fps)
 *
 * Synced frame-accurately to `assets/audio/master_mix.wav`:
 *  - Global t = 3.45s -> 4.05s : 3D perspective glass-card entrance out of the warp transition
 *  - Global t = 4.12s -> 5.04s : Tactile typing of "@FlowLinks_Bot" synced to every keystroke tick
 *  - Global t = 5.10s          : Single clean search result pops in with spring physics & chime:
 *      * Circular FL avatar (`bot_avatar_circle`)
 *      * Title: "FlowLinks - Реклама в телеграм"
 *      * Subtitle: "1 258 пользователей"
 *      * STRICTLY NO message/unread counter badge ("2" / "соо") on the right!
 *  - Global t = 5.85s -> 6.45s : Sleek pointer glides onto the result card & performs a tactile click ripple @ 6.18s!
 */

const {
  clamp,
  lerp,
  progress,
  easeOutQuint,
  easeOutExpo,
  easeInOutCubic,
  spring,
} = require("./easing");

const TARGET_QUERY = "@FlowLinks_Bot";

// Exact global timestamps matching `scripts/build_audio.py` keystroke SFX!
const GLOBAL_KEY_TIMES = [
  4.12, 4.19, 4.26, 4.32, 4.39, 4.47, 4.53,
  4.59, 4.66, 4.73, 4.82, 4.90, 4.97, 5.04,
];

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawSearchMagnifier(ctx, cx, cy, scale = 1, color = "#8E8E93") {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(-3, -3, 11.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(5.8, 5.8);
  ctx.lineTo(14.5, 14.5);
  ctx.stroke();
  ctx.restore();
}

function drawClearCross(ctx, cx, cy, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(cx, cy);
  ctx.strokeStyle = "#8E8E93";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  const r = 10.5;
  ctx.beginPath();
  ctx.moveTo(-r, -r);
  ctx.lineTo(r, r);
  ctx.moveTo(r, -r);
  ctx.lineTo(-r, r);
  ctx.stroke();
  ctx.restore();
}

function drawSleekCursor(ctx, x, y, scale = 1, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 29);
  ctx.lineTo(7.8, 22.4);
  ctx.lineTo(13.6, 33.5);
  ctx.lineTo(18.2, 31.2);
  ctx.lineTo(12.4, 20.2);
  ctx.lineTo(22.0, 20.2);
  ctx.closePath();

  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#12151E";
  ctx.lineWidth = 2.0;
  ctx.stroke();
  ctx.restore();
}

function getTypedStateGlobal(globalT) {
  let count = 0;
  let lastKeyTime = -10;
  for (let i = 0; i < GLOBAL_KEY_TIMES.length; i++) {
    if (globalT >= GLOBAL_KEY_TIMES[i]) {
      count = i + 1;
      lastKeyTime = GLOBAL_KEY_TIMES[i];
    }
  }
  return {
    text: TARGET_QUERY.slice(0, count),
    count,
    sinceLastKey: globalT - lastKeyTime,
  };
}

function renderTelegramSearchScene(ctx, assets, localT, globalT) {
  const W = 1920;
  const H = 1080;

  const enterP = easeOutExpo(progress(localT, 0.0, 0.72));
  if (enterP <= 0.001) return;

  // Dynamic camera push + subtle focus zoom when the result card is clicked @ 6.18s
  const clickZoom = easeOutQuint(progress(globalT, 6.16, 7.20)) * 0.026;
  const camScale = lerp(0.93, 1.015, easeOutQuint(progress(localT, 0.0, 3.6))) + clickZoom;

  ctx.save();

  // 1. Sleek 16:9 dark atmospheric studio backdrop with animated dual-tone aura
  ctx.globalAlpha = clamp(progress(localT, 0.0, 0.42), 0, 1);
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 80, W * 0.5, H * 0.5, 1180);
  bg.addColorStop(0, "#131724");
  bg.addColorStop(0.52, "#090b12");
  bg.addColorStop(1, "#030407");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle moving ambient Telegram blue/indigo glow behind the card
  const auraShiftX = Math.sin(globalT * 1.3) * 65;
  const auraGrad = ctx.createRadialGradient(
    W * 0.5 + auraShiftX,
    H * 0.48,
    25,
    W * 0.5 + auraShiftX,
    H * 0.48,
    680
  );
  auraGrad.addColorStop(0, "rgba(86, 134, 250, 0.17)");
  auraGrad.addColorStop(0.52, "rgba(56, 94, 196, 0.06)");
  auraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = auraGrad;
  ctx.fillRect(0, 0, W, H);

  // Soft background bokeh grid dots for modern motion-design polish
  ctx.save();
  ctx.fillStyle = "rgba(155, 185, 255, 0.035)";
  const spacing = 64;
  for (let gx = (W % spacing) * 0.5; gx < W; gx += spacing) {
    for (let gy = (H % spacing) * 0.5; gy < H; gy += spacing) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }
  ctx.restore();

  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(camScale, camScale);
  ctx.translate(-W * 0.5, -H * 0.5);

  // 2. Main Telegram Search Panel Card centered in 16:9
  const cardW = 1240;
  const cardH = 492;
  const cardX = (W - cardW) * 0.5;
  const cardY = (H - cardH) * 0.5 + lerp(68, 0, enterP);

  ctx.save();
  ctx.globalAlpha = clamp(progress(localT, 0.04, 0.46), 0, 1);

  // Deep studio drop shadow
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.82)";
  ctx.shadowBlur = 78;
  ctx.shadowOffsetY = 30;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.fillStyle = "#18181B";
  ctx.fill();
  ctx.restore();

  // Animated glass rim border on the card
  const borderGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  borderGrad.addColorStop(0, "rgba(165, 198, 255, 0.20)");
  borderGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.07)");
  borderGrad.addColorStop(1, "rgba(120, 160, 255, 0.16)");
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Clip inner UI to card rounded bounds
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.clip();

  const padX = 46;
  const searchBarX = cardX + padX;
  const searchBarY = cardY + 42;
  const searchBarW = cardW - padX * 2;
  const searchBarH = 86;

  // 3. Search Bar Pill
  const barEnter = easeOutQuint(progress(localT, 0.10, 0.58));
  const typed = getTypedStateGlobal(globalT);
  const keyPulse = Math.exp(-Math.max(0, typed.sinceLastKey) * 18.0);

  ctx.save();
  ctx.translate(0, lerp(20, 0, barEnter));
  ctx.globalAlpha *= clamp(barEnter * 1.25, 0, 1);

  drawRoundedRect(ctx, searchBarX, searchBarY, searchBarW, searchBarH, 43);
  ctx.fillStyle = "#242428";
  ctx.fill();

  // Active focus glow ring that subtly pulses with each keystroke!
  drawRoundedRect(ctx, searchBarX, searchBarY, searchBarW, searchBarH, 43);
  ctx.strokeStyle = `rgba(125, 155, 252, ${0.22 + 0.20 * keyPulse})`;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Search Magnifier Icon on left (subtle bounce on keystrokes)
  const iconScale = 1.08 + 0.04 * keyPulse;
  drawSearchMagnifier(
    ctx,
    searchBarX + 52,
    searchBarY + searchBarH * 0.5,
    iconScale,
    typed.count > 0 ? "#A8B0C0" : "#828690"
  );

  const textX = searchBarX + 104;
  const textBaselineY = searchBarY + 55;

  if (typed.count === 0) {
    const phAlpha = 1 - progress(globalT, 4.04, 4.13);
    ctx.font = "400 34px InterRegular";
    ctx.fillStyle = `rgba(138, 142, 150, ${0.75 * phAlpha})`;
    ctx.fillText("Поиск", textX, textBaselineY);
  }

  let cursorX = textX;
  if (typed.count > 0) {
      // Per-character kinetic cascade inside the search bar (newest letters pop & settle smoothly!)
      ctx.font = "500 37px InterMedium";
      let charX = textX;
      let botStartX = textX;
      for (let c = 0; c < typed.count; c++) {
        if (c === 11) botStartX = charX;
        const ch = TARGET_QUERY[c];
        const chAge = Math.max(0, globalT - GLOBAL_KEY_TIMES[c]);
        const chPop = easeOutQuint(clamp(chAge / 0.14, 0, 1));
        const cw = ctx.measureText(ch).width;
        ctx.save();
        ctx.globalAlpha *= clamp(chAge / 0.06, 0.25, 1);
        ctx.translate(charX + cw * 0.5, textBaselineY - 12);
        const sPop = lerp(1.24, 1.0, chPop);
        ctx.scale(sPop, sPop);
        // Subtle icy highlight on "@" and newly typed key!
        const freshGlow = Math.exp(-chAge * 14.0);
        if (freshGlow > 0.08) {
          ctx.shadowColor = `rgba(135, 175, 255, ${0.65 * freshGlow})`;
          ctx.shadowBlur = 10 * freshGlow;
        }
        ctx.fillStyle = ch === "@" ? "#9BB2FF" : "#FFFFFF";
        ctx.fillText(ch, -cw * 0.5, 12 + lerp(5, 0, chPop));
        ctx.restore();
        charX += cw;
      }
      cursorX = charX + 3;

    // Reference subtle active underline strictly under "Bot"
    if (typed.count >= 12) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
      ctx.fillRect(botStartX, textBaselineY + 5, charX - botStartX, 2.5);
    }
  }

  // Animated Telegram blue caret cursor
  const cursorVisible =
    localT >= 0.25 &&
    (typed.sinceLastKey < 0.28 || Math.sin((globalT - 4.1) * 6.5) > -0.15);
  if (cursorVisible) {
    const caretH = 46;
    const caretY = searchBarY + (searchBarH - caretH) * 0.5;
    ctx.save();
    ctx.shadowColor = "rgba(125, 152, 248, 0.72)";
    ctx.shadowBlur = 12;
    drawRoundedRect(ctx, cursorX, caretY, 3.6, caretH, 1.8);
    ctx.fillStyle = "#7D97F4";
    ctx.fill();
    ctx.restore();
  }

  const clearAlpha = easeOutQuint(progress(globalT, 4.14, 4.42));
  drawClearCross(ctx, searchBarX + searchBarW - 52, searchBarY + searchBarH * 0.5, clearAlpha);
  ctx.restore();

  // 4. Filter Tabs Strip ("Чаты", "Каналы", "Приложения", "Посты", "Медиа")
  const tabsY = searchBarY + searchBarH + 26;
  const tabsH = 74;
  const tabsEnter = easeOutQuint(progress(localT, 0.18, 0.68));

  ctx.save();
  ctx.translate(0, lerp(22, 0, tabsEnter));
  ctx.globalAlpha *= clamp(tabsEnter * 1.2, 0, 1);

  drawRoundedRect(ctx, searchBarX, tabsY, searchBarW, tabsH, 37);
  ctx.fillStyle = "#212125";
  ctx.fill();

  const tabs = [
    { label: "Чаты", active: true },
    { label: "Каналы", active: false },
    { label: "Приложения", active: false },
    { label: "Посты", active: false },
    { label: "Медиа", active: false },
  ];

  ctx.font = "600 31px InterSemiBold";
  let curTabX = searchBarX + 10;
  for (let i = 0; i < tabs.length; i++) {
    const tab = tabs[i];
    const tw = ctx.measureText(tab.label).width;
    const pillW = tw + 68;
    const pillH = tabsH - 12;
    const pillY = tabsY + 6;

    if (tab.active) {
      drawRoundedRect(ctx, curTabX, pillY, pillW, pillH, pillH * 0.5);
      ctx.fillStyle = "#313342";
      ctx.fill();
      ctx.fillStyle = "#94ABFF";
      ctx.fillText(tab.label, curTabX + 34, tabsY + 48);
    } else {
      ctx.fillStyle = "#8D8E94";
      ctx.fillText(tab.label, curTabX + 34, tabsY + 48);
    }
    curTabX += pillW + 20;
  }
  ctx.restore();

  const sepY = tabsY + tabsH + 22;
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  ctx.fillRect(cardX, sepY, cardW, 1);

  // 5. SINGLE Search Result Card Reveal @ globalT = 5.10s (synced to crystalline chime!)
  const resStart = 5.10;
  const resSpring = spring(globalT, resStart, { stiffness: 190, damping: 20, mass: 1.0 });
  const resFade = easeOutQuint(progress(globalT, resStart, resStart + 0.42));

  const rowX = searchBarX;
  const rowY = sepY + 26 + lerp(36, 0, easeOutQuint(progress(globalT, resStart, resStart + 0.54)));
  const rowW = searchBarW;
  const rowH = 156;

  if (resFade > 0.002) {
    // Tactile click press bounce @ globalT = 6.18s
    const clickDip = Math.exp(-Math.pow((globalT - 6.21) / 0.075, 2)) * 0.016;
    const postClickGlow = easeOutQuint(progress(globalT, 6.18, 6.65));

    ctx.save();
    ctx.globalAlpha *= resFade;
    ctx.translate(rowX + rowW * 0.5, rowY + rowH * 0.5);
    ctx.scale(1 - clickDip, 1 - clickDip);
    ctx.translate(-(rowX + rowW * 0.5), -(rowY + rowH * 0.5));

    const hoverP = easeOutQuint(progress(globalT, 5.75, 6.15));
    drawRoundedRect(ctx, rowX - 10, rowY, rowW + 20, rowH, 24);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.025 + 0.032 * hoverP + 0.035 * postClickGlow})`;
    ctx.fill();

    // Glowing selection border when hovered & clicked
    if (hoverP > 0.01) {
      ctx.strokeStyle = `rgba(130, 168, 255, ${0.16 * hoverP + 0.34 * postClickGlow})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Expanding tactile ripple wave inside the result row on click @ 6.18s!
    const rippleP = progress(globalT, 6.18, 6.95);
    if (rippleP > 0 && rippleP < 1) {
      ctx.save();
      drawRoundedRect(ctx, rowX - 10, rowY, rowW + 20, rowH, 24);
      ctx.clip();
      const rx = rowX + 540;
      const ry = rowY + rowH * 0.55;
      const rad = lerp(16, 720, easeOutQuint(rippleP));
      const rAlpha = (1 - rippleP) * 0.14;
      const rg = ctx.createRadialGradient(rx, ry, 0, rx, ry, rad);
      rg.addColorStop(0, `rgba(145, 185, 255, ${rAlpha * 0.6})`);
      rg.addColorStop(0.75, `rgba(145, 185, 255, ${rAlpha})`);
      rg.addColorStop(1, "rgba(145, 185, 255, 0)");
      ctx.fillStyle = rg;
      ctx.fillRect(rowX - 20, rowY, rowW + 40, rowH);
      ctx.restore();
    }

    // Bot Circular Avatar (`bot_avatar_circle`) — living dynamic rotation & pulse on reveal + click!
    const avSize = 116;
    const avX = rowX + 14;
    const avY = rowY + (rowH - avSize) * 0.5;
    const avScale = lerp(0.72, 1.0, resSpring) + 0.035 * postClickGlow;
    const avSpin = lerp(-24, 0, easeOutQuint(progress(globalT, resStart, resStart + 0.65))) + Math.sin(globalT * 2.2) * 1.4;

    ctx.save();
    ctx.translate(avX + avSize * 0.5, avY + avSize * 0.5);
    ctx.rotate((avSpin * Math.PI) / 180);
    ctx.scale(avScale, avScale);

    ctx.shadowColor = `rgba(145, 192, 255, ${0.32 + 0.34 * postClickGlow})`;
    ctx.shadowBlur = 22 + 14 * postClickGlow;
    ctx.drawImage(assets.bot_avatar_circle, -avSize * 0.5, -avSize * 0.5, avSize, avSize);

    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, avSize * 0.5 - 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(215, 235, 255, ${0.26 + 0.34 * postClickGlow})`;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Result Title: "FlowLinks - Реклама в телеграм" — crisp staggered word reveal inside the card!
    const titleX = avX + avSize + 30;
    const titleY = rowY + 67;
    const tReveal1 = easeOutQuint(progress(globalT, resStart + 0.05, resStart + 0.42));
    const tReveal2 = easeOutQuint(progress(globalT, resStart + 0.14, resStart + 0.52));

    ctx.save();
    ctx.font = "700 36px InterBold";
    ctx.globalAlpha *= tReveal1;
    ctx.fillStyle = "#FFFFFF";
    const part1Str = "FlowLinks - ";
    ctx.fillText(part1Str, titleX + lerp(16, 0, tReveal1), titleY);
    const part1W = ctx.measureText(part1Str).width;

    ctx.globalAlpha = resFade * tReveal2;
    ctx.fillStyle = postClickGlow > 0.1 ? "#E8F1FF" : "#F3F5F8";
    ctx.fillText("Реклама в телеграм", titleX + part1W + lerp(20, 0, tReveal2), titleY);
    ctx.restore();

    // Result Subtitle: "1 258 пользователей" — animated smooth counter roll-up (980 -> 1 258) on pop!
    const subY = rowY + 115;
    const subReveal = easeOutQuint(progress(globalT, resStart + 0.18, resStart + 0.58));
    const countP = easeOutQuint(progress(globalT, resStart + 0.12, resStart + 0.78));
    const curUsers = Math.round(lerp(980, 1258, countP));
    const formattedUsers = curUsers >= 1000
      ? `${Math.floor(curUsers / 1000)} ${String(curUsers % 1000).padStart(3, "0")}`
      : String(curUsers);

    ctx.save();
    ctx.globalAlpha *= subReveal;
    ctx.font = "400 31px InterRegular";
    ctx.fillStyle = postClickGlow > 0.1 ? "#A8BAEB" : "#8B8D94";
    ctx.fillText(`${formattedUsers} пользователей`, titleX + lerp(14, 0, subReveal), subY);
    ctx.restore();

    // STRICTLY NO blue unread/message counter badge ("2" / "соо") on the right!

    // Smooth glossy light sweep across the card on entrance & click
    const sheenP = progress(globalT, resStart + 0.25, resStart + 1.05);
    if (sheenP > 0 && sheenP < 1) {
      ctx.save();
      drawRoundedRect(ctx, rowX - 10, rowY, rowW + 20, rowH, 24);
      ctx.clip();
      const sx = rowX + lerp(-180, rowW + 180, easeInOutCubic(sheenP));
      const env = Math.sin(sheenP * Math.PI);
      const sg = ctx.createLinearGradient(sx - 150, rowY, sx + 150, rowY + 60);
      sg.addColorStop(0, "rgba(255,255,255,0)");
      sg.addColorStop(0.5, `rgba(210, 230, 255, ${0.10 * env})`);
      sg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(rowX - 20, rowY, rowW + 40, rowH);
      ctx.restore();
    }

    ctx.restore();
  }

  ctx.restore(); // end card clip

  // 6. Sleek Pointer Gliding & Clicking on the @FlowLinks_Bot Result Card (5.68s -> 7.65s)
  if (globalT >= 5.65) {
    const glideP = easeInOutCubic(progress(globalT, 5.65, 6.14));
    const curAlpha = clamp(progress(globalT, 5.65, 5.85), 0, 1);
    const targetX = searchBarX + 545;
    const targetY = sepY + 26 + 96;
    const px = lerp(cardX + cardW - 140, targetX, glideP);
    const py = lerp(cardY + cardH + 70, targetY, glideP);
    const pressScale = 1.0 - Math.exp(-Math.pow((globalT - 6.20) / 0.06, 2)) * 0.18;
    drawSleekCursor(ctx, px, py, pressScale, curAlpha);
  }

  ctx.restore(); // end card alpha
  ctx.restore(); // end scene
}

module.exports = {
  renderTelegramSearchScene,
};
