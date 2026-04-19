#!/usr/bin/env python3
"""Generate procedurally varied beat tracks for daily montages.
v3: Added style rotation — different keys, BPMs, and progressions
each day for natural variety."""

import numpy as np
import soundfile as sf
import sys
import os
import hashlib
from datetime import datetime

try:
    from scipy.signal import butter, sosfilt
    HAS_SCIPY = True
except ImportError:
    HAS_SCIPY = False

SAMPLE_RATE = 44100

# ─── Musical styles for daily rotation ───
# All progressions are diatonic (staying within one key) with proper 7th extensions.
# This ensures warm, comfortable lo-fi sound with no out-of-key tension.
# Lo-fi principles: maj7 and m7 chords, ii-V-I jazz movement, smooth voice leading.
STYLES = [
    {
        'name': 'uplift',
        'bpm': 110,
        'key': 'C',
        'chords': [
            ['C4', 'E4', 'G4', 'B4'],     # Cmaj7  (I)
            ['D4', 'F4', 'G4', 'B4'],     # G7     (V) — C→D↓, E→F↓, G same, B same
            ['C4', 'E4', 'G4', 'A4'],     # Am7    (vi) — D→C↓, F→E↓, G same, B→A↓
            ['C4', 'E4', 'F4', 'A4'],     # Fmaj7  (IV) — C same, E same, G→F↓, A same
        ],
        'bass': ['C2', 'G2', 'A2', 'F2'],
        'desc': 'I-V7-vi-IV pop, bright arpeggios',
    },
    {
        'name': 'dream',
        'bpm': 85,
        'key': 'C',
        'chords': [
            ['E4', 'G4', 'B4', 'C5'],     # Cmaj7  (I) — 1st inv, E in bass
            ['E4', 'G4', 'A4', 'C5'],     # Am7    (vi) — E same, G same, B→A↓2, C same
            ['D4', 'F4', 'A4', 'C5'],     # Dm7    (ii) — E→D↓2, G→F↓2, A same, C same
            ['D4', 'F4', 'G4', 'B4'],     # G7     (V) — D same, F same, A→G↓2, C→B↓1
        ],
        'bass': ['C2', 'A2', 'D2', 'G2'],
        'desc': 'I-vi-ii-V dreamy, slow sway (jazz cadence)',
    },
    {
        'name': 'groove',
        'bpm': 98,
        'key': 'G',
        'chords': [
            ['B3', 'D4', 'F#4', 'G4'],    # Gmaj7  (I) — 1st inv, B in bass
            ['B3', 'D4', 'E4', 'G4'],     # Em7    (vi) — B same, D same, F#→E↓2, G same
            ['A3', 'C4', 'E4', 'G4'],     # Am7    (ii) — B→A↓2, C stays from prev, E same, G same
            ['C4', 'D4', 'F#4', 'A4'],    # D7     (V) — A→C↑3, C→D↑2, E→F#↑2, G→A↑2
        ],
        'bass': ['G2', 'E2', 'A2', 'D2'],
        'desc': 'I-vi-ii-V warm groove (jazz cadence in G)',
    },
    {
        'name': 'float',
        'bpm': 80,
        'key': 'F',
        'chords': [
            ['E4', 'F4', 'A4', 'C5'],     # Fmaj7  (I) — 1st inv, E in bass
            ['E4', 'G4', 'A4', 'C5'],     # Am7    (iii) — E same, F→G↑2, A same, C same
            ['D4', 'F4', 'A4', 'Bb4'],    # Bbmaj7 (IV) — E→D↓2, G→F↓2, A same, C→Bb↓2 (contrary!)
            ['D4', 'F4', 'G4', 'Bb4'],    # Gm7    (ii) — D same, F same, A→G↓2, Bb same
        ],
        'bass': ['F2', 'A2', 'Bb2', 'G2'],
        'desc': 'I-iii-IV-ii floaty, ambient (F major)',
    },
    {
        'name': 'drive',
        'bpm': 120,
        'key': 'C',
        'chords': [
            ['A3', 'C4', 'E4', 'G4'],     # Am7    (vi) — root position
            ['A3', 'C4', 'D4', 'F4'],     # Dm7    (ii) — A same, C same, E→D↓2, G→F↓2
            ['B3', 'D4', 'F4', 'G4'],     # G7     (V) — A→B↑2, C→D↑2, D same, F same... wait
            ['B3', 'C4', 'E4', 'G4'],     # Cmaj7  (I) — B same, D→C↓2, F→E↓2, G same
        ],
        'bass': ['A2', 'D2', 'G2', 'C2'],
        'desc': 'vi-ii-V-I energetic, driving (jazz turnaround)',
    },
    {
        'name': 'cozy',
        'bpm': 92,
        'key': 'G',
        'chords': [
            ['B3', 'D4', 'F#4', 'G4'],    # Gmaj7  (I) — 1st inv, B in bass
            ['B3', 'C4', 'E4', 'G4'],     # Cmaj7  (IV) — B same, D→C↓2, F#→E↓2, G same
            ['A3', 'C4', 'E4', 'G4'],     # Am7    (ii) — B→A↓2, C same, E same, G same
            ['C4', 'D4', 'F#4', 'A4'],    # D7     (V) — A→C↑3, C→D↑2, E→F#↑2, G→A↑2
        ],
        'bass': ['G2', 'C2', 'A2', 'D2'],
        'desc': 'I-IV-ii-V7 warm and cozy (G major)',
    },
    {
        'name': 'breeze',
        'bpm': 100,
        'key': 'C',
        'chords': [
            ['C4', 'E4', 'G4', 'B4'],     # Cmaj7  (I)
            ['C4', 'E4', 'F4', 'A4'],     # Fmaj7  (IV) — C same, E same, G→F↓2, B→A↓2
            ['C4', 'D4', 'F4', 'A4'],     # Dm7    (ii) — C same, E→D↓1, F same, A same
            ['D4', 'F4', 'G4', 'B4'],     # G7     (V) — C→D↑2, D same, F same, A→B↑2
        ],
        'bass': ['C2', 'F2', 'D2', 'G2'],
        'desc': 'I-IV-ii-V7 breezy, feel-good',
    },
    {
        'name': 'sunset',
        'bpm': 95,
        'key': 'F',
        'chords': [
            ['E4', 'F4', 'A4', 'C5'],     # Fmaj7  (I) — 1st inv, E in bass
            ['D4', 'F4', 'A4', 'C5'],     # Dm7    (vi) — E→D↓2, F same, A same, C same
            ['D4', 'F4', 'A4', 'Bb4'],    # Bbmaj7 (IV) — D same, F same, A same, C→Bb↓2
            ['E4', 'G4', 'Bb4', 'C5'],    # C7     (V) — D→E↑2, F→G↑2, A→Bb↑2, Bb→C↑2
        ],
        'bass': ['F2', 'D2', 'Bb2', 'C2'],
        'desc': 'I-vi-IV-V7 sunset vibes, golden (F major)',
    },
]


