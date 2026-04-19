#!/usr/bin/env python3
"""Generate an upbeat, musically rich beat track.
Key of C major, 110 BPM, with proper chord theory, bass line,
melodic hook, and energetic drum patterns."""

import numpy as np
import soundfile as sf
import sys
import os

SAMPLE_RATE = 44100
BPM = 110
BEAT_SEC = 60.0 / BPM

# ─── Note helpers ───
def note_freq(note_str):
    """Convert note name like 'C4' or 'Eb3' to frequency."""
    notes = {'C':0,'C#':1,'Db':1,'D':2,'D#':3,'Eb':3,'E':4,'F':5,'F#':6,'Gb':6,'G':7,'G#':8,'Ab':8,'A':9,'A#':10,'Bb':10,'B':11}
    octave = int(note_str[-1])
    name = note_str[:-1]
    midi = (octave + 1) * 12 + notes[name]
    return 440.0 * 2 ** ((midi - 69) / 12.0)

# ─── Synthesis primitives ───
def sine(freq, t, amp=1.0):
    return amp * np.sin(2 * np.pi * freq * t)

def triangle(freq, t, amp=1.0):
    return amp * 2 * np.abs(2 * (freq * t % 1) - 1) - 1

def saw(freq, t, amp=1.0):
    return amp * 2 * (freq * t % 1) - 1

def lowpass(signal, cutoff_ratio, sr):
    """Simple one-pole low-pass filter."""
    alpha = cutoff_ratio / (cutoff_ratio + sr / (2 * np.pi * sr * cutoff_ratio + 1))
    # Simpler approach: moving average as low-pass
    kernel_size = max(2, int(sr * cutoff_ratio / 10000))
    kernel = np.ones(kernel_size) / kernel_size
    return np.convolve(signal, kernel, mode='same')

def envelope(t, attack, decay, sustain_level, release_start, release_dur):
    """ADSR envelope."""
    env = np.ones_like(t) * sustain_level
    # Attack
    att_samples = int(attack * len(t) / (t[-1] - t[0] + 0.001))
    dec_samples = int(decay * len(t) / (t[-1] - t[0] + 0.001))
    rel_start_sample = int(release_start * len(t) / (t[-1] - t[0] + 0.001))
    rel_samples = int(release_dur * len(t) / (t[-1] - t[0] + 0.001))

    for i in range(min(att_samples, len(env))):
        env[i] = i / max(att_samples, 1)
    for i in range(att_samples, min(att_samples + dec_samples, len(env))):
        frac = (i - att_samples) / max(dec_samples, 1)
        env[i] = 1.0 - (1.0 - sustain_level) * frac
    for i in range(max(rel_start_sample, 0), min(rel_start_sample + rel_samples, len(env))):
        frac = (i - rel_start_sample) / max(rel_samples, 1)
        env[i] = sustain_level * (1.0 - frac)
    env[rel_start_sample + rel_samples:] = 0
    return env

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
    # Multiple micro-bursts for the "clap" effect
    burst_env = np.exp(-t * 35)
    # Add a tiny delay for the layered hand effect
    if len(t) > int(sr * 0.01):
        burst_env[:int(sr*0.005)] *= 0.5
    body = np.sin(2 * np.pi * 200 * t) * np.exp(-t * 50) * 0.15
    return (noise * burst_env * 0.35 + body)

def gen_hihat(t, sr, open=False):
    """Bright hi-hat — filtered noise."""
    decay = 40 if open else 200
    noise = np.random.randn(len(t)) * np.exp(-t * decay)
    # High-pass feel: subtract a lowpass
    lp = lowpass(noise, 0.8, sr)
    return (noise - lp * 0.6) * (0.25 if open else 0.15)

def gen_bass(note_freq, duration, sr, groove='normal'):
    """Plucky bass synth — saw wave with filter envelope."""
    t = np.linspace(0, duration, int(sr * duration), endpoint=False)
    # Saw wave + sine sub
    sig = saw(note_freq, t, 0.4) + sine(note_freq * 0.5, t, 0.3)
    # Filter envelope: bright attack, quick decay
    filt_env = np.exp(-t * 8) * 0.7 + 0.3
    sig = sig * filt_env
    # Amplitude envelope
    amp_env = np.exp(-t * 3) * 0.8 + 0.2 * np.exp(-t * 0.5)
    sig *= amp_env
    # Soft low-pass
    sig = lowpass(sig, 0.5, sr)
    return sig * 0.6

