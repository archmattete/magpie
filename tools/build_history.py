"""Builds MAGPIE's market price history packs (last 90 days), one JSON file per set.

Magic: Cardmarket prices from MTGJSON (AllPrices, normal and foil, in euro).
Pokémon and Yu-Gi-Oh!: TCGplayer market prices from the daily tcgcsv.com archives (in dollars: the app
uses them as percentage changes of the card's own value).

Usage: python tools/build_history.py hist/sets.json OUT_DIR
OUT_DIR keeps state/ between runs, so each night only the new day's archive is downloaded.
"""
import concurrent.futures, datetime, gzip, io, json, lzma, os, re, shutil, sys, tempfile, time, urllib.error, urllib.parse, urllib.request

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


packs, alias, msets = [], {}, {}

# ---------------- Magic: where to find each card (boosters, bundles, decks) ----------------
def build_where(msets):
    """where-magic-<set>.json: for each product of the set, which cards it holds and with what odds per pack."""
    ref = {}                                  # uuid → "SET:number"
    names = {}
    for code, s in msets.items():
        for c in s['cards']:
            ref[c['uuid']] = f"{code}:{c['number']}"
            names[f"{code}:{c['number']}"] = c['name']
    index = {}
    for code, s in msets.items():
        # odds per pack (normal and foil kept apart)
        boosters = {}
        for bcode, b in (s.get('booster') or {}).items():
            tw = b.get('boostersTotalWeight') or sum(v['weight'] for v in b['boosters'])
            p = {}
            for var in b['boosters']:
                miss = {}
                for sheet, cnt in var['contents'].items():
                    sh = b['sheets'].get(sheet)
                    if not sh or not sh.get('totalWeight'):
                        continue
                    k = 1 if sh.get('foil') else 0
                    for uuid, w in sh['cards'].items():
                        r = ref.get(uuid)
                        if not r:
                            continue
                        m = miss.setdefault(r, [1.0, 1.0])
                        m[k] *= (1 - w / sh['totalWeight']) ** cnt
                for r, m in miss.items():
                    acc = p.setdefault(r, [0.0, 0.0])
                    for k in (0, 1):
                        acc[k] += var['weight'] / tw * (1 - m[k])
            boosters[bcode] = {'name': b.get('name', bcode), 'p': {r: [float(f'{v[0]:.4g}'), float(f'{v[1]:.4g}')] for r, v in p.items()}}
        # decks (theme decks, land packs …)
        decks = {}
        for d in s.get('decks') or []:
            cs = {}
            for part in ('commander', 'mainBoard', 'sideBoard'):
                for c in d.get(part) or []:
                    r = ref.get(c['uuid'])
                    if r:
                        cs[r] = cs.get(r, 0) + c.get('count', 1)
            if cs:
                decks[d['name']] = cs
        # sealed products and their prices (TCGplayer, USD → EUR)
        prices = {}
        if s.get('tcgplayerGroupId'):
            try:
                for x in get(f"https://tcgcsv.com/tcgplayer/1/{s['tcgplayerGroupId']}/prices")['results']:
                    if x.get('marketPrice') is not None:
                        prices[x['productId']] = round(x['marketPrice'] * 0.93, 2)
            except Exception as e:
                print('  where prices', code, e, flush=True)
        by_uuid = {sp['uuid']: sp for sp in s.get('sealedProduct') or []}

        def flat(sp, mul=1, out=None, depth=0):
            out = out or {'packs': {}, 'decks': {}, 'cards': {}, 'other': []}
            ct = sp.get('contents') or {}
            for x in ct.get('pack') or []:
                if x.get('set', '').upper() == code:
                    out['packs'][x['code']] = out['packs'].get(x['code'], 0) + mul
            for x in ct.get('deck') or []:
                out['decks'][x['name']] = out['decks'].get(x['name'], 0) + mul
            for x in ct.get('card') or []:
                r = ref.get(x.get('uuid'))
                if r:
                    k = r + (':f' if x.get('foil') else ':n')
                    out['cards'][k] = out['cards'].get(k, 0) + mul
            if depth == 0:
                out['other'] += [x['name'] for x in ct.get('other') or []]
            for x in ct.get('sealed') or []:
                sub = by_uuid.get(x.get('uuid'))
                if sub and depth < 4:
                    if depth == 0:
                        out['other'].append(f"{x.get('count', 1)} × {sub['name']}")
                    flat(sub, mul * x.get('count', 1), out, depth + 1)
            return out
        products = []
        for sp in s.get('sealedProduct') or []:
            if re.search(r'case|minimal packaging|set of', sp['name'], re.I) or sp.get('category') in ('booster_case', 'bundle_case', 'limited_aid_case'):
                continue
            f = flat(sp)
            if not (f['packs'] or f['decks'] or f['cards']):
                continue
            pid = (sp.get('identifiers') or {}).get('tcgplayerProductId')
            pid = int(pid) if pid and str(pid).isdigit() else None
            products.append({'name': sp['name'].replace(s['name'] + ' ', '') or sp['name'], 'full': sp['name'], 'cat': sp.get('category'), 'sub': sp.get('subtype'),
                             'tcg': pid, 'ct': (sp.get('identifiers') or {}).get('cardtraderId'), 'price': prices.get(pid),
                             **{k: v for k, v in f.items() if v}})
        cards = set()
        for b in boosters.values():
            cards |= set(b['p'])
        for d in decks.values():
            cards |= set(d)
        for pr in products:
            cards |= {k.rsplit(':', 1)[0] for k in pr.get('cards', {})}
        write(f'where-magic-{code.lower()}', {'set': code, 'name': s['name'], 'boosters': boosters, 'decks': decks, 'products': products,
                                             'names': {r: names[r] for r in cards if r in names}})
        for r in cards:
            st_ = r.split(':')[0]
            index.setdefault(st_, set()).add(f'where-magic-{code.lower()}')
        print('  where', code, len(products), 'products', len(cards), 'cards', flush=True)
    global where_index
    where_index = {k: sorted(v) for k, v in index.items()}


