#!/usr/bin/env python3
"""
Studio-Grade Motion SFX & Voiceover Mastering Engine (powered by Earshot Foley/Resynthesis + Scipy Mastering)
Total duration: 7.65s @ 48kHz Stereo (strictly <= 7.67s)

Replaces raw sine/noise bleeps with physical/learned studio sound effects from `earshot`:
  - 0.04s : `swoosh/in` + `pro_sub_drop/quick` + `shine/air` (crisp horizontal-to-vertical energy split ignition)
  - 0.48s..0.95s : Cascading silky air swishes (`whoosh_fast/sleeve`, `swipe/velvet`, `swish/soft`) as kinetic letters "F-l-o-w-L-i-n-k-s -" ripple out of the beam
  - 1.24s & 1.44s : Real physical latch/impact hits (`lock/latch` + `cut_hit/sub`) as marble Core F & Core L snap into place
  - 1.56s..2.38s : Aerodynamic deep whooshes (`whoosh_big/thump_airy`, `whoosh/pipe`) + `pro_impact/air` + `logo_sting/whoosh_glass` when the full Atom locks
  - 3.24s..3.95s : Authentic reverse-suck into heavy warp transition (`impact/suck` + `whoosh_big/swell`) into Telegram Search UI
  - 4.12s..5.04s : Authentic recorded mechanical/laptop keystrokes (`typing_key/thock`, `typing_key/crisp`, `typing_key/light`) with natural human variation
  - 5.10s : Warm modern product UI reveal (`notify/lift` + `pro_pop_in/round`) on single bot result card pop
  - 6.18s : Authentic close dry mouse click (`click/cursor` + `open/lift`) + warm analog `pad/warm` & `pad/glass` harmonic bed ducked smoothly under VO.
"""

import os
import subprocess
import wave
import numpy as np
import soundfile as sf
from scipy import signal
from earshot import api as earshot_api

SR = 48000
DURATION = 7.65
N_SAMPLES = int(round(DURATION * SR))
OUT_WAV = "assets/audio/master_mix.wav"
SFX_CACHE = "/tmp/earshot_sfx_cache"


def render_earshot_sfx(sound_id, fname, seed=1, **kwargs):
    os.makedirs(SFX_CACHE, exist_ok=True)
    out_file = os.path.join(SFX_CACHE, f"{fname}.wav")
    earshot_api.make(want=sound_id, sound=sound_id, out=out_file, sr=SR, seed=seed, **kwargs)
    data, sr = sf.read(out_file, dtype="float32", always_2d=True)
    if sr != SR:
        # Resample cleanly to 48kHz
        n_target = int(round(len(data) * SR / sr))
        data = signal.resample(data, n_target, axis=0).astype(np.float32)
    if data.shape[1] == 1:
        data = np.repeat(data, 2, axis=1)
    else:
        data = data[:, :2]
    # Normalize peak to 1.0 for predictable mixing gains
    peak = np.max(np.abs(data)) + 1e-6
    return (data / peak).astype(np.float32)


def load_wav_48k_mono(path):
    tmp = "/tmp/_vo_48k.wav"
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", path,
            "-af", "atempo=1.05,highpass=f=70,equalizer=f=135:t=q:w=1.1:g=2.4,equalizer=f=3800:t=q:w=1.4:g=2.0,acompressor=threshold=-18dB:ratio=2.8:attack=8:release=90:makeup=2.5dB",
            "-ar", str(SR), "-ac", "1", tmp,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    with wave.open(tmp, "rb") as w:
        raw = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    return raw