def gen_pad(chord_freqs, duration, sr):
    """Lush synth pad with stereo width and slow modulation."""
    t = np.linspace(0, duration, int(sr * duration), endpoint=False)
    L = np.zeros_like(t)
    R = np.zeros_like(t)

    for i, freq in enumerate(chord_freqs):
        # Detune pairs for chorus width
        detune = 1 + 0.003 * (i % 2 * 2 - 1)  # ±0.3%
        vibrato = 1 + 0.001 * np.sin(2 * np.pi * 4.5 * t + i * 0.5)
        wave_L = sine(freq * detune, t, 0.07) + triangle(freq * detune, t, 0.04)
        wave_R = sine(freq / detune, t, 0.07) + triangle(freq / detune, t, 0.04)
        L += wave_L * vibrato
        R += wave_R * vibrato

    # Smooth filter
    L = lowpass(L, 0.3, sr)
    R = lowpass(R, 0.3, sr)

    # Fade in/out
    fade = int(sr * 0.15)
    if fade < len(L):
        L[:fade] *= np.linspace(0, 1, fade)
        R[:fade] *= np.linspace(0, 1, fade)
        L[-fade:] *= np.linspace(1, 0, fade)
        R[-fade:] *= np.linspace(1, 0, fade)

    return L, R

def gen_arpeggio(chord_freqs, duration, sr, pattern_len=8):
    """Bright arpeggio pattern — rhythmic and melodic."""
    t_total = np.linspace(0, duration, int(sr * duration), endpoint=False)
    L = np.zeros_like(t_total)
    R = np.zeros_like(t_total)

    # Arpeggiate through chord tones in a pattern
    note_dur = BEAT_SEC / 2  # 8th note arpeggios
    notes_per_chord = min(pattern_len, len(chord_freqs) * 2)

    n_notes = int(duration / note_dur)
    for n in range(n_notes):
        note_start = n * note_dur
        if note_start >= duration:
            break

        # Pick note from pattern (cycle through chord tones + octave)
        idx = n % len(chord_freqs)
        freq = chord_freqs[idx] * (2 if n % len(chord_freqs) >= len(chord_freqs) // 2 else 1)

        # If freq goes too high, drop an octave
        if freq > 2000:
            freq *= 0.5

        note_len = min(int(sr * note_dur * 0.7), int((duration - note_start) * sr))
        if note_len <= 0:
            continue

        t_note = np.linspace(0, note_dur * 0.7, note_len, endpoint=False)
        # Bright sine + triangle mix
        wave = sine(freq, t_note, 0.12) + triangle(freq, t_note, 0.06)
        # Quick pluck envelope
        env = np.exp(-t_note * 12) * 0.8 + 0.2 * np.exp(-t_note * 3)
        wave *= env

        start_s = int(note_start * sr)
        end_s = min(start_s + note_len, len(L))

        # Alternate L/R for stereo movement
        if n % 2 == 0:
            L[start_s:end_s] += wave[:end_s - start_s]
        else:
            R[start_s:end_s] += wave[:end_s - start_s]

    return L, R

def gen_counter_melody(chord_freqs, duration, sr):
    """Simple melodic hook that plays on beat 3 of each bar."""
    t_total = np.linspace(0, duration, int(sr * duration), endpoint=False)
    L = np.zeros_like(t_total)
    R = np.zeros_like(t_total)

    # Use the 5th of the chord as a melodic note
    melody_dur = BEAT_SEC * 0.8
    total_bars = int(duration / (BEAT_SEC * 4))

    for bar in range(total_bars):
        # Play on beat 3
        start_time = bar * BEAT_SEC * 4 + BEAT_SEC * 2
        if start_time >= duration:
            break

        chord_idx = bar % 4
        # Pick a melodic note from the chord (3rd or 5th)
        if len(chord_freqs) >= 3:
            freq = chord_freqs[2] * 2  # One octave up
        else:
            freq = chord_freqs[-1] * 2
        if freq > 3000:
            freq *= 0.5

        note_len = min(int(sr * melody_dur), int((duration - start_time) * sr))
        if note_len <= 0:
            continue

        t_note = np.linspace(0, melody_dur, note_len, endpoint=False)
        wave = sine(freq, t_note, 0.1) + sine(freq * 1.005, t_note, 0.06)  # Slight chorus
        env = np.exp(-t_note * 4) * 0.9 + 0.1
        wave *= env

        # Light low-pass
        wave = lowpass(wave, 0.3, sr)

        start_s = int(start_time * sr)
        end_s = min(start_s + note_len, len(L))
        L[start_s:end_s] += wave[:end_s - start_s] * 0.6
        R[start_s:end_s] += wave[:end_s - start_s] * 0.4

    return L, R


def main():
    if len(sys.argv) < 3:
        print("Usage: gen_beat.py <duration_seconds> <output_path>")
        sys.exit(1)

    duration = float(sys.argv[1])
    output_path = sys.argv[2]
    sr = SAMPLE_RATE
    n_samples = int(sr * duration)

    # ─── Chord progression (C major, upbeat pop) ───
    # I - V - vi - IV (the most popular progression in pop music)
    # C  - G  - Am - F
    # Using proper voicings:
    chords = [
        [note_freq('C4'), note_freq('E4'), note_freq('G4'), note_freq('B4')],    # Cmaj7
        [note_freq('G3'), note_freq('B3'), note_freq('D4'), note_freq('F#4')],   # Gmaj7
        [note_freq('A3'), note_freq('C4'), note_freq('E4'), note_freq('G4')],    # Am7
        [note_freq('F3'), note_freq('A3'), note_freq('C4'), note_freq('E4')],    # Fmaj7
    ]

    # Bass notes (root of each chord, one octave down)
    bass_notes = [note_freq('C2'), note_freq('G2'), note_freq('A2'), note_freq('F2')]

    chord_duration = BEAT_SEC * 4  # Each chord = 1 bar

    # ─── Build stereo track ───
    track_L = np.zeros(n_samples)
    track_R = np.zeros(n_samples)

    # 1. Pad (stereo, lush)
    total_loops = int(np.ceil(duration / (chord_duration * len(chords))))
    for loop in range(total_loops):
        for ci, chord in enumerate(chords):
            start = (loop * len(chords) + ci) * chord_duration
            if start >= duration:
                break
            actual_dur = min(chord_duration, duration - start)
            if actual_dur <= 0:
                break
            pad_L, pad_R = gen_pad(chord, actual_dur, sr)
            s = int(start * sr)
            e = s + len(pad_L)
            if e > n_samples:
                pad_L = pad_L[:n_samples - s]
                pad_R = pad_R[:n_samples - s]
                e = n_samples
            track_L[s:e] += pad_L
            track_R[s:e] += pad_R

    # 2. Arpeggio (stereo, rhythmic)
    for loop in range(total_loops):
        for ci, chord in enumerate(chords):
            start = (loop * len(chords) + ci) * chord_duration
            if start >= duration:
                break
            actual_dur = min(chord_duration, duration - start)
            if actual_dur <= 0:
                break
            arp_L, arp_R = gen_arpeggio(chord, actual_dur, sr)
            s = int(start * sr)
            e = s + len(arp_L)
            if e > n_samples:
                arp_L = arp_L[:n_samples - s]
                arp_R = arp_R[:n_samples - s]
                e = n_samples
            track_L[s:e] += arp_L
            track_R[s:e] += arp_R

    # 3. Counter-melody (musical hook)
    for loop in range(total_loops):
        for ci, chord in enumerate(chords):
            start = (loop * len(chords) + ci) * chord_duration
            if start >= duration:
                break
            actual_dur = min(chord_duration, duration - start)
            if actual_dur <= 0:
                break
            cm_L, cm_R = gen_counter_melody(chord, actual_dur, sr)
            s = int(start * sr)
            e = s + len(cm_L)
            if e > n_samples:
                cm_L = cm_L[:n_samples - s]
                cm_R = cm_R[:n_samples - s]
                e = n_samples
            track_L[s:e] += cm_L
            track_R[s:e] += cm_R

    # 4. Drums
    total_beats = int(duration / BEAT_SEC)
    for beat in range(total_beats):
        beat_time = beat * BEAT_SEC
        if beat_time >= duration:
            break

        bar_pos = beat % 4  # Position within 4-beat bar

        # Kick on 1 and 3 (four-on-the-floor feel)
        if bar_pos in [0, 2]:
            kick_len = min(int(sr * 0.2), n_samples - int(beat_time * sr))
            if kick_len > 0:
                t_k = np.linspace(0, 0.2, kick_len, endpoint=False)
                kick = gen_kick(t_k, sr)
                s = int(beat_time * sr)
                e = min(s + kick_len, n_samples)
                track_L[s:e] += kick[:e-s]
                track_R[s:e] += kick[:e-s]

        # Clap on 2 and 4
        if bar_pos in [1, 3]:
            clap_len = min(int(sr * 0.1), n_samples - int(beat_time * sr))
            if clap_len > 0:
                t_c = np.linspace(0, 0.1, clap_len, endpoint=False)
                clap = gen_clap(t_c, sr)
                s = int(beat_time * sr)
                e = min(s + clap_len, n_samples)
                track_L[s:e] += clap[:e-s]
                track_R[s:e] += clap[:e-s]

        # Hi-hat on every 8th note
        for eighth in range(2):
            hh_time = beat_time + eighth * (BEAT_SEC / 2)
            if hh_time >= duration:
                break
            is_open = eighth == 1 and bar_pos in [1, 3]
            hh_len = min(int(sr * (0.12 if is_open else 0.05)), n_samples - int(hh_time * sr))
            if hh_len > 0:
                t_hh = np.linspace(0, 0.12 if is_open else 0.05, hh_len, endpoint=False)
                hh = gen_hihat(t_hh, sr, open=is_open)
                s = int(hh_time * sr)
                e = min(s + hh_len, n_samples)
                track_L[s:e] += hh[:e-s]
                track_R[s:e] += hh[:e-s]

    # 5. Bass line (syncopated, follows chord root)
    for loop in range(total_loops):
        for ci, bass_freq in enumerate(bass_notes):
            start = (loop * len(chords) + ci) * chord_duration
            if start >= duration:
                break
            actual_dur = min(chord_duration, duration - start)
            if actual_dur <= 0:
                break

            # Play bass on beat 1 and the "and of 2" (syncopated)
            for beat_offset in [0, BEAT_SEC * 2.5]:
                bass_start = start + beat_offset
                if bass_start >= duration:
                    break
                bass_note_dur = min(BEAT_SEC * 0.8, duration - bass_start)
                if bass_note_dur <= 0:
                    break
                bass_audio = gen_bass(bass_freq, bass_note_dur, sr)
                s = int(bass_start * sr)
                e = min(s + len(bass_audio), n_samples)
                track_L[s:e] += bass_audio[:e-s] * 0.8
                track_R[s:e] += bass_audio[:e-s] * 0.8

    # 6. Mix and shape
    # Soft clip
    track_L = np.tanh(track_L * 1.2) / 1.2
    track_R = np.tanh(track_R * 1.2) / 1.2

    # Global fade in/out
    fade_in = int(sr * 1.5)
    fade_out = int(sr * 2.5)
    track_L[:fade_in] *= np.linspace(0, 1, fade_in)
    track_R[:fade_in] *= np.linspace(0, 1, fade_in)
    track_L[-fade_out:] *= np.linspace(1, 0, fade_out)
    track_R[-fade_out:] *= np.linspace(1, 0, fade_out)

    # Normalize to -4dB (loud enough to be heard clearly)
    peak = max(np.max(np.abs(track_L)), np.max(np.abs(track_R)))
    if peak > 0:
        target = 10 ** (-4 / 20)  # -4dB
        track_L = track_L * (target / peak)
        track_R = track_R * (target / peak)

    stereo = np.column_stack([track_L, track_R])
    os.makedirs(os.path.dirname(output_path) or '.', exist_ok=True)
    sf.write(output_path, stereo, sr, subtype='PCM_16')
    print(f"Generated {duration:.1f}s upbeat beat track at {BPM} BPM -> {output_path}")

if __name__ == '__main__':
    main()
