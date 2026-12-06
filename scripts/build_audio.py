#!/usr/bin/env python3
"""
Broadcast Sound Design & Voiceover Mastering Engine for FlowLinks (7.67s @ 48kHz Stereo)

Combines:
 1. Selected energetic voiceover (`voice-02`: "Встречай Флоу Линкс! Мощная реклама в Телеграм! Вбивай в поиск Флоу Линкс Бот — и запускай продвижение прямо сейчас!")
    - Trims dead air & tightens inter-phrase breath pauses so VO spans 0.16s .. 7.36s (< 7.67s)
    - Warm radio-grade EQ (subtle chest warmth @ 135Hz, crisp presence @ 3.6kHz, air @ 9kHz) + gentle compression
 2. Frame-accurate Motion SFX ("вжухи, хуки, импакты, клики"):
    - 0.06s : Electric plasma riser + crisp neon laser strike & sub-bass hook
    - 0.58s & 0.80s : Silky aerodynamic metallic whooshes for "FlowLinks -" & "Реклама в телеграм"
    - 1.24s & 1.42s : Deep marble/metallic magnetic lock impacts for Core F & Core L
    - 1.60s & 1.76s : High-techgyroscopic orbital ring spin whooshes + crystalline shimmer lock @ 2.38s
    - 3.42s : Cinematic bass-drop + hyper-whoosh portal transition into Telegram Search UI
    - 4.02s .. 5.04s : Crisp tactile mechanical/iOS-pro keystroke ticks synced to "@FlowLinks_Bot"
    - 5.10s : Satisfying Telegram-style crystalline notification chime + warm sub-thump on result card pop
    - 6.08s : Tactile cursor click + subtle rising shimmer finish
 3. Subtle dark-tech ambient pulse bed with automatic sidechain ducking under the voiceover.
"""

import os
import subprocess
import wave
import numpy as np
from scipy import signal

SR = 48000
DURATION = 7.65  # <= 7.67s strict requirement (459 frames @ 60fps)
N_SAMPLES = int(round(DURATION * SR))

OUT_WAV = "assets/audio/master_mix.wav"


def load_wav_48k_mono(path):
    tmp = "/tmp/_vo_48k.wav"
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", path,
            "-af", "atempo=1.05,highpass=f=70,equalizer=f=135:t=q:w=1.1:g=2.4,equalizer=f=3800:t=q:w=1.4:g=2.0,acompressor=threshold=-18dB:ratio=2.8:attack=8:release=90:makeup=2.5dB",
            "-ar", str(SR), "-ac", "1", tmp
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    with wave.open(tmp, "rb") as w:
        raw = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    return raw


def split_and_place_vo(vo_raw):
    """
    Find natural inter-sentence pauses in vo_raw_02 (after atempo=1.05, ~7.75s)
    so each of the 3 phrases lands right on its visual cue and finishes cleanly by ~7.35s!
    """
    win = int(0.015 * SR)
    rms = np.array([np.sqrt(np.mean(vo_raw[i:i + win] ** 2)) for i in range(0, len(vo_raw) - win, win)])

    # Trim leading/trailing silence
    act = np.where(rms > 0.012)[0]
    s_start = max(0, (act[0] - 2) * win)
    s_end = min(len(vo_raw), (act[-1] + 4) * win)

    # Locate the two main sentence pauses (~1.4s and ~3.5s in 1.05x speed)
    def find_min_rms_sample(t_low, t_high):
        i0 = int(t_low / 0.015)
        i1 = int(t_high / 0.015)
        best = i0 + int(np.argmin(rms[i0:i1]))
        return best * win

    cut1 = find_min_rms_sample(1.25, 1.90)  # Between "Встречай Флоу Линкс!" and "Мощная реклама в Телеграм!"
    cut2 = find_min_rms_sample(3.20, 3.95)  # Between "Мощная реклама в Телеграм!" and "Вбивай в поиск Флоу Линкс Бот..."

    fade_n = int(0.018 * SR)

    def clean_chunk(a, b):
        seg = vo_raw[a:b].copy()
        # Trim outer silence of chunk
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

    seg1 = clean_chunk(s_start, cut1)  # "Встречай Флоу Линкс!" (~1.25s)
    seg2 = clean_chunk(cut1, cut2)     # "Мощная реклама в Телеграм!" (~1.65s)
    seg3 = clean_chunk(cut2, s_end)    # "Вбивай в поиск Флоу Линкс Бот — и запускай продвижение прямо сейчас!" (~3.55s)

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

    print(f"VO Segments placed: seg1={t1[0]:.2f}..{t1[1]:.2f}s | seg2={t2[0]:.2f}..{t2[1]:.2f}s | seg3={t3[0]:.2f}..{t3[1]:.2f}s")
    return vo_track


