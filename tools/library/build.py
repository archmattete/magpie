# Libreria dei media, ultimo passo: copertine, durate dei suoni e data.js. Uso: python3 tools/library/build.py <cartella>   (dopo images.py e record.js)
import datetime, glob, json, os, shutil, subprocess, sys
O = sys.argv[1]; d = json.load(open(f'{O}/data.json'))
COVER = {'avvio': .9, 'ladra': 6.5, 'passeggiata': 9.7, 'passeggiata-tocco': 2.85, 'regalo': 4.9, 'regalo-tocco': 8.2, 'fuga': 5.15, 'pisolino': 12, 'pisolino-tocco': 10.3, 'specchio': 9.4, 'bagnetto': 4.5, 'bagnetto-tocco': 4.8, 'ciao-1': 2.5, 'ciao-2': 2.6, 'ciao-3': 1.1, 'piuma': 9, 'piuma-presa': 6.6, 'nido': 1, 'x-bagnetto': 4.5, 'x-ding': 5.1, 'x-robot': 2.2, 'x-canto-ding': 3}   # il momento più riconoscibile
dur = lambda f: float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True, check=True).stdout)
for f in glob.glob(f'{O}/*.mp4'):
    k = os.path.basename(f)[:-4]; subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(min(COVER.get(k, 3), dur(f) - .2)), '-i', f, '-frames:v', '1', '-update', '1', '-vf', 'scale=412:-2', '-q:v', '4', f[:-4] + '.jpg'], check=True)
for f in glob.glob('tools/library/img/*'): shutil.copy(f, O)
shutil.copy('tools/library/index.html', O)
d['sec'] = {os.path.basename(f)[7:-4]: round(dur(f), 1) for f in glob.glob('sounds/*.mp3')}
M = 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split(); t = datetime.date.today(); d['date'] = f'{t.day} {M[t.month - 1]} {t.year}'
d['types'] = 'Grass Fire Water Lightning Psychic Fighting Darkness Metal Fairy Dragon Colorless'.split()
open(f'{O}/data.js', 'w').write('const LIB=' + json.dumps(d, ensure_ascii=False, indent=0) + ';\n')