def split_and_place_vo(vo_raw):
    win = int(0.015 * SR)
    rms = np.array([np.sqrt(np.mean(vo_raw[i:i + win] ** 2)) for i in range(0, len(vo_raw) - win, win)])
    act = np.where(rms > 0.012)[0]
    s_start = max(0, (act[0] - 2) * win)
    s_end = min(len(vo_raw), (act[-1] + 4) * win)

    def find_min_rms_sample(t_low, t_high):
        i0 = int(t_low / 0.015)
        i1 = int(t_high / 0.015)
        best = i0 + int(np.argmin(rms[i0:i1]))
        return best * win

    cut1 = find_min_rms_sample(1.25, 1.90)
    cut2 = find_min_rms_sample(3.20, 3.95)
    fade_n = int(0.018 * SR)

    def clean_chunk(a, b):
        seg = vo_raw[a:b].copy()
        c_rms = np.array([np.sqrt(np.mean(seg[i:i + win] ** 2)) for i in range(0, len(seg) - win, win)])
        ca = np.where(c_rms > 0.010)[0]
        if len(ca) > 0:
            p0 = max(0, (ca[0] - 2) * win)
            p1 = min(len(seg), (ca[-1] + 3) * win)
            seg = seg[p0:p1]
        if len(seg) > 2 * fade_n:
            seg[:fade_n] *= np.linspace(0, 1, fade_n)
            seg[-fade_n:] *= np.linspace(1, 0, fade_n)
        return seg

    seg1 = clean_chunk(s_start, cut1)
    seg2 = clean_chunk(cut1, cut2)
    seg3 = clean_chunk(cut2, s_end)

    vo_track = np.zeros((N_SAMPLES, 2), dtype=np.float32)

    def place_mono_centered(seg, start_sec, gain=1.0):
        idx = int(round(start_sec * SR))
        end_idx = min(N_SAMPLES, idx + len(seg))
        n = end_idx - idx
        if n > 0:
            vo_track[idx:end_idx, 0] += seg[:n] * gain
            vo_track[idx:end_idx, 1] += seg[:n] * gain
        return start_sec, start_sec + n / SR

    t1 = place_mono_centered(seg1, 0.20, gain=1.02)
    t2 = place_mono_centered(seg2, max(t1[1] + 0.14, 1.62), gain=1.02)
    t3 = place_mono_centered(seg3, max(t2[1] + 0.22, 3.68), gain=1.04)
    print(f"VO placed: {t1[0]:.2f}..{t1[1]:.2f}s | {t2[0]:.2f}..{t2[1]:.2f}s | {t3[0]:.2f}..{t3[1]:.2f}s")
    return vo_track


