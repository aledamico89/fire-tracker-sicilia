"""Previsione pericolo incendi (FWI) per ogni comune siciliano, oggi + 6 giorni.
Usa solo file in web/data (gira anche su GitHub Actions). Scrive web/data/forecast.json (pubblico: solo pericolo meteo)
e web/data/previsione_enti.json (cifrato: probabilità di incendio, vedi enti.py)."""
import json, time, urllib.error, urllib.request, urllib.parse
from datetime import date, datetime, timezone
from fwi import series
import enti, os, sys

def probabilita(serie, days):
    """Il modello è riservato: sta in un repository privato, scaricato nella cartella privato/. Senza, si calcola solo il pericolo meteo."""
    if not os.path.exists("privato/scripts/previsione.py"): print("::warning::modello riservato assente: solo pericolo meteo"); return None
    try:
        sys.path.append("privato/scripts"); import previsione; return previsione.probabilita(serie, days)
    except Exception as e:   # il registro di GitHub è pubblico: niente dettagli
        print("::warning::modello riservato non riuscito:", type(e).__name__)
        if not os.environ.get("CI"): raise
        return None

OUT, PAST, DAYS, CHUNK = "web/data", 60, 7, 100   # PAST: giorni di meteo precedenti, servono agli indici

def centroid(geom):
    pts = [p for poly in geom["coordinates"] for ring in poly[:1] for p in ring]
    return round(sum(p[1] for p in pts) / len(pts), 3), round(sum(p[0] for p in pts) / len(pts), 3)

def fetch(locs):
    q = urllib.parse.urlencode({"latitude": ",".join(str(l[0]) for l in locs), "longitude": ",".join(str(l[1]) for l in locs),
        "past_days": PAST, "forecast_days": DAYS, "timezone": "GMT", "wind_speed_unit": "kmh",
        "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation"})
    req = urllib.request.Request("https://api.open-meteo.com/v1/forecast?" + q, headers={"User-Agent": "fire-tracker-sicilia/0.1"})
    for k in range(4):   # troppe richieste o servizio occupato: riprova dopo un minuto
        try: d = json.load(urllib.request.urlopen(req, timeout=120)); break
        except urllib.error.HTTPError as e:
            if k == 3 or e.code not in (429, 502, 503): raise
            time.sleep(65)
    return d if isinstance(d, list) else [d]

if __name__ == "__main__":
    locs = [centroid(f["geometry"]) for f in json.load(open(f"{OUT}/comuni.geojson"))["features"]]
    data = [x for i in range(0, len(locs), CHUNK) for x in fetch(locs[i:i + CHUNK])]
    times = data[0]["hourly"]["time"]; nd = len(times) // 24
    days = [times[k * 24][:10] for k in range(nd)][-DAYS:]
    fwi, tmax, rhmin, wmax, ml_rows = [], [], [], [], []
    for d in data:
        h = d["hourly"]; rows = []
        for k in range(nd):
            n = k * 24 + 11
            rain = sum(x or 0 for x in h["precipitation"][max(0, n - 23):n + 1])
            rows.append((int(times[n][5:7]), h["temperature_2m"][n], h["relative_humidity_2m"][n], h["wind_speed_10m"][n], rain))
        fwi.append(series(rows)[-DAYS:])
        day = lambda key, f: [round(f(v for v in h[key][k * 24:(k + 1) * 24] if v is not None)) for k in range(nd - DAYS, nd)]
        agg = lambda key, f: [f(v for v in h[key][k * 24:(k + 1) * 24] if v is not None) for k in range(nd)]
        dates = [times[k * 24][:10] for k in range(nd)]
        ml_rows.append((dates, agg("temperature_2m", max), agg("relative_humidity_2m", min), agg("wind_speed_10m", max), agg("precipitation", sum)))
        tmax.append(day("temperature_2m", max)); rhmin.append(day("relative_humidity_2m", min)); wmax.append(day("wind_speed_10m", max))
    prob = probabilita(ml_rows, days)
    json.dump({"run": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "days": days, "fwi": fwi, "tmax": tmax, "rhmin": rhmin, "wmax": wmax},
              open(f"{OUT}/forecast.json", "w"), separators=(",", ":"))
    if prob:   # copia in chiaro solo sul computer che calcola: serve a registro.py
        os.makedirs("data/raw", exist_ok=True); json.dump({"days": days, "p": prob, "fwi": fwi}, open("data/raw/p_oggi.json", "w"))
    enti.encrypt({"days": days, "p": prob}) if prob else None   # probabilità: mai nel file pubblico
    flat = [v for f in fwi for v in f]
    print("comuni:", len(fwi), "| giorni:", days[0], "→", days[-1], "| FWI min/med/max:", min(flat), round(sum(flat) / len(flat), 1), max(flat))
