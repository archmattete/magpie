# Libreria dei media: le 12 note del nido (come note() in magpie.js), le pose di Maggie, i tesori e le piume. Uso: python3 tools/library/images.py <cartella>
import json, math, os, re, subprocess, sys, wave
import numpy as np
from PIL import Image
O = sys.argv[1]; os.makedirs(O, exist_ok=True); src = open('magpie.js').read()
for i in range(12):
    t = np.arange(int(1.8 * 44100)) / 44100; f = 659.26 * 2 ** (i / 12)
    y = sum(v * np.sin(2 * math.pi * f * m * t) for m, v in ((1, .3), (2, .075), (3, .024))) * np.minimum(t / .006, 1) * np.exp(-np.maximum(t - .006, 0) / .42)
    w = wave.open(f'{O}/n.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100); w.writeframes((y * 32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{O}/n.wav', '-b:a', '96k', f'{O}/nota-{i}.mp3'], check=True)
os.remove(f'{O}/n.wav')
poses = re.findall(r"'(\w+)'", re.search(r'POSES = \[(.*?)\]', src, re.S)[1])
im = Image.open('magpie-sprites.png').convert('RGBA'); assert im.width == 37 * len(poses), (im.width / 37, len(poses))
body = src[src.index('const GIFTS = {'):]; body = body[:body.index('\n  };')]; T = []
for k, pal, rows in re.findall(r"(\w+): \{ pal: \{(.*?)\}, map: \[(.*?)\] \}", body):
    P = dict(re.findall(r"(\w): '(.*?)'", pal)); R = re.findall(r"'(.*?)'", rows); g = Image.new('RGBA', (len(R[0]), len(R)))
    for j, r in enumerate(R):
        for i, c in enumerate(r):
            v = P.get(c)
            if v: g.putpixel((i, j), tuple(int(v[q:q + 2], 16) for q in (1, 3, 5)) + (255,) if v[0] == '#' else tuple(round(float(x) * (255 if q == 3 else 1)) for q, x in enumerate(v[5:-1].split(','))))
    g.save(f'{O}/tesoro-{k}.png'); T.append(k)
import shutil
for f in ('magpie-sprites.png', 'magpie-feathers.png', 'magpie-mascot.svg', 'magpie-logo.svg', 'magpie-logo-light.svg', 'magpie-wordmark.svg', 'icon.svg', 'icon-ink.svg'): shutil.copy(f, O)
for f in os.listdir('sounds'): shutil.copy('sounds/' + f, O)
json.dump({'poses': poses, 'treasures': T, 'version': re.search(r'magpie-v(\d+)', open('sw.js').read())[1]}, open(f'{O}/data.json', 'w'))
print(len(poses), 'pose', T)
