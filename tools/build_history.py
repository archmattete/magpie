"""Builds MAGPIE's market price history packs (last 90 days), one JSON file per set.

Magic: Cardmarket prices from MTGJSON (AllPrices, normal and foil, in euro).
Pokémon and Yu-Gi-Oh!: TCGplayer market prices from the daily tcgcsv.com archives (in dollars: the app
uses them as percentage changes of the card's own value).

Usage: python tools/build_history.py hist/sets.json OUT_DIR
OUT_DIR keeps state/ between runs, so each night only the new day's archive is downloaded.
"""
import datetime, gzip, io, json, lzma, os, re, shutil, sys, tempfile, time, urllib.error, urllib.request

import py7zr

CFG, OUT = sys.argv[1], sys.argv[2]
cfg = json.load(open(CFG))
os.makedirs(f'{OUT}/state', exist_ok=True)
UA = {'User-Agent': 'magpie-price-history/1.0'}
DAYS_KEPT = 90
TODAY = datetime.date.today()


def get(url, binary=False, tries=4):
    for k in range(tries):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300).read()
            return data if binary else json.loads(data)
        except Exception as e:
            err = e
            time.sleep(3 * (k + 1))
    raise err


def r2(v):
    return None if v is None else round(float(v), 2)


def series(src, days, mul=1.0):
    """Prices aligned to days (last known price on or before each day) + the latest price at the end."""
    if not src:
        return None
    keys = sorted(src)
    out, j, cur = [], 0, None
    for d in days:
        while j < len(keys) and keys[j] <= d:
            cur = src[keys[j]]
            j += 1
        out.append(r2(cur * mul) if cur is not None else None)
    out.append(r2(src[keys[-1]] * mul))
    return out if any(v is not None for v in out[:-1]) else None


def write(name, data):
    with open(f'{OUT}/{name}.json', 'w') as f:
        json.dump(data, f, separators=(',', ':'))


packs, alias = [], {}

# ---------------- Magic (MTGJSON) ----------------
if cfg.get('magic'):
    print('Magic: downloading AllPrices…', flush=True)
    allp = json.load(lzma.open(io.BytesIO(get('https://mtgjson.com/api/v5/AllPrices.json.xz', binary=True))))['data']
    mdays = sorted({d for p in allp.values() for f in p.get('paper', {}).get('cardmarket', {}).get('retail', {}).values() for d in f})
    mdays = mdays[-DAYS_KEPT:]
    for code in cfg['magic']:
        try:
            s = get(f'https://mtgjson.com/api/v5/{code}.json')['data']
        except Exception as e:
            print('  skip', code, e)
            continue
        cards = {}
        for c in s['cards']:
            p = allp.get(c['uuid'], {}).get('paper', {})
            e = {}
            for fin, key in (('normal', 'n'), ('foil', 'f')):
                cm = p.get('cardmarket', {}).get('retail', {}).get(fin)
                ser = series(cm, mdays) if cm else series(p.get('tcgplayer', {}).get('retail', {}).get(fin), mdays, 0.93)
                if ser:
                    e[key] = ser
            if e:
                cards[c['number']] = e
        name = f'magic-{code.lower()}'
        write(name, {'cur': '€', 'days': mdays, 'cards': cards})
        packs.append(name)
        print(' ', name, len(cards), flush=True)
    del allp

# ---------------- TCGplayer products to follow ----------------
st_path = f'{OUT}/state/tcg.json.gz'
state = json.load(gzip.open(st_path)) if os.path.exists(st_path) else {'maps': {}, 'days': {}, 'pids': []}
maps = state['maps']          # "pokemon:<set>" / "yugioh:<abbr>" / "jp:<group>" → {card: [[productId, rarity]]}
num = lambda s: str(int(s)) if str(s).isdigit() else str(s).upper()

for sid in cfg.get('pokemon', []):
    key = f'pokemon:{sid}'
    if key in maps:
        continue
    print('Pokémon map', sid, flush=True)
    m = {}
    for c in get(f'https://api.tcgdex.net/v2/en/sets/{sid}')['cards']:
        try:
            tp = (get(f"https://api.tcgdex.net/v2/en/cards/{c['id']}").get('pricing') or {}).get('tcgplayer') or {}
        except Exception:
            continue
        pids = sorted({v['productId'] for v in tp.values() if isinstance(v, dict) and v.get('productId')})
        if pids:
            m[num(c['localId'])] = [[p, ''] for p in pids]
    maps[key] = m

