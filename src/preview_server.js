#!/usr/bin/env node
/**
 * Live Preview & Direct Download Server for FlowLinks 16:9 60fps MP4
 * Binds to 0.0.0.0:3000 and allows all preview hosts/origins.
 */

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 3000;
const VIDEO_PATH = path.resolve(__dirname, "../output/flowlinks_banner_16x9.mp4");

const HTML = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FlowLinks — 16:9 60fps Banner MP4</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: radial-gradient(circle at 50% 35%, #121622 0%, #06070b 75%);
      color: #f4f6fb;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 28px 20px;
      gap: 22px;
    }
    .header { text-align: center; }
    .header h1 { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; }
    .header p { color: #8c93a4; font-size: 14px; margin-top: 6px; }
    .player-wrap {
      width: 100%;
      max-width: 980px;
      border-radius: 18px;
      overflow: hidden;
      background: #000;
      border: 1px solid rgba(255,255,255,0.1);
      box-shadow: 0 24px 64px rgba(0,0,0,0.75);
    }
    video { width: 100%; display: block; aspect-ratio: 16 / 9; background: #000; }
    .actions { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      background: linear-gradient(135deg, #4b7bec 0%, #3867d6 100%);
      color: #fff;
      text-decoration: none;
      font-weight: 600;
      font-size: 16px;
      padding: 14px 28px;
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(56, 103, 214, 0.4);
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .btn:hover { transform: translateY(-1px); box-shadow: 0 12px 28px rgba(56, 103, 214, 0.55); }
  </style>
</head>
<body>
  <div class="header">
    <h1>FlowLinks — Реклама в телеграм (1920×1080 • 60fps • 3D Kinetic v4 + Studio SFX)</h1>
    <p>H.264 High Profile + AAC 320kbps Stereo • 7.65s • 5.98 MB • @FlowLinks_Bot (нажмите 🔊 в плеере для звука)</p>
  </div>
  <div class="player-wrap">
    <video src="/video.mp4" controls loop playsinline></video>
  </div>
  <div class="actions">
    <a class="btn" href="/download/flowlinks_banner_16x9.mp4" download="flowlinks_banner_16x9.mp4">
      ⬇ Скачать flowlinks_banner_16x9.mp4 со звуком (5.98 MB)
    </a>
  </div>
</body>
</html>`;

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");

  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath === "/" || urlPath === "/index.html") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(HTML);
    return;
  }

  if (urlPath === "/video.mp4" || urlPath.startsWith("/download/")) {
    const isDownload = urlPath.startsWith("/download/");
    const stat = fs.statSync(VIDEO_PATH);
    const total = stat.size;
    const range = req.headers.range;

    const commonHeaders = {
      "Content-Type": "video/mp4",
      "Accept-Ranges": "bytes",
    };
    if (isDownload) {
      commonHeaders["Content-Disposition"] = 'attachment; filename="flowlinks_banner_16x9.mp4"';
    }

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        ...commonHeaders,
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Content-Length": chunkSize,
      });
      fs.createReadStream(VIDEO_PATH, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        ...commonHeaders,
        "Content-Length": total,
      });
      fs.createReadStream(VIDEO_PATH).pipe(res);
    }
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not found");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Video preview & download server listening on http://0.0.0.0:${PORT}`);
});
