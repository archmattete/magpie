"""Japanese Pokémon cards: number → TCGplayer product (picture) and English name, one JSON file per set.

TCGdex has the Japanese card lists but often no pictures; tcgcsv.com (TCGplayer data, category 85
"Pokemon Japan") has a picture and the English name of almost every card. Browsers can't read
tcgcsv.com directly (no CORS), so this runs in GitHub Actions and the app reads the files from
raw.githubusercontent.com.

Usage: python tools/build_jp_cards.py OUT_DIR   → OUT_DIR/<set code in lower case>.json = {"155": [716982, "Genesect EX"], …}
Only sets changed since the last run are downloaded again (OUT_DIR/_state.json).
"""
import json, os, re, sys, time, urllib.request

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
UA = {'User-Agent': 'magpie-jp-cards/1.0'}


def get(url, tries=4):
    for k in range(tries):
        try:
            return json.loads(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read())
        except Exception as e:
            err = e
            time.sleep(3 * (k + 1))
    raise err


state_path = f'{OUT}/_state.json'
state = json.load(open(state_path)) if os.path.exists(state_path) else {}
groups = get('https://tcgcsv.com/tcgplayer/85/groups')['results']
done = 0
for g in groups:
    code = (g.get('abbreviation') or '').strip().lower()
    if not code or not re.fullmatch(r'[a-z0-9-]+', code):
        continue
    key = f"{g['groupId']}"
    path = f'{OUT}/{code}.json'
    if state.get(key) == g.get('modifiedOn') and os.path.exists(path):
        continue
    try:
        products = get(f"https://tcgcsv.com/tcgplayer/85/{g['groupId']}/products")['results']
    except Exception as e:
        print('skip', code, e)
        continue
    cards = {}
    for p in products:
        num = next((e['value'] for e in p.get('extendedData', []) if e.get('name') == 'Number'), '')
        num = num.split('/')[0].strip()
        if not num:
            continue
        if num.isdigit():
            num = str(int(num))
        name = re.sub(r'\s+-\s+[A-Za-z0-9]*\d+/\d+\s*$', '', p.get('name') or '').strip()
        cards.setdefault(num, [p['productId'], name])
    json.dump(cards, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
    state[key] = g.get('modifiedOn')
    done += 1
    time.sleep(0.4)                     # gentile con tcgcsv.com
json.dump(state, open(state_path, 'w'))
print(f'{done} Japanese sets updated')
