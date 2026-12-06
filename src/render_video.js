#!/usr/bin/env node
/**
 * Master 16:9 (1920x1080, 60fps) Motion Design Renderer for FlowLinks
 *
 * Timeline (8.50s = 510 frames @ 60fps):
 *  - 0.00s – 0.92s : Neon vertical line entrance with smooth deceleration, light trail & bloom
 *  - 0.76s – 1.82s : Masked slide/reveal of "FlowLinks -" and "Реклама в телеграм" out of neon line
 *  - 1.46s – 3.20s : Atom logo assembly by independent parts (core F, core L, orbital rings 1 & 2, secondary orbit)
 *  - 3.20s – 3.95s : Hero hold with subtle 3D parallax push & orbiting specular photon glint
 *  - 3.85s – 4.65s : Smooth cinematic camera zoom-through & light-sweep transition (zero jarring cut)
 *  - 4.45s – 5.65s : Sleek dark Telegram search UI entrance + typing "@FlowLinks_Bot" with cursor
 *  - 5.55s – 8.50s : Single search result reveal ("FlowLinks - Реклама в телеграм", "1 258 пользователей", NO unread badge)
 *
 * Usage:
 *   node src/render_video.js                  # Render full 60fps H.264 MP4 to output/flowlinks_banner_16x9.mp4
 *   node src/render_video.js --preview-stills # Render keyframe PNG stills for visual inspection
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
const DURATION_SEC = 8.5;
const TOTAL_FRAMES = Math.round(DURATION_SEC * FPS); // 510 frames

function registerFonts() {
  const fontsDir = path.resolve(__dirname, "../assets/fonts");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Inter-Regular.ttf"), "InterRegular");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Inter-Medium.ttf"), "InterMedium");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Inter-SemiBold.ttf"), "InterSemiBold");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Inter-Bold.ttf"), "InterBold");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Inter-ExtraBold.ttf"), "InterExtraBold");
  GlobalFonts.registerFromPath(path.join(fontsDir, "Montserrat-Bold.ttf"), "MontserratBold");
}

async function loadAllAssets() {
  const manifestPath = path.resolve(__dirname, "../assets/extracted/manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  const parts = manifest.banner.parts;

  const assets = {};
  for (const [key, info] of Object.entries(parts)) {
    assets[key] = await loadImage(path.resolve(__dirname, "..", info.file));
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
  const transStart = 3.85;
  const transEnd = 4.65;
  const transRaw = progress(t, transStart, transEnd);
  const transEase = easeInOutQuart(transRaw);

  mainCtx.clearRect(0, 0, WIDTH, HEIGHT);

  // Render Scene 1 while visible (t < transEnd)
  if (transRaw < 1.0) {
    scene1Ctx.clearRect(0, 0, WIDTH, HEIGHT);
    renderHeroBannerScene(scene1Ctx, assets, manifest, t);

    mainCtx.save();
    if (transRaw > 0) {
      // Smooth dolly-through zoom & fade out into the Telegram search interface
      const zoomOut = lerp(1.0, 1.24, transEase);
      const slideX = lerp(0, -65, transEase);
      mainCtx.globalAlpha = clamp(1 - easeOutQuint(progress(t, transStart + 0.12, transEnd)), 0, 1);
      mainCtx.translate(WIDTH * 0.5 + slideX, HEIGHT * 0.5);
      mainCtx.scale(zoomOut, zoomOut);
      mainCtx.translate(-WIDTH * 0.5, -HEIGHT * 0.5);
    }
    mainCtx.drawImage(scene1Canvas, 0, 0);
    mainCtx.restore();
  }

  // Render Scene 2 starting smoothly during the transition overlap (t >= 3.92s)
  const scene2Start = 3.92;
  if (t >= scene2Start) {
    const localT = t - scene2Start;
    renderTelegramSearchScene(mainCtx, assets, localT, t);
  }

  // Soft anamorphic light-bloom bridge across the Scene 1 -> Scene 2 transition (zero hard cut)
  if (transRaw > 0 && transRaw < 1) {
    const flare = Math.sin(transRaw * Math.PI);
    mainCtx.save();
    mainCtx.globalCompositeOperation = "screen";
    const sweepX = lerp(240, WIDTH - 240, transEase);
    const lg = mainCtx.createRadialGradient(sweepX, HEIGHT * 0.48, 20, sweepX, HEIGHT * 0.48, 760);
    lg.addColorStop(0, `rgba(195, 220, 255, ${0.22 * flare})`);
    lg.addColorStop(0.45, `rgba(110, 150, 245, ${0.09 * flare})`);
    lg.addColorStop(1, "rgba(0, 0, 0, 0)");
    mainCtx.fillStyle = lg;
    mainCtx.fillRect(0, 0, WIDTH, HEIGHT);
    mainCtx.restore();
  }

  // Subtle cinematic edge vignette across the entire 16:9 frame for broadcast polish
  mainCtx.save();
  const vig = mainCtx.createRadialGradient(
    WIDTH * 0.5,
    HEIGHT * 0.5,
    HEIGHT * 0.45,
    WIDTH * 0.5,
    HEIGHT * 0.5,
    WIDTH * 0.66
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

  const sampleTimes = [0.55, 1.25, 2.05, 3.25, 4.25, 5.10, 6.20, 7.80];
  for (const t of sampleTimes) {
    renderCompositeFrame(mainCtx, scene1Canvas, scene1Ctx, assets, manifest, t);
    const fname = path.join(outDir, `still_${t.toFixed(2).replace(".", "_")}s.jpg`);
    fs.writeFileSync(fname, mainCanvas.toBuffer("image/jpeg", 92));
    console.log("Saved preview still:", fname);
  }
}

async function renderFullVideo() {
  registerFonts();
  const { assets, manifest } = await loadAllAssets();

  const outDir = path.resolve(__dirname, "../output");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "flowlinks_banner_16x9.mp4");

  const mainCanvas = createCanvas(WIDTH, HEIGHT);
  const mainCtx = mainCanvas.getContext("2d");
  const scene1Canvas = createCanvas(WIDTH, HEIGHT);
  const scene1Ctx = scene1Canvas.getContext("2d");

  console.log(`Rendering ${TOTAL_FRAMES} frames (${DURATION_SEC}s @ ${FPS}fps, ${WIDTH}x${HEIGHT}) -> ${outPath}`);

  // Spawn FFmpeg accepting raw RGBA frames via stdin -> H.264 High Profile, yuv420p, CRF 10 (ultra-clean high bitrate, zero banding)
  const ffmpegArgs = [
    "-y",
    "-f", "rawvideo",
    "-vcodec", "rawvideo",
    "-pix_fmt", "rgba",
    "-s", `${WIDTH}x${HEIGHT}`,
    "-r", String(FPS),
    "-i", "-",
    "-vf", "noise=alls=1:allf=t",
    "-c:v", "libx264",
    "-preset", "slow",
    "-crf", "10",
    "-maxrate", "22M",
    "-bufsize", "32M",
    "-profile:v", "high",
    "-level", "4.2",
    "-pix_fmt", "yuv420p",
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

    // Extract raw RGBA pixel buffer directly from @napi-rs/canvas ImageData
    const imgData = mainCtx.getImageData(0, 0, WIDTH, HEIGHT);
    const rawBuf = Buffer.from(imgData.data.buffer, imgData.data.byteOffset, imgData.data.byteLength);

    const canWrite = ff.stdin.write(rawBuf);
    if (!canWrite) {
      await new Promise((res) => ff.stdin.once("drain", res));
    }

    if ((frame + 1) % 60 === 0 || frame === TOTAL_FRAMES - 1) {
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`  Frame ${frame + 1}/${TOTAL_FRAMES} (${(((frame + 1) / TOTAL_FRAMES) * 100).toFixed(0)}%) — ${elapsed}s`);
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
