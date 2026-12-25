# I tre cinguettii di Maggie quando la saluti: fischi, scivolate e trilli da robottino, originali, solo sulle note del suono treasure
# (Mi e Si, più il Sol# dello stesso accordo), e alla fine i due rintocchi del treasure. Uso: python3 tools/magpie-pixel/hello-song.py <cartella wav>
import sys, wave, json, numpy as np
SR = 44100; B5, E6, G6, B6, E7 = 987.77, 1318.51, 1661.22, 1975.53, 2637.02
def tone(y, t0, dur, f0, f1=None, curve=1., vib=0, rate=22, amp=1., bell=False):
    n = int(dur * SR); t = np.arange(n) / SR; u = t / dur; f1 = f1 or f0
    f = f0 * (f1 / f0) ** (u ** curve) * (1 + vib * np.sin(2 * np.pi * rate * t)); ph = 2 * np.pi * np.cumsum(f) / SR
    if bell: s = np.exp(-4.2 * t) * (np.sin(ph) + .25 * np.sin(2 * ph) + .08 * np.sin(3 * ph)); env = np.minimum(1, t / .003)
    else:
        w = .5 + .5 * np.sin(np.pi * u) ** 2                      # la "bocca" si apre e si chiude: più armoniche a metà nota
        s = np.sin(ph) + .42 * w * np.sin(2 * ph) + .2 * w * np.sin(3 * ph); s = np.tanh(1.25 * s); env = np.minimum(1, np.minimum(t / .005, (dur - t) / .012)).clip(0)
    env = env * np.minimum(1, (dur - t) / .02).clip(0); i = int(t0 * SR); y[i:i + n] += amp * s * env
def bells(y, t): tone(y, t, 1.0, E6, amp=.55, bell=True); tone(y, t + .12, 1.1, B6, amp=.6, bell=True)
S = {
 'hello1': [(0, .09, E6, B6), (.11, .07, B6, E6), (.22, .09, E6, B6), (.33, .1, B6, E7), (.48, .3, B6, B6, 1, .085, 21), (.84, .07, B5), (.94, .07, E6), (1.04, .27, B5, E7, 1.6)],
 'hello2': [(i * .062, .052, a, b) for i, (a, b) in enumerate([(E6, E6), (B6, E7), (G6, G6), (E7, B6), (B5, E6), (E6, E6), (B6, B6), (E7, E7), (G6, B6), (B6, G6)])] + [(.72, .34, E7, E6, .8, .05, 26), (1.12, .06, B5), (1.21, .08, E6, B6), (1.31, .1, B6, E7)],
 'hello3': [(0, .14, B5, B6, .7), (.15, .22, B6, G6, 1.4, .012, 9), (.47, .13, E6, B6, .7), (.62, .42, E7, B6, 2.2, .022, 11)],
}
END = {'hello1': 1.36, 'hello2': 1.46, 'hello3': 1.12}
for k, L in S.items():
    y = np.zeros(int((END[k] + 1.3) * SR))
    for t, d, a, *r in L: tone(y, t, d, a, *r)
    bells(y, END[k]); wet = y.copy()
    for d, g in ((.031, .16), (.057, .11), (.089, .07)): m = int(d * SR); wet[m:] += g * y[:-m]
    wet = wet / np.abs(wet).max() * .6; w = wave.open(f'{sys.argv[1]}/{k}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((wet * 32767).astype('<i2').tobytes()); w.close()
print(json.dumps({k: [[round(t, 2), round(t + d, 2)] for t, d, *_ in L] + [[END[k], END[k] + .1], [END[k] + .12, END[k] + .4]] for k, L in S.items()}))
