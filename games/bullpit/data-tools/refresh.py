#!/usr/bin/env python3
"""Nightly refresh of Bullpit's data from the SEC.

Downloads fresh SEC files into a work folder (price files are cached, filtered to our
companies, in history/ftd so only new ones are downloaded), rebuilds data.js with build_data.py,
checks the result looks sane, and only then replaces game/data.js.

Usage: python3 refresh.py [WORKDIR]
Prints one of: CHANGED <summary> | UNCHANGED <summary> | FAILED <reason>  (last line)
Needs network access to www.sec.gov and data.sec.gov.
"""
import datetime, glob, json, os, re, shutil, subprocess, sys, urllib.error, urllib.request, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, "..", "game", "data.js")
UNIVERSE = os.path.join(HERE, "universe", "constituents.csv")
LOG = os.path.join(HERE, "refresh-log.md")
WORK = sys.argv[1] if len(sys.argv) > 1 else "/tmp/bullpit-refresh"
UA = {"User-Agent": "BullpitGame data refresh admin@example.com"}
FTD_PAGE = "https://www.sec.gov/data-research/sec-markets-data/fails-deliver-data"
HIST = os.path.join(HERE, "history", "ftd")
_t = datetime.date.today(); _m = _t.month - 2 + 12 * (_t.month <= 2)
HIST_FROM = f"{_t.year - 5 - (_t.month <= 2)}{_m:02d}a"  # ~5 years + 2 months of price files (Ghost Chart, Pair Trade)


def fetch(url, path=None):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        data = r.read()
    if path:
        with open(path, "wb") as f:
            f.write(data)
    return data


def log(line):
    with open(LOG, "a") as f:
        f.write(f"- {datetime.datetime.now().strftime('%Y-%m-%d %H:%M')} {line}\n")


def fail(msg):
    log("FAILED " + msg)
    print("FAILED " + msg)
    sys.exit(1)


def main():
    if os.path.exists(WORK):
        shutil.rmtree(WORK)
    os.makedirs(f"{WORK}/ftd")
    # 1. ticker list, price files
    fetch("https://www.sec.gov/files/company_tickers_exchange.json", f"{WORK}/tickers.json")
    page = fetch(FTD_PAGE).decode("utf-8", "replace")
    links = sorted(set(re.findall(r'href="([^"]*cnsfails(\d{6}[ab])\.zip)"', page)), key=lambda x: x[1])
    links = [l for l in links if l[1] >= HIST_FROM]
    if len(links) < 110:
        fail(f"only {len(links)} fails-to-deliver files listed on the SEC page since {HIST_FROM}")
    # Each half-month file is final once posted, so keep a filtered copy (only our 100 companies'
    # rows) in history/ftd and download only files we don't have yet.
    import csv
    want = set()
    for row in csv.DictReader(open(UNIVERSE)):
        want.update((row.get("tickers") or row["ticker"]).split(";"))
    os.makedirs(HIST, exist_ok=True)
    for href, period in links:
        cached = f"{HIST}/cnsfails{period}.txt"
        if not os.path.exists(cached):
            z = f"{WORK}/cnsfails{period}.zip"
            fetch("https://www.sec.gov" + href, z)
            keep = []
            with zipfile.ZipFile(z) as zf:
                for name in zf.namelist():
                    if not name.endswith("/"):
                        for line in zf.read(name).decode("latin-1").splitlines():
                            p = line.split("|")
                            if len(p) >= 6 and p[2] in want:
                                keep.append(line)
            with open(cached + ".tmp", "w") as f:
                f.write("\n".join(keep) + "\n")
            os.replace(cached + ".tmp", cached)
            os.remove(z)
        shutil.copy(cached, f"{WORK}/ftd/cnsfails{period}.txt")
    # 2. share-count frames for the last 5 calendar quarters (recent ones may not exist yet)
    today = datetime.date.today()
    y, q = today.year, (today.month - 1) // 3 + 1
    got = 0
    for _ in range(6):
        q -= 1
        if q == 0:
            y, q = y - 1, 4
        for kind, concept, suffix in (("shares", "dei/EntityCommonStockSharesOutstanding", "I"),
                                      ("wad", "us-gaap/WeightedAverageNumberOfDilutedSharesOutstanding", "")):
            try:
                fetch(f"https://data.sec.gov/api/xbrl/frames/{concept}/shares/CY{y}Q{q}{suffix}.json",
                      f"{WORK}/{kind}_CY{y}Q{q}{suffix}.json")
                got += kind == "shares"
            except urllib.error.HTTPError as e:
                if e.code != 404:
                    raise
    if got < 2:
        fail("share-count frames missing")
    # 3. rebuild
    out = f"{WORK}/data.js"
    r = subprocess.run([sys.executable, os.path.join(HERE, "build_data.py"), WORK, out, "--universe", UNIVERSE],
                       capture_output=True, text=True)
    if r.returncode != 0:
        fail("build_data.py error: " + r.stderr.strip().splitlines()[-1][:300])
    m = re.search(r"companies: (\d+)\s+with 6-month prices: (\d+)", r.stdout)
    if not m or int(m.group(1)) < 95 or int(m.group(2)) < 85:
        fail("sanity check failed: " + (m.group(0) if m else "no summary"))
    new = open(out).read()
    meta = json.loads(new.split("BP.META = ")[1].split(";\n")[0])
    summary = f"{m.group(1)} companies, {m.group(2)} with prices, window {meta['start']}-{meta['end']}"
    # 4. compare ignoring the build date
    strip = lambda s: re.sub(r'"built": "[^"]*"', "", s)
    old = open(GAME).read() if os.path.exists(GAME) else ""
    if strip(old) == strip(new):
        log("UNCHANGED " + summary)
        print("UNCHANGED " + summary)
        return
    with open(GAME + ".tmp", "w") as f:
        f.write(new)
    os.replace(GAME + ".tmp", GAME)
    log("CHANGED " + summary)
    print("CHANGED " + summary)


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception as e:
        fail(f"{type(e).__name__}: {e}"[:300])
