#!/usr/bin/env python3
"""
Step 2: Modular Asset Extraction & Preparation Pipeline
Extracts and prepares separated RGBA assets from the 3 reference images:
  - IMG_20261205_150853_161.jpg (43087: Banner with neon line, metallic text, 3D FL atom logo)
  - IMG_20261205_150855_085.jpg (43088: Circular FL winter emblem / avatar)
  - IMG_20261205_151007_371.jpg (43089: Telegram search bar, tabs, and @FlowLinks_Bot result)

Guarantees:
  - Separate independent layers for neon line, "FlowLinks -", "Реклама в телеграм",
    atom orbital rings (ring1, ring2, secondary atom), and core FL letters ("F", "L").
  - Clean Telegram search result card with ZERO blue unread counter badge ("2") on the right.
"""

import os
import json
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT_DIR = "assets/extracted"
os.makedirs(OUT_DIR, exist_ok=True)


def luminance_alpha(rgb_arr, low=18.0, high=85.0, gamma=0.85):
    """Compute smooth antialiased alpha from dark-background luminance."""
    lum = (
        0.299 * rgb_arr[:, :, 0].astype(np.float32)
        + 0.587 * rgb_arr[:, :, 1].astype(np.float32)
        + 0.114 * rgb_arr[:, :, 2].astype(np.float32)
    )
    alpha = np.clip((lum - low) / (high - low), 0.0, 1.0) ** gamma
    # Un-premultiply color slightly where alpha is semi-transparent so dark edges don't fringe
    safe_a = np.maximum(alpha[:, :, None], 0.18)
    clean_rgb = np.clip(rgb_arr.astype(np.float32) / np.where(alpha[:, :, None] < 0.85, safe_a ** 0.35, 1.0), 0, 255)
    rgba = np.zeros((rgb_arr.shape[0], rgb_arr.shape[1], 4), dtype=np.uint8)
    rgba[:, :, :3] = clean_rgb.astype(np.uint8)
    rgba[:, :, 3] = (alpha * 255.0).astype(np.uint8)
    return rgba


def poly_mask(shape_hw, points, blur_sigma=1.5):
    """Rasterize polygon mask (H, W) float32 [0..1] with soft AA edge."""
    h, w = shape_hw
    mask = np.zeros((h, w), dtype=np.uint8)
    pts = np.array(points, dtype=np.int32).reshape((-1, 1, 2))
    cv2.fillPoly(mask, [pts], 255)
    if blur_sigma > 0:
        mask_f = cv2.GaussianBlur(mask.astype(np.float32) / 255.0, (0, 0), blur_sigma)
    else:
        mask_f = mask.astype(np.float32) / 255.0
    return np.clip(mask_f, 0.0, 1.0)


def ellipse_ring_mask(shape_hw, center, axes, angle_deg, thickness, blur_sigma=2.0):
    """Create an elliptical ring band mask (H, W) float32 [0..1]."""
    h, w = shape_hw
    mask = np.zeros((h, w), dtype=np.uint8)
    cv2.ellipse(
        mask,
        (int(round(center[0])), int(round(center[1]))),
        (int(round(axes[0])), int(round(axes[1]))),
        float(angle_deg),
        0,
        360,
        255,
        int(round(thickness)),
        lineType=cv2.LINE_AA,
    )
    if blur_sigma > 0:
        return np.clip(cv2.GaussianBlur(mask.astype(np.float32) / 255.0, (0, 0), blur_sigma), 0.0, 1.0)
    return mask.astype(np.float32) / 255.0


def save_trimmed_rgba(rgba_full, mask_f, filename, origin_offset=(0, 0), pad=6):
    """Apply mask_f to rgba_full, crop tight bounding box, save PNG, return metadata."""
    out = rgba_full.copy()
    out_a = (out[:, :, 3].astype(np.float32) * mask_f).astype(np.uint8)
    out[:, :, 3] = out_a
    ys, xs = np.where(out_a > 4)
    if len(xs) == 0:
        raise RuntimeError(f"Empty mask for {filename}")
    h, w = out.shape[:2]
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(w, int(xs.max()) + pad + 1)
    y1 = min(h, int(ys.max()) + pad + 1)
    cropped = out[y0:y1, x0:x1]
    out_path = os.path.join(OUT_DIR, filename)
    Image.fromarray(cropped, mode="RGBA").save(out_path)
    return {
        "file": out_path,
        "x": int(origin_offset[0] + x0),
        "y": int(origin_offset[1] + y0),
        "width": int(x1 - x0),
        "height": int(y1 - y0),
    }


