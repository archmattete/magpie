# I tre cinguettii di Maggie quando la saluti: gesti presi da canti d'uccello veri (due voci insieme, archi, scivolate, trilli, raffiche),
# misurati e ricreati da zero con sintesi (nessun campione) solo sulle note del suono treasure: Mi, Sol#, Si. Alla fine i due rintocchi del treasure.
# Uso: python3 tools/magpie-pixel/hello-song.py <cartella wav>   (stampa i momenti delle note per magpie.js)
import sys, wave, json, numpy as np
SR = 44100; rng = np.random.default_rng(3)
E6, G6, B6 = 1318.51, 1661.22, 1975.53; E7, G7, B7 = 2 * E6, 2 * G6, 2 * B6; E8, G8 = 2 * E7, 2 * G7
def voice(y, t0, pts, amp=1., vib=0, rate=8, am=0, amr=11, h2=.16, h3=.05, att=.012, rel=.03):
    """pts: [(secondi, nota)…]; la nota scivola da un punto all'altro con curva morbida. vib: vibrato; am: battito del volume (trillo)"""
    T, F = zip(*pts); n = int(T[-1] * SR); t = np.arange(n) / SR; f = np.zeros(n)
    for a, b, p, q in zip(T, T[1:], F, F[1:]):
        m = (t >= a) & (t < b); u = (t[m] - a) / (b - a); u = u * u * (3 - 2 * u); f[m] = p * (q / p) ** u
    jit = np.interp(t, np.arange(0, T[-1] + .02, .01), rng.normal(0, .0016, int((T[-1] + .02) / .01) + 1)[:len(np.arange(0, T[-1] + .02, .01))])   # la minima incertezza di una gola vera
    f = f * (1 + vib * np.sin(2 * np.pi * rate * t) + jit); ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + h2 * np.sin(2 * ph) * (f < 8000) + h3 * np.sin(3 * ph) * (f < 5500)
    e = np.minimum(1, t / att) * np.minimum(1, (T[-1] - t) / rel); e = np.clip(e, 0, 1) ** 1.3 * (1 - am * (.5 + .5 * np.cos(2 * np.pi * amr * t)))
    loud = np.interp(np.log2(f), np.log2([900, 1800, 3400, 5300, 8000]), [1, .85, .62, .6, .5])                                                 # gli acuti non devono bucare le orecchie
    i = int(t0 * SR); y[i:i + n] += amp * s * e * loud
def tick(y, t0, f, amp=.6, d=.026):   # colpetto secco della raffica: nota brevissima con un soffio
    n = int(d * SR); t = np.arange(n) / SR; nz = np.convolve(rng.normal(0, 1, n), [.25, -.5, .25], 'same')
    i = int(t0 * SR); y[i:i + n] += amp * np.exp(-150 * t) * np.minimum(1, t / .001) * (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * 2 * f * t) + .5 * nz)
def bell(y, t0, f, amp, d=1.1):
    n = int(d * SR); t = np.arange(n) / SR; i = int(t0 * SR)
    y[i:i + n] += amp * np.minimum(1, t / .003) * np.minimum(1, (d - t) / .02) * np.exp(-4.2 * t) * (np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t) + .08 * np.sin(6 * np.pi * f * t))
def split(a, b, k): w = (b - a) / k; return [[a + i * w, a + (i + .72) * w] for i in range(k)]
def song1(y):   # due voci: nota corta e tenuta, scivolata, pedale basso col trillo alto, poi una sale mentre l'altra scende
    voice(y, 0, [(0, G6), (.07, G6)], .8); voice(y, .11, [(0, E7), (.17, E7)], .85)
    voice(y, .36, [(0, B6), (.12, E7), (.3, B7)], .8)
    voice(y, .78, [(0, B6), (.72, B6)], .6, vib=.008, rate=7.8); voice(y, .8, [(0, E8), (.7, E8)], .62, vib=.022, rate=7.8, am=.35, amr=7.8)
    voice(y, 1.5, [(0, E8), (.11, B7), (.42, G8), (.55, B7), (.64, B7)], .8); voice(y, 1.55, [(0, E7), (.5, B6)], .5)
    return 2.24, [[0, .07], [.11, .28], [.36, .66]] + split(.8, 1.5, 4) + [[1.5, 1.72], [1.8, 2.14]]
def song2(y):   # due archi veloci, respiro, salita che si apre in un trillo, archetto finale
    for t in (0, .24): voice(y, t, [(0, B6), (.075, B7), (.11, B7), (.19, B6)], .95, h2=.24)
    voice(y, .56, [(0, G6), (.2, B7), (.24, B7)], .85, h2=.22); voice(y, .79, [(0, B7), (.75, B7)], .9, vib=.012, rate=10.9, am=.85)
    voice(y, 1.64, [(0, E7), (.09, G7), (.2, E7)], .85)
    return 1.94, [[0, .19], [.24, .43], [.56, .78]] + split(.79, 1.54, 5) + [[1.64, 1.84]]
def song3(y):   # raffica di colpetti, telefonino a due note, fischio che scende e fischio che sale
    r = [.0625 * i for i in range(10)]
    for i, t in enumerate(r): tick(y, t, (E7, B7)[i % 2], .5 + .04 * i)
    p = [.76 + .2 * i for i in range(4)]
    for i, t in enumerate(p): voice(y, t, [(0, B7), (.09, B7)], .72); voice(y, t + .05, [(0, E8), (.1, E8)], .5); voice(y, t, [(0, E7), (.12, E7)], .35)
    voice(y, 1.66, [(0, G7), (.06, G7), (.36, E7)], .9); voice(y, 2.1, [(0, G7), (.12, B7), (.3, B7)], .85)
    return 2.5, [[t, t + .04] for t in r] + [[t, t + .12] for t in p] + [[1.66, 2.0], [2.1, 2.38]]
out = {}
for k, fn in enumerate((song1, song2, song3), 1):
    y = np.zeros(int(4.2 * SR)); end, L = fn(y); bell(y, end, E6, .5); bell(y, end + .12, B6, .55); y = y[:int((end + 1.35) * SR)]
    wet = y.copy()
    for d, g in ((.023, .16), (.041, .13), (.067, .1), (.103, .07), (.151, .045)): m = int(d * SR); wet[m:] += g * y[:-m]    # un po' d'aria attorno
    wet = wet / np.abs(wet).max() * .6; wet[-800:] *= np.linspace(1, 0, 800)
    w = wave.open(f'{sys.argv[1]}/hello{k}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((wet * 32767).astype('<i2').tobytes()); w.close()
    out[f'hello{k}'] = [[round(a, 2), round(b, 2)] for a, b in L] + [[end, round(end + .1, 2)], [round(end + .12, 2), round(end + .4, 2)]]
print(json.dumps(out))
