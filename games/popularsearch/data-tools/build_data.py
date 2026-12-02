#!/usr/bin/env python3
"""Build Popular Search's game/data.js from Wikipedia pageviews (free, no key, CC0 data).

For every term in terms.json it:
  1. resolves the English Wikipedia title (following redirects) to its Wikidata item,
  2. takes that item's article in each of the LANGS Wikipedias (the same topic in each language),
  3. downloads monthly human pageviews (agent=user, so bots and crawlers are left out) for each,
  4. sums them into one worldwide monthly series from START to the last full month.

Usage:  python3 -I build_data.py terms.json ../game/data.js [--end YYYYMM]
Needs network access to www.wikidata.org and wikimedia.org. Stdlib only.
"""
import json, sys, time, urllib.parse, urllib.request, datetime, argparse

UA = 'PopularSearchGame/0.1 (static quiz data build; python urllib)'
LANGS = ['en', 'es', 'de', 'fr', 'ja', 'ru', 'pt', 'it', 'zh', 'ar']
START = '201601'  # first full calendar year of the pageviews API (it starts July 2015)


def get(url, tries=4):
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if k == tries - 1:
                raise
        except Exception:
            if k == tries - 1:
                raise
        time.sleep(1.5 * (k + 1))


def months(a, b):
    y, m = int(a[:4]), int(a[4:])
    out = []
    while f'{y:04d}{m:02d}' <= b:
        out.append(f'{y:04d}{m:02d}')
        m += 1
        if m == 13:
            y, m = y + 1, 1
    return out


def sitelinks(titles):
    """en title -> (resolved en title, {lang: title})"""
    out = {}
    titles = sorted(set(titles))
    for i in range(0, len(titles), 40):
        chunk = titles[i:i + 40]
        q = get('https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode({
            'action': 'query', 'format': 'json', 'redirects': 1, 'prop': 'pageprops', 'ppprop': 'wikibase_item',
            'titles': '|'.join(chunk)}))
        rmap = {}
        for k in ('normalized', 'redirects'):
            for r in q['query'].get(k, []):
                rmap[r['from']] = r['to']
        qid = {}
        for p in q['query']['pages'].values():
            if 'missing' in p:
                continue
            qid[p['title']] = p.get('pageprops', {}).get('wikibase_item')
        for t in chunk:
            r = t
            while r in rmap:
                r = rmap[r]
            if r not in qid or not qid[r]:
                print(f'  !! no Wikidata item for "{t}" (resolved "{r}")', file=sys.stderr)
                continue
            out[t] = (r, qid[r])
    ids = sorted({v[1] for v in out.values()})
    links = {}
    for i in range(0, len(ids), 40):
        w = get('https://www.wikidata.org/w/api.php?' + urllib.parse.urlencode({
            'action': 'wbgetentities', 'format': 'json', 'props': 'sitelinks', 'ids': '|'.join(ids[i:i + 40]),
            'sitefilter': '|'.join(l + 'wiki' for l in LANGS)}))
        for q, e in w['entities'].items():
            links[q] = {s[:-4]: v['title'] for s, v in e.get('sitelinks', {}).items()}
    return {t: (r, links.get(q, {'en': r})) for t, (r, q) in out.items()}


def views(lang, title, a, b):
    t = urllib.parse.quote(title.replace(' ', '_'), safe='')
    j = get(f'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/{lang}.wikipedia/all-access/user/{t}/monthly/{a}0100/{b}2800')
    return {it['timestamp'][:6]: it['views'] for it in (j or {}).get('items', [])}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('terms'); ap.add_argument('out'); ap.add_argument('--end')
    a = ap.parse_args()
    T = json.load(open(a.terms, encoding='utf-8'))
    today = datetime.date.today().replace(day=1) - datetime.timedelta(days=1)
    end = a.end or today.strftime('%Y%m')
    grid = months(START, end)

    titles = {p[1] for p in T['pairs']} | {p[3] for p in T['pairs']} | {t[1] for s in T['sets'] for t in s['terms']}
    print(f'{len(titles)} articles, {len(grid)} months {grid[0]}..{grid[-1]}', file=sys.stderr)
    SL = sitelinks(titles)
    series = {}
    for n, t in enumerate(sorted(SL)):
        r, links = SL[t]
        tot = [0] * len(grid)
        langs = []
        for lang in LANGS:
            if lang not in links:
                continue
            v = views(lang, links[lang], START, end)
            if v:
                langs.append(lang)
            for i, m in enumerate(grid):
                tot[i] += v.get(m, 0)
            time.sleep(0.05)
        series[t] = {'title': r, 'langs': langs, 'v': tot}
        print(f'  [{n + 1}/{len(SL)}] {t} -> {r}: {len(langs)} languages, {sum(tot):,} views', file=sys.stderr)

    def ok(t):
        return t in series and sum(series[t]['v']) > 0

    pairs = []
    for la, ta, lb, tb in T['pairs']:
        if not (ok(ta) and ok(tb)):
            print(f'  -- dropped pair {la} / {lb}', file=sys.stderr); continue
        sa, sb = sum(series[ta]['v']), sum(series[tb]['v'])
        pairs.append({'a': [la, ta], 'b': [lb, tb], 'ratio': round(max(sa, sb) / min(sa, sb), 3)})
    pairs.sort(key=lambda p: -p['ratio'])  # easy (big gap) first
    for i, p in enumerate(pairs):  # level 1..3 by thirds
        p['level'] = 1 + (3 * i) // len(pairs)
    sets = [s for s in T['sets'] if all(ok(t[1]) for t in s['terms'])]
    used = {p['a'][1] for p in pairs} | {p['b'][1] for p in pairs} | {t[1] for s in sets for t in s['terms']}
    data = {
        'meta': {'start': grid[0], 'end': grid[-1], 'months': len(grid), 'langs': LANGS,
                 'built': datetime.date.today().isoformat(),
                 'source': 'Wikimedia pageviews API, human views of the same article across ' + str(len(LANGS)) + ' Wikipedia languages'},
        'series': {t: series[t] for t in sorted(used)},
        'pairs': pairs, 'sets': sets}
    js = '/* generated by data-tools/build_data.py; do not edit */\nwindow.PS=window.PS||{};PS.DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(a.out, 'w', encoding='utf-8').write(js)
    print(f'wrote {a.out}: {len(pairs)} pairs, {len(sets)} sets, {len(js) // 1024} KB', file=sys.stderr)


if __name__ == '__main__':
    main()
