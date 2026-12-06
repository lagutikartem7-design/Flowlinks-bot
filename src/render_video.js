#!/usr/bin/env node
/**
 * Master 16:9 (1920x1080, 60fps) Motion Design + Sound/VO Renderer for FlowLinks
 *
 * Duration: 7.65s (459 frames @ 60fps, strictly <= 7.67s)
 * Audio: Muxes `assets/audio/master_mix.wav` (Voiceover `voice-02` + synced cinematic SFX whooshes, hooks, impacts, keystrokes, chime & ambient pulse) in high-bitrate AAC 320kbps stereo!
 */

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");

const { clamp, lerp, progress, easeInOutQuart, easeOutQuint } = require("./motion/easing");
const { renderHeroBannerScene } = require("./motion/scene1_banner");
const { renderTelegramSearchScene } = require("./motion/scene2_telegram");

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 60;
const DURATION_SEC = 7.65; // 459 frames @ 60fps (<= 7.67s)
const TOTAL_FRAMES = Math.round(DURATION_SEC * FPS);

function registerFonts() {
  const fontsDir = path.resolve(__dirname, "../assets/fonts");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Inter-Regular.ttf"), "InterRegular");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Inter-Medium.ttf"), "InterMedium");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Inter-SemiBold.ttf"), "InterSemiBold");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Inter-Bold.ttf"), "InterBold");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Inter-ExtraBold.ttf"), "InterExtraBold");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Montserrat-Bold.ttf"), "MontserratBold");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Montserrat-ExtraBold.ttf"), "MontserratExtraBold");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Montserrat-Black.ttf"), "MontserratBlack");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Montserrat-Italic-Bold.ttf"), "MontserratItalicBold");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Montserrat-Italic-ExtraBold.ttf"), "MontserratItalicExtraBold");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Montserrat-Italic-Black.ttf"), "MontserratItalicBlack");
}