def pick_style(date_str=None):
    """Deterministically pick a style for a given date (YYYY-MM-DD)."""
    if date_str is None:
        date_str = datetime.now().strftime('%Y-%m-%d')
    idx = int(hashlib.md5(date_str.encode()).hexdigest(), 16) % len(STYLES)
    return STYLES[idx]

# ─── Note helpers ───
def note_freq(note_str):
    """Convert note name like 'C4' or 'Eb3' to frequency."""
    notes = {'C':0,'C#':1,'Db':1,'D':2,'D#':3,'Eb':3,'E':4,'F':5,'F#':6,'Gb':6,'G':7,'G#':8,'Ab':8,'A':9,'A#':10,'Bb':10,'B':11}
    octave = int(note_str[-1])
    name = note_str[:-1]
    midi = (octave + 1) * 12 + notes[name]
    return 440.0 * 2 ** ((midi - 69) / 12.0)

# ─── Proper lowpass using scipy or fallback ───
def lowpass(signal, cutoff_hz, sr):
    """Butterworth low-pass filter."""
    if HAS_SCIPY and cutoff_hz > 0 and cutoff_hz < sr / 2:
        sos = butter(4, cutoff_hz, btype='low', fs=sr, output='sos')
        return sosfilt(sos, signal)
    else:
        # Fallback: simple one-pole IIR
        alpha = 2 * np.pi * cutoff_hz / (2 * np.pi * cutoff_hz + sr)
        out = np.zeros_like(signal)
        out[0] = alpha * signal[0]
        for i in range(1, len(signal)):
            out[i] = alpha * signal[i] + (1 - alpha) * out[i-1]
        return out

def highpass(signal, cutoff_hz, sr):
    """Butterworth high-pass filter to remove DC."""
    if HAS_SCIPY and cutoff_hz > 0 and cutoff_hz < sr / 2:
        sos = butter(4, cutoff_hz, btype='high', fs=sr, output='sos')
        return sosfilt(sos, signal)
    else:
        # Fallback: simple one-pole IIR highpass
        alpha = sr / (sr + 2 * np.pi * cutoff_hz)
        out = np.zeros_like(signal)
        prev_in = 0
        prev_out = 0
        for i in range(len(signal)):
            out[i] = alpha * (prev_out + signal[i] - prev_in)
            prev_in = signal[i]
            prev_out = out[i]
        return out

