"""Prepara i numeri e le mappe del report (web/report.html) dai perimetri EFFIS della Sicilia, 2021-2026.
Ingresso: data/raw/effis_sicilia/2021_2026.json (WFS EFFIS, livello ms:modis.ba.poly, nove province) e web/data/comuni.geojson.
Uscita: data/raw/effis_sicilia/report.json, letto da scripts/report.py. Uso: python3 scripts/report_dati.py"""
import json, math, collections
import numpy as np

SRC, OUT = "data/raw/effis_sicilia/2021_2026.json", "data/raw/effis_sicilia/report.json"
X0, Y0, X1, Y1 = 11.8, 35.4, 15.75, 38.9
KX, KY, R = 111320 * math.cos(math.radians(37.5)), 110950, 50
W, H = int((X1 - X0) * KX / R), int((Y1 - Y0) * KY / R)
HA = R * R / 1e4
LAND = {"boschi": ("BROADLEA", "CONIFER", "MIXED"), "macchia": ("SCLEROPH", "TRANSIT"), "pascoli": ("OTHERNATLC",), "coltivi": ("AGRIAREAS",), "natura2000": ("PERCNA2K",)}

def polys(g):
    if g["type"] == "GeometryCollection": return [p for x in g["geometries"] for p in polys(x)]
    return {"Polygon": lambda: [g["coordinates"]], "MultiPolygon": lambda: g["coordinates"]}.get(g["type"], list)()

def riempi(m, q):
    rs = [[((c[0] - X0) * KX / R, (c[1] - Y0) * KY / R) for c in r] for r in q]
    ys = [c[1] for r in rs for c in r]
    for j in range(max(0, int(min(ys))), min(H, int(max(ys)) + 1)):
        yc, xs = j + .5, sorted(ax + (j + .5 - ay) * (bx - ax) / (by - ay) for r in rs for (ax, ay), (bx, by) in zip(r, r[1:]) if (ay > j + .5) != (by > j + .5))
        for a, b in zip(xs[::2], xs[1::2]): m[j, int(a + .5):int(b + .5)] = True

# disegno: 1000 unità di larghezza, isola principale con Eolie, Egadi, Ustica e Pantelleria
VX0, VX1, VY0, VY1 = 11.85, 15.72, 36.58, 38.86
SC = 1000 / ((VX1 - VX0) * KX)
px = lambda c: (round((c[0] - VX0) * KX * SC, 1), round((VY1 - c[1]) * KY * SC, 1))

def tratto(ring, tol):
    """anello semplificato (Douglas-Peucker) in coordinate SVG relative"""
    p = [px(c) for c in ring]
    def dp(a, b):
        if b - a < 2: return []
        (ax, ay), (bx, by) = p[a], p[b]; L = math.hypot(bx - ax, by - ay) or 1e-9
        d, k = max(((abs((bx - ax) * (ay - p[i][1]) - (ax - p[i][0]) * (by - ay)) / L if L > 1e-6 else math.hypot(p[i][0] - ax, p[i][1] - ay)), i) for i in range(a + 1, b))
        return dp(a, k) + [k] + dp(k, b) if d > tol else []
    h = len(p) // 2
    s = [p[i] for i in [0] + dp(0, h) + [h] + dp(h, len(p) - 1)]
    if len(s) < 3: return ""
    f = lambda v: f"{v:.1f}".rstrip("0").rstrip(".") if v % 1 else str(int(v))
    return "M" + "L".join(f"{f(x)} {f(y)}" for x, y in s) + "Z"

def bordo(m, tieni):
    """contorno SVG di una griglia, chiusi i vuoti sottili"""
    m = np.pad(m[:H // 2 * 2, :W // 2 * 2].reshape(H // 2, 2, W // 2, 2).any((1, 3)), 4)
    def allarga(a):
        b = a.copy(); b[1:] |= a[:-1]; b[:-1] |= a[1:]; b[:, 1:] |= a[:, :-1]; b[:, :-1] |= a[:, 1:]; return b
    for _ in range(3): m = allarga(m)
    for _ in range(3): m = ~allarga(~m)
    vai = collections.defaultdict(list)  # lati orientati, terra a sinistra
    for j, i in zip(*np.nonzero(m)):
        if not m[j - 1, i]: vai[i, j].append((i + 1, j))
        if not m[j, i + 1]: vai[i + 1, j].append((i + 1, j + 1))
        if not m[j + 1, i]: vai[i + 1, j + 1].append((i, j + 1))
        if not m[j, i - 1]: vai[i, j + 1].append((i, j))
    geo = lambda c: (X0 + (c[0] - 4) * 100 / KX, Y0 + (c[1] - 4) * 100 / KY)
    terra = ""
    while vai:
        s = next(iter(vai)); ring, cur = [s], s
        while True:
            nx = vai[cur].pop()
            if not vai[cur]: del vai[cur]
            ring.append(nx); cur = nx
            if cur == s or cur not in vai: break
        g = [geo(c) for c in ring]; area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:])) / 2
        if area > 60 and tieni(g): terra += tratto(g, .7)
    return terra

if __name__ == "__main__":
    D, tot, res = json.load(open(SRC)), np.zeros((H, W), np.uint8), {"anni": {}, "strati": {}}
    for y, v in sorted(D.items()):
        m, ha, c, path = np.zeros((H, W), bool), 0, collections.Counter(), ""
        for f in v:
            p, a = f["properties"], float(f["properties"]["AREA_HA"]); ha += a
            for k, cols in LAND.items(): c[k] += a * sum(float(p.get(x) or 0) for x in cols) / 100
            for q in polys(f["geometry"]):
                riempi(m, q); path += tratto(q[0], .5)
        tot += m; res["strati"][y] = path
        res["anni"][y] = {"n": len(v), "ha": round(ha), "max": round(max(float(f["properties"]["AREA_HA"]) for f in v)), "ultimo": max(f["properties"]["FIREDATE"][:10] for f in v), **{k: round(x) for k, x in c.items()}}
    res["unione"], res["due"], res["tre"] = (round((tot > n).sum() * HA) for n in range(3))
    # contorno dell'isola: i comuni su una griglia di 100 m, chiusi i vuoti sottili, poi il bordo
    G, NOMI = json.load(open("web/data/comuni.geojson"))["features"], json.load(open("web/data/history.json"))["comuni"]
    def griglia(fs):
        m = np.zeros((H, W), bool)
        for f in fs:
            for q in polys(f["geometry"]): riempi(m, q)
        return m
    m = griglia(G)
    res["terra"], res["alto"] = bordo(m, lambda g: min(c[1] for c in g) > VY0), round((VY1 - VY0) * KY * SC)
    # confronti: provincia di Trapani e comune di Palermo, con la superficie calcolata sulla stessa griglia
    for k, sel in (("trapani", lambda c: c[1] == "TP"), ("palermo", lambda c: c[0] == "Palermo")):
        m = griglia([f for f, c in zip(G, NOMI) if sel(c)]); res[k] = {"ha": round(m.sum() * HA), "d": bordo(m, lambda g: min(c[0] for c in g) > 12.4)}
    res["sicilia"] = round(griglia(G).sum() * HA)
    json.dump(res, open(OUT, "w"), ensure_ascii=False)
    print(json.dumps(res["anni"], indent=0)); print("unione", res["unione"], "due", res["due"], "tre", res["tre"], "strati", {k: len(v) for k, v in res["strati"].items()}, "alto", res["alto"], {k: res[k]["ha"] for k in ("trapani", "palermo")}, res["sicilia"])
