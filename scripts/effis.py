"""Confronto della bozza di catasto con le aree bruciate EFFIS (Copernicus).
Scarica i perimetri EFFIS dell'anno nel riquadro del comune, li salva ritagliati
per la mappa e marca "da verificare" le aree agricole non confermate da EFFIS.
Uso: python3 scripts/effis.py [slug] [anno]"""
import json, math, sys, urllib.request

SLUG, YEAR = (sys.argv[1:] + ["monreale", "2023"])[:2]
PUB, OUT = f"web/data/catasto_{SLUG}_{YEAR}.json", f"web/data/effis_{SLUG}_{YEAR}.json"
WFS = "https://maps.effis.emergency.copernicus.eu/effis?service=WFS&version=1.1.0&request=GetFeature&typename=ms:modis.ba.poly.{y}&outputformat=geojson&bbox={b}"
NOTE = {("agrigento", "2026"): "Ad Agrigento l'accordo è più basso perché nei dati EFFIS mancano gli incendi fra il 31 luglio e il 12 agosto 2026 a nord-ovest della città (circa 950 ha di boschi e pascoli). Abbiamo ricontrollato i più grandi sulle immagini Sentinel-2: le aree bruciate si vedono e coincidono con i focolai NASA. Senza quegli incendi l'accordo è del 72%."}  # controlli fatti a mano, mostrati in pagina
R, SOGLIA = 20, .3  # pixel di confronto (m); quota minima sovrapposta per "confermata"

d = json.load(open(PUB))
polys = lambda g: [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
pts = [p for P in polys(d["confine"]) for r in P for p in r]
X0, Y0, X1, Y1 = min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)
kx, ky = 111320 * math.cos(math.radians((Y0 + Y1) / 2)), 110540
W, H = int((X1 - X0) * kx / R) + 1, int((Y1 - Y0) * ky / R) + 1

def raster(geoms):
    S = set()
    for g in geoms:
        for P in polys(g):
            rings = [[((x - X0) * kx / R, (y - Y0) * ky / R) for x, y in r] for r in P]
            ys = [p[1] for r in rings for p in r]
            for j in range(max(0, int(min(ys))), min(H, int(max(ys)) + 1)):
                yc, xs = j + .5, []
                for r in rings:
                    for (ax, ay), (bx, by) in zip(r, r[1:] + r[:1]):
                        if (ay > yc) != (by > yc): xs.append(ax + (yc - ay) * (bx - ax) / (by - ay))
                xs.sort()
                for a, b in zip(xs[::2], xs[1::2]):
                    for i in range(max(0, math.ceil(a - .5)), min(W, math.floor(b - .5) + 1)): S.add((i, j))
    return S

url = WFS.format(y=YEAR, b=f"{X0:.4f},{Y0:.4f},{X1:.4f},{Y1:.4f}")
try: E = json.load(urllib.request.urlopen(url, timeout=120))["features"]
except Exception: E = []
if not E:  # anno in corso: non ha ancora un layer suo, sta nel layer generale con gli altri anni
    E = json.load(urllib.request.urlopen(url.replace(f"poly.{YEAR}", "poly"), timeout=120))["features"]
E = [f for f in E if f["properties"]["FIREDATE"][:4] == YEAR]
C = raster([d["confine"]]); e = raster([f["geometry"] for f in E]) & C
ha = lambda s: round(len(s) * R * R / 1e4)
r5 = lambda g: {"type": g["type"], "coordinates": json.loads(json.dumps(g["coordinates"]), parse_float=lambda v: round(float(v), 5))}
keep = [{"type": "Feature", "geometry": r5(f["geometry"]), "properties": {"dal": f["properties"]["FIREDATE"][:10],
         "al": f["properties"]["FINALDATE"][:10], "ha": float(f["properties"]["AREA_HA"]), "comune": f["properties"]["COMMUNE"]}}
        for f in E if raster([f["geometry"]]) & C]
json.dump({"type": "FeatureCollection", "fonte": "EFFIS - Copernicus Emergency Management Service, layer modis.ba.poly." + YEAR,
           "features": keep}, open(OUT, "w"), separators=(",", ":"))

tot, grp = set(), {True: [set(), set()], False: [set(), set()]}
for f in d["features"]:
    p, s = f["properties"], raster([f["geometry"]]) & C
    p["effis"] = round(len(s & e) / max(1, len(s)), 2)
    p["affidabilita"] = "alta" if p["vincolo"] or p["effis"] >= SOGLIA else "da verificare"
    g = grp[p["vincolo"]]; g[0] |= s; g[1] |= s & e; tot |= s
d["validazione"] = {"fonte": "EFFIS (Copernicus), aree bruciate " + YEAR, "ha_effis": ha(e), "ha_bozza": ha(tot),
    "effis_coperto": round(len(tot & e) / max(1, len(e)), 2), "soglia": SOGLIA,
    **({"nota": NOTE[SLUG, YEAR]} if (SLUG, YEAR) in NOTE else {}),
    "accordo_boschi": round(len(grp[True][1]) / max(1, len(grp[True][0])), 2),
    "accordo_coltivi": round(len(grp[False][1]) / max(1, len(grp[False][0])), 2)}
json.dump(d, open(PUB, "w"), ensure_ascii=False, separators=(",", ":"))
n = sum(f["properties"]["affidabilita"] == "alta" for f in d["features"])
print(d["validazione"], f"aree alta {n}/{len(d['features'])}, EFFIS salvate {len(keep)}")