def remove_dc(signal):
    """Remove DC offset."""
    return signal - np.mean(signal)

# ─── Synthesis primitives ───
def sine(freq, t, amp=1.0):
    return amp * np.sin(2 * np.pi * freq * t)

def triangle(freq, t, amp=1.0):
    return amp * (2 * np.abs(2 * (freq * t % 1) - 1) - 1)

def saw(freq, t, amp=1.0):
    """Bandlimited saw using additive synthesis (avoids aliasing + DC)."""
    result = np.zeros_like(t)
    num_harmonics = min(int(sr_default / (2 * freq)), 20)
    for k in range(1, num_harmonics + 1):
        result += ((-1) ** (k + 1)) / k * np.sin(2 * np.pi * freq * k * t)
    return amp * result * (2 / np.pi)

sr_default = SAMPLE_RATE  # for saw()

# ─── Instrument generators ───
def gen_kick(t, sr):
    """Punchy electronic kick with sub."""
    freq_sweep = 160 * np.exp(-t * 35) + 40
    phase = np.cumsum(2 * np.pi * freq_sweep / sr)
    body = np.sin(phase) * np.exp(-t * 8)
    sub = np.sin(2 * np.pi * 50 * t) * np.exp(-t * 5) * 0.5
    click = np.exp(-t * 300) * 0.15
    return (body * 0.7 + sub + click) * 0.8

def gen_clap(t, sr):
    """Sharp clap/snare — layered noise bursts."""
    noise = np.random.randn(len(t))
    burst_env = np.exp(-t * 35)
    if len(t) > int(sr * 0.01):
        burst_env[:int(sr*0.005)] *= 0.5
    body = np.sin(2 * np.pi * 200 * t) * np.exp(-t * 50) * 0.15
    return (noise * burst_env * 0.35 + body)

def gen_hihat(t, sr, open=False):
    """Bright hi-hat — filtered noise."""
    decay = 40 if open else 200
    noise = np.random.randn(len(t)) * np.exp(-t * decay)
    # High-pass the noise to make it bright
    if HAS_SCIPY:
        sos = butter(2, 6000, btype='high', fs=sr, output='sos')
        noise = sosfilt(sos, noise)
    return noise * (0.25 if open else 0.15)

def gen_bass(note_freq, duration, sr, groove='normal'):
    """Plucky bass synth — bandlimited saw with filter envelope."""
    t = np.linspace(0, duration, int(sr * duration), endpoint=False)
    # Bandlimited saw + sine sub
    sig = saw(note_freq, t, 0.4) + sine(note_freq * 0.5, t, 0.3)
    # Filter envelope: bright attack, quick decay to muffled
    sig = remove_dc(sig)
    # Lowpass at varying frequency: start bright, decay to warm
    bright = lowpass(sig, 2000, sr)
    warm = lowpass(sig, 400, sr)
    filt_env = np.exp(-t * 8) * 0.7 + 0.3
    sig = bright * filt_env + warm * (1 - filt_env)
    # Amplitude envelope
    amp_env = np.exp(-t * 3) * 0.8 + 0.2 * np.exp(-t * 0.5)
    sig *= amp_env
    # Remove any remaining DC
    sig = remove_dc(sig)
    return sig * 0.6

def gen_pad(chord_freqs, duration, sr):
    """Lush synth pad with stereo width and slow modulation."""
    t = np.linspace(0, duration, int(sr * duration), endpoint=False)
    L = np.zeros_like(t)
    R = np.zeros_like(t)

    for i, freq in enumerate(chord_freqs):
        # Detune pairs for chorus width
        detune = 1 + 0.003 * (i % 2 * 2 - 1)  # ±0.3% (subtle chorus, less wobble)
        # Slow vibrato
        vibrato = 1 + 0.002 * np.sin(2 * np.pi * 5.0 * t + i * 0.7)
        wave_L = sine(freq * detune, t, 0.07) + triangle(freq * detune * 0.5, t, 0.03)  # softer pad
        wave_R = sine(freq / detune, t, 0.07) + triangle(freq / detune * 0.5, t, 0.03)  # softer pad
        L += wave_L * vibrato
        R += wave_R * vibrato

    # Gentle lowpass for warmth (keep mids present)
    L = lowpass(L, 2200, sr)  # warmer, less present
    R = lowpass(R, 2200, sr)  # warmer, less present

    # Remove DC
    L = remove_dc(L)
    R = remove_dc(R)

    # Smooth fade in/out
    fade = int(sr * 0.06)  # quicker fade-in
    if fade < len(L):
        L[:fade] *= np.linspace(0, 1, fade)
        R[:fade] *= np.linspace(0, 1, fade)
        L[-fade:] *= np.linspace(1, 0, fade)
        R[-fade:] *= np.linspace(1, 0, fade)

    return L * 0.5, R * 0.5  # quieter pad overall

