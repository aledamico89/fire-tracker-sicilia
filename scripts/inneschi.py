"""Inneschi per comune e giorno visti dai satelliti MODIS (dal 2001) e VIIRS 375 m (dal 2012).
Innesco = focolaio senza altri focolai entro ~2 km nei 3 giorni precedenti (stessa regola di history.py).

python3 scripts/inneschi.py            archivio completo -> data/raw/inneschi_viirs.csv, models/fissi.json, web/data/recenti.json (serve data/raw)
aggiorna()                             usata ogni giorno da forecast.py: aggiunge gli ultimi giorni dai file pubblici NASA FIRMS (senza chiave)"""
import csv, io, json, os, urllib.request
from collections import Counter
from datetime import date, timedelta
from analysis import inside
from prepare_data import BBOX, RAW

GAP_DAYS, CELL = 3, 0.02
REC, FIX, MEM = "web/data/recenti.json", "models/fissi.json", 365
SITE = "https://aledamico89.github.io/fire-tracker-sicilia/data/recenti.json"
FEED = "https://firms.modaps.eosdis.nasa.gov/data/active_fire/"
FEEDS = {"viirs": FEED + "noaa-20-viirs-c2/csv/J1_VIIRS_C2_Europe_7d.csv", "modis": FEED + "modis-c6.1/csv/MODIS_C6_1_Europe_7d.csv"}
cell = lambda lon, lat: (int(lon // CELL), int(lat // CELL))

class Comuni:
    def __init__(self, path="web/data/comuni.geojson"):
        self.p, self.c = [], {}
        for f in json.load(open(path))["features"]:
            rings = [q[0] for q in f["geometry"]["coordinates"]]; pts = [p for r in rings for p in r]
            self.p.append((rings, min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)))
    def __call__(self, lon, lat):
        k = (round(lon, 3), round(lat, 3))
        if k not in self.c:
            self.c[k] = next((i for i, (rs, a, b, c, d) in enumerate(self.p) if a <= lon <= c and b <= lat <= d and any(inside(lon, lat, r) for r in rs)), -1)
        return self.c[k]

def sure(r):
    c = r["confidence"]; return int(c) >= 30 if c.isdigit() else not c.startswith("l")

def detections(rows, comune, skip=frozenset()):
    out = []
    for r in rows:
        lon, lat = float(r["longitude"]), float(r["latitude"])
        if not (BBOX[0] <= lon <= BBOX[2] and BBOX[1] <= lat <= BBOX[3]) or (r.get("type") or "0") != "0" or not sure(r) or cell(lon, lat) in skip: continue
        c = comune(lon, lat)
        if c >= 0: out.append((r["acq_date"], lon, lat, c))
    return sorted(out)

def ignitions(det):
    last, out = {}, []
    for d, lon, lat, c in det:
        dt = date.fromisoformat(d); gx, gy = cell(lon, lat)
        near = [last.get((gx + i, gy + j)) for i in (-1, 0, 1) for j in (-1, 0, 1)]
        if not any(x and dt - x <= timedelta(days=GAP_DAYS) for x in near): out.append((d, c))
        last[(gx, gy)] = dt
    return out

def union(*lists):
    """Per giorno e comune, il numero più alto tra i satelliti (lo stesso fuoco visto da due satelliti conta una volta)."""
    m = Counter()
    for l in lists:
        for k, v in Counter(l).items(): m[k] = max(m[k], v)
    return m

def save(m, end):
    start = (date.fromisoformat(end) - timedelta(days=MEM - 1)).isoformat()
    json.dump({"fino": end, "inn": sorted([d, c, v] for (d, c), v in m.items() if start <= d <= end)}, open(REC, "w"), separators=(",", ":"))

def aggiorna(today):
    """Parte dall'ultima copia (sito pubblicato o file locale), aggiunge i giorni nuovi e salva REC. Restituisce {(giorno, comune): n} fino a ieri."""
    get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "fire-tracker-sicilia/0.1"}), timeout=90).read().decode()
    S = json.load(open(REC))
    try:
        T = json.loads(get(SITE)); S = T if T["fino"] > S["fino"] else S
    except Exception as e: print("copia pubblicata dei recenti non disponibile:", e)
    m = Counter({(d, c): v for d, c, v in S["inn"]}); end = S["fino"]; yest = (date.fromisoformat(today) - timedelta(days=1)).isoformat()
    try:
        com, skip = Comuni(), {tuple(x) for x in json.load(open(FIX))}; lists, starts = [], []
        for u in FEEDS.values():
            rows = list(csv.DictReader(io.StringIO(get(u)))); starts.append(min(r["acq_date"] for r in rows)); lists.append(ignitions(detections(rows, com, skip)))
        first = (date.fromisoformat(max(starts)) + timedelta(days=GAP_DAYS)).isoformat()   # prima di questa data non si sa se un focolaio è nuovo
        lo = min(first, (date.fromisoformat(end) + timedelta(days=1)).isoformat()) if end >= max(starts) else first
        if (date.fromisoformat(first) - date.fromisoformat(end)).days > 1: print("attenzione: giorni senza dati tra", end, "e", first)
        new = {k: v for k, v in union(*lists).items() if lo <= k[0] <= yest}
        m = Counter({k: v for k, v in m.items() if k[0] < lo}) + Counter(new); end = max(end, yest)
        print("inneschi recenti aggiornati fino al", end, "| nuovi da", lo, ":", sum(new.values()))
    except Exception as e: print("aggiornamento inneschi non riuscito, uso i dati fino al", end, ":", e)
    save(m, end); return {k: v for k, v in m.items() if k[0] <= yest}

if __name__ == "__main__":
    from firms import csv_path
    com = Comuni(); fixed = Counter(); rows = {"viirs-snpp": [], "viirs-noaa20": []}
    for s, ys in (("viirs-snpp", range(2012, date.today().year + 1)), ("viirs-noaa20", [2026])):
        for y in ys:
            R = list(csv.DictReader(open(csv_path(s, y)))); rows[s] += R
            for r in R:
                lon, lat = float(r["longitude"]), float(r["latitude"])
                if (r.get("type") or "0") != "0" and BBOX[0] <= lon <= BBOX[2] and BBOX[1] <= lat <= BBOX[3]: fixed[cell(lon, lat)] += 1
    fixed = sorted(k for k, v in fixed.items() if v >= 3); json.dump(fixed, open(FIX, "w"), separators=(",", ":"))
    v = ignitions(detections(rows["viirs-snpp"], com)); n20 = ignitions(detections(rows["viirs-noaa20"], com))
    STOP = "2026-10-31"   # ultimo giorno pieno di Suomi NPP: poi NOAA-20, stesso sensore
    a, b = sum(d <= STOP and d >= "2026-01-01" for d, _ in v), sum(d <= STOP for d, _ in n20)
    print("celle fisse (vulcani, impianti):", len(fixed), "| inneschi gen-ott 2026, Suomi NPP:", a, "NOAA-20:", b)
    v = [x for x in v if x[0] <= STOP] + [x for x in n20 if x[0] > STOP]
    csv.writer(open(f"{RAW}/inneschi_viirs.csv", "w")).writerows(v)
    mod = [(d, int(c)) for d, c in csv.reader(open(f"{RAW}/ignitions.csv"))]
    end = max(rows["viirs-noaa20"], key=lambda r: r["acq_date"])["acq_date"]; save(union(v, mod), end)
    print("VIIRS:", len(v), "| MODIS:", len(mod), "| recenti fino al", end, ":", len(json.load(open(REC))["inn"]))