def place_stereo(mix, clip, start_sec, gain=1.0, pan=0.0, max_dur=None, fade_out=0.04):
    s = clip.copy()
    if max_dur is not None:
        max_n = int(round(max_dur * SR))
        if len(s) > max_n:
            s = s[:max_n].copy()
    fo = min(len(s) // 2, int(round(fade_out * SR)))
    if fo > 8:
        s[-fo:] *= np.linspace(1.0, 0.0, fo)[:, None]
    fi = min(len(s) // 4, int(round(0.004 * SR)))
    if fi > 2:
        s[:fi] *= np.linspace(0.0, 1.0, fi)[:, None]

    # Apply stereo pan balance (-1 left .. +1 right)
    gl = np.cos((pan + 1.0) * np.pi * 0.25) * 1.414
    gr = np.sin((pan + 1.0) * np.pi * 0.25) * 1.414
    s[:, 0] *= gl * gain
    s[:, 1] *= gr * gain

    idx = int(round(start_sec * SR))
    if idx < 0:
        s = s[-idx:]
        idx = 0
    if idx >= N_SAMPLES or len(s) == 0:
        return
    n = min(len(s), N_SAMPLES - idx)
    mix[idx:idx + n] += s[:n]


def add_stereo_reverb(sfx_bus, wet=0.16):
    """ Lush studio stereo FDN-like multi-tap hall ambience so foley & UI sounds sit in one cohesive 3D space. """
    taps_ms_l = [19, 37, 61, 97, 149, 211]
    taps_ms_r = [23, 43, 67, 103, 157, 223]
    gains = [0.42, 0.31, 0.23, 0.16, 0.11, 0.07]
    rev = np.zeros_like(sfx_bus)
    # Warm lowpass at 5.5kHz on reverb tail so highs never sizzle
    sos = signal.butter(2, [140 / (SR * 0.5), 5500 / (SR * 0.5)], btype="bandpass", output="sos")
    src_l = signal.sosfilt(sos, sfx_bus[:, 0])
    src_r = signal.sosfilt(sos, sfx_bus[:, 1])
    for dm_l, dm_r, g in zip(taps_ms_l, taps_ms_r, gains):
        dl = int(dm_l * 0.001 * SR)
        dr = int(dm_r * 0.001 * SR)
        rev[dl:, 0] += src_r[:-dl] * g
        rev[dr:, 1] += src_l[:-dr] * g
    return sfx_bus + rev * wet


def build_master_audio():
    os.makedirs("assets/audio", exist_ok=True)
    vo_raw = load_wav_48k_mono("assets/audio/vo_raw_02.wav")
    vo_track = split_and_place_vo(vo_raw)

    print("Synthesizing organic foley & studio SFX via Earshot...")
    sfx = np.zeros((N_SAMPLES, 2), dtype=np.float32)

    # 1. Opening Neon Laser Portal Split (0.04s -> 0.52s)
    # Airy arrival swoosh + tight sub drop + crystalline air shimmer
    s_in = render_earshot_sfx("swoosh/in", "open_swoosh_in", seed=11)
    s_sub0 = render_earshot_sfx("pro_sub_drop/quick", "open_sub", seed=12)
    s_shine = render_earshot_sfx("shine/air", "open_shine", seed=13)
    s_pop0 = render_earshot_sfx("pro_pop_in/airy", "open_pop", seed=14)
    place_stereo(sfx, s_in, 0.02, gain=0.46, pan=-0.38, max_dur=0.52)
    place_stereo(sfx, s_sub0, 0.14, gain=0.52, pan=-0.15, max_dur=0.75, fade_out=0.18)
    place_stereo(sfx, s_shine, 0.16, gain=0.28, pan=-0.30, max_dur=0.55)
    place_stereo(sfx, s_pop0, 0.15, gain=0.38, pan=-0.35, max_dur=0.35)

    # 2. Kinetic Per-Letter Typography Cascade (ALL 26 letters across "FlowLinks -" @ 0.40s..0.78s & "Реклама в телеграм" @ 0.68s..1.08s)
    # Silky velvet/sleeve swishes + crisp micro-air ticks synced to individual 3D chrome letter unfolds!
    s_velvet = render_earshot_sfx("swipe/velvet", "txt_velvet", seed=21)
    s_sleeve = render_earshot_sfx("whoosh_fast/sleeve", "txt_sleeve", seed=22)
    s_glide = render_earshot_sfx("swipe/glide", "txt_glide", seed=23)
    place_stereo(sfx, s_velvet, 0.40, gain=0.45, pan=-0.34)
    place_stereo(sfx, s_sleeve, 0.60, gain=0.38, pan=-0.16)
    place_stereo(sfx, s_glide, 0.76, gain=0.42, pan=-0.08)

    for g_idx in range(8):
        s_ht = render_earshot_sfx("pro_hover_tick/air", f"glyph_tick_{g_idx}", seed=30 + g_idx)
        place_stereo(sfx, s_ht, 0.42 + g_idx * 0.068, gain=0.15, pan=-0.36 + g_idx * 0.06)

    # 3. 3D Atom Quantum Singularity (1.14s) + Core F/L Magnetic Locks (1.18s & 1.38s) + Gyroscopic Rings (1.48s..2.38s)
    s_sing = render_earshot_sfx("shine/air", "core_singularity", seed=40)
    s_latch1 = render_earshot_sfx("lock/latch", "core_f_latch", seed=41)
    s_thud1 = render_earshot_sfx("cut_hit/sub", "core_f_sub", seed=42)
    s_latch2 = render_earshot_sfx("lock/latch", "core_l_latch", seed=43, bright=0.35)
    s_thud2 = render_earshot_sfx("pro_pop_in/deep", "core_l_pop", seed=44)
    place_stereo(sfx, s_sing, 1.12, gain=0.30, pan=0.22, max_dur=0.48)
    place_stereo(sfx, s_latch1, 1.18, gain=0.35, pan=0.18)
    place_stereo(sfx, s_thud1, 1.18, gain=0.44, pan=0.12)
    place_stereo(sfx, s_latch2, 1.38, gain=0.35, pan=0.32)
    place_stereo(sfx, s_thud2, 1.38, gain=0.44, pan=0.28)

    # Gyroscopic orbital rings sweeping around the core (1.48s, 1.84s) + glassy lock sting & dual comets (2.34s)
    s_ring_w1 = render_earshot_sfx("whoosh_big/thump_airy", "ring_w1", seed=51)
    s_ring_w2 = render_earshot_sfx("whoosh_fast/crisp", "ring_w2", seed=52)
    s_atom_lock = render_earshot_sfx("logo_sting/whoosh_glass", "atom_lock_glass", seed=53)
    s_atom_imp = render_earshot_sfx("pro_impact/air", "atom_lock_imp", seed=54)
    place_stereo(sfx, s_ring_w1, 1.48, gain=0.44, pan=0.35, max_dur=0.72)
    place_stereo(sfx, s_ring_w2, 1.84, gain=0.38, pan=0.15, max_dur=0.52)
    place_stereo(sfx, s_atom_lock, 2.12, gain=0.38, pan=0.22, max_dur=1.05, fade_out=0.20)
    place_stereo(sfx, s_atom_imp, 2.34, gain=0.46, pan=0.20, max_dur=0.75)

    # 4. Reverse-Suck into Heavy Warp Transition -> Telegram Search UI (3.12s .. 3.98s)
    # `impact/suck` sucks air inward for ~0.45s then lands on a deep punchy hit right at the transition peak!
    s_suck = render_earshot_sfx("impact/suck", "warp_suck", seed=61)
    s_swell = render_earshot_sfx("whoosh_big/swell", "warp_swell", seed=62)
    place_stereo(sfx, s_suck, 3.12, gain=0.52, pan=0.0, max_dur=1.10, fade_out=0.20)
    place_stereo(sfx, s_swell, 3.24, gain=0.46, pan=0.0, max_dur=0.95, fade_out=0.18)

    # 5. Authentic Tactile Creamy Keystrokes (`typing_key/thock` & `typing_key/crisp`) for "@FlowLinks_Bot"
    keystroke_times = [
        4.12, 4.19, 4.26, 4.32, 4.39, 4.47, 4.53,
        4.59, 4.66, 4.73, 4.82, 4.90, 4.97, 5.04,
    ]
    key_variants = ["typing_key/thock", "typing_key/crisp", "typing_key/laptop", "typing_key/light"]
    for i, kt in enumerate(keystroke_times):
        kv = key_variants[i % len(key_variants)]
        k_clip = render_earshot_sfx(kv, f"key_{i}", seed=100 + i)
        pan = -0.18 + (i / len(keystroke_times)) * 0.34
        place_stereo(sfx, k_clip, kt, gain=0.30, pan=pan, max_dur=0.16, fade_out=0.03)

    # 6. Single Bot Result Card Pop & Crystalline Lift @ 5.10s
    s_card_pop = render_earshot_sfx("pro_pop_in/round", "card_pop", seed=71)
    s_notify = render_earshot_sfx("notify/lift", "card_notify", seed=72)
    place_stereo(sfx, s_card_pop, 5.09, gain=0.45, pan=-0.05)
    place_stereo(sfx, s_notify, 5.11, gain=0.34, pan=0.05)

    # 7. Authentic Close Mouse Click + Warm Confirmation Bloom @ 6.18s
    s_click = render_earshot_sfx("click/cursor", "cursor_click", seed=81)
    s_done = render_earshot_sfx("success/fifth", "cursor_confirm", seed=82)
    place_stereo(sfx, s_click, 6.18, gain=0.46, pan=-0.04)
    place_stereo(sfx, s_done, 6.21, gain=0.28, pan=0.0, max_dur=0.95, fade_out=0.22)

    # Apply cohesive studio room reverb to SFX bus
    sfx = add_stereo_reverb(sfx, wet=0.18)

    # 8. Lush Analog Pad + Glass Shimmer Ambient Bed from Earshot (`pad/warm` + `pad/glass`)
    bed = np.zeros((N_SAMPLES, 2), dtype=np.float32)
    p_warm1 = render_earshot_sfx("pad/warm", "pad_w1", seed=91, dur=4.5, pitch="D2")
    p_warm2 = render_earshot_sfx("pad/warm", "pad_w2", seed=92, dur=4.5, pitch="A2")
    p_glass = render_earshot_sfx("pad/glass", "pad_g1", seed=93, dur=4.2, pitch="D4")
    place_stereo(bed, p_warm1, 0.0, gain=0.65, pan=-0.12, fade_out=0.8)
    place_stereo(bed, p_warm2, 3.45, gain=0.68, pan=0.12, fade_out=0.85)
    place_stereo(bed, p_glass, 3.55, gain=0.42, pan=0.0, fade_out=0.9)

    # Normalize bed and apply smooth fade-in / fade-out
    bed /= np.max(np.abs(bed)) + 1e-6
    f_in = int(0.28 * SR)
    f_out = int(0.60 * SR)
    bed[:f_in] *= np.linspace(0, 1, f_in)[:, None]
    bed[-f_out:] *= (np.linspace(1, 0, f_out) ** 1.3)[:, None]

    # Automatic broadcast sidechain ducking under VO
    vo_env = np.abs(vo_track[:, 0])
    kernel = np.ones(int(0.050 * SR), dtype=np.float32) / int(0.050 * SR)
    vo_smooth = np.convolve(vo_env, kernel, mode="same")
    bed_duck = 1.0 - 0.55 * np.clip(vo_smooth / 0.08, 0.0, 1.0)
    sfx_duck = 1.0 - 0.22 * np.clip(vo_smooth / 0.09, 0.0, 1.0)

    master = (
        vo_track * 0.92
        + sfx * (0.56 * sfx_duck[:, None])
        + bed * (0.16 * bed_duck[:, None])
    )

    # Transparent studio soft-knee mastering limiter (-1.0 dBFS ceiling)
    master = np.tanh(master * 1.15) / np.tanh(1.15)
    peak = np.max(np.abs(master)) + 1e-6
    master = master * (0.89 / peak)

    tail = int(0.08 * SR)
    master[-tail:] *= np.linspace(1, 0, tail)[:, None]

    pcm = np.clip(master * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(OUT_WAV, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())

    print(f"Studio master audio written: {OUT_WAV} ({DURATION:.2f}s, 48kHz stereo)")


if __name__ == "__main__":
    build_master_audio()
