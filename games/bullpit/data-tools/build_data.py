#!/usr/bin/env python3
"""Build Bullpit's data.js from free SEC data (public domain US government data).

Sources:
  - company_tickers_exchange.json  : ticker, CIK, exchange (Nasdaq filter)
  - Fails-to-deliver files (cnsfails*.txt): previous-day closing price per ticker
  - XBRL frames (shares outstanding) and companyfacts (revenue, net income)
  - submissions (sector via SIC, state of incorporation, HQ city, former names)
Usage: python3 build_data.py WORKDIR OUTFILE
WORKDIR must hold tickers.json, ftd/*.txt, shares_*.json, wad_*.json (see README in OVERVIEW.md).
"""
import json, glob, sys, os, time, collections, urllib.request, datetime, statistics

WORK, OUT = sys.argv[1], sys.argv[2]
# Optional: --universe constituents.csv --raw DIR  (company list + cached SEC files from nasdaq100_sec/fetch_sec.py)
ARGS = dict(zip(sys.argv[3::2], sys.argv[4::2]))
UNIVERSE, RAW = ARGS.get("--universe"), ARGS.get("--raw")
# Reporting currency -> USD, approximate 2025 average rates (only used for foreign filers' annual figures)
FX = {"USD": 1.0, "EUR": 1.13, "CNY": 1 / 7.19, "GBP": 1.32}
# ADS ratio: ordinary shares per US-listed share (only where it is not 1)
ADS = {"PDD": 4}
UA = {"User-Agent": "BullpitGame research admin@example.com"}

def get(url, path, ticker=None):
    if not os.path.exists(path) and RAW and ticker:
        import gzip
        kind = "companyfacts" if "companyfacts" in url else "submissions"
        gz = f"{RAW}/{kind}/{ticker}.json.gz"
        if os.path.exists(gz):
            with open(path, "wb") as f:
                f.write(gzip.decompress(open(gz, "rb").read()))
    if not os.path.exists(path):
        req = urllib.request.Request(url, headers=UA)
        with urllib.request.urlopen(req, timeout=60) as r, open(path, "wb") as f:
            f.write(r.read())
        time.sleep(0.15)
    return json.load(open(path))

t = json.load(open(f"{WORK}/tickers.json"))
rows = [dict(zip(t["fields"], r)) for r in t["data"]]
nas = [r for r in rows if r["exchange"] == "Nasdaq"]

# prices: ticker -> {date: price}
px = collections.defaultdict(dict)
cus = collections.defaultdict(dict)
for f in sorted(glob.glob(f"{WORK}/ftd/*.txt")):
    for line in open(f, encoding="latin-1"):
        p = line.rstrip("\n").split("|")
        if len(p) < 6 or not p[0].isdigit():
            continue
        try:
            v = float(p[5])
        except ValueError:
            continue
        if v > 0:
            px[p[2]][p[0]] = v
            cus[p[2]][p[0]] = p[1][:6]
# tickers get reused (SpaceX's SPCX was an ETF before): keep only prints whose CUSIP issuer
# code matches the ticker's latest print
for tk in list(px):
    issuer = cus[tk][max(cus[tk])]
    px[tk] = {d: v for d, v in px[tk].items() if cus[tk][d] == issuer}

shares = {}
# 6-month window ending at the latest settlement date in the price files: 26 weeks back
END = max(d for v in px.values() for d in v)
_end = datetime.datetime.strptime(END, "%Y%m%d").date()
START = (_end - datetime.timedelta(weeks=26)).strftime("%Y%m%d")

def _qkey(f):  # shares_CY2026Q3I.json -> (2026, 3)
    q = os.path.basename(f).split("_CY")[1].split(".")[0].rstrip("I")
    return (int(q[:4]), int(q[5:]))
for f in sorted(glob.glob(f"{WORK}/shares_CY*.json"), key=_qkey):  # later quarters win
    for d in json.load(open(f))["data"]:
        shares[d["cik"]] = d["val"]
for f in sorted(glob.glob(f"{WORK}/wad_CY*.json"), key=_qkey, reverse=True):  # fallback for multi-class companies, latest first
    for d in json.load(open(f))["data"]:
        shares.setdefault(d["cik"], d["val"])

