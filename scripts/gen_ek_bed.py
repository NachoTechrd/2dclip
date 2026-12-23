"""Generate a clean ambient electronic backing bed + transition SFX WAV (no copyright)."""
import math
import struct
import sys
import wave

def gen_bed(out_wav: str, duration: float = 30.0, scenes: int = 10, root_hz: float = 110.0, sr: int = 44100):
    n = int(duration * sr)
    scene_len = duration / max(1, scenes)
    buf = []
    # Chord progression intervals (minor/editorial vibe): i - VI - III - VII
    chords = [
        (1.0, 1.189, 1.498),
        (0.794, 1.0, 1.189),
        (1.189, 1.498, 1.782),
        (0.891, 1.122, 1.335),
    ]
    for i in range(n):
        t = i / sr
        bar = int(t / 3.0) % len(chords)
        c = chords[bar]
        # Soft warm pad
        pad = 0.0
        for ratio in c:
            pad += math.sin(2 * math.pi * root_hz * ratio * t)
            pad += 0.25 * math.sin(2 * math.pi * root_hz * 2 * ratio * t)
        pad *= 0.055

        # Gentle sub pulse every 0.5s (120 BPM editorial pulse)
        beat_t = t % 0.5
        kick = math.exp(-beat_t * 14.0) * math.sin(2 * math.pi * (55 + 90 * math.exp(-beat_t * 30.0)) * beat_t) * 0.14

        # Subtle hi-hat tick offbeat
        off_t = (t + 0.25) % 0.5
        tick = math.exp(-off_t * 85.0) * math.sin(2 * math.pi * 6400 * off_t) * 0.015

        # Scene transition chime/whoosh at every boundary
        local = t % scene_len
        sfx = 0.0
        if t > 0.2 and local < 0.22:
            env = math.sin(math.pi * local / 0.22)
            sfx = env * math.sin(2 * math.pi * (320 + 680 * (local / 0.22)) * local) * 0.09

        # Fade in/out master envelope
        fade = 1.0
        if t < 0.5:
            fade = t / 0.5
        elif t > duration - 1.2:
            fade = max(0.0, (duration - t) / 1.2)

        sample = max(-0.92, min(0.92, (pad + kick + tick + sfx) * fade))
        buf.append(int(sample * 32767))

    with wave.open(out_wav, 'w') as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(struct.pack('<' + 'h' * len(buf), *buf))

if __name__ == '__main__':
    out = sys.argv[1]
    dur = float(sys.argv[2]) if len(sys.argv) > 2 else 30.0
    scenes = int(sys.argv[3]) if len(sys.argv) > 3 else 10
    root = float(sys.argv[4]) if len(sys.argv) > 4 else 110.0
    gen_bed(out, dur, scenes, root)
    print(f"BED_OK {out} {dur}s")