def extract_banner_parts():
    im = Image.open("IMG_20261205_150853_161.jpg").convert("RGB")
    arr = np.array(im)
    H, W = arr.shape[:2]  # 1027, 1532
    rgba = luminance_alpha(arr, low=15.0, high=72.0, gamma=0.82)

    meta = {"source_size": [W, H], "parts": {}}

    # 1. Neon vertical line (x: 85..205, y: 175..835)
    neon_mask = poly_mask((H, W), [(95, 175), (188, 175), (188, 835), (95, 835)], blur_sigma=2.0)
    meta["parts"]["neon_line"] = save_trimmed_rgba(rgba, neon_mask, "neon_line_ref.png")

    # Use slightly higher low-threshold for metallic text so dark background haze around letters is 100% transparent!
    rgba_text = luminance_alpha(arr, low=32.0, high=88.0, gamma=0.88)

    # 2. Text line 1: "FlowLinks -"
    # Start x at 198 so the neon line's ambient halo (x:100..195) is completely excluded!
    text1_poly = [
        (198, 305),
        (760, 305),
        (760, 405),
        (832, 405),  # include the "-" dash at x:773..826, y:418..455
        (830, 466),
        (760, 472),
        (755, 512),
        (198, 512),
    ]
    text1_mask = poly_mask((H, W), text1_poly, blur_sigma=1.5)
    meta["parts"]["text_flowlinks"] = save_trimmed_rgba(rgba_text, text1_mask, "text_flowlinks.png")

    # 3. Text line 2: "Реклама в телеграм"
    text2_poly = [
        (194, 512),
        (772, 512),
        (774, 540),
        (771, 645),
        (194, 658),
    ]
    text2_mask = poly_mask((H, W), text2_poly, blur_sigma=1.2)
    meta["parts"]["text_subtitle"] = save_trimmed_rgba(rgba_text, text2_mask, "text_subtitle.png")

    # 3b. Individual sheared glyph/word slices for kinetic per-letter & per-word motion design!
    # Italic slant: top (y=325) is ~30px right of bottom (y=505) -> dx = +0.165 * (505 - y)
    def sheared_band_mask(y_top, y_bot, x_mid_left, x_mid_right, y_mid):
        sl = 0.165
        pts = [
            (x_mid_left + sl * (y_mid - y_top), y_top),
            (x_mid_right + sl * (y_mid - y_top), y_top),
            (x_mid_right + sl * (y_mid - y_bot), y_bot),
            (x_mid_left + sl * (y_mid - y_bot), y_bot),
        ]
        return poly_mask((H, W), pts, blur_sigma=1.0)

    # Convert local x_mid from text_flowlinks (origin x = meta["parts"]["text_flowlinks"]["x"]) to full image x:
    t1_ox = meta["parts"]["text_flowlinks"]["x"]
    t1_ymid = meta["parts"]["text_flowlinks"]["y"] + meta["parts"]["text_flowlinks"]["height"] * 0.5
    fl_cuts = [0, 74, 108, 174, 272, 332, 368, 435, 502, 565, 641]
    fl_names = ["F", "l", "o", "w", "L", "i", "n", "k", "s", "dash"]
    meta["parts"]["flowlinks_glyphs"] = []
    for idx, gname in enumerate(fl_names):
        gm = text1_mask * sheared_band_mask(305, 512, t1_ox + fl_cuts[idx], t1_ox + fl_cuts[idx + 1], t1_ymid)
        ginfo = save_trimmed_rgba(rgba_text, gm, f"glyph_fl_{idx}_{gname}.png")
        ginfo["glyph"] = gname
        meta["parts"]["flowlinks_glyphs"].append(ginfo)

    t2_ox = meta["parts"]["text_subtitle"]["x"]
    t2_ymid = meta["parts"]["text_subtitle"]["y"] + meta["parts"]["text_subtitle"]["height"] * 0.5
    sub_cuts = [0, 268, 323, 597]
    sub_names = ["reklama", "v", "telegram"]
    meta["parts"]["subtitle_words"] = []
    for idx, wname in enumerate(sub_names):
        wm = text2_mask * sheared_band_mask(512, 658, t2_ox + sub_cuts[idx], t2_ox + sub_cuts[idx + 1], t2_ymid)
        winfo = save_trimmed_rgba(rgba_text, wm, f"word_sub_{idx}_{wname}.png")
        winfo["word"] = wname
        meta["parts"]["subtitle_words"].append(winfo)

    # 4. Atom Logo Parts Decomposition (x: 750..1532, y: 50..850)
    # Let's define precise masks for:
    #   - Core letter F (two metallic segments separated where front ring1 crosses, plus reconstructed bridge)
    #   - Core letter L (metallic L body)
    #   - Primary tilted orbital ring 1 (top-left -> bottom-right, tilted ~52 deg)
    #   - Secondary tilted orbital ring 2 (bottom-left -> middle-right, tilted ~-18 deg)
    #   - Upper-right secondary orbital mini-atom & rods

    # First, create an clean image where Ring 1's crossing over F and L is separated cleanly:
    # Ring 1 ellipse parameters in full-image coords (1532x1027):
    # Top-left apex ~(885, 225), bottom-right apex ~(1235, 760)
    # Center ~(1060, 493), major radius ~330 along ~54 deg, minor radius ~158
    ring1_band = ellipse_ring_mask((H, W), center=(1058, 492), axes=(332, 156), angle_deg=54.5, thickness=54, blur_sigma=2.5)
    # Exclude upper-right molecular rods and text dash from ring1
    ring1_clip = poly_mask(
        (H, W),
        [
            (795, 190),
            (1165, 190),
            (1345, 550),
            (1335, 805),
            (1020, 805),
            (805, 450),
        ],
        blur_sigma=2.0,
    )
    # Notice Ring 1 goes BEHIND top-right of F (around x:1020..1210, y:235..365) and BEHIND top of L (x:1145..1255, y:325..465)
    # And Ring 1 goes IN FRONT OF left stem of F (x:840..1020, y:390..660) and bottom of L (x:1020..1290, y:650..790).

    # Define exact polygon of Core Letter F (full silhouette):
    f_poly = [
        (850, 315),   # top-left bevel of F
        (1188, 224),  # top-right tip of F top bar
        (1196, 252),
        (1142, 355),  # bottom-right of F top bar
        (995, 392),   # inner corner upper
        (990, 412),
        (1136, 376),  # top-right of F middle bar
        (1142, 395),
        (1095, 488),  # bottom-right of F middle bar
        (968, 520),   # inner corner middle
        (932, 695),   # bottom-right of F vertical stem
        (838, 756),   # bottom-left tip of F stem
        (824, 735),
        (866, 480),
        (878, 375),
    ]
    f_silhouette = poly_mask((H, W), f_poly, blur_sigma=1.5)

    # Define exact polygon of Core Letter L (full silhouette):
    l_poly = [
        (1146, 366),  # top-left of L stem
        (1265, 326),  # top-right of L stem
        (1276, 350),
        (1214, 628),  # inner corner of L
        (1328, 594),  # top-right of L foot
        (1340, 694),  # bottom-right of L foot
        (1082, 764),  # bottom-left tip of L
        (1062, 748),
        (1112, 540),
    ]
    l_silhouette = poly_mask((H, W), l_poly, blur_sigma=1.5)

    # Front crossing strip of Ring 1 (the lower-left-to-bottom-right arc that passes OVER F and L):
    # Carefully hug the exact inner & outer silver metallic edges from atom_zoom.jpg so ZERO F/L marble bleeds onto Ring 1!
    ring1_front_arc_zone = poly_mask(
        (H, W),
        [
            (802, 240),
            (848, 222),
            (846, 290),
            (862, 368),
            (902, 456),
            (958, 540),
            (1028, 622),
            (1110, 692),
            (1192, 734),
            (1254, 736),
            (1294, 704),
            (1312, 672),
            (1328, 692),
            (1316, 745),
            (1275, 782),
            (1202, 786),
            (1112, 752),
            (1012, 675),
            (922, 572),
            (855, 466),
            (814, 365),
        ],
        blur_sigma=1.3,
    )
    ring1_front_mask = np.clip(ring1_front_arc_zone, 0.0, 1.0)

    # Back arc of Ring 1 (top-left apex curving behind F top bar + right-side behind L):
    ring1_back_zone = poly_mask(
        (H, W),
        [
            (804, 255),
            (832, 208),
            (905, 194),
            (995, 206),
            (1082, 242),
            (1218, 355),
            (1285, 475),
            (1328, 608),
            (1328, 692),
            (1292, 692),
            (1272, 578),
            (1215, 445),
            (1112, 322),
            (1002, 256),
            (915, 244),
            (852, 268),
        ],
        blur_sigma=1.4,
    )
    ring1_back_mask = np.clip(
        ring1_back_zone * (1.0 - 0.96 * ring1_front_mask) * (1.0 - 0.96 * np.maximum(f_silhouette, l_silhouette)),
        0.0,
        1.0,
    )
    # Full Ring 1 mask (front arc intact + back arc):
    ring1_full_mask = np.clip(ring1_front_mask + ring1_back_mask, 0.0, 1.0)

    # Ring 2 (horizontal-ish tilted ~-16 deg, left loop x:773..900, middle bridge x:960..1125, right loop x:1220..1465):
    ring2_left = poly_mask(
        (H, W),
        [(772, 460), (885, 435), (875, 505), (860, 635), (772, 625)],
        blur_sigma=2.0,
    ) * (1.0 - 0.85 * ring1_front_mask) * (1.0 - 0.85 * f_silhouette)

    ring2_mid = poly_mask(
        (H, W),
        [(955, 608), (1126, 512), (1108, 600), (985, 658)],
        blur_sigma=2.0,
    ) * (1.0 - 0.9 * f_silhouette) * (1.0 - 0.9 * l_silhouette) * (1.0 - 0.85 * ring1_front_mask)

    ring2_right = poly_mask(
        (H, W),
        [(1222, 372), (1465, 365), (1470, 505), (1222, 626), (1214, 565), (1260, 415)],
        blur_sigma=2.0,
    ) * (1.0 - 0.92 * l_silhouette)

    ring2_full_mask = np.clip(ring2_left + ring2_mid + ring2_right, 0.0, 1.0)
    meta["parts"]["atom_ring2_left"] = save_trimmed_rgba(rgba, np.clip(ring2_left, 0.0, 1.0), "atom_ring2_left.png")
    meta["parts"]["atom_ring2_mid"] = save_trimmed_rgba(rgba, np.clip(ring2_mid, 0.0, 1.0), "atom_ring2_mid.png")
    meta["parts"]["atom_ring2_right"] = save_trimmed_rgba(rgba, np.clip(ring2_right, 0.0, 1.0), "atom_ring2_right.png")

    # Secondary upper-right orbital structure & connecting rods (clean lum threshold + right/top edge feathering):
    sec_edge_fade = np.ones((H, W), dtype=np.float32)
    # Smoothly fade right edge (x: 1475..1532) and top edge (y: 55..95) so it never clips in 16:9!
    sec_edge_fade[:, 1475:] *= np.linspace(1.0, 0.0, W - 1475)[None, :]
    sec_edge_fade[:95, :] *= np.linspace(0.0, 1.0, 95)[:, None]

    sec_orbit_mask = (
        poly_mask(
            (H, W),
            [(1270, 55), (1532, 55), (1532, 850), (1330, 800), (1335, 590), (1465, 495), (1460, 365), (1270, 365)],
            blur_sigma=3.0,
        )
        * (1.0 - ring2_full_mask)
        * (1.0 - ring1_full_mask)
        * (1.0 - l_silhouette)
        * sec_edge_fade
    )
    rgba_sec = luminance_alpha(arr, low=32.0, high=92.0, gamma=0.88)

    # For Core Letter F and Core Letter L: reconstruct the smooth marble face where Ring 1 crosses over F/L
    # using clean directional clone/median fill from inside the letter face so F and L are 100% solid!
    rgb_clean_core = arr.copy()
    # Strip over F stem (wider band around ring1 crossing + drop shadow so F is 100% pure marble)
    ring1_wide_for_core = ellipse_ring_mask((H, W), center=(1058, 492), axes=(332, 156), angle_deg=54.5, thickness=82, blur_sigma=2.0)
    f_cross = (ring1_wide_for_core * ring1_front_arc_zone > 0.08) & (f_silhouette > 0.15)
    ys_f, xs_f = np.where(f_cross)
    for y_px, x_px in zip(ys_f, xs_f):
        # Sample clean bright marble from F's clean upper stem / crossbar interior (x:915..985, y:330..435)
        sx = 922 + ((x_px * 7) % 52)
        sy = 338 + ((y_px * 5) % 72)
        rgb_clean_core[y_px, x_px] = arr[sy, sx]

    # Strip over L bottom foot (wider band around ring1 crossing)
    l_cross = (ring1_wide_for_core * ring1_front_arc_zone > 0.08) & (l_silhouette > 0.15)
    ys_l, xs_l = np.where(l_cross)
    for y_px, x_px in zip(ys_l, xs_l):
        sx = 1142 + ((x_px * 7) % 58)
        sy = 465 + ((y_px * 5) % 95)
        rgb_clean_core[y_px, x_px] = arr[sy, sx]

    # Feather the reconstructed seams smoothly
    seam_blur = cv2.GaussianBlur(rgb_clean_core, (15, 15), 4.5)
    seam_mask = cv2.GaussianBlur((f_cross | l_cross).astype(np.float32), (17, 17), 5.0)[:, :, None]
    rgb_inpainted = (rgb_clean_core * (1.0 - 0.82 * seam_mask) + seam_blur * (0.82 * seam_mask)).astype(np.uint8)

    rgba_core = luminance_alpha(rgb_inpainted, low=15.0, high=68.0, gamma=0.80)
    # Ensure interior of F and L silhouettes stay solid bright marble/silver
    core_boost = np.clip((f_silhouette + l_silhouette) * 0.96, 0.0, 1.0)
    rgba_core[:, :, 3] = np.maximum(rgba_core[:, :, 3], (core_boost * 248).astype(np.uint8))

    meta["parts"]["atom_core_F"] = save_trimmed_rgba(rgba_core, f_silhouette, "atom_core_F.png")
    meta["parts"]["atom_core_L"] = save_trimmed_rgba(rgba_core, l_silhouette, "atom_core_L.png")
    meta["parts"]["atom_ring1_back"] = save_trimmed_rgba(rgba, ring1_back_mask, "atom_ring1_back.png")
    meta["parts"]["atom_ring1_front"] = save_trimmed_rgba(rgba, ring1_front_mask, "atom_ring1_front.png")
    meta["parts"]["atom_ring1_full"] = save_trimmed_rgba(rgba, ring1_full_mask, "atom_ring1_full.png")
    meta["parts"]["atom_ring2"] = save_trimmed_rgba(rgba, ring2_full_mask, "atom_ring2.png")
    meta["parts"]["atom_secondary_orbit"] = save_trimmed_rgba(rgba_sec, sec_orbit_mask, "atom_secondary_orbit.png")

    return meta


