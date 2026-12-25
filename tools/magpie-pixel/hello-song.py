# I tre cinguettii di Maggie quando la saluti: gesti presi da canti d'uccello veri (due voci insieme, archi, scivolate, trilli, raffiche),
# misurati e ricreati da zero con sintesi (nessun campione) solo sulle note del suono treasure: Mi, Sol#, Si. La prima e l'ultima coppia di note vanno col battito d'ali.
# Uso: python3 tools/magpie-pixel/hello-song.py <cartella wav>   (stampa note e pose per magpie.js)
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
# ogni nota porta con sé la posa: w ali · f fronte · L R testa inclinata · l r di lato · u v di lato in su · c occhi chiusi, becco chiuso
def split(a, b, seq): w = (b - a) / len(seq); return [[a + i * w, a + (i + .74) * w, p] for i, p in enumerate(seq)]
def coo(y, t): voice(y, t, [(0, B6), (.12, E7), (.42, B6)], .42, vib=.012, rate=13, am=.5, amr=13); return [[t, t + .42, 'c']]    # contenta, a occhi chiusi: un tubare piano
def bye(y, t):   # due «uìp» insieme alle ali e un ultimo saluto mentre vola via
    voice(y, t, [(0, B6), (.06, B7), (.11, B7)], .85, h2=.22); voice(y, t + .15, [(0, E7), (.07, B7), (.13, B7)], .9, h2=.22)
    voice(y, t + .52, [(0, B7), (.2, E7)], .5); voice(y, t + .78, [(0, B7), (.22, E7)], .28); return [[t, t + .11, 'w'], [t + .15, t + .28, 'w']]
def arch(y, t, a=.95): voice(y, t, [(0, B6), (.075, B7), (.11, B7), (.19, B6)], a, h2=.24)
def trill(y, t, d): voice(y, t, [(0, B7), (d, B7)], .9, vib=.012, rate=10.9, am=.85)
def song1(y):   # due voci: nota corta e tenuta, scivolata, pedale basso col trillo alto, poi una sale mentre l'altra scende
    voice(y, 0, [(0, G6), (.07, G6)], .8); voice(y, .11, [(0, E7), (.17, E7)], .85)
    voice(y, .34, [(0, B6), (.12, E7), (.3, B7)], .8)
    voice(y, .7, [(0, B6), (.72, B6)], .6, vib=.008, rate=7.8); voice(y, .71, [(0, E8), (.7, E8)], .62, vib=.022, rate=7.8, am=.35, amr=7.8)
    voice(y, 1.42, [(0, E8), (.11, B7), (.42, G8), (.55, B7), (.64, B7)], .8); voice(y, 1.46, [(0, E7), (.5, B6)], .5)
    voice(y, 2.12, [(0, E7), (.1, E7)], .8); voice(y, 2.26, [(0, G7), (.1, G7)], .8); voice(y, 2.4, [(0, B7), (.28, E7)], .85)
    return [[0, .07, 'w'], [.11, .28, 'w'], [.34, .64, 'u']] + split(.7, 1.42, 'LRLR') + [[1.42, 1.62, 'r'], [1.67, 2.06, 'v'], [2.12, 2.22, 'L'], [2.26, 2.36, 'R'], [2.4, 2.68, 'l']] + coo(y, 2.74) + bye(y, 3.22), 3.54
def song2(y):   # due archi, salita che si apre in un trillo, archetto; botta e risposta di qua e di là, altro trillo
    arch(y, 0); arch(y, .22); voice(y, .46, [(0, G6), (.2, B7), (.24, B7)], .85, h2=.22); trill(y, .7, .74)
    voice(y, 1.49, [(0, E7), (.09, G7), (.2, E7)], .85); arch(y, 1.74, .85); arch(y, 1.97, .85)
    voice(y, 2.2, [(0, G6), (.18, B7), (.2, B7)], .85, h2=.22); trill(y, 2.4, .46)
    return [[0, .19, 'w'], [.22, .41, 'w'], [.46, .68, 'v']] + split(.7, 1.44, 'LRLR') + [[1.49, 1.69, 'f'], [1.74, 1.93, 'l'], [1.97, 2.16, 'r'], [2.2, 2.38, 'u']] + split(2.4, 2.86, 'RLR') + coo(y, 2.9) + bye(y, 3.38), 3.7
def song3(y):   # raffica di colpetti, telefonino a due note, un fischio che scende e uno che sale, di nuovo raffica e telefonino
    def rattle(t0, n):
        for i in range(n): tick(y, t0 + .0625 * i, (E7, B7)[i % 2], .5 + .04 * i)
    def ring(t): voice(y, t, [(0, B7), (.09, B7)], .72); voice(y, t + .05, [(0, E8), (.1, E8)], .5); voice(y, t, [(0, E7), (.12, E7)], .35)
    rattle(0, 9)
    for i in range(4): ring(.6 + .2 * i)
    voice(y, 1.42, [(0, G7), (.06, G7), (.36, E7)], .9); voice(y, 1.82, [(0, G7), (.12, B7), (.3, B7)], .85); rattle(2.17, 5)
    for i in range(2): ring(2.5 + .2 * i)
    return [[t * .0625, t * .0625 + .036, 'w' if t < 5 else 'f'] for t in range(9)] + [[.6 + .2 * i, .74 + .2 * i, 'LRLR'[i]] for i in range(4)] + [[1.42, 1.78, 'l'], [1.82, 2.12, 'v']] + [[2.17 + .0625 * i, 2.206 + .0625 * i, 'f'] for i in range(5)] + [[2.5, 2.64, 'L'], [2.7, 2.84, 'R']] + coo(y, 2.9) + bye(y, 3.38), 3.7
out = {}
for k, fn in enumerate((song1, song2, song3), 1):
    y = np.zeros(int(6 * SR)); L, fly = fn(y); y = y[:int((fly + 1.2) * SR)]
    wet = y.copy()
    for d, g in ((.023, .16), (.041, .13), (.067, .1), (.103, .07), (.151, .045)): m = int(d * SR); wet[m:] += g * y[:-m]    # un po' d'aria attorno
    wet = wet / np.abs(wet).max() * .6; wet[-800:] *= np.linspace(1, 0, 800)
    w = wave.open(f'{sys.argv[1]}/hello{k}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((wet * 32767).astype('<i2').tobytes()); w.close()
    out[f'hello{k}'] = {'fly': round(fly, 2), 'n': [[round(a, 2), round(b, 2), p] for a, b, p in L]}
# "uìp!" della passeggiata, quando si accorge che la guardi: un singhiozzo basso e un fischio che schizza su (Mi → Si)
y = np.zeros(int(.6 * SR)); voice(y, 0, [(0, B6), (.045, B6)], .7, att=.004, rel=.012); voice(y, .065, [(0, E7), (.07, B7), (.16, B7)], .95, h2=.22, att=.005)
wet = y.copy()
for d, g in ((.023, .16), (.041, .13), (.067, .1), (.103, .07)): m = int(d * SR); wet[m:] += g * y[:-m]
wet = wet / np.abs(wet).max() * .55; w = wave.open(f'{sys.argv[1]}/oops.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((wet * 32767).astype('<i2').tobytes()); w.close()
print(json.dumps(out))