async function loadAllAssets() {
  const manifestPath = path.resolve(__dirname, "../assets/extracted/manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  const parts = manifest.banner.parts;

  const assets = {};
  for (const [key, info] of Object.entries(parts)) {
    if (Array.isArray(info)) continue;
    assets[key] = await loadImage(path.resolve(__dirname, "..", info.file));
  }
  if (Array.isArray(parts.flowlinks_glyphs)) {
    for (let i = 0; i < parts.flowlinks_glyphs.length; i++) {
      assets[`glyph_fl_${i}`] = await loadImage(
        path.resolve(__dirname, "..", parts.flowlinks_glyphs[i].file)
      );
    }
  }
  if (Array.isArray(parts.subtitle_words)) {
    for (let w = 0; w < parts.subtitle_words.length; w++) {
      assets[`word_sub_${w}`] = await loadImage(
        path.resolve(__dirname, "..", parts.subtitle_words[w].file)
      );
    }
  }
  assets.bot_avatar_circle = await loadImage(
    path.resolve(__dirname, "..", manifest.telegram.bot_avatar_circle)
  );
  return { assets, manifest };
}

/**
 * Render a single composite frame at timestamp `t` seconds onto `mainCtx`.
 */
function renderCompositeFrame(mainCtx, scene1Canvas, scene1Ctx, assets, manifest, t) {
  // Warp transition window synced to whoosh + sub-bass drop @ 3.35s .. 3.98s
  const transStart = 3.34;
  const transEnd = 4.00;
  const transRaw = progress(t, transStart, transEnd);
  const transEase = easeInOutQuart(transRaw);

  mainCtx.clearRect(0, 0, WIDTH, HEIGHT);

  // Scene 1: Hero Banner with hyper-zoom warp exit into the Atom core
  if (transRaw < 1.0) {
    scene1Ctx.clearRect(0, 0, WIDTH, HEIGHT);
    renderHeroBannerScene(scene1Ctx, assets, manifest, t);

    mainCtx.save();
    if (transRaw > 0) {
      const zoomWarp = lerp(1.0, 1.42, transEase);
      const focusShiftX = lerp(0, -140, transEase);
      mainCtx.globalAlpha = clamp(1 - easeOutQuint(progress(t, transStart + 0.14, transEnd)), 0, 1);
      mainCtx.translate(WIDTH * 0.56 + focusShiftX, HEIGHT * 0.5);
      mainCtx.scale(zoomWarp, zoomWarp);
      mainCtx.translate(-WIDTH * 0.56, -HEIGHT * 0.5);
    }
    mainCtx.drawImage(scene1Canvas, 0, 0);
    mainCtx.restore();
  }

  // Scene 2: Sleek Dark Telegram Search UI emerging out of the warp
  const scene2Start = 3.44;
  if (t >= scene2Start) {
    const localT = t - scene2Start;
    renderTelegramSearchScene(mainCtx, assets, localT, t);
  }

  // Anamorphic cinema light-flare bridge across the Scene 1 -> Scene 2 transition
  if (transRaw > 0 && transRaw < 1) {
    const flare = Math.pow(Math.sin(transRaw * Math.PI), 1.3);
    mainCtx.save();
    mainCtx.globalCompositeOperation = "screen";
    const sweepX = lerp(220, WIDTH - 220, transEase);
    const lg = mainCtx.createRadialGradient(sweepX, HEIGHT * 0.48, 15, sweepX, HEIGHT * 0.48, 840);
    lg.addColorStop(0, `rgba(215, 236, 255, ${0.32 * flare})`);
    lg.addColorStop(0.4, `rgba(115, 165, 255, ${0.14 * flare})`);
    lg.addColorStop(1, "rgba(0, 0, 0, 0)");
    mainCtx.fillStyle = lg;
    mainCtx.fillRect(0, 0, WIDTH, HEIGHT);

    // Horizontal cinema lens streak across transition peak
    const streakY = HEIGHT * 0.48;
    const sg = mainCtx.createLinearGradient(0, streakY, WIDTH, streakY);
    sg.addColorStop(0, "rgba(120, 175, 255, 0)");
    sg.addColorStop(0.5, `rgba(225, 242, 255, ${0.42 * flare})`);
    sg.addColorStop(1, "rgba(120, 175, 255, 0)");
    mainCtx.fillStyle = sg;
    mainCtx.fillRect(0, streakY - 3, WIDTH, 6);
    mainCtx.restore();
  }

  // Subtle cinema vignette
  mainCtx.save();
  const vig = mainCtx.createRadialGradient(
    WIDTH * 0.5,
    HEIGHT * 0.5,
    HEIGHT * 0.46,
    WIDTH * 0.5,
    HEIGHT * 0.5,
    WIDTH * 0.68
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.34)");
  mainCtx.fillStyle = vig;
  mainCtx.fillRect(0, 0, WIDTH, HEIGHT);
  mainCtx.restore();
}

async function renderPreviewStills() {
  registerFonts();
  const { assets, manifest } = await loadAllAssets();
  const mainCanvas = createCanvas(WIDTH, HEIGHT);
  const mainCtx = mainCanvas.getContext("2d");
  const scene1Canvas = createCanvas(WIDTH, HEIGHT);
  const scene1Ctx = scene1Canvas.getContext("2d");

  const outDir = "/tmp/flowlinks_stills";
  fs.mkdirSync(outDir, { recursive: true });

  const sampleTimes = [0.65, 0.92, 1.20, 2.38, 3.65, 4.60, 5.35, 6.45];
  for (const t of sampleTimes) {
    renderCompositeFrame(mainCtx, scene1Canvas, scene1Ctx, assets, manifest, t);
    const fname = path.join(outDir, `pro_${t.toFixed(2).replace(".", "_")}s.jpg`);
    fs.writeFileSync(fname, mainCanvas.toBuffer("image/jpeg", 93));
    console.log("Saved pro preview still:", fname);
  }
}

async function renderFullVideo() {
  registerFonts();
  const { assets, manifest } = await loadAllAssets();

  const audioPath = path.resolve(__dirname, "../assets/audio/master_mix.wav");
  if (!fs.existsSync(audioPath)) {
    throw new Error(`Master audio missing at ${audioPath}. Run scripts/build_audio.py first!`);
  }

  const outDir = path.resolve(__dirname, "../output");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "flowlinks_banner_16x9.mp4");

  const mainCanvas = createCanvas(WIDTH, HEIGHT);
  const mainCtx = mainCanvas.getContext("2d");
  const scene1Canvas = createCanvas(WIDTH, HEIGHT);
  const scene1Ctx = scene1Canvas.getContext("2d");

  console.log(
    `Rendering PRO ${TOTAL_FRAMES} frames (${DURATION_SEC}s @ ${FPS}fps, ${WIDTH}x${HEIGHT}) + Stereo Audio -> ${outPath}`
  );

  // Mux raw RGBA 60fps video + 48kHz stereo master_mix.wav -> H.264 High Profile + AAC 320kbps
  const ffmpegArgs = [
    "-y",
    "-f", "rawvideo",
    "-vcodec", "rawvideo",
    "-pix_fmt", "rgba",
    "-s", `${WIDTH}x${HEIGHT}`,
    "-r", String(FPS),
    "-i", "-",
    "-i", audioPath,
    "-map", "0:v:0",
    "-map", "1:a:0",
    "-vf", "noise=alls=1:allf=t",
    "-c:v", "libx264",
    "-preset", "slow",
    "-crf", "11",
    "-maxrate", "22M",
    "-bufsize", "32M",
    "-profile:v", "high",
    "-level", "4.2",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "320k",
    "-ar", "48000",
    "-ac", "2",
    "-shortest",
    "-movflags", "+faststart",
    outPath,
  ];

  const ff = spawn("ffmpeg", ffmpegArgs, { stdio: ["pipe", "inherit", "pipe"] });
  let ffStderr = "";
  ff.stderr.on("data", (chunk) => {
    ffStderr += chunk.toString();
  });

  const ffDone = new Promise((resolve, reject) => {
    ff.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exited with code ${code}:\n${ffStderr.slice(-1500)}`));
    });
    ff.on("error", reject);
  });

  const t0 = Date.now();
  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    const t = frame / FPS;
    renderCompositeFrame(mainCtx, scene1Canvas, scene1Ctx, assets, manifest, t);

    const imgData = mainCtx.getImageData(0, 0, WIDTH, HEIGHT);
    const rawBuf = Buffer.from(imgData.data.buffer, imgData.data.byteOffset, imgData.data.byteLength);

    const canWrite = ff.stdin.write(rawBuf);
    if (!canWrite) {
      await new Promise((res) => ff.stdin.once("drain", res));
    }

    if ((frame + 1) % 60 === 0 || frame === TOTAL_FRAMES - 1) {
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(
        `  Frame ${frame + 1}/${TOTAL_FRAMES} (${(((frame + 1) / TOTAL_FRAMES) * 100).toFixed(0)}%) — ${elapsed}s`
      );
    }
  }

  ff.stdin.end();
  await ffDone;

  const stat = fs.statSync(outPath);
  console.log(`Done! Rendered ${outPath} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
}

if (process.argv.includes("--preview-stills")) {
  renderPreviewStills().catch((err) => {
    console.error(err);
    process.exit(1);
  });
} else {
  renderFullVideo().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