seen, cand = set(), []
for r in nas:
    if r["cik"] in seen:
        continue
    seen.add(r["cik"])
    p = px.get(r["ticker"])
    if not p or r["cik"] not in shares:
        continue
    cand.append((p[max(p)] * shares[r["cik"]], r))
if UNIVERSE:
    import csv
    cand = []
    for row in csv.DictReader(open(UNIVERSE)):
        tk, cik = row["ticker"], int(row["cik"])
        r = {"cik": cik, "ticker": tk, "name": row["sec_name"] or row["name"], "exchange": "Nasdaq"}
        p = px.get(tk)
        cand.append(((p[max(p)] * shares[cik] / ADS.get(tk, 1)) if p and cik in shares else 0, r))
cand.sort(key=lambda x: -x[0])

REV = ["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "SalesRevenueNet",
       "RevenueFromContractWithCustomerIncludingAssessedTax", "RegulatedAndUnregulatedOperatingRevenue", "ifrs-full:Revenue"]
NI = ["NetIncomeLoss", "ProfitLoss", "NetIncomeLossAvailableToCommonStockholdersBasic",
      "ifrs-full:ProfitLossAttributableToOwnersOfParent", "ifrs-full:ProfitLoss"]
MAXMERGE = True

def annual(facts, names):
    """{fiscal-year-end-year: value in USD} for full-year figures from annual reports
    (10-K, or 20-F/40-F for foreign filers). Merges all listed tags; for revenue keeps the
    largest value per year (total revenue moves between tags over the years)."""
    out = {}
    for n in names:
        tax, n = n.split(":") if ":" in n else ("us-gaap", n)
        per = {}
        for unit, items in facts.get("facts", {}).get(tax, {}).get(n, {}).get("units", {}).items():
            if unit not in FX:
                continue
            for u in items:
                if not u.get("form", "").startswith(("10-K", "20-F", "40-F")) or "start" not in u:
                    continue
                d0 = datetime.date.fromisoformat(u["start"]); d1 = datetime.date.fromisoformat(u["end"])
                if 350 <= (d1 - d0).days <= 380:
                    y = d1.year
                    if y not in per or u["filed"] > per[y][1]:
                        per[y] = (u["val"] * FX[unit], u["filed"])
        for y, (v, _) in per.items():
            if y not in out or (MAXMERGE and v > out[y]):
                out[y] = v
    return out

def diluted(facts):
    """Latest annual diluted weighted-average share count (US GAAP or IFRS)."""
    best = None
    for tax, n in (("us-gaap", "WeightedAverageNumberOfDilutedSharesOutstanding"), ("ifrs-full", "AdjustedWeightedAverageShares")):
        for u in facts.get("facts", {}).get(tax, {}).get(n, {}).get("units", {}).get("shares", []):
            if best is None or u["end"] > best["end"]:
                best = u
    return best["val"] if best else None

def float_usd(facts):
    """Latest public float (USD) from the cover page of the 10-K."""
    best = None
    for u in facts.get("facts", {}).get("dei", {}).get("EntityPublicFloat", {}).get("units", {}).get("USD", []):
        if best is None or u["end"] > best["end"]:
            best = u
    return best["val"] if best else None

SPLITS = []
def series(tk):
    p = px.get(tk, {})
    ds = sorted(d for d in p if START <= d <= END)
    s = [[d, p[d]] for d in ds]
    # adjust for stock splits: a one-step jump close to a clean split ratio
    for i in range(len(s) - 1, 0, -1):
        r = s[i - 1][1] / s[i][1]
        for n in (2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30, 40, 50):
            for ratio in (n,):  # forward splits only; big up-moves are kept as real
                if abs(r / ratio - 1) < 0.12:
                    SPLITS.append((tk, s[i][0], ratio))
                    for j in range(i):
                        s[j][1] /= ratio
                    break
            else:
                continue
            break
    return [tuple(x) for x in s]

# weekly grid for long holds and Ghost Chart: 261 weeks (5 years) ending at the latest price date
LGRID = [(_end - datetime.timedelta(weeks=k)).strftime("%Y%m%d") for k in range(260, -1, -1)]