def add_stereo(mix, sig_l, sig_r, start_sec, gain=1.0):
    idx = int(round(start_sec * SR))
    if idx >= N_SAMPLES:
        return
    if idx < 0:
        sig_l = sig_l[-idx:]
        sig_r = sig_r[-idx:]
        idx = 0
    n = min(len(sig_l), N_SAMPLES - idx)
    if n <= 0:
        return
    mix[idx:idx + n, 0] += sig_l[:n] * gain
    mix[idx:idx + n, 1] += sig_r[:n] * gain


def synth_whoosh(dur, f_start, f_end, pan_start=-0.4, pan_end=0.4, sharpness=2.2, seed=1):
    """ Filtered aerodynamic noise sweep + subtle tonal air body (authentic cinema motion whoosh). """
    rng = np.random.default_rng(seed)
    n = int(round(dur * SR))
    t = np.linspace(0, 1, n, endpoint=False)
    noise = rng.standard_normal(n).astype(np.float32)

    # Time-varying bandpass via 24 overlapping slices
    out = np.zeros(n, dtype=np.float32)
    slices = 28
    hop = n // slices
    for i in range(slices):
        a = max(0, i * hop - hop // 2)
        b = min(n, (i + 1) * hop + hop // 2)
        u = (i + 0.5) / slices
        fc = f_start * ((f_end / f_start) ** (u ** 1.15))
        bw = max(140.0, fc * 0.75)
        low = max(35.0, fc - bw * 0.5) / (SR * 0.5)
        high = min(0.92, (fc + bw * 0.5) / (SR * 0.5))
        if high <= low + 0.01:
            continue
        sos = signal.butter(2, [low, high], btype="bandpass", output="sos")
        seg = signal.sosfilt(sos, noise[a:b])
        win = np.hanning(b - a)
        out[a:b] += seg * win

    # Smooth bell envelope peaking at 42%
    env = (np.sin(np.pi * (t ** 0.78)) ** sharpness).astype(np.float32)
    # Subtle low-mid body sine sweep
    phase = 2 * np.pi * np.cumsum(np.linspace(f_start * 0.22, f_end * 0.18, n)) / SR
    body = np.sin(phase) * (env ** 1.4) * 0.22
    mono = (out * 0.45 * env + body).astype(np.float32)
    peak = np.max(np.abs(mono)) + 1e-6
    mono /= peak

    pan = np.linspace(pan_start, pan_end, n)
    gain_l = np.cos((pan + 1) * np.pi * 0.25)
    gain_r = np.sin((pan + 1) * np.pi * 0.25)
    return mono * gain_l, mono * gain_r


def synth_sub_impact(dur=0.55, f0=115.0, f1=34.0, punch=1.0):
    """ Deep cinematic sub-bass hook / impact with crisp transient snap. """
    n = int(round(dur * SR))
    t = np.linspace(0, dur, n, endpoint=False)
    freq = f1 + (f0 - f1) * np.exp(-t * 18.0)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    sub = np.sin(phase) * np.exp(-t * 5.8)
    harm = np.sin(phase * 2.0) * np.exp(-t * 14.0) * 0.35
    # Crisp transient click at 0..8ms
    rng = np.random.default_rng(42)
    snap = rng.standard_normal(n) * np.exp(-t * 180.0) * 0.35 * punch
    sos = signal.butter(2, 2600 / (SR * 0.5), btype="lowpass", output="sos")
    snap = signal.sosfilt(sos, snap)
    sig = np.tanh((sub + harm + snap) * 1.45).astype(np.float32)
    sig /= np.max(np.abs(sig)) + 1e-6
    return sig, sig


def synth_neon_ignite(dur=0.48):
    """ Crisp electric saber/neon ignition hook (spark + plasma hum + upward shimmer). """
    n = int(round(dur * SR))
    t = np.linspace(0, dur, n, endpoint=False)
    f_sweep = 220 + 1850 * np.exp(-t * 16.0)
    ph = 2 * np.pi * np.cumsum(f_sweep) / SR
    spark = (np.sin(ph) + 0.5 * np.sin(ph * 2.71)) * np.exp(-t * 11.0)
    hum = (np.sin(2 * np.pi * 110 * t) + 0.35 * np.sin(2 * np.pi * 220 * t)) * np.exp(-t * 5.5) * 0.45
    sig = (spark * 0.65 + hum).astype(np.float32)
    sig /= np.max(np.abs(sig)) + 1e-6
    # Slight stereo widening
    delay = int(0.006 * SR)
    sig_r = np.pad(sig, (delay, 0))[:n] * 0.92
    return sig, sig_r


def synth_metallic_lock(dur=0.42, base_hz=520.0, pan=0.2):
    """ Clean futuristic metallic/marble lock resonant hit for Atom Core & Ring assembly. """
    n = int(round(dur * SR))
    t = np.linspace(0, dur, n, endpoint=False)
    ratios = [1.0, 1.504, 2.25, 3.01]
    decays = [11.0, 15.0, 22.0, 30.0]
    amps = [0.6, 0.38, 0.22, 0.14]
    sig = np.zeros(n, dtype=np.float32)
    for r, d, a in zip(ratios, decays, amps):
        sig += a * np.sin(2 * np.pi * base_hz * r * t) * np.exp(-t * d)
    # Low thud body
    thud_ph = 2 * np.pi * np.cumsum(48 + 95 * np.exp(-t * 28.0)) / SR
    sig += 0.65 * np.sin(thud_ph) * np.exp(-t * 14.0)
    sig /= np.max(np.abs(sig)) + 1e-6
    gl = np.cos((pan + 1) * np.pi * 0.25)
    gr = np.sin((pan + 1) * np.pi * 0.25)
    return sig * gl, sig * gr


def synth_keystroke(pitch_mult=1.0, pan=0.0, seed=10):
    """ Soft, ultra-clean modern Apple/Telegram tactile key tick (no harsh noise). """
    rng = np.random.default_rng(seed)
    dur = 0.042
    n = int(round(dur * SR))
    t = np.linspace(0, dur, n, endpoint=False)
    body = np.sin(2 * np.pi * (980 * pitch_mult) * t * np.exp(-t * 45.0)) * np.exp(-t * 115.0)
    click = rng.standard_normal(n) * np.exp(-t * 340.0) * 0.45
    sos = signal.butter(2, [900 / (SR * 0.5), 5200 / (SR * 0.5)], btype="bandpass", output="sos")
    click = signal.sosfilt(sos, click)
    sig = (body * 0.75 + click).astype(np.float32)
    sig /= np.max(np.abs(sig)) + 1e-6
    gl = np.cos((pan + 1) * np.pi * 0.25)
    gr = np.sin((pan + 1) * np.pi * 0.25)
    return sig * gl, sig * gr


def synth_result_chime(dur=0.85):
    """ Warm crystalline major-9th UI reveal chime when @FlowLinks_Bot card pops up. """
    n = int(round(dur * SR))
    t = np.linspace(0, dur, n, endpoint=False)
    notes = [
        (587.33, 0.00, 5.2, 0.48),  # D5
        (880.00, 0.035, 4.8, 0.44), # A5
        (1108.73, 0.070, 4.4, 0.38),# C#6
        (1318.51, 0.105, 4.0, 0.34),# E6
    ]
    sig_l = np.zeros(n, dtype=np.float32)
    sig_r = np.zeros(n, dtype=np.float32)
    for idx, (freq, onset, dec, amp) in enumerate(notes):
        dt = np.maximum(0.0, t - onset)
        gate = (t >= onset).astype(np.float32)
        attack = np.clip(dt / 0.006, 0.0, 1.0)
        tone = (np.sin(2 * np.pi * freq * dt) + 0.22 * np.sin(2 * np.pi * freq * 2.0 * dt)) * np.exp(-dt * dec) * attack * gate * amp
        pan = -0.25 + idx * 0.17
        sig_l += tone * np.cos((pan + 1) * np.pi * 0.25)
        sig_r += tone * np.sin((pan + 1) * np.pi * 0.25)
    peak = max(np.max(np.abs(sig_l)), np.max(np.abs(sig_r))) + 1e-6
    return sig_l / peak, sig_r / peak


def synth_music_bed():
    """ Subtle dark-tech cinematic pulse bed (110 Hz D2 / A2 warm synth pad + soft 120BPM pulse). """
    t = np.linspace(0, DURATION, N_SAMPLES, endpoint=False)
    # Warm root drone D2 (73.42 Hz) + fifth A2 (110.0 Hz) + octave D3 (146.83 Hz)
    pad_l = (
        0.48 * np.sin(2 * np.pi * 73.42 * t)
        + 0.30 * np.sin(2 * np.pi * 110.00 * t + 0.3)
        + 0.18 * np.sin(2 * np.pi * 146.83 * t + 0.15 * np.sin(2 * np.pi * 0.5 * t))
        + 0.10 * np.sin(2 * np.pi * 220.00 * t + 0.7)
    )
    pad_r = (
        0.48 * np.sin(2 * np.pi * 73.42 * t)
        + 0.30 * np.sin(2 * np.pi * 110.00 * t - 0.3)
        + 0.18 * np.sin(2 * np.pi * 146.83 * t - 0.15 * np.sin(2 * np.pi * 0.5 * t))
        + 0.10 * np.sin(2 * np.pi * 220.00 * t - 0.7)
    )
    # Subtle rhythmic 8th-note pulse (4 Hz = 120 BPM)
    pulse = 0.72 + 0.28 * (0.5 + 0.5 * np.sin(2 * np.pi * 4.0 * t - np.pi * 0.5)) ** 2.0
    # Smooth fade-in and clean ending resolve
    env = np.ones(N_SAMPLES, dtype=np.float32)
    f_in = int(0.35 * SR)
    f_out = int(0.65 * SR)
    env[:f_in] = np.linspace(0, 1, f_in)
    env[-f_out:] = np.linspace(1, 0, f_out) ** 1.4

    bed = np.stack([pad_l * pulse * env, pad_r * pulse * env], axis=1).astype(np.float32)
    bed /= np.max(np.abs(bed)) + 1e-6
    return bed


def build_master_audio():
    os.makedirs("assets/audio", exist_ok=True)
    vo_raw = load_wav_48k_mono("assets/audio/vo_raw_02.wav")
    vo_track = split_and_place_vo(vo_raw)

    sfx = np.zeros((N_SAMPLES, 2), dtype=np.float32)

    # 1. Hook @ 0.05s: Neon vertical line laser strike + deep sub-bass hook
    ig_l, ig_r = synth_neon_ignite(0.46)
    add_stereo(sfx, ig_l, ig_r, 0.06, gain=0.42)
    sub_l, sub_r = synth_sub_impact(0.55, f0=125, f1=36, punch=1.1)
    add_stereo(sfx, sub_l, sub_r, 0.08, gain=0.52)
    w0_l, w0_r = synth_whoosh(0.45, 220, 2600, pan_start=-0.55, pan_end=-0.25, seed=11)
    add_stereo(sfx, w0_l, w0_r, 0.04, gain=0.36)

    # 2. Text slide whooshes out of neon line ("FlowLinks -" @ 0.56s, "Реклама в телеграм" @ 0.78s)
    w1_l, w1_r = synth_whoosh(0.46, 320, 1950, pan_start=-0.45, pan_end=0.05, seed=21)
    add_stereo(sfx, w1_l, w1_r, 0.54, gain=0.38)
    w2_l, w2_r = synth_whoosh(0.42, 280, 1650, pan_start=-0.40, pan_end=0.10, seed=22)
    add_stereo(sfx, w2_l, w2_r, 0.78, gain=0.30)

    # 3. Atom Logo 3D assembly by parts (Core F @ 1.24s, Core L @ 1.44s, Rings @ 1.62s..2.38s)
    f_l, f_r = synth_metallic_lock(0.42, base_hz=440.0, pan=0.18)
    add_stereo(sfx, f_l, f_r, 1.26, gain=0.36)
    l_l, l_r = synth_metallic_lock(0.42, base_hz=554.37, pan=0.34)
    add_stereo(sfx, l_l, l_r, 1.46, gain=0.36)

    wr1_l, wr1_r = synth_whoosh(0.58, 1800, 420, pan_start=0.65, pan_end=0.15, seed=31)
    add_stereo(sfx, wr1_l, wr1_r, 1.56, gain=0.35)
    wr2_l, wr2_r = synth_whoosh(0.55, 520, 2400, pan_start=-0.10, pan_end=0.50, seed=32)
    add_stereo(sfx, wr2_l, wr2_r, 1.82, gain=0.34)

    # Atom full lock impact + shimmer @ 2.38s
    lk_l, lk_r = synth_metallic_lock(0.55, base_hz=659.25, pan=0.25)
    add_stereo(sfx, lk_l, lk_r, 2.36, gain=0.38)
    sub2_l, sub2_r = synth_sub_impact(0.48, f0=105, f1=35, punch=0.8)
    add_stereo(sfx, sub2_l, sub2_r, 2.36, gain=0.40)

    # 4. Cinematic Warp Transition from Banner -> Telegram Search UI @ 3.35s .. 3.95s
    wt_l, wt_r = synth_whoosh(0.68, 190, 3200, pan_start=-0.65, pan_end=0.65, sharpness=1.9, seed=41)
    add_stereo(sfx, wt_l, wt_r, 3.32, gain=0.52)
    sub3_l, sub3_r = synth_sub_impact(0.58, f0=130, f1=33, punch=1.0)
    add_stereo(sfx, sub3_l, sub3_r, 3.55, gain=0.48)

    # 5. Tactile Typing Keystrokes synced frame-accurately to "@FlowLinks_Bot" (4.12s .. 5.06s)
    keystroke_times = [
        4.12, 4.19, 4.26, 4.32, 4.39, 4.47, 4.53,
        4.59, 4.66, 4.73, 4.82, 4.90, 4.97, 5.04
    ]
    for i, kt in enumerate(keystroke_times):
        pitch = 0.94 + ((i * 7) % 5) * 0.032
        pan = -0.18 + (i / len(keystroke_times)) * 0.32
        kl, kr = synth_keystroke(pitch_mult=pitch, pan=pan, seed=100 + i)
        add_stereo(sfx, kl, kr, kt, gain=0.24)

    # 6. Single Search Result Reveal @ 5.12s (warm sub pop + crystalline chime)
    ch_l, ch_r = synth_result_chime(0.88)
    add_stereo(sfx, ch_l, ch_r, 5.12, gain=0.38)
    pop_l, pop_r = synth_sub_impact(0.36, f0=140, f1=44, punch=0.6)
    add_stereo(sfx, pop_l, pop_r, 5.12, gain=0.32)

    # 7. Cursor Selection Click on @FlowLinks_Bot result card @ 6.18s + subtle resolve shimmer
    ck1_l, ck1_r = synth_keystroke(pitch_mult=0.82, pan=-0.05, seed=201)
    ck2_l, ck2_r = synth_keystroke(pitch_mult=1.18, pan=-0.05, seed=202)
    add_stereo(sfx, ck1_l, ck1_r, 6.18, gain=0.36)
    add_stereo(sfx, ck2_l, ck2_r, 6.23, gain=0.28)
    fin_l, fin_r = synth_metallic_lock(0.65, base_hz=880.0, pan=0.0)
    add_stereo(sfx, fin_l, fin_r, 6.24, gain=0.24)

    # 8. Music bed with smooth sidechain ducking under VO
    bed = synth_music_bed()
    vo_env = np.abs(vo_track[:, 0])
    # Smooth envelope with 45ms window
    kernel = np.ones(int(0.045 * SR), dtype=np.float32) / int(0.045 * SR)
    vo_smooth = np.convolve(vo_env, kernel, mode="same")
    duck = 1.0 - 0.58 * np.clip(vo_smooth / 0.08, 0.0, 1.0)

    # Duck SFX slightly by 22% during active syllables so voice stays 100% intelligible & upfront
    sfx_duck = 1.0 - 0.24 * np.clip(vo_smooth / 0.09, 0.0, 1.0)

    master = (
        vo_track * 0.92
        + sfx * (0.46 * sfx_duck[:, None])
        + bed * (0.14 * duck[:, None])
    )

    # Broadcast soft limiter (prevent clipping, target peak -1.0 dBFS)
    master = np.tanh(master * 1.12) / np.tanh(1.12)
    peak = np.max(np.abs(master)) + 1e-6
    master = master * (0.89 / peak)

    # Fade out very last 80ms cleanly
    tail = int(0.08 * SR)
    master[-tail:] *= np.linspace(1, 0, tail)[:, None]

    pcm = np.clip(master * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(OUT_WAV, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())

    print(f"Master audio written: {OUT_WAV} ({DURATION:.2f}s, 48kHz stereo)")


if __name__ == "__main__":
    build_master_audio()