def gen_arpeggio(chord_freqs, duration, sr, pattern_len=8, beat_sec=60.0/110):
    """Broken-chord arpeggio with melodic contour.
    Uses arch patterns (root-3rd-5th-7th-5th-3rd-root-7th) instead of
    simple ascending cycles, so the melody breathes within each chord."""
    t_total = np.linspace(0, duration, int(sr * duration), endpoint=False)
    L = np.zeros_like(t_total)
    R = np.zeros_like(t_total)

    note_dur = beat_sec / 2  # 8th note arpeggios
    n_notes = int(duration / note_dur)
    notes_per_bar = int(beat_sec * 4 / note_dur)  # 8 notes per bar

    # Broken chord patterns — arch shape for melodic contour
    patterns = [
        [0, 2, 1, 3, 2, 1, 0, 3],   # arch: root-5th-3rd-7th-5th-3rd-root-7th
        [0, 1, 2, 3, 2, 1, 0, 2],   # ascending arch with return
        [3, 2, 1, 0, 1, 2, 3, 0],   # descending then ascending
    ]

    for n in range(n_notes):
        note_start = n * note_dur
        if note_start >= duration:
            break

        bar = n // notes_per_bar
        bar_note = n % notes_per_bar  # position within bar (0-7)

        # Rotate pattern every 2 bars for variation
        pat = patterns[(bar // 2) % len(patterns)]
        idx = pat[bar_note] % len(chord_freqs)

        # Octave: 3rd/5th (idx 1,2) go up an octave for melodic shape
        octave_mult = 2 if idx in [1, 2] else 1
        freq = chord_freqs[idx] * octave_mult

        # Keep freq in musical range (200-1800 Hz for arpeggios)
        while freq > 1800:
            freq *= 0.5
        while freq < 200:
            freq *= 2

        note_len = min(int(sr * note_dur * 0.7), int((duration - note_start) * sr))
        if note_len <= 0:
            continue

        t_note = np.linspace(0, note_dur * 0.7, note_len, endpoint=False)
        # Bright tone: sine + triangle + slight detune for sparkle
        wave = sine(freq, t_note, 0.15) + triangle(freq, t_note, 0.08)
        wave += sine(freq * 1.003, t_note, 0.06)  # Chorus sparkle
        # Quick pluck envelope
        env = np.exp(-t_note * 15) * 0.8 + 0.2 * np.exp(-t_note * 4)
        wave *= env

        # Light lowpass for warmth
        wave = lowpass(remove_dc(wave), 5000, sr)

        start_s = int(note_start * sr)
        end_s = min(start_s + note_len, len(L))

        # Alternate L/R for stereo movement
        if n % 2 == 0:
            L[start_s:end_s] += wave[:end_s - start_s] * 1.0
        else:
            R[start_s:end_s] += wave[:end_s - start_s] * 1.0

    return L, R

def gen_counter_melody(chord_freqs, duration, sr, beat_sec=60.0/110):
    """Melodic hook with stepwise voice leading between chords.
    Instead of jumping to random chord tones, it follows smooth
    voice leading — picking the closest chord tone to the previous
    note for melodic continuity."""
    t_total = np.linspace(0, duration, int(sr * duration), endpoint=False)
    L = np.zeros_like(t_total)
    R = np.zeros_like(t_total)

    total_bars = int(duration / (beat_sec * 4))
    # Track the last played note for stepwise voice leading
    prev_freq = chord_freqs[0] * 2  # Start on root, octave up

    for bar in range(total_bars):
        chord = chord_freqs if isinstance(chord_freqs, list) else [chord_freqs]

        # Play a melodic phrase on beats 2 and 4
        for beat_offset in [1, 3]:
            start_time = bar * beat_sec * 4 + beat_offset * beat_sec
            if start_time >= duration:
                break

            melody_dur = beat_sec * 0.6
            note_len = min(int(sr * melody_dur), int((duration - start_time) * sr))
            if note_len <= 0:
                continue

            # Use chord tones an octave up for melody range
            octave_chord = [f * 2 for f in chord]
            # Clamp to melodic range (300-2000 Hz)
            octave_chord = [max(300, min(2000, f)) for f in octave_chord]

            if beat_offset == 1:
                # Beat 2: pick closest chord tone to previous note (stepwise)
                freq = min(octave_chord, key=lambda f: abs(f - prev_freq))
            else:
                # Beat 4: resolve to 5th or 3rd for a leading-tone feel toward next chord
                target_idx = 2 if len(chord) > 2 else 0
                freq = octave_chord[target_idx % len(octave_chord)]

            prev_freq = freq  # Track for next phrase

            t_note = np.linspace(0, melody_dur, note_len, endpoint=False)
            # Warm lead sound: sine + triangle + chorus
            wave = sine(freq, t_note, 0.15) + triangle(freq, t_note, 0.08)
            wave += sine(freq * 1.005, t_note, 0.05)  # Slight chorus
            env = np.exp(-t_note * 5) * 0.9 + 0.1 * np.exp(-t_note * 1.5)
            wave *= env

            # Lowpass for smoothness
            wave = lowpass(remove_dc(wave), 4000, sr)

            start_s = int(start_time * sr)
            end_s = min(start_s + note_len, len(L))
            L[start_s:end_s] += wave[:end_s - start_s] * 0.7
            R[start_s:end_s] += wave[:end_s - start_s] * 0.7

    return L, R


def main():
    if len(sys.argv) < 3:
        print("Usage: gen_beat.py <duration_seconds> <output_path> [YYYY-MM-DD]")
        sys.exit(1)

    duration = float(sys.argv[1])
    output_path = sys.argv[2]
    date_str = sys.argv[3] if len(sys.argv) > 3 else None

    style = pick_style(date_str)
    bpm = style['bpm']
    beat_sec = 60.0 / bpm

    print(f"Style: {style['name']} ({style['desc']}) — {bpm} BPM")

    sr = SAMPLE_RATE
    n_samples = int(sr * duration)

    # ─── Build chords from style ───
    chords = [[note_freq(n) for n in chord] for chord in style['chords']]
    bass_notes = [note_freq(n) for n in style['bass']]
    chord_duration = beat_sec * 4  # 1 bar per chord

    # ─── Build stereo track ───
    track_L = np.zeros(n_samples)
    track_R = np.zeros(n_samples)

    total_beats = int(duration / beat_sec)
    total_loops = int(np.ceil(duration / (chord_duration * len(chords))))
    total_bars = total_beats // 4  # number of complete 4-beat bars

    # ─── Variation map: every 4th bar is a phrase end, every 8th is a section ───
    # This drives fills, drops, and pattern changes so it's not static
    def bar_type(bar_idx):
        """Returns variation hints for a bar based on its position."""
        pos_in_phrase = bar_idx % 4   # 0-3 within a 4-bar phrase
        pos_in_section = bar_idx % 8  # 0-7 within an 8-bar section
        is_phrase_end = pos_in_phrase == 3
        is_section_start = pos_in_section == 0 and bar_idx > 0
        is_section_end = pos_in_section == 7
        is_drop = bar_idx > 0 and bar_idx % 16 == 8  # drop bar halfway through 16-bar cycle
        return {
            'phrase_end': is_phrase_end,
            'section_start': is_section_start,
            'section_end': is_section_end,
            'drop': is_drop,
            'bar_in_phrase': pos_in_phrase,
        }

    # 1. Pad (stereo, lush) — this is the harmonic foundation
    # Variation: soften pad on drop bars, full otherwise
    for loop in range(total_loops):
        for ci, chord in enumerate(chords):
            start = (loop * len(chords) + ci) * chord_duration
            if start >= duration:
                break
            actual_dur = min(chord_duration, duration - start)
            if actual_dur <= 0:
                break
            bar_idx = int(start / (beat_sec * 4))
            vt = bar_type(bar_idx)
            pad_L, pad_R = gen_pad(chord, actual_dur, sr)
            # On drop bars, reduce pad to 30% for breathing room
            pad_vol = 0.15 if vt['drop'] else 0.65  # pad under mix
            s = int(start * sr)
            e = s + len(pad_L)
            if e > n_samples:
                pad_L = pad_L[:n_samples - s]
                pad_R = pad_R[:n_samples - s]
                e = n_samples
            track_L[s:e] += pad_L * pad_vol
            track_R[s:e] += pad_R * pad_vol

    # 2. Arpeggio (stereo, rhythmic) — gives it movement
    # Variation: alternate arp pattern every other loop, skip on drop bars
    for loop in range(total_loops):
        for ci, chord in enumerate(chords):
            start = (loop * len(chords) + ci) * chord_duration
            if start >= duration:
                break
            actual_dur = min(chord_duration, duration - start)
            if actual_dur <= 0:
                break
            bar_idx = int(start / (beat_sec * 4))
            vt = bar_type(bar_idx)
            # Skip arpeggio on drop bars for contrast
            if vt['drop']:
                continue
            # Alternate arp speed: odd loops use double-speed pattern
            arp_beat = beat_sec / 2 if loop % 2 == 1 else beat_sec
            arp_L, arp_R = gen_arpeggio(chord, actual_dur, sr, beat_sec=arp_beat)
            s = int(start * sr)
            e = s + len(arp_L)
            if e > n_samples:
                arp_L = arp_L[:n_samples - s]
                arp_R = arp_R[:n_samples - s]
                e = n_samples
            track_L[s:e] += arp_L
            track_R[s:e] += arp_R

    # 3. Counter-melody (musical hook)
    # Variation: only play on alternate loops and section starts
    for loop in range(total_loops):
        for ci, chord in enumerate(chords):
            start = (loop * len(chords) + ci) * chord_duration
            if start >= duration:
                break
            actual_dur = min(chord_duration, duration - start)
            if actual_dur <= 0:
                break
            bar_idx = int(start / (beat_sec * 4))
            vt = bar_type(bar_idx)
            # Play counter-melody on even loops (every other pass) and section starts
            # Skip entirely on drop bars
            if vt['drop']:
                continue
            if loop % 2 == 1 and not vt['section_start']:
                continue
            cm_L, cm_R = gen_counter_melody(chord, actual_dur, sr, beat_sec=beat_sec)
            s = int(start * sr)
            e = s + len(cm_L)
            if e > n_samples:
                cm_L = cm_L[:n_samples - s]
                cm_R = cm_R[:n_samples - s]
                e = n_samples
            track_L[s:e] += cm_L
            track_R[s:e] += cm_R

    # 4. Drums (kick, clap/snare, hi-hat) — pattern varies by style + variation
    for beat in range(total_beats):
        beat_time = beat * beat_sec
        if beat_time >= duration:
            break

        bar_pos = beat % 4
        bar_idx = beat // 4
        vt = bar_type(bar_idx)

        # Drop bar: strip to just hi-hat (no kick, no clap) for contrast
        if vt['drop']:
            # Only play quiet hi-hat on drops
            if style['name'] == 'float':
                if bar_pos in [0, 2]:
                    hh_len = min(int(sr * 0.08), n_samples - int(beat_time * sr))
                    if hh_len > 0:
                        t_hh = np.linspace(0, 0.08, hh_len, endpoint=False)
                        hh = gen_hihat(t_hh, sr, open=False)
                        s = int(beat_time * sr)
                        e = min(s + hh_len, n_samples)
                        track_L[s:e] += hh[:e-s] * 0.5  # quiet
                        track_R[s:e] += hh[:e-s] * 0.5
            elif style['name'] in ('groove', 'drive', 'cozy'):
                # Sparse 8th notes on drop (instead of 16th)
                for eighth in range(2):
                    hh_time = beat_time + eighth * (beat_sec / 2)
                    if hh_time >= duration:
                        break
                    hh_len = min(int(sr * 0.04), n_samples - int(hh_time * sr))
                    if hh_len > 0:
                        t_hh = np.linspace(0, 0.04, hh_len, endpoint=False)
                        hh = gen_hihat(t_hh, sr, open=False)
                        s = int(hh_time * sr)
                        e = min(s + hh_len, n_samples)
                        track_L[s:e] += hh[:e-s] * 1.0
                        track_R[s:e] += hh[:e-s] * 1.0
            else:
                # 8th notes quiet on drop
                for eighth in range(2):
                    hh_time = beat_time + eighth * (beat_sec / 2)
                    if hh_time >= duration:
                        break
                    hh_len = min(int(sr * 0.06), n_samples - int(hh_time * sr))
                    if hh_len > 0:
                        t_hh = np.linspace(0, 0.06, hh_len, endpoint=False)
                        hh = gen_hihat(t_hh, sr, open=False)
                        s = int(hh_time * sr)
                        e = min(s + hh_len, n_samples)
                        track_L[s:e] += hh[:e-s] * 1.0
                        track_R[s:e] += hh[:e-s] * 1.0
            continue  # Skip kick/clap on drop bars

        # Phrase-end fill: last beat of 4-bar phrase gets a kick roll + snare
        if vt['phrase_end'] and bar_pos == 3:
            # Kick triplet roll — crescendo into the next phrase
            for trip in range(3):
                trip_time = beat_time + trip * (beat_sec / 6)
                if trip_time >= duration:
                    break
                kick_len = min(int(sr * 0.12), n_samples - int(trip_time * sr))
                if kick_len > 0:
                    t_k = np.linspace(0, 0.12, kick_len, endpoint=False)
                    kick = gen_kick(t_k, sr) * (0.7 + 0.2 * trip)  # crescendo
                    s = int(trip_time * sr)
                    e = min(s + kick_len, n_samples)
                    track_L[s:e] += kick[:e-s] * 1.2
                    track_R[s:e] += kick[:e-s] * 1.2
            # Add a snare/clap hit on the downbeat anticipation
            clap_time = beat_time + beat_sec * 0.75
            clap_len = min(int(sr * 0.1), n_samples - int(clap_time * sr))
            if clap_len > 0:
                t_c = np.linspace(0, 0.1, clap_len, endpoint=False)
                clap = gen_clap(t_c, sr)
                s = int(clap_time * sr)
                e = min(s + clap_len, n_samples)
                track_L[s:e] += clap[:e-s] * 1.5
                track_R[s:e] += clap[:e-s] * 1.5
            continue  # Skip normal kick/clap/hat for this beat

        # Kick: standard 1 and 3, plus extra for 'groove' and 'drive'
        kick_beats = [0, 2]
        if style['name'] in ('groove', 'drive') and bar_pos == 1:
            kick_beats.append(0)  # extra kick on beat 2
        if bar_pos in kick_beats or (style['name'] in ('groove', 'drive') and bar_pos == 1):
            kick_len = min(int(sr * 0.2), n_samples - int(beat_time * sr))
            if kick_len > 0:
                t_k = np.linspace(0, 0.2, kick_len, endpoint=False)
                kick = gen_kick(t_k, sr)
                s = int(beat_time * sr)
                e = min(s + kick_len, n_samples)
                track_L[s:e] += kick[:e-s]
                track_R[s:e] += kick[:e-s]

        # Clap on 2 and 4 (skip on 'float' and 'dream' for softer feel)
        if bar_pos in [1, 3] and style['name'] not in ('float', 'dream'):
            clap_len = min(int(sr * 0.12), n_samples - int(beat_time * sr))
            if clap_len > 0:
                t_c = np.linspace(0, 0.12, clap_len, endpoint=False)
                clap = gen_clap(t_c, sr)
                s = int(beat_time * sr)
                e = min(s + clap_len, n_samples)
                track_L[s:e] += clap[:e-s] * 1.2
                track_R[s:e] += clap[:e-s] * 1.2

        # Hi-hat: quarter for 'float', 16th for 'groove'/'drive'/'cozy', 8th for rest
        if style['name'] == 'float':
            # Quarter-note hi-hats only
            if bar_pos in [0, 2]:
                hh_len = min(int(sr * 0.1), n_samples - int(beat_time * sr))
                if hh_len > 0:
                    t_hh = np.linspace(0, 0.1, hh_len, endpoint=False)
                    hh = gen_hihat(t_hh, sr, open=False)
                    s = int(beat_time * sr)
                    e = min(s + hh_len, n_samples)
                    track_L[s:e] += hh[:e-s] * 1.5
                    track_R[s:e] += hh[:e-s] * 1.5
        elif style['name'] in ('groove', 'drive', 'cozy'):
            # 16th notes (4 per beat)
            for sixteenth in range(4):
                hh_time = beat_time + sixteenth * (beat_sec / 4)
                if hh_time >= duration:
                    break
                is_open = sixteenth == 3 and bar_pos in [1, 3]
                hh_dur = 0.12 if is_open else 0.04
                hh_len = min(int(sr * hh_dur), n_samples - int(hh_time * sr))
                if hh_len > 0:
                    t_hh = np.linspace(0, hh_dur, hh_len, endpoint=False)
                    hh = gen_hihat(t_hh, sr, open=is_open)
                    s = int(hh_time * sr)
                    e = min(s + hh_len, n_samples)
                    vol = 2.0 if sixteenth % 2 == 0 else 1.0  # accent downbeats
                    track_L[s:e] += hh[:e-s] * vol
                    track_R[s:e] += hh[:e-s] * vol
        else:
            # 8th notes (standard)
            for eighth in range(2):
                hh_time = beat_time + eighth * (beat_sec / 2)
                if hh_time >= duration:
                    break
                is_open = eighth == 1 and bar_pos in [1, 3]
                hh_dur = 0.12 if is_open else 0.06
                hh_len = min(int(sr * hh_dur), n_samples - int(hh_time * sr))
                if hh_len > 0:
                    t_hh = np.linspace(0, hh_dur, hh_len, endpoint=False)
                    hh = gen_hihat(t_hh, sr, open=is_open)
                    s = int(hh_time * sr)
                    e = min(s + hh_len, n_samples)
                    track_L[s:e] += hh[:e-s] * 2.5
                    track_R[s:e] += hh[:e-s] * 2.5

    # 5. Bass line (syncopated, follows chord root)
    # Variation: simplify on drop bars, add ghost notes on phrase ends
    for loop in range(total_loops):
        for ci, bass_freq in enumerate(bass_notes):
            start = (loop * len(chords) + ci) * chord_duration
            if start >= duration:
                break
            actual_dur = min(chord_duration, duration - start)
            if actual_dur <= 0:
                break

            bar_idx = int(start / (beat_sec * 4))
            vt = bar_type(bar_idx)

            # Drop bars: just root on beat 1, very sparse
            if vt['drop']:
                bass_note_dur = min(beat_sec * 0.6, duration - start)
                if bass_note_dur > 0:
                    bass_audio = gen_bass(bass_freq, bass_note_dur, sr)
                    s = int(start * sr)
                    e = min(s + len(bass_audio), n_samples)
                    track_L[s:e] += bass_audio[:e-s] * 0.5  # quieter
                    track_R[s:e] += bass_audio[:e-s] * 0.5
                continue

            # Phrase end: add a small fill/run before next chord
            if vt['phrase_end']:
                bass_pattern = [0, beat_sec * 1.5, beat_sec * 2.5, beat_sec * 3, beat_sec * 3.5]
                # The last note is a leading tone — walk up to next chord's root
                next_ci = (ci + 1) % len(bass_notes)
                next_freq = bass_notes[next_ci]
            elif style['name'] in ('float', 'dream'):
                bass_pattern = [0, beat_sec * 3]  # sparse: beat 1 and beat 4
            elif style['name'] in ('groove', 'drive'):
                bass_pattern = [0, beat_sec * 1.5, beat_sec * 2.5, beat_sec * 3.5]  # syncopated
            else:
                bass_pattern = [0, beat_sec * 2.5, beat_sec * 3]  # standard: 1, &-of-2, 3

            for bi, beat_offset in enumerate(bass_pattern):
                bass_start = start + beat_offset
                if bass_start >= duration:
                    break
                # On phrase end, last note walks toward next root
                use_freq = bass_freq
                if vt['phrase_end'] and bi == len(bass_pattern) - 1:
                    # Walk halfway between current and next root
                    use_freq = (bass_freq + next_freq) / 2
                bass_note_dur = min(beat_sec * 0.8, duration - bass_start)
                if bass_note_dur <= 0:
                    break
                bass_audio = gen_bass(use_freq, bass_note_dur, sr)
                s = int(bass_start * sr)
                e = min(s + len(bass_audio), n_samples)
                track_L[s:e] += bass_audio[:e-s] * 0.8
                track_R[s:e] += bass_audio[:e-s] * 0.8

    # ─── Final mix ───
    # Remove any accumulated DC offset
    track_L = remove_dc(track_L)
    track_R = remove_dc(track_R)

    # Soft clip (tanh saturation for warmth, not heavy compression)
    track_L = np.tanh(track_L * 1.5) / 1.5
    track_R = np.tanh(track_R * 1.5) / 1.5

    # Remove DC again after clipping
    track_L = remove_dc(track_L)
    track_R = remove_dc(track_R)

    # High-pass at 30Hz to remove sub-sonic rumble
    track_L = highpass(track_L, 30, sr)
    track_R = highpass(track_R, 30, sr)

    # Global fade in/out
    fade_in = int(sr * 1.5)
    fade_out = int(sr * 2.5)
    track_L[:fade_in] *= np.linspace(0, 1, fade_in)
    track_R[:fade_in] *= np.linspace(0, 1, fade_in)
    track_L[-fade_out:] *= np.linspace(1, 0, fade_out)
    track_R[-fade_out:] *= np.linspace(1, 0, fade_out)

    # Normalize to -3dB (loud and clear for video background)
    peak = max(np.max(np.abs(track_L)), np.max(np.abs(track_R)))
    if peak > 0:
        target = 10 ** (-6 / 20)  # -6dB (quieter)
        track_L = track_L * (target / peak)
        track_R = track_R * (target / peak)

    stereo = np.column_stack([track_L, track_R])
    os.makedirs(os.path.dirname(output_path) or '.', exist_ok=True)
    sf.write(output_path, stereo, sr, subtype='PCM_16')
    # Write BPM to a sidecar file so the editor can read it
    bpm_path = output_path.replace('.wav', '.bpm')
    with open(bpm_path, 'w') as f:
        f.write(str(bpm))
    print(f"Generated {duration:.1f}s '{style['name']}' beat track at {bpm} BPM -> {output_path}")

if __name__ == '__main__':
    main()