def weekly_long(tk):
    """Split-adjusted weekly average closing price over LGRID; None before the stock has prices."""
    p = px.get(tk, {})
    g0 = (datetime.datetime.strptime(LGRID[0], "%Y%m%d") - datetime.timedelta(days=7)).strftime("%Y%m%d")
    s = [[d, p[d]] for d in sorted(p) if d > g0]
    for i in range(len(s) - 1, 0, -1):
        r = s[i - 1][1] / s[i][1]
        for n in (2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30, 40, 50):
            if abs(r / n - 1) < 0.12:
                LSPLITS.append((tk, s[i][0], n))
                for j in range(i):
                    s[j][1] /= n
                break
    out, last, k = [], None, 0
    for g in LGRID:
        wk = []
        while k < len(s) and s[k][0] <= g:
            wk.append(s[k][1]); k += 1
        if wk:
            last = sum(wk) / len(wk)
        out.append(round(last, 2) if last else None)
    return out

ITEM_TXT = [("2.02", "after a quarterly results release"), ("10-K", "around its annual report"),
            ("5.02", "as a top-executive change was filed"), ("2.01", "as an acquisition or sale closed"),
            ("1.01", "after a major agreement was filed")]

def filings(sub):
    """[(yyyymmdd, form, items)] from the submissions file, plus older pages when the recent list is short."""
    rows = []
    pages = [sub["filings"]["recent"]]
    r0 = sub["filings"]["recent"]["filingDate"]
    if r0 and min(r0).replace("-", "") > LGRID[0]:
        for f in sub["filings"].get("files", []):
            try:
                pages.append(get("https://data.sec.gov/submissions/" + f["name"], f"{WORK}/sub/{f['name']}"))
            except Exception:
                pass
    for r in pages:
        for d, form, items in zip(r["filingDate"], r["form"], r.get("items", [""] * len(r["form"]))):
            if form in ("8-K", "10-K", "20-F", "40-F", "6-K"):
                rows.append((d.replace("-", ""), form, items or ""))
    return rows

def events(pl, fil):
    """Up to 3 chart notes: biggest 4-week fall, biggest 4-week rise, highest point, each tied to an SEC filing when one falls in that window."""
    idx = [i for i, v in enumerate(pl) if v]
    if len(idx) < 30:
        return []
    def why(a, b):
        lo, hi = LGRID[max(a - 1, 0)], LGRID[b]
        near = [f for f in fil if lo < f[0] <= hi]
        for key, txt in ITEM_TXT:
            for d, form, items in sorted(near):
                if key in items.split(",") or key == form or (key == "10-K" and form in ("20-F", "40-F")):
                    return txt, min(range(a, b + 1), key=lambda i: abs(int(LGRID[i]) - int(d)))
        return "", b
    out = []
    ch = [(pl[i] / pl[i - 4] - 1, i) for i in idx if i >= 4 and pl[i - 4]]
    if ch:
        dmove, di = min(ch); umove, ui = max(ch)
        if dmove < -0.12:
            t, at = why(di - 4, di); out.append((at, f"{dmove * 100:+.0f}% in four weeks {t}".strip()))
        if umove > 0.12:
            t, at = why(ui - 4, ui); out.append((at, f"{umove * 100:+.0f}% in four weeks {t}".strip()))
    hi = max(idx, key=lambda i: pl[i])
    if hi > idx[0] + 4:
        t, at = why(hi - 1, hi); out.append((hi, "Highest point on this chart" + (", " + t if t else "")))
    out.sort()
    keep = []
    for e in out:
        if not keep or e[0] - keep[-1][0] >= 5:
            keep.append(e)
    return [[i, t.replace("-", "\u2212", 1) if t.startswith("-") else t] for i, t in keep]

LSPLITS = []

def ceo_pay(facts):
    """Latest CEO total pay (USD) from the pay-versus-performance table in the proxy statement."""
    best = None
    for u in facts.get("facts", {}).get("ecd", {}).get("PeoTotalCompAmt", {}).get("units", {}).get("USD", []):
        if best is None or (u["end"], u["filed"]) > (best["end"], best["filed"]):
            best = u
    return (best["val"], best["end"][:4]) if best else (None, None)


