/**
 * Scene 2: Sleek Dark Telegram Chat Search Interface in 16:9 Framing (1920x1080, 60fps)
 *
 * Choreographs:
 *  1. Smooth cinematic morph/transition from Scene 1 into a sleek 16:9 dark Telegram search panel
 *  2. Search bar + filter tabs ("Чаты" active pill, "Каналы", "Приложения", "Посты", "Медиа")
 *  3. Typing animation of "@FlowLinks_Bot" with natural keystroke cadence & blinking cursor
 *  4. Single search result reveal:
 *     - Circular FL avatar (from 43088 / IMG_20261205_150855_085.jpg)
 *     - Title: "FlowLinks - Реклама в телеграм"
 *     - Subtitle: "1 258 пользователей"
 *     - STRICTLY NO message/unread counter badge ("2" / "соо") on the right!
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

const TARGET_QUERY = "@FlowLinks_Bot";

// Realistic human-like keystroke timestamps (relative to typingStart)
const KEYSTROKE_OFFSETS = [
  0.00, // @
  0.09, // F
  0.17, // l
  0.24, // o
  0.32, // w
  0.42, // L
  0.49, // i
  0.56, // n
  0.64, // k
  0.72, // s
  0.84, // _ (slight shift pause)
  0.95, // B
  1.03, // o
  1.11, // t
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

/**
 * Compute typed character count and last-keystroke flash at time t.
 */
function getTypedState(t, typingStart) {
  const rel = t - typingStart;
  if (rel < 0) return { text: "", count: 0, sinceLastKey: 999 };
  let count = 0;
  let lastKeyTime = 0;
  for (let i = 0; i < KEYSTROKE_OFFSETS.length; i++) {
    if (rel >= KEYSTROKE_OFFSETS[i]) {
      count = i + 1;
      lastKeyTime = KEYSTROKE_OFFSETS[i];
    }
  }
  return {
    text: TARGET_QUERY.slice(0, count),
    count,
    sinceLastKey: rel - lastKeyTime,
  };
}

/**
 * Render Scene 2 (Telegram Search UI in sleek 16:9 dark framing).
 * `localT` starts at 0 when transition begins (e.g. global t = 3.85s).
 */