where_index = {}

# ---------------- Magic (MTGJSON) ----------------
if cfg.get('magic'):
    print('Magic: downloading AllPrices…', flush=True)
    allp = json.load(lzma.open(io.BytesIO(get('https://mtgjson.com/api/v5/AllPrices.json.xz', binary=True))))['data']
    mdays = sorted({d for p in allp.values() for f in p.get('paper', {}).get('cardmarket', {}).get('retail', {}).values() for d in f})
    mdays = mdays[-DAYS_KEPT:]
    print('Magic: downloading AllIdentifiers…', flush=True)
    ids = json.load(lzma.open(io.BytesIO(get('https://mtgjson.com/api/v5/AllIdentifiers.json.xz', binary=True))))['data']
    msets_all = {}                               # every set, not only the ones in the list
    for uuid, c in ids.items():
        if uuid not in allp or not c.get('setCode') or not c.get('number'):
            continue
        p = allp[uuid].get('paper', {})
        e = {}
        for fin, key in (('normal', 'n'), ('foil', 'f')):
            cm = p.get('cardmarket', {}).get('retail', {}).get(fin)
            ser = series(cm, mdays) if cm else series(p.get('tcgplayer', {}).get('retail', {}).get(fin), mdays, 0.93)
            if ser:
                e[key] = ser
        if e:
            msets_all.setdefault(c['setCode'].lower(), {})[c['number']] = e
    del ids
    for code, cards in sorted(msets_all.items()):
        write(f'magic-{code}', {'cur': '€', 'days': mdays, 'cards': cards})
        packs.append(f'magic-{code}')
    print('  sets', len(msets_all), 'cards', sum(map(len, msets_all.values())), flush=True)
    del msets_all
    for code in cfg['magic']:                    # where to find each card: only the sets in the list
        try:
            msets[code] = get(f'https://mtgjson.com/api/v5/{code}.json')['data']
        except Exception as e:
            print('  skip', code, e)
    del allp
    try:
        build_where(msets)
    except Exception as e:
        print('  where: failed', e, flush=True)
    msets = None

# ---------------- TCGplayer products to follow ----------------
st_path = f'{OUT}/state/tcg.json.gz'
state = json.load(gzip.open(st_path)) if os.path.exists(st_path) else {'maps': {}, 'days': {}, 'pids': []}
if 'series' in state:                        # compact form: product → price of each day
    dl, ser_ = state.pop('daylist'), state.pop('series')
    state['days'] = {d: {} for d in dl}
    for k, vals in ser_.items():
        for d, v in zip(dl, vals):
            if v is not None:
                state['days'][d][k] = v
    del ser_
maps = state['maps']          # "pokemon:<set>" / "yugioh:<abbr>" / "jp:<group>" → {card: [[productId, rarity]]}; "jpid:<id // 1000>" → {productId: …}
num = lambda s: str(int(s)) if str(s).isdigit() else str(s).upper()

# Pokémon: every English set of TCGdex (not the TCG Pocket ones). Each set is mapped once.
def pk_card(cid):
    try:
        tp = (get(f'https://api.tcgdex.net/v2/en/cards/{urllib.parse.quote(cid)}').get('pricing') or {}).get('tcgplayer') or {}
    except Exception:
        return None
    return sorted({v['productId'] for v in tp.values() if isinstance(v, dict) and v.get('productId')})


if cfg.get('pokemon'):
    sids = list(cfg['pokemon'])
    try:
        pocket = {x['id'] for x in get('https://api.tcgdex.net/v2/en/series/tcgp')['sets']}
        sids += [x['id'] for x in get('https://api.tcgdex.net/v2/en/sets') if x['id'] not in pocket and x['id'] not in sids]
    except Exception as e:
        print('  Pokémon set list:', e, flush=True)
    todo = [x for x in sids if not maps.get(f'pokemon:{x}')]
    with concurrent.futures.ThreadPoolExecutor(8) as ex:
        for sid in todo:
            try:
                cs = get(f'https://api.tcgdex.net/v2/en/sets/{urllib.parse.quote(sid)}')['cards']
            except Exception as e:
                print('  skip', sid, e, flush=True)
                continue
            got = list(ex.map(pk_card, [c['id'] for c in cs]))
            if got.count(None) > len(got) * 0.05:    # the site did not answer: try again next night
                print('  skip', sid, 'too many errors', flush=True)
                continue
            m = {num(c['localId']): [[p, ''] for p in pids] for c, pids in zip(cs, got) if pids}
            if m:
                maps[f'pokemon:{sid}'] = m
    print('Pokémon sets', sum(k.startswith('pokemon:') for k in maps), flush=True)