companies = []
os.makedirs(f"{WORK}/cf", exist_ok=True); os.makedirs(f"{WORK}/sub", exist_ok=True)
for mc, r in cand:
    if len(companies) >= 100:
        break
    cik = str(r["cik"]).zfill(10)
    sub = get(f"https://data.sec.gov/submissions/CIK{cik}.json", f"{WORK}/sub/{cik}.json", r["ticker"])
    forms = sub["filings"]["recent"]["form"][:200]
    if not UNIVERSE and "10-K" not in forms and "10-Q" not in forms:
        print("skip (no 10-K/10-Q: foreign filer, fund or ETF):", r["ticker"], r["name"]); continue
    try:
        cf = get(f"https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json", f"{WORK}/cf/{cik}.json", r["ticker"])
    except Exception as e:
        if not UNIVERSE:
            print("skip (no facts):", r["ticker"], e); continue
        cf = {}
    rev = annual(cf, REV)
    globals()["MAXMERGE"] = False; ni = annual(cf, NI); globals()["MAXMERGE"] = True
    if UNIVERSE and not mc and px.get(r["ticker"]) and diluted(cf):   # foreign filers: no cover-page share count
        p = px[r["ticker"]]; mc = p[max(p)] * diluted(cf) / ADS.get(r["ticker"], 1)
    fl = float_usd(cf)
    if fl and mc > 15 * fl:
        print("skip (market cap %.0fB vs public float %.0fB: share count/ADS mismatch):" % (mc/1e9, fl/1e9), r["ticker"]); continue
    if rev and max(rev) >= 2024 and rev[max(rev)] > 0 and mc / rev[max(rev)] > 200:
        print("skip (market cap %.0fx revenue: share count looks wrong):" % (mc / rev[max(rev)]), r["ticker"]); continue
    if not rev or max(rev) < 2024:
        if not UNIVERSE:
            print("skip (no recent annual revenue):", r["ticker"]); continue
        print("note (no annual report yet, kept for Bad Print only; market cap dropped):", r["ticker"]); rev = {}; mc = 0
    s = series(r["ticker"])
    companies.append(dict(r=r, mc=mc, sub=sub, rev=rev, ni=ni, s=s, pay=ceo_pay(cf)))

# common weekly grid: Fridays (settlement-date) between START and END, forward/back fill
d0 = _end - datetime.timedelta(weeks=26); grid = []
while d0 <= _end:
    grid.append(d0.strftime("%Y%m%d")); d0 += datetime.timedelta(days=7)

def gridded(s):
    """Weekly average of the closing prices printed in the 7 days up to each grid date;
    weeks with no prints carry the previous value (or take the next one at the start)."""
    out = []
    for g in grid:
        g0 = (datetime.datetime.strptime(g, "%Y%m%d") - datetime.timedelta(days=7)).strftime("%Y%m%d")
        wk = [v for d, v in s if g0 < d <= g]
        if wk:
            out.append(sum(wk) / len(wk))
        elif out:
            out.append(out[-1])
        else:
            nxt = [v for d, v in s if d > g]
            out.append(nxt[0] if nxt else None)
    return out

def title(name):
    keep = {"AI", "ASML", "ADP", "AMD", "KLA", "CSX", "PACCAR", "IDEXX", "NXP", "GE", "II", "US", "NVIDIA", "ON", "SS&C", "CDW", "PDD", "LPL", "PTC"}
    words = []
    for w in name.replace("/DE/", "").replace("/MD/", "").replace("/NEW", "").replace("/DE", "").replace("/MA", "").replace("/CA", "").split():
        words.append(w if (w in keep or any(c.islower() for c in w)) else w.capitalize())
    import re
    out = " ".join(words).replace(" ,", ",").strip(" ,")
    out = re.sub(r"\s*/[A-Za-z]+/?$", "", out)
    out = re.sub(r"\bN\.?v\.?$", "N.V.", out).replace(" Plc", " plc")
    return out

STATES = dict(AL="Alabama", AK="Alaska", AZ="Arizona", AR="Arkansas", CA="California", CO="Colorado", CT="Connecticut",
    DE="Delaware", DC="Washington DC", FL="Florida", GA="Georgia", HI="Hawaii", ID="Idaho", IL="Illinois", IN="Indiana", IA="Iowa",
    KS="Kansas", KY="Kentucky", LA="Louisiana", ME="Maine", MD="Maryland", MA="Massachusetts", MI="Michigan", MN="Minnesota",
    MS="Mississippi", MO="Missouri", MT="Montana", NE="Nebraska", NV="Nevada", NH="New Hampshire", NJ="New Jersey", NM="New Mexico",
    NY="New York", NC="North Carolina", ND="North Dakota", OH="Ohio", OK="Oklahoma", OR="Oregon", PA="Pennsylvania", RI="Rhode Island",
    SC="South Carolina", SD="South Dakota", TN="Tennessee", TX="Texas", UT="Utah", VT="Vermont", VA="Virginia", WA="Washington",
    WV="West Virginia", WI="Wisconsin", WY="Wyoming")
