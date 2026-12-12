"""Edifici, strade e località OpenStreetMap per comune, da un estratto Geofabrik locale
(data/raw/osm/isole-latest.osm.pbf, https://download.geofabrik.de/europe/italy/isole.html).
Uso: python3 scripts/osm.py palermo bivona ... → data/raw/osm_<comune>_{buildings,roads,places}.json"""
import glob, json, sys
import osmium
from shapely.geometry import shape

PBF = "data/raw/osm/isole-latest.osm.pbf"
ROADS = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential"}
PLACES = {"village", "hamlet", "locality", "suburb", "isolated_dwelling", "neighbourhood"}
Z = {}
for s in sys.argv[1:]:
    d = json.load(open(sorted(glob.glob(f"web/data/catasto_{s}_*.json"))[0]))
    Z[s] = (shape(d["confine"]).buffer(0.02).bounds, {"buildings": [], "roads": [], "places": []})
hit = lambda b, x0, y0, x1, y1: b[0] <= x1 and x0 <= b[2] and b[1] <= y1 and y0 <= b[3]

for o in osmium.FileProcessor(PBF).with_locations():
    t = o.tags
    if o.is_node():
        if not (t.get("place") in PLACES or (t.get("natural") == "peak" and "name" in t)): continue
        x, y = o.location.lon, o.location.lat
        for b, out in Z.values():
            if hit(b, x, y, x, y): out["places"].append({"lon": x, "lat": y, "tags": dict(t)})
    elif o.is_way():
        k = "buildings" if "building" in t else "roads" if t.get("highway") in ROADS else None
        if not k: continue
        P = [(n.location.lon, n.location.lat) for n in o.nodes if n.location.valid()]
        if not P: continue
        xs, ys = [p[0] for p in P], [p[1] for p in P]; bx = (min(xs), min(ys), max(xs), max(ys))
        for b, out in Z.values():
            if not hit(b, *bx): continue
            if k == "buildings": out[k].append({"center": {"lon": (bx[0] + bx[2]) / 2, "lat": (bx[1] + bx[3]) / 2}})
            else: out[k].append({"geometry": [{"lon": x, "lat": y} for x, y in P], "tags": dict(t)})
for s, (_, out) in Z.items():
    for k, v in out.items(): json.dump({"elements": v}, open(f"data/raw/osm_{s}_{k}.json", "w"), separators=(",", ":"))
    print(s, {k: len(v) for k, v in out.items()})
