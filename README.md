# FlowLinks — 16:9 60fps Motion Design Banner Pipeline

Programmatic motion design asset decomposition and 1920×1080 @ 60fps H.264 video rendering pipeline for **FlowLinks (`@FlowLinks_Bot`)**.

## Rendered Deliverable

- **Output video**: [`output/flowlinks_banner_16x9.mp4`](output/flowlinks_banner_16x9.mp4) (`1920x1080`, `60 fps`, `H.264 High Profile`, `yuv420p`, `~6.3 Mbps`)

## Project Structure

- `scripts/extract_assets.py` — Decomposes the reference images into modular transparent RGBA layers (`assets/extracted/`):
  - `neon_line_ref.png` + procedural multi-pass glowing neon beam
  - `text_flowlinks.png` (`FlowLinks -`) & `text_subtitle.png` (`Реклама в телеграм`)
  - `atom_core_F.png` & `atom_core_L.png` (reconstructed solid marble `F` and `L` core emblem parts)
  - `atom_ring1_front.png`, `atom_ring1_back.png`, `atom_ring2_left.png`, `atom_ring2_mid.png`, `atom_ring2_right.png`, `atom_secondary_orbit.png` (interlocking orbital rings & background structure)
  - `bot_avatar_circle.png` & `telegram_result_row_clean.png` (clean Telegram search result without unread badge)
- `src/motion/easing.js` — Newton-Raphson cubic-bezier curves and damped analytical spring solver.
- `src/motion/scene1_banner.js` — Scene 1: Neon line shoot-in & bloom, masked slide/reveal typography, and staggered 3D-parallax atom assembly with orbiting photon glint.
- `src/motion/scene2_telegram.js` — Scene 2: Sleek dark 16:9 Telegram search UI (`Чаты`, `Каналы`, `Приложения`, `Посты`, `Медиа`), human-cadence typing of `@FlowLinks_Bot`, and single clean bot result reveal (`FlowLinks - Реклама в телеграм`, `1 258 пользователей`, zero unread counter badge).
- `src/render_video.js` — Master Skia (`@napi-rs/canvas`) + `ffmpeg` 60fps compositor.

## Commands

```bash
# Re-extract modular RGBA layers from reference images
npm run extract-assets

# Render full 1920x1080 @ 60fps MP4
npm run render
```
