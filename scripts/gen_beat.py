#!/usr/bin/env python3
"""Generate an upbeat, musically rich beat track.
Key of C major, 110 BPM, with proper chord theory, bass line,
melodic hook, and energetic drum patterns.
v2: Fixed lowpass, removed DC, proper synthesis."""

import numpy as np
import soundfile as sf
import sys
import os

try:
    from scipy.signal import butter, sosfilt
    HAS_SCIPY = True
except ImportError:
    HAS_SCIPY = False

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
        detune = 1 + 0.005 * (i % 2 * 2 - 1)  # ±0.5% (wider for more presence)
        # Slow vibrato
        vibrato = 1 + 0.002 * np.sin(2 * np.pi * 5.0 * t + i * 0.7)
        wave_L = sine(freq * detune, t, 0.12) + triangle(freq * detune * 0.5, t, 0.06)
        wave_R = sine(freq / detune, t, 0.12) + triangle(freq / detune * 0.5, t, 0.06)
        L += wave_L * vibrato
        R += wave_R * vibrato

    # Gentle lowpass for warmth (keep mids present)
    L = lowpass(L, 3500, sr)
    R = lowpass(R, 3500, sr)

    # Remove DC
    L = remove_dc(L)
    R = remove_dc(R)

    # Smooth fade in/out
    fade = int(sr * 0.15)
    if fade < len(L):
        L[:fade] *= np.linspace(0, 1, fade)
        R[:fade] *= np.linspace(0, 1, fade)
        L[-fade:] *= np.linspace(1, 0, fade)
        R[-fade:] *= np.linspace(1, 0, fade)

    return L * 0.8, R * 0.8

def gen_arpeggio(chord_freqs, duration, sr, pattern_len=8):
    """Bright arpeggio pattern — rhythmic and melodic."""
    t_total = np.linspace(0, duration, int(sr * duration), endpoint=False)
    L = np.zeros_like(t_total)
    R = np.zeros_like(t_total)

    note_dur = BEAT_SEC / 2  # 8th note arpeggios
    n_notes = int(duration / note_dur)

    for n in range(n_notes):
        note_start = n * note_dur
        if note_start >= duration:
            break

        # Cycle through chord tones with octave variation
        idx = n % len(chord_freqs)
        octave_up = (n // len(chord_freqs)) % 2 == 1
        freq = chord_freqs[idx] * (2 if octave_up else 1)

        # Keep freq in musical range
        if freq > 2000:
            freq *= 0.5
        if freq < 200:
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

def gen_counter_melody(chord_freqs, duration, sr):
    """Melodic hook that plays on beats 2 and 4 of each bar."""
    t_total = np.linspace(0, duration, int(sr * duration), endpoint=False)
    L = np.zeros_like(t_total)
    R = np.zeros_like(t_total)

    total_bars = int(duration / (BEAT_SEC * 4))

    for bar in range(total_bars):
        chord_idx = bar % len(chord_freqs) if isinstance(chord_freqs, list) else bar % 4
        
        # Play a melodic phrase on beats 2 and 4
        for beat_offset in [1, 3]:
            start_time = bar * BEAT_SEC * 4 + beat_offset * BEAT_SEC
            if start_time >= duration:
                break

            melody_dur = BEAT_SEC * 0.6
            note_len = min(int(sr * melody_dur), int((duration - start_time) * sr))
            if note_len <= 0:
                continue

            # Pick melodic notes from the chord (3rd or 5th, up an octave)
            if isinstance(chord_freqs, list) and len(chord_freqs) >= 3:
                note_idx = (beat_offset - 1) % len(chord_freqs)
                freq = chord_freqs[note_idx] * 2
            else:
                freq = chord_freqs[0] * 2

            if freq > 3000:
                freq *= 0.5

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
        print("Usage: gen_beat.py <duration_seconds> <output_path>")
        sys.exit(1)

    duration = float(sys.argv[1])
    output_path = sys.argv[2]
    sr = SAMPLE_RATE
    n_samples = int(sr * duration)

    # ─── Chord progression (C major, upbeat pop) ───
    # I - V - vi - IV (most popular pop progression)
    chords = [
        [note_freq('C4'), note_freq('E4'), note_freq('G4'), note_freq('B4')],    # Cmaj7
        [note_freq('G3'), note_freq('B3'), note_freq('D4'), note_freq('F#4')],   # Gmaj7
        [note_freq('A3'), note_freq('C4'), note_freq('E4'), note_freq('G4')],    # Am7
        [note_freq('F3'), note_freq('A3'), note_freq('C4'), note_freq('E4')],    # Fmaj7
    ]

    bass_notes = [note_freq('C2'), note_freq('G2'), note_freq('A2'), note_freq('F2')]
    chord_duration = BEAT_SEC * 4  # 1 bar per chord

    # ─── Build stereo track ───
    track_L = np.zeros(n_samples)
    track_R = np.zeros(n_samples)

    total_loops = int(np.ceil(duration / (chord_duration * len(chords))))

    # 1. Pad (stereo, lush) — this is the harmonic foundation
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

    # 2. Arpeggio (stereo, rhythmic) — gives it movement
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

    # 4. Drums (kick, clap/snare, hi-hat)
    total_beats = int(duration / BEAT_SEC)
    for beat in range(total_beats):
        beat_time = beat * BEAT_SEC
        if beat_time >= duration:
            break

        bar_pos = beat % 4

        # Kick on 1 and 3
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
            clap_len = min(int(sr * 0.12), n_samples - int(beat_time * sr))
            if clap_len > 0:
                t_c = np.linspace(0, 0.12, clap_len, endpoint=False)
                clap = gen_clap(t_c, sr)
                s = int(beat_time * sr)
                e = min(s + clap_len, n_samples)
                track_L[s:e] += clap[:e-s] * 1.2
                track_R[s:e] += clap[:e-s] * 1.2

        # Hi-hat on every 8th note
        for eighth in range(2):
            hh_time = beat_time + eighth * (BEAT_SEC / 2)
            if hh_time >= duration:
                break
            is_open = eighth == 1 and bar_pos in [1, 3]
            hh_len = min(int(sr * (0.12 if is_open else 0.06)), n_samples - int(hh_time * sr))
            if hh_len > 0:
                t_hh = np.linspace(0, 0.12 if is_open else 0.06, hh_len, endpoint=False)
                hh = gen_hihat(t_hh, sr, open=is_open)
                s = int(hh_time * sr)
                e = min(s + hh_len, n_samples)
                track_L[s:e] += hh[:e-s] * 2.5
                track_R[s:e] += hh[:e-s] * 2.5

    # 5. Bass line (syncopated, follows chord root)
    for loop in range(total_loops):
        for ci, bass_freq in enumerate(bass_notes):
            start = (loop * len(chords) + ci) * chord_duration
            if start >= duration:
                break
            actual_dur = min(chord_duration, duration - start)
            if actual_dur <= 0:
                break

            # Bass on beat 1, "and of 2", and beat 3 (driving pattern)
            for beat_offset in [0, BEAT_SEC * 2.5, BEAT_SEC * 3]:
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
        target = 10 ** (-3 / 20)  # -3dB
        track_L = track_L * (target / peak)
        track_R = track_R * (target / peak)

    stereo = np.column_stack([track_L, track_R])
    os.makedirs(os.path.dirname(output_path) or '.', exist_ok=True)
    sf.write(output_path, stereo, sr, subtype='PCM_16')
    print(f"Generated {duration:.1f}s upbeat beat track at {BPM} BPM -> {output_path}")

if __name__ == '__main__':
    main()