# Yu-Gi-Oh!: every TCGplayer group, sorted by the prefix of the card number (LOB-EN001 → LOB)
if cfg.get('yugioh'):
    if 'ygroups' not in state:
        state['ygroups'] = []
        for k in [k for k in maps if k.startswith('yugioh:')]:
            del maps[k]
    try:
        groups = get('https://tcgcsv.com/tcgplayer/2/groups')['results']
    except Exception as e:
        print('  Yu-Gi-Oh! groups:', e, flush=True)
        groups = []
    own = {}                                 # card number → printings of its own set already in the list
    for g in groups:
        if g['groupId'] in state['ygroups']:
            continue
        time.sleep(0.15)
        try:
            prods = get(f"https://tcgcsv.com/tcgplayer/2/{g['groupId']}/products", tries=2)['results']
        except Exception as e:
            print('  skip group', g['groupId'], e, flush=True)
            continue
        for p in prods:
            ext = {e['name']: e['value'] for e in p.get('extendedData', [])}
            n = str(ext.get('Number') or '').upper().strip()
            m = re.match(r'([A-Z0-9]+)-', n)
            if not m:
                continue
            lst = maps.setdefault(f'yugioh:{m[1]}', {}).setdefault(n, [])
            if all(x[0] != p['productId'] for x in lst):
                # the set's own printing first, then the reprints sold in other groups
                mine = (g.get('abbreviation') or '').upper() == m[1]
                lst.insert(own.get(n, 0) if mine else len(lst), [p['productId'], ext.get('Rarity', '')])
                own[n] = own.get(n, 0) + mine
        if prods:
            state['ygroups'].append(g['groupId'])
    print('Yu-Gi-Oh! sets', sum(k.startswith('yugioh:') for k in maps), flush=True)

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

# Old Japanese sets: their cards have no number, so the packs are by TCGplayer product (jp-<thousands of the id>)
if cfg.get('pokemon_jp_before'):
    groups = state.setdefault('jpgroups', [])
    for g in get('https://tcgcsv.com/tcgplayer/85/groups')['results']:
        if g['groupId'] in groups or g['publishedOn'] >= cfg['pokemon_jp_before']:
            continue
        time.sleep(0.4)
        try:
            products = get(f"https://tcgcsv.com/tcgplayer/85/{g['groupId']}/products")['results']
        except Exception as e:
            print('  skip', g['name'], e, flush=True)
            continue
        for p in products:
            if any(e['name'] == 'Rarity' for e in p.get('extendedData', [])):     # not the sealed products
                maps.setdefault(f"jpid:{p['productId'] // 1000}", {})[str(p['productId'])] = [[p['productId'], '']]
        groups.append(g['groupId'])
    print('Old Japanese sets', len(groups), 'cards', sum(len(m) for k, m in maps.items() if k.startswith('jpid:')), flush=True)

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
dl = sorted(state['days'])
keys_ = sorted({k for v in state['days'].values() for k in v})
with gzip.open(st_path, 'wt') as f:
    json.dump({**{k: v for k, v in state.items() if k != 'days'}, 'daylist': dl,
               'series': {k: [state['days'][d].get(k) for d in dl] for k in keys_}}, f, separators=(',', ':'))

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


last = {}                                    # Pokémon sets: cheapest version of each card today (cost to complete a set)
jpkey = {str(jp['group']): 'ja:' + jp['set'].split(':')[0] for jp in cfg.get('pokemon_jp', [])}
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
        name = {'pokemon': f'pokemon-{sid}', 'yugioh': f'yugioh-{sid.lower()}', 'jp': f'tcg-85-{sid}', 'jpid': f'jp-{sid}'}[kind]
        write(name, {'cur': '$', 'days': tdays, 'cards': cards})
        if kind in ('pokemon', 'jp'):
            last[sid if kind == 'pokemon' else jpkey.get(sid, 'ja:' + sid)] = {
                c: min(v) for c, e in cards.items() if (v := [s[-1] for s in e.values() if s[-1]])}
        packs.append(name)
        print(' ', name, len(cards), flush=True)
    for jp in cfg.get('pokemon_jp', []):
        alias['pokemon|' + re.sub(r'[^a-z0-9]+', ' ', jp['set'].lower()).strip()] = f"tcg-85-{jp['group']}"

write('pokemon-prices', {'cur': '$', 'sets': last})

alldays = sorted(set(tdays) | set(mdays if cfg.get('magic') else []))
write('index', {'built': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'lastDay': alldays[-1] if alldays else None,
                'packs': sorted(packs), 'alias': alias, 'where': where_index})
print('done', len(packs), 'packs')
