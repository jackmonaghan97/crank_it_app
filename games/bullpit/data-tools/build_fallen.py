"""Builds game/fallen.js: weekly prices for famous companies that went bankrupt or were seized since 2007,
each with a company that came through the same years (curated/fallen.json). Used by Ghost Chart's 'Famous collapse' chart.

Prices are previous-day closing prices from the SEC's fails-to-deliver files, matched by CUSIP, the same source as data.js.
The rows we need are kept in history/fallen-prices.txt, so the file rebuilds offline:
    python3 data-tools/build_fallen.py game/fallen.js
To rebuild the cache from the SEC files (cnsp_sec_fails_YYYYMM.txt for 2007-2009, cnsfailsYYYYMM[ab].txt after):
    python3 data-tools/build_fallen.py game/fallen.js FTD_FILE...
This data never changes, so the nightly refresh doesn't touch it.
"""
import datetime as dt
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CASES = json.load(open(os.path.join(HERE, "curated", "fallen.json")))["cases"]
CACHE = os.path.join(HERE, "history", "fallen-prices.txt")
FIRST_PRICE = dt.date(2007, 4, 13)  # the SEC files carry prices from April 2007


def day(s):
    return dt.date(int(s[:4]), int(s[4:6]), int(s[6:8]))


def window(c):
    ev = dt.date.fromisoformat(c["ev"])
    start = dt.date.fromisoformat(c["start"]) if "start" in c else max(ev - dt.timedelta(days=730), FIRST_PRICE)
    end = dt.date.fromisoformat(c["end"]) if "end" in c else ev + dt.timedelta(days=21)
    return start, end


def wanted():
    """cusip8 -> list of (start, end) windows we need prices for"""
    w = {}
    for c in CASES:
        s, e = window(c)
        for k in [c["cusip"], c["peer"]["cusip"]] + ([c["split"][2]] if "split" in c else []):
            w.setdefault(k, []).append((s - dt.timedelta(days=7), e))
    return w


def refresh_cache(files):
    w, rows = wanted(), set()
    for f in files:
        for line in open(f, encoding="latin-1"):
            p = line.rstrip("\r\n").split("|")
            if len(p) < 6 or not p[0].isdigit() or p[1][:8] not in w:
                continue
            try:
                if float(p[5]) <= 0:
                    continue
            except ValueError:
                continue
            if any(a <= day(p[0]) <= b for a, b in w[p[1][:8]]):
                rows.add((p[0], p[1][:8], p[2], p[5]))
    with open(CACHE, "w") as out:
        out.write("# Settlement date|CUSIP (8)|symbol|previous-day close, from SEC fails-to-deliver files. Built by build_fallen.py.\n")
        out.writelines("|".join(r) + "\n" for r in sorted(rows, key=lambda r: (r[1], r[0])))
    print(f"cached {len(rows)} price rows in {CACHE}")


def load_cache():
    px = {}
    for line in open(CACHE):
        if line.startswith("#"):
            continue
        d, k, _sym, v = line.rstrip("\n").split("|")
        px.setdefault(k, {})[d] = float(v)
    return px


def clean(days):
    """drop one-day spikes: a price more than 1.8x away from both neighbours while they agree within 25%"""
    out = []
    for i, (d, v) in enumerate(days):
        if 0 < i < len(days) - 1:
            a, b = days[i - 1][1], days[i + 1][1]
            if 0.8 < a / b < 1.25 and (min(a, b) / v > 1.8 or v / max(a, b) > 1.8):
                continue
        out.append((d, v))
    return out


def daily(px, c, cusip):
    p = dict(px.get(cusip, {}))
    if cusip == c["cusip"] and "split" in c:  # reverse split: new CUSIP, prices divided back to the old share count
        when, ratio, new = c["split"]
        p = {d: v for d, v in p.items() if d < when.replace("-", "")}
        p.update({d: v / ratio for d, v in px.get(new, {}).items() if d >= when.replace("-", "")})
    return clean(sorted((day(d), v) for d, v in p.items()))


def weekly(days, grid, end):
    """average of each week's closes (Saturday to Friday); the last point is the last close in the window"""
    res = []
    for g in grid:
        vs = [v for d, v in days if g - dt.timedelta(days=6) <= d <= min(g, end)]
        res.append(round(sum(vs) / len(vs), 4) if vs else None)
    last = [v for d, v in days if d <= end]
    if last and grid[-1] - dt.timedelta(days=6) <= [d for d, v in days if d <= end][-1]:
        res[-1] = last[-1]
    return res


def build(out_path):
    px, out = load_cache(), []
    for c in CASES:
        start, end = window(c)
        f = start + dt.timedelta(days=(4 - start.weekday()) % 7)  # Fridays
        grid = []
        while f < end + dt.timedelta(days=7):
            grid.append(f)
            f += dt.timedelta(days=7)
        A, B = weekly(daily(px, c, c["cusip"]), grid, end), weekly(daily(px, c, c["peer"]["cusip"]), grid, end)
        both = [i for i in range(len(grid)) if A[i] and B[i]]
        cover = min(sum(1 for v in A if v), sum(1 for v in B if v)) / len(grid)
        s = both[0]
        move = ([v for v in A if v][-1] / A[s] - 1) * 100
        print(f"{c['t']:5} vs {c['peer']['t']:5} {grid[s]} to {grid[-1]}: {len(grid) - s} weeks, {cover:.0%} with prices, {c['t']} {move:+.1f}%")
        if cover < 0.8 or move > -50:
            raise SystemExit(f"{c['t']}: too few prices or not a collapse, check the data")
        peer = {k: c["peer"][k] for k in ("n", "t", "sector", "known")}
        out.append({"n": c["n"], "t": c["t"], "sector": c["sector"], "known": c["known"], "ev": c["ev"].replace("-", ""), "fact": c["fact"], "peer": peer,
                    "dates": [g.strftime("%Y%m%d") for g in grid[s:]], "A": A[s:], "B": B[s:]})
    with open(out_path, "w") as f:
        f.write("// Famous collapses for Ghost Chart, built from SEC fails-to-deliver closing prices by data-tools/build_fallen.py. Do not edit by hand.\n")
        f.write("window.BP = window.BP || {};\nBP.FALLEN = " + json.dumps(out, separators=(",", ":")) + ";\n")
    print(f"wrote {len(out)} collapses to {out_path}")


if __name__ == "__main__":
    if len(sys.argv) > 2:
        refresh_cache(sys.argv[2:])
    build(sys.argv[1])