function renderTelegramSearchScene(ctx, assets, localT, globalT) {
  const W = 1920;
  const H = 1080;

  // Entrance progress of Scene 2 container
  const enterP = easeOutExpo(progress(localT, 0.0, 0.88));
  if (enterP <= 0.001) return;

  // Subtle continuous camera push in Scene 2 for premium living feel
  const camScale = lerp(0.96, 1.018, easeOutQuint(progress(localT, 0.0, 4.2)));

  ctx.save();

  // 1. Sleek 16:9 dark atmospheric backdrop with subtle radial spotlight
  ctx.globalAlpha = clamp(progress(localT, 0.0, 0.52), 0, 1);
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 80, W * 0.5, H * 0.5, 1180);
  bg.addColorStop(0, "#131620");
  bg.addColorStop(0.5, "#0a0c12");
  bg.addColorStop(1, "#040508");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient blue/indigo Telegram aura behind the glass card
  const auraGrad = ctx.createRadialGradient(W * 0.5, H * 0.46, 30, W * 0.5, H * 0.46, 650);
  auraGrad.addColorStop(0, "rgba(78, 125, 235, 0.14)");
  auraGrad.addColorStop(0.55, "rgba(52, 88, 180, 0.05)");
  auraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = auraGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(camScale, camScale);
  ctx.translate(-W * 0.5, -H * 0.5);

  // 2. Main Telegram Search Panel Card centered in 16:9 (sleek compact height hugging the single result!)
  const cardW = 1240;
  const cardH = 492;
  const cardX = (W - cardW) * 0.5;
  const cardY = (H - cardH) * 0.5 + lerp(54, 0, enterP);

  ctx.save();
  ctx.globalAlpha = clamp(progress(localT, 0.05, 0.55), 0, 1);

  // Deep soft drop shadow under the Telegram window
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
  ctx.shadowBlur = 72;
  ctx.shadowOffsetY = 28;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.fillStyle = "#18181A"; // Exact dark Telegram surface tone sampled from 43089
  ctx.fill();
  ctx.restore();

  // Subtle crisp 1px rim border on the card
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Clip inner UI to card rounded bounds
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
  ctx.clip();

  // Top subtle window header accent / macOS-like minimalist dots or clean Telegram top padding
  const padX = 46;
  const searchBarX = cardX + padX;
  const searchBarY = cardY + 42;
  const searchBarW = cardW - padX * 2;
  const searchBarH = 86;

  // 3. Search Bar Pill (matches IMG_20261205_151007_371.jpg dark pill #242426 with focus glow)
  const barEnter = easeOutQuint(progress(localT, 0.14, 0.72));
  const typingStart = 0.68;
  const typed = getTypedState(localT, typingStart);
  const focusGlow = easeOutQuint(progress(localT, 0.45, 0.95));

  ctx.save();
  ctx.translate(0, lerp(18, 0, barEnter));
  ctx.globalAlpha *= clamp(barEnter * 1.2, 0, 1);

  drawRoundedRect(ctx, searchBarX, searchBarY, searchBarW, searchBarH, 43);
  ctx.fillStyle = "#242427";
  ctx.fill();

  // Subtle active focus ring on search pill
  drawRoundedRect(ctx, searchBarX, searchBarY, searchBarW, searchBarH, 43);
  ctx.strokeStyle = `rgba(122, 152, 248, ${0.14 + 0.18 * focusGlow})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Search Magnifier Icon on left
  const iconColor = typed.count > 0 ? "#9EA4B0" : "#828690";
  drawSearchMagnifier(ctx, searchBarX + 52, searchBarY + searchBarH * 0.5, 1.08, iconColor);

  // Typed text or placeholder inside search bar
  const textX = searchBarX + 104;
  const textBaselineY = searchBarY + 55;

  if (typed.count === 0) {
    // Placeholder before typing starts
    const phAlpha = 1 - progress(localT, typingStart - 0.08, typingStart + 0.02);
    ctx.font = "400 34px InterRegular";
    ctx.fillStyle = `rgba(138, 142, 150, ${0.75 * phAlpha})`;
    ctx.fillText("Поиск", textX, textBaselineY);
  }

  let cursorX = textX;
  if (typed.count > 0) {
    ctx.font = "500 37px InterMedium";
    ctx.fillStyle = "#FFFFFF";

    // Matching the reference screenshot's crisp "@FlowLinks_Bot" styling (with subtle underline on active composition word "Bot" while typing completes)
    ctx.fillText(typed.text, textX, textBaselineY);
    const metrics = ctx.measureText(typed.text);
    cursorX = textX + metrics.width + 3;

    if (typed.count >= 12) {
      const prefixW = ctx.measureText("@FlowLinks_").width;
      const suffixW = ctx.measureText(typed.text.slice(11)).width;
      ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
      ctx.fillRect(textX + prefixW, textBaselineY + 5, suffixW, 2.5);
    }
  }

  // Animated Telegram blue/periwinkle caret cursor (#7B96F5 matching 43089)
  const cursorVisible =
    localT >= 0.36 &&
    (typed.sinceLastKey < 0.28 || Math.sin((localT - typingStart) * 6.2) > -0.15);
  if (cursorVisible) {
    const caretH = 46;
    const caretY = searchBarY + (searchBarH - caretH) * 0.5;
    ctx.save();
    ctx.shadowColor = "rgba(123, 150, 245, 0.65)";
    ctx.shadowBlur = 10;
    drawRoundedRect(ctx, cursorX, caretY, 3.6, caretH, 1.8);
    ctx.fillStyle = "#7D97F4";
    ctx.fill();
    ctx.restore();
  }

  // Clear "X" button on right side of search bar (appears smoothly once typing begins)
  const clearAlpha = easeOutQuint(progress(localT, typingStart + 0.05, typingStart + 0.35));
  drawClearCross(ctx, searchBarX + searchBarW - 52, searchBarY + searchBarH * 0.5, clearAlpha);
  ctx.restore();

  // 4. Filter Tabs Strip ("Чаты", "Каналы", "Приложения", "Посты", "Медиа")
  const tabsY = searchBarY + searchBarH + 26;
  const tabsH = 74;
  const tabsEnter = easeOutQuint(progress(localT, 0.24, 0.84));

  ctx.save();
  ctx.translate(0, lerp(22, 0, tabsEnter));
  ctx.globalAlpha *= clamp(tabsEnter * 1.15, 0, 1);

  // Outer subtle pill track matching 43089 (#202023)
  drawRoundedRect(ctx, searchBarX, tabsY, searchBarW, tabsH, 37);
  ctx.fillStyle = "#212124";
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
      ctx.fillStyle = "#30313E"; // Active "Чаты" pill tone from 43089
      ctx.fill();
      ctx.fillStyle = "#91A7FF"; // Telegram periwinkle active tab text from 43089
      ctx.fillText(tab.label, curTabX + 34, tabsY + 48);
    } else {
      ctx.fillStyle = "#8D8E94";
      ctx.fillText(tab.label, curTabX + 34, tabsY + 48);
    }
    curTabX += pillW + 20;
  }
  ctx.restore();

  // Subtle separator line below tabs
  const sepY = tabsY + tabsH + 22;
  ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
  ctx.fillRect(cardX, sepY, cardW, 1);

  // 5. SINGLE Search Result Card Reveal (appears smoothly right as "@FlowLinks_Bot" finishes typing!)
  // Typing finishes at typingStart + 1.11s = ~1.79s. Start result reveal at 1.72s!
  const resStart = typingStart + 1.06;
  const resSpring = spring(localT, resStart, { stiffness: 175, damping: 21, mass: 1.0 });
  const resFade = easeOutQuint(progress(localT, resStart, resStart + 0.48));

  if (resFade > 0.002) {
    const rowX = searchBarX;
    const rowY = sepY + 26 + lerp(34, 0, easeOutQuint(progress(localT, resStart, resStart + 0.62)));
    const rowW = searchBarW;
    const rowH = 156;

    ctx.save();
    ctx.globalAlpha *= resFade;

    // Subtle interactive highlight settle on the single bot row (t = resStart + 0.55s -> +1.25s)
    const hoverP = easeOutQuint(progress(localT, resStart + 0.55, resStart + 1.25));
    drawRoundedRect(ctx, rowX - 10, rowY, rowW + 20, rowH, 24);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.022 + 0.028 * hoverP})`;
    ctx.fill();
    if (hoverP > 0.01) {
      ctx.strokeStyle = `rgba(135, 165, 255, ${0.12 * hoverP})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Bot Circular Avatar (from 43088 / IMG_20261205_150855_085.jpg)
    const avSize = 116;
    const avX = rowX + 14;
    const avY = rowY + (rowH - avSize) * 0.5;
    const avScale = lerp(0.78, 1.0, resSpring);

    ctx.save();
    ctx.translate(avX + avSize * 0.5, avY + avSize * 0.5);
    ctx.scale(avScale, avScale);

    // Soft silver/blue rim glow around avatar
    ctx.shadowColor = "rgba(155, 190, 255, 0.28)";
    ctx.shadowBlur = 18;
    ctx.drawImage(assets.bot_avatar_circle, -avSize * 0.5, -avSize * 0.5, avSize, avSize);

    // Crisp 1.5px circular border ring
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, avSize * 0.5 - 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Result Title: "FlowLinks - Реклама в телеграм"
    const titleX = avX + avSize + 30;
    const titleY = rowY + 67;
    ctx.font = "700 36px InterBold";
    ctx.fillStyle = "#F5F6F8";
    ctx.fillText("FlowLinks - Реклама в телеграм", titleX, titleY);

    // Result Subtitle: "1 258 пользователей"
    const subY = rowY + 115;
    ctx.font = "400 31px InterRegular";
    ctx.fillStyle = "#8B8D94";
    ctx.fillText("1 258 пользователей", titleX, subY);

    // IMPORTANT: STRICTLY NO blue unread/message badge ("2" / "соо") on the right!
    // Right side of the row remains completely clean and uncluttered.

    // Subtle sheen pass across the single search result card when it locks in
    const sheenP = progress(localT, resStart + 0.35, resStart + 1.25);
    if (sheenP > 0 && sheenP < 1) {
      ctx.save();
      drawRoundedRect(ctx, rowX - 10, rowY, rowW + 20, rowH, 24);
      ctx.clip();
      const sx = rowX + lerp(-180, rowW + 180, easeInOutCubic(sheenP));
      const sg = ctx.createLinearGradient(sx - 140, rowY, sx + 140, rowY + 60);
      sg.addColorStop(0, "rgba(255,255,255,0)");
      sg.addColorStop(0.5, "rgba(210, 228, 255, 0.07)");
      sg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(rowX - 20, rowY, rowW + 40, rowH);
      ctx.restore();
    }

    ctx.restore();
  }

  ctx.restore(); // end clip
  ctx.restore(); // end card alpha
  ctx.restore(); // end scene
}

module.exports = {
  renderTelegramSearchScene,
};
