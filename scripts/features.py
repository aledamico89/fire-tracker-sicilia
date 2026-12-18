"""Variabili del modello: stesse funzioni per addestramento (storico) e previsione (quotidiana)."""
import json, math, os, urllib.request
import numpy as np
from datetime import date
from fwi import components

DAILY = ["tmax", "rhmin", "wmax", "prec", "ffmc", "dmc", "dc", "isi", "bui", "fwi", "dry_days"]
STATIC = ["lat", "lon", "elev", "area_km2", "log_dens", "hist_rate"]
CAL = ["doy", "weekday", "festivo"]
TREND = ["temp_7g", "pioggia_30g", "fwi_anomalia"]          # andamento del meteo
SIGNAL = ["stagione_comune", "inneschi_30g", "inneschi_365g", "regione_3g", "vicini_7g"]   # inneschi passati e recenti
FEATURES = DAILY + STATIC + CAL + TREND + SIGNAL
WARM = 60   # giorni di meteo precedenti usati per gli indici, uguali in addestramento e previsione
HOLIDAYS = {(1, 1), (1, 6), (4, 25), (5, 1), (6, 2), (8, 15), (11, 1), (12, 8), (12, 25), (12, 26)}

def daily(dates, tmax, rhmin, wmax, prec):
    """Serie giornaliere (giorni consecutivi) -> righe DAILY. FWI su massimi/minimi giornalieri (stima prudente)."""
    rows = [(int(d[5:7]), t or 0, h if h is not None else 50, w or 0, r or 0) for d, t, h, w, r in zip(dates, tmax, rhmin, wmax, prec)]
    out, dry = [], 0
    for (m, t, h, w, r), comp in zip(rows, components(rows)):
        dry = dry + 1 if r < 1 else 0
        out.append([t, h, w, r, *comp, dry])
    return out

def weather_extra(w, k):
    """TREND per il giorno k di una serie di righe DAILY."""
    mean = lambda j, n: sum(r[j] for r in w[max(0, k - n + 1):k + 1]) / min(n, k + 1)
    return [mean(0, 7), mean(3, 30), w[k][9] - mean(9, 14)]

def season(past, years):
    """past: inneschi MODIS per giorno dell'anno (367) x comune -> tasso annuo, inneschi annui entro 15 giorni da ogni data."""
    c = np.cumsum(np.concatenate([past] * 3), 0); q = np.arange(367) + 367
    return past.sum(0) / years, (c[q + 15] - c[q - 16]) / years

def neighbours(st):
    xy = np.array(st)[:, :2] * [1, .79]; return np.argsort(((xy[:, None] - xy[None]) ** 2).sum(-1), 1)[:, 1:7]

def recent(U, nb):
    """Ultimi 4 SIGNAL da U (giorni x comuni), che finisce con l'ultimo giorno osservato."""
    n = U.shape[1]; return np.stack([U[-30:].sum(0), U[-365:].sum(0), np.full(n, U[-3:].sum()), U[-7:].sum(0)[nb].sum(1)], 1)

def calendar(d):
    dt = date.fromisoformat(d)
    return [dt.timetuple().tm_yday, dt.weekday(), int(dt.weekday() >= 5 or (dt.month, dt.day) in HOLIDAYS)]

def area_km2(geom):
    tot = 0
    for poly in geom["coordinates"]:
        r = poly[0]; k = math.cos(math.radians(r[0][1])) * 111.32 * 110.57
        tot += abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]))) / 2 * k
    return tot

def statics(path="models/static.json"):
    """lat, lon, quota, area, densità per comune (cache)."""
    if os.path.exists(path): return json.load(open(path))
    from forecast import centroid
    feats = json.load(open("web/data/comuni.geojson"))["features"]; H = json.load(open("web/data/history.json"))
    cents = [centroid(f["geometry"]) for f in feats]; elev = []
    for i in range(0, len(cents), 100):
        part = cents[i:i + 100]
        url = f"https://api.open-meteo.com/v1/elevation?latitude={','.join(str(c[0]) for c in part)}&longitude={','.join(str(c[1]) for c in part)}"
        elev += json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "fire-tracker-sicilia/0.1"})))["elevation"]
    out = []
    for f, c, e, h in zip(feats, cents, elev, H["comuni"]):
        a = area_km2(f["geometry"]); out.append([c[0], c[1], e, round(a, 1), round(math.log1p((h[2] or 0) / a), 3)])
    json.dump(out, open(path, "w")); return out