CUR = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "curated", "companies.json")))

out, flagged = [], []
for c in companies:
    r, sub, s = c["r"], c["sub"], c["s"]
    ok = len(s) >= 15 and s[0][0] <= grid[2] and s[-1][0] >= grid[-3]
    g = gridded(s) if ok else None
    if ok:
        for (da, a), (db, b) in zip(s, s[1:]):
            if b / a < 0.6 or b / a > 1.6:
                flagged.append((r["ticker"], da, round(a, 2), db, round(b, 2)))
    ys = sorted(c["rev"]); ly = ys[-1] if ys else None
    rev, ni = (c["rev"][ly], c["ni"].get(ly)) if ys else (None, None)
    def back(n):
        return c["rev"].get(ly - n) if ly else None
    biz = sub.get("addresses", {}).get("business", {}) or {}
    move = round((g[-1] / g[0] - 1) * 100, 1) if ok else None
    dd = None
    if ok:
        peak, worst = 0, 0
        for v in g:
            peak = max(peak, v); worst = min(worst, v / peak - 1)
        dd = round(-worst * 100, 1)
    out.append({
        "t": r["ticker"], "n": title(r["name"]),
        "sec": (sub.get("sicDescription") or "").title(),
        "mc": round(c["mc"] / 1e9, 1) if c["mc"] else None,
        "rev": round(rev / 1e9, 2) if rev is not None else None, "fy": ly,
        "ni": round(ni / 1e9, 2) if ni is not None else None,
        "mg": round(ni / rev * 100, 1) if ni is not None and rev and rev > 0 and abs(ni / rev) <= 1.5 else None,
        "gr": round((rev / back(1) - 1) * 100, 1) if back(1) else None,
        "rev5": round(back(5) / 1e9, 2) if back(5) else None,
        "inc": STATES.get(sub.get("stateOfIncorporationDescription") or "", sub.get("stateOfIncorporationDescription") or None),
        "city": (biz.get("city") or "").title() or None,
        "hq": STATES.get(biz.get("stateOrCountryDescription") or "", biz.get("stateOrCountryDescription") or None),
        "fye": sub.get("fiscalYearEnd"),
        "fn": [f["name"] for f in (sub.get("formerNames") or [])][:3],
        "mv": move, "dd": dd,
        "px": [round(v, 2) for v in g] if ok else None,
        "ceo": CUR.get(r["ticker"], {}).get("ceo"),
        "known": CUR.get(r["ticker"], {}).get("known", []),
        "mkt": CUR.get(r["ticker"], {}).get("mkt"),
        "pay": round(c["pay"][0] / 1e6, 1) if c["pay"][0] and c["pay"][0] < 5e8 else None, "payy": c["pay"][1],
        "pl": (pl := weekly_long(r["ticker"])),
        "ev": events(pl, filings(sub)),
        "last": round(s[-1][1], 2) if s else None,
    })

print("companies:", len(out), " with 6-month prices:", sum(1 for o in out if o["mv"] is not None))
print("splits adjusted:", SPLITS)
print("big one-day jumps kept (check):", flagged)
print("long-history splits adjusted:", sorted(set(LSPLITS)))
meta = {"built": datetime.date.today().isoformat(), "start": grid[0], "end": grid[-1], "grid": grid, "lgrid": LGRID}
with open(OUT, "w") as f:
    f.write("// Bullpit data, built from free SEC data (EDGAR, XBRL frames, Fails-to-Deliver closing prices).\n")
    f.write("// Generated by data-tools/build_data.py. Do not edit by hand.\n")
    f.write("window.BP = window.BP || {};\nBP.META = " + json.dumps(meta) + ";\n")
    f.write("BP.CO = " + json.dumps(out, separators=(",", ":")) + ";\n")
