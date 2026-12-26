"""Suoni «foil» e «reverse» per il + del visore: lo stesso ding di sounds/magpie-ding.mp3
con sopra una scia di campanellini in Mi maggiore. Uso: python3 tools/build_foil_dings.py [cartella]"""
import subprocess, sys
import numpy as np
SR = 44100
OUT = sys.argv[1] if len(sys.argv) > 1 else 'sounds'
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'sounds/magpie-ding.mp3', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
ding = np.frombuffer(raw, np.float32).astype(float)
PEAK = np.abs(ding).max()
RMS = lambda x: np.sqrt((x[:int(.5 * SR)] ** 2).mean())
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def bell(f, dur, bright):
    t = np.arange(int(dur * SR)) / SR
    x = np.zeros_like(t)
    for r, a, d in [(1, 1, 1), (2.0, .28 * bright, .6), (2.76, .2 * bright, .42), (5.4, .07 * bright, .2)]:
        if f * r < 15000:
            x += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * 6 / (dur * d))
    return x * np.minimum(1, t / .003)

def make(notes, length, bright, twinkle, seed):
    y = np.zeros(int(length * SR)); n = min(len(ding), len(y)); y[:n] += ding[:n]
    rng = np.random.default_rng(seed)
    def put(at, x):
        i = int(at * SR); m = min(len(x), len(y) - i)
        if m > 0: y[i:i + m] += x[:m]
    for at, midi, gain, dur in notes:
        put(at, PEAK * gain * bell(hz(midi), dur, bright))
    # polvere di luce: campanellini minuscoli e acutissimi, sempre più radi e piano
    scale = [112, 116, 119, 124]
    for k in range(twinkle):
        at = .16 + (length - .4) * (k / max(1, twinkle)) + rng.uniform(0, .03)
        put(at, PEAK * .2 * (1 - .75 * k / twinkle) * bell(hz(rng.choice(scale)), .16, .5))
    # eco leggera, come una stanza piccola di vetro
    for d, g in [(.071, .22), (.127, .13)]:
        i = int(d * SR); y[i:] += g * y[:-i].copy()
    y[-int(.12 * SR):] *= np.linspace(1, 0, int(.12 * SR)) ** 2
    y *= RMS(ding) / RMS(y)                       # stesso volume percepito del ding
    return y * min(1, .89 / np.abs(y).max())

Gs7, B7, E8, Gs8, B8 = 104, 107, 112, 116, 119   # il ding è un Mi7: la scia sale da lì
SOUNDS = {
    'foil': make([(.07, Gs7, .5, .5), (.13, B7, .5, .55), (.19, E8, .42, .6)], 1.0, .8, 8, 3),
    'reverse': make([(.05, Gs7, .5, .5), (.10, B7, .55, .55), (.15, E8, .55, .65), (.20, Gs8, .42, .7), (.32, B7, .3, .6), (.38, E8, .34, .7), (.44, Gs8, .28, .7), (.50, B8, .2, .7)], 1.6, 1, 22, 8),
}
for name, y in SOUNDS.items():
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-b:a', '128k', f'{OUT}/magpie-{name}.mp3'], input=y.astype(np.float32).tobytes(), check=True)