ygroups = None
for abbr in cfg.get('yugioh', []):
    key = f'yugioh:{abbr}'
    if key in maps:
        continue
    if ygroups is None:
        ygroups = get('https://tcgcsv.com/tcgplayer/2/groups')['results']
    print('Yu-Gi-Oh! map', abbr, flush=True)
    m = {}
    for g in [g for g in ygroups if (g.get('abbreviation') or '').upper() == abbr.upper()]:
        for p in get(f"https://tcgcsv.com/tcgplayer/2/{g['groupId']}/products")['results']:
            ext = {e['name']: e['value'] for e in p.get('extendedData', [])}
            if ext.get('Number'):
                m.setdefault(ext['Number'].upper(), []).append([p['productId'], ext.get('Rarity', '')])
    maps[key] = m

for jp in cfg.get('pokemon_jp', []):
    key = f"jp:{jp['group']}"
    if key in maps:
        continue
    print('JP map', jp['group'], flush=True)
    m = {}
    for p in get(f"https://tcgcsv.com/tcgplayer/85/{jp['group']}/products")['results']:
        ext = {e['name']: e['value'] for e in p.get('extendedData', [])}
        if ext.get('Number'):
            m.setdefault(num(ext['Number'].split('/')[0]), []).append([p['productId'], ext.get('Rarity', '')])
    maps[key] = m

want = sorted({p for m in maps.values() for lst in m.values() for p, _ in lst})
if set(want) - set(state['pids']):
    state['days'] = {}                       # new products: read the past days again
state['pids'] = want
wanted = set(want)

# ---------------- Daily archives ----------------
days = [(TODAY - datetime.timedelta(days=k)).isoformat() for k in range(DAYS_KEPT, 0, -1)]
fails = 0
for d in reversed(days):                     # prima i giorni più recenti
    if d in state['days']:
        continue
    if fails >= 3:
        print('  too many errors: the other days are read next night', flush=True)
        break
    time.sleep(2)                            # gentile con tcgcsv.com
    blob = None
    for k in range(4):
        try:
            blob = urllib.request.urlopen(urllib.request.Request(f'https://tcgcsv.com/archive/tcgplayer/prices-{d}.ppmd.7z', headers=UA), timeout=300).read()
            break
        except urllib.error.HTTPError as e:
            if e.code == 404:
                break
            print(' ', d, 'HTTP', e.code, '- waiting', flush=True)
            time.sleep(60 * (k + 1) if e.code == 429 else 10)
        except Exception as e:
            print(' ', d, e, flush=True)
            time.sleep(10)
    if blob is None:
        fails += 1
        print(' ', d, 'no archive', flush=True)
        continue
    fails = 0
    tmp = tempfile.mkdtemp()
    try:
        with py7zr.SevenZipFile(io.BytesIO(blob)) as z:
            names = [n for n in z.getnames() if re.match(rf'{d}/(2|3|85)/\d+/prices$', n)]
            z.extract(path=tmp, targets=names)
        rec = {}
        for n in names:
            for p in json.load(open(os.path.join(tmp, n))).get('results', []):
                if p['productId'] in wanted and p.get('marketPrice'):
                    rec[f"{p['productId']}|{p['subTypeName']}"] = p['marketPrice']
        state['days'][d] = rec
        print(' ', d, len(rec), flush=True)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
state['days'] = {d: v for d, v in state['days'].items() if d in days}
with gzip.open(st_path, 'wt') as f:
    json.dump(state, f, separators=(',', ':'))

tdays = sorted(state['days'])
by_key = {}
for d in tdays:
    for k, v in state['days'][d].items():
        by_key.setdefault(k, {})[d] = v
subs_of = {}
for k in by_key:
    pid, sub = k.split('|', 1)
    subs_of.setdefault(int(pid), []).append(sub)


def entry(pid):
    return {sub: s for sub in subs_of.get(pid, []) if (s := series(by_key[f'{pid}|{sub}'], tdays))}


if tdays:
    for key, m in maps.items():
        kind, sid = key.split(':', 1)
        cards = {}
        for card, lst in m.items():
            if kind == 'yugioh':
                e = [{'r': rar, 's': s} for pid, rar in lst if (s := entry(pid))]
            else:
                e = {}
                for pid, _ in lst:
                    e.update(entry(pid))
            if e:
                cards[card] = e
        name = {'pokemon': f'pokemon-{sid}', 'yugioh': f'yugioh-{sid.lower()}', 'jp': f'tcg-85-{sid}'}[kind]
        write(name, {'cur': '$', 'days': tdays, 'cards': cards})
        packs.append(name)
        print(' ', name, len(cards), flush=True)
    for jp in cfg.get('pokemon_jp', []):
        alias['pokemon|' + re.sub(r'[^a-z0-9]+', ' ', jp['set'].lower()).strip()] = f"tcg-85-{jp['group']}"

alldays = sorted(set(tdays) | set(mdays if cfg.get('magic') else []))
write('index', {'built': datetime.datetime.utcnow().isoformat(timespec='seconds') + 'Z', 'lastDay': alldays[-1] if alldays else None,
                'packs': sorted(packs), 'alias': alias})
print('done', len(packs), 'packs')