def extract_avatar_and_telegram_assets():
    # 1. High-resolution circular avatar from IMG_20261205_150855_085.jpg (1254x1254)
    av_im = Image.open("IMG_20261205_150855_085.jpg").convert("RGBA")
    w, h = av_im.size
    # Create supersampled circular mask crop around the circular ring emblem
    size = 512
    av_resized = av_im.resize((size, size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (size * 2, size * 2), 0)
    d = ImageDraw.Draw(mask)
    margin = 10
    d.ellipse((margin, margin, size * 2 - margin, size * 2 - margin), fill=255)
    mask = mask.resize((size, size), Image.Resampling.LANCZOS)
    av_circle = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    av_circle.paste(av_resized, (0, 0), mask)
    av_path = os.path.join(OUT_DIR, "bot_avatar_circle.png")
    av_circle.save(av_path)

    # 2. Clean version of IMG_20261205_151007_371.jpg with the blue unread badge ("2") completely removed!
    tg_im = Image.open("IMG_20261205_151007_371.jpg").convert("RGB")
    tg_arr = np.array(tg_im)
    # In IMG_20261205_151007_371.jpg (1080x459), the blue badge "2" is around x: 970..1055, y: 315..405.
    # Background row color around the badge is uniform dark (#181819 / RGB ~23,23,24).
    bg_sample = np.median(tg_arr[290:420, 880:955], axis=(0, 1)).astype(np.uint8)
    tg_clean = tg_arr.copy()
    tg_clean[295:425, 960:1065] = bg_sample
    tg_clean_path = os.path.join(OUT_DIR, "telegram_ref_cleaned_no_badge.png")
    Image.fromarray(tg_clean).save(tg_clean_path)

    # Also save just the clean single result row cropped from reference (for verification / modular reference)
    row_clean = tg_clean[268:442, :]
    row_clean_path = os.path.join(OUT_DIR, "telegram_result_row_clean.png")
    Image.fromarray(row_clean).save(row_clean_path)

    return {
        "bot_avatar_circle": av_path,
        "telegram_ref_cleaned_no_badge": tg_clean_path,
        "telegram_result_row_clean": row_clean_path,
        "telegram_colors_sampled": {
            "bg_main": [int(x) for x in np.median(tg_arr[5:15, 500:600], axis=(0, 1))],
            "search_pill": [int(x) for x in np.median(tg_arr[45:80, 600:700], axis=(0, 1))],
            "tab_active_bg": [int(x) for x in np.median(tg_arr[160:175, 60:90], axis=(0, 1))],
            "row_bg": [int(x) for x in bg_sample],
        },
    }


def build_contact_sheet(banner_meta):
    """Render an inspection sheet showing all separated parts individually + reassembled check."""
    parts = banner_meta["parts"]
    sheet = Image.new("RGBA", (1800, 1050), (14, 16, 22, 255))
    draw = ImageDraw.Draw(sheet)

    # Reassemble on left half (scaled 0.55x) to prove alignment & layer ordering
    scale = 0.55
    ox, oy = 30, 40
    draw.rectangle([ox, oy, ox + int(1532 * scale), oy + int(1027 * scale)], fill=(5, 6, 8, 255), outline=(60, 70, 90, 255))

    order = [
        "atom_secondary_orbit",
        "atom_ring1_back",
        "atom_ring2",
        "atom_core_F",
        "atom_core_L",
        "atom_ring1_front",
        "text_flowlinks",
        "text_subtitle",
        "neon_line",
    ]
    for name in order:
        p = parts[name]
        im_p = Image.open(p["file"]).convert("RGBA")
        nw = max(1, int(round(p["width"] * scale)))
        nh = max(1, int(round(p["height"] * scale)))
        im_s = im_p.resize((nw, nh), Image.Resampling.LANCZOS)
        sheet.alpha_composite(im_s, (ox + int(round(p["x"] * scale)), oy + int(round(p["y"] * scale))))

    # Show individual separated tiles on the right side on checkerboard / dark cards
    tiles = [
        ("neon_line", 920, 40, 120, 260),
        ("text_flowlinks", 1060, 40, 340, 120),
        ("text_subtitle", 1060, 180, 340, 120),
        ("atom_core_F", 920, 330, 240, 260),
        ("atom_core_L", 1180, 330, 240, 260),
        ("atom_ring1_full", 1440, 40, 320, 260),
        ("atom_ring2", 1440, 330, 320, 260),
    ]
    for name, tx, ty, tw, th in tiles:
        draw.rectangle([tx, ty, tx + tw, ty + th], fill=(22, 26, 36, 255), outline=(70, 85, 115, 255))
        im_p = Image.open(parts[name]["file"]).convert("RGBA")
        im_p.thumbnail((tw - 20, th - 36), Image.Resampling.LANCZOS)
        px = tx + (tw - im_p.width) // 2
        py = ty + 24 + (th - 28 - im_p.height) // 2
        sheet.alpha_composite(im_p, (px, py))
        draw.text((tx + 8, ty + 6), name, fill=(180, 210, 255, 255))

    # Show cleaned Telegram row at bottom
    tg_row = Image.open(os.path.join(OUT_DIR, "telegram_ref_cleaned_no_badge.png")).convert("RGBA")
    tg_row.thumbnail((840, 360), Image.Resampling.LANCZOS)
    sheet.alpha_composite(tg_row, (30, 640))
    av = Image.open(os.path.join(OUT_DIR, "bot_avatar_circle.png")).convert("RGBA")
    av.thumbnail((240, 240), Image.Resampling.LANCZOS)
    sheet.alpha_composite(av, (920, 640))

    sheet.convert("RGB").save("/tmp/extracted_assets_sheet.jpg", quality=92)


if __name__ == "__main__":
    banner_meta = extract_banner_parts()
    tg_meta = extract_avatar_and_telegram_assets()
    full_meta = {"banner": banner_meta, "telegram": tg_meta}
    meta_path = os.path.join(OUT_DIR, "manifest.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(full_meta, f, indent=2, ensure_ascii=False)
    build_contact_sheet(banner_meta)
    print("Asset extraction complete! Manifest saved to", meta_path)
