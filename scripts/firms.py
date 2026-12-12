"""Focolai NASA FIRMS per un anno, in formato CSV come l'archivio per paese.
Usa l'archivio annuale (modis_2025_Italy.csv) se esiste; per l'anno in corso, non ancora
archiviato, scarica la Sicilia dall'API "area" con la chiave gratuita FIRMS_KEY
(https://firms.modaps.eosdis.nasa.gov/api/map_key/), salvata in .secrets/firms_key.json ({"FIRMS_KEY": "..."}) o nella variabile d'ambiente."""
import csv, io, json, os, time, urllib.error, urllib.request
from datetime import date, timedelta
from prepare_data import BBOX, RAW

ARCH = "https://firms.modaps.eosdis.nasa.gov/data/country/{s}/{y}/{s}_{y}_Italy.csv"
API = "https://firms.modaps.eosdis.nasa.gov/api/area/csv/{k}/{src}/{b}/5/{d}"
SRC = {"modis": ("MODIS_SP", "MODIS_NRT"), "viirs-snpp": ("VIIRS_SNPP_SP", "VIIRS_SNPP_NRT"),
       "viirs-noaa20": ("VIIRS_NOAA20_SP", "VIIRS_NOAA20_NRT"), "viirs-noaa21": ("VIIRS_NOAA21_SP", "VIIRS_NOAA21_NRT")}
COLS = ["latitude", "longitude", "brightness", "acq_date", "acq_time", "satellite", "instrument", "confidence", "frp", "daynight", "type"]

def key():
    k = os.environ.get("FIRMS_KEY")
    if not k and os.path.exists(".secrets/firms_key.json"): k = json.load(open(".secrets/firms_key.json"))["FIRMS_KEY"].strip()
    if not k and os.path.exists(".secrets/firms_key"): k = open(".secrets/firms_key").read().strip()
    return k

def csv_path(s, y):
    """Percorso locale del CSV sorgente s ('modis', 'viirs-snpp', ...) per l'anno y."""
    p = f"{RAW}/{s}_{y}_Italy.csv"
    if os.path.exists(p): return p
    try:
        urllib.request.urlretrieve(ARCH.format(s=s, y=y), p); return p
    except urllib.error.HTTPError as e:
        if e.code != 404: raise
    k = key()
    if not k: raise SystemExit(f"Archivio FIRMS {s} {y} non ancora pubblicato: serve FIRMS_KEY (vedi scripts/firms.py)")
    b = ",".join(map(str, BBOX)); rows, d, end = [], date(y, 1, 1), min(date(y, 12, 31), date.today())
    while d <= end:
        for src in SRC[s]:  # prima l'archivio definitivo (SP), poi il tempo reale (NRT)
            t = urllib.request.urlopen(urllib.request.Request(API.format(k=k, src=src, b=b, d=d), headers={"User-Agent": "fire-tracker-sicilia"}), timeout=120).read().decode()
            got = [r for r in csv.DictReader(io.StringIO(t)) if "latitude" in r]
            if got: rows += got; break
        d += timedelta(5); time.sleep(.3)
    seen, out = set(), []
    for r in rows:
        r = {c: r.get(c, "0" if c == "type" else "") for c in COLS}
        r["confidence"] = {"nominal": "n", "high": "h", "low": "l"}.get(r["confidence"], r["confidence"])
        k2 = (r["latitude"], r["longitude"], r["acq_date"], r["acq_time"])
        if k2 not in seen and date.fromisoformat(r["acq_date"]).year == y: seen.add(k2); out.append(r)
    with open(p, "w", newline="") as f:
        w = csv.DictWriter(f, COLS); w.writeheader(); w.writerows(out)
    print(f"FIRMS {s} {y}: {len(out)} focolai dall'API")
    return p
