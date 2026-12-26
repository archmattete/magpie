"""La Libreria di Maggie è aggiornata? Uso, dalla radice del repository:
  python3 tools/library/check.py           confronta i media dell'app con quelli dell'ultima libreria pubblicata (esce con 1 se manca qualcosa)
  python3 tools/library/check.py --fatto   da lanciare dopo aver pubblicato la libreria: salva lo stato in stato.json"""
import glob, hashlib, json, os, re, sys
STATE = 'tools/library/stato.json'
MEDIA = sorted(glob.glob('sounds/*.mp3') + glob.glob('magpie-*.png') + glob.glob('magpie-*.svg') + glob.glob('icon*.svg') + glob.glob('tools/library/img/*') + ['magpie.js', 'tools/library/index.html'])
now = {f: hashlib.sha256(open(f, 'rb').read()).hexdigest()[:16] for f in MEDIA}
listed = set(re.findall(r"\['(\w+)','", re.search(r'const A=\[(.*?)\];', open('tools/library/index.html').read(), re.S)[1]))
err = [f'{f}: suono non elencato in A (tools/library/index.html)' for f in now if f.startswith('sounds/') and os.path.basename(f)[7:-4] not in listed]
if '--fatto' in sys.argv:
    if err: sys.exit('\n'.join(err))
    json.dump(now, open(STATE, 'w'), indent=1); print('Stato della libreria salvato: committa', STATE); sys.exit()
old = json.load(open(STATE)) if os.path.exists(STATE) else {}
err += [f"{f}: {'nuovo' if f not in old else 'cambiato'}{' (scene o tesori: registra quelle toccate)' if f == 'magpie.js' else ''}" for f in now if old.get(f) != now[f]]
err += [f'{f}: tolto' for f in old if f not in now]
if err: sys.exit('LIBRERIA DA AGGIORNARE (passi in tools/library/README.md):\n- ' + '\n- '.join(err))
print('Libreria aggiornata')
