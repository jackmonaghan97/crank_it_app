#!/usr/bin/env python3
"""Merge Google Trends 'Interest over time' CSV exports into one long CSV + game/data.js.
Each export is a 'group': its terms share one 0-100 scale, so only terms in the same group are compared head to head.
Usage: python3 -I merge_trends.py trends-raw/ trends-all.csv ../game/data.js [--end YYYY-MM]
Reads both Trends CSV layouts: the older multiTimeline.csv ("Month" column, YYYY-MM, "Term: (Worldwide)" headers) and the
newer time_series_<Region>_<from>_<to>.csv ("Time" column, YYYY-MM-DD, bare term headers, region only in the file name).
"""
import csv, glob, json, os, sys, datetime, argparse
ap = argparse.ArgumentParser(); ap.add_argument('raw'); ap.add_argument('csv'); ap.add_argument('js'); ap.add_argument('--end')
a = ap.parse_args()
# term-edits.json (next to this script): display-name fixes, and near-flat terms to leave out
EDITS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'term-edits.json'), encoding='utf-8'))
RENAME, DROP = EDITS['rename'], set(EDITS['drop'])
groups, seen = [], set()
for f in sorted(glob.glob(os.path.join(a.raw, '*.csv'))):
    rows = list(csv.reader(open(f, encoding='utf-8-sig')))
    hi = next(i for i, r in enumerate(rows) if r and r[0] in ('Month', 'Week', 'Day', 'Time'))
    data = [r for r in rows[hi + 1:] if r and r[0]]
    if rows[hi][0] == 'Time':  # newer export: YYYY-MM-DD dates; monthly only if every date is the 1st
        if not all(r[0][8:] == '01' for r in data) or len(data) < 24:
            print('skip (not monthly):', f, file=sys.stderr); continue
        data = [[r[0][:7]] + r[1:] for r in data]
    elif rows[hi][0] != 'Month':
        print('skip (not monthly):', f, file=sys.stderr); continue
    terms = [h.split(':')[0].strip() for h in rows[hi][1:]]
    SMALL = {'of', 'the', 'and', 'a', 'in', 'vs'}
    terms = [' '.join(w[:1].upper() + w[1:] if w.islower() and (k == 0 or w not in SMALL) else w
                      for k, w in enumerate(t.split())) for t in terms]  # 'anthony bourdain' -> 'Anthony Bourdain'; iPhone kept
    terms = [RENAME.get(t, t) for t in terms]
    base = os.path.basename(f)
    geo = ({base.split('_')[2]} if base.startswith('time_series_') else {'?'}) if rows[hi][0] == 'Time' \
        else {h.split('(')[-1].rstrip(')') for h in rows[hi][1:]}
    if geo != {'Worldwide'}:
        print('skip (not worldwide):', f, geo, file=sys.stderr); continue
    keep = [i for i, t in enumerate(terms) if t not in DROP]
    terms = [terms[i] for i in keep]
    data = [[r[0]] + [r[i + 1] for i in keep] for r in data]
    key = tuple(terms)
    if key in seen:
        print('duplicate export, skipped:', os.path.basename(f), terms, file=sys.stderr); continue
    seen.add(key)
    months = [r[0] for r in data]
    series = {t: [0.5 if v.strip() == '<1' else float(v) for v in (r[i + 1] for r in data)] for i, t in enumerate(terms)}
    groups.append({'file': os.path.basename(f), 'months': months, 'terms': terms, 'series': series})
# common month grid: 2004-01 .. last full month (drop the current, partial month)
end = a.end or (datetime.date.today().replace(day=1) - datetime.timedelta(days=1)).strftime('%Y-%m')
grid = [m for m in groups[0]['months'] if m <= end]
for g in groups:
    assert g['months'][:len(grid)] == grid, g['file']
with open(a.csv, 'w', newline='', encoding='utf-8') as fh:
    w = csv.writer(fh, lineterminator='\n'); w.writerow(['group', 'term', 'month', 'interest'])
    for gi, g in enumerate(groups):
        for t in g['terms']:
            for m, v in zip(grid, g['series'][t]):
                w.writerow([gi + 1, t, m, '<1' if v == 0.5 else int(v)])
# terms: one canonical series per term (first group it appears in), scaled to its own peak, for Curve Match
terms = {}
for gi, g in enumerate(groups):
    for t in g['terms']:
        if max(g['series'][t]) <= 1: continue  # flat line (e.g. a term with no data): useless as a curve
        if t not in terms:
            terms[t] = {'g': gi, 'v': g['series'][t][:len(grid)]}
# head-to-head pairs: every two terms in one group; difficulty from the ratio of total interest
pairs = []
for gi, g in enumerate(groups):
    ts = g['terms']
    for i in range(len(ts)):
        for j in range(i + 1, len(ts)):
            sa, sb = sum(g['series'][ts[i]][:len(grid)]), sum(g['series'][ts[j]][:len(grid)])
            if min(sa, sb) <= 0 or min(max(g['series'][ts[i]]), max(g['series'][ts[j]])) <= 1: continue
            pairs.append({'g': gi, 'a': ts[i], 'b': ts[j], 'ratio': round(max(sa, sb) / min(sa, sb), 3)})
pairs.sort(key=lambda p: -p['ratio'])
n = len(pairs)
for k, p in enumerate(pairs):
    p['level'] = 1 if k < n / 3 else 2 if k < 2 * n / 3 else 3
G = [{'terms': g['terms'], 'v': [g['series'][t][:len(grid)] for t in g['terms']]} for g in groups]
data = {'meta': {'start': grid[0].replace('-', ''), 'end': grid[-1].replace('-', ''), 'months': len(grid),
                 'built': datetime.date.today().isoformat(), 'exports': len(groups)},
        'groups': G, 'pairs': pairs, 'terms': sorted(terms)}
open(a.js, 'w', encoding='utf-8').write('/* generated by data-tools/merge_trends.py from Google Trends exports; do not edit */\nwindow.PS=window.PS||{};PS.DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(f'{len(groups)} exports, {len(terms)} terms, {len(pairs)} pairs, months {grid[0]}..{grid[-1]}', file=sys.stderr)
