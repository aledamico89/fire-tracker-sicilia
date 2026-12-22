"""Prepara web/data/report_comuni.json: per ogni comune ettari bruciati per anno e per mese, contorno e aree bruciate da disegnare.
Un file solo per tutta la Sicilia: il browser lo scarica intero, così la scelta del comune non lascia mai il dispositivo.
Uso: python3 scripts/report_comuni.py (dopo scripts/report_dati.py, stessi ingressi)"""
import json, collections
import numpy as np
from report_dati import SRC, X0, Y0, KX, KY, R, W, H, HA, polys, riempi

U = 20  # metri per unità di disegno

def linea(ring, tol):
    """anello semplificato (Douglas-Peucker, senza ricorsione) come differenze intere: primo punto assoluto, poi scarti"""
    p = np.array([((c[0] - X0) * KX / U, (c[1] - Y0) * KY / U) for c in ring]); n = len(p); tieni = np.zeros(n, bool)
    h = int(np.argmax(((p - p[0]) ** 2).sum(1))); tieni[[0, h, n - 1]] = True; pila = [(0, h), (h, n - 1)]
    while pila:
        a, b = pila.pop()
        if b - a < 2: continue
        d, q = p[b] - p[a], p[a + 1:b] - p[a]; L = np.hypot(*d)
        e = np.abs(d[0] * q[:, 1] - d[1] * q[:, 0]) / L if L > 1e-6 else np.hypot(q[:, 0], q[:, 1])
        k = int(e.argmax())
        if e[k] > tol / U: tieni[a + 1 + k] = True; pila += [(a, a + 1 + k), (a + 1 + k, b)]
    q = p[tieni][:-1].round().astype(int)
    q = q[np.r_[True, (np.diff(q, axis=0) != 0).any(1)]]
    return [] if len(q) < 3 else [int(v) for v in np.vstack([q[:1], np.diff(q, axis=0)]).ravel()]

if __name__ == "__main__":
    G, NOMI = json.load(open("web/data/comuni.geojson"))["features"], json.load(open("web/data/history.json"))["comuni"]
    chi = np.full((H, W), -1, np.int16); C = []
    for i, (f, c) in enumerate(zip(G, NOMI)):
        m = np.zeros((H, W), bool)
        for q in polys(f["geometry"]): riempi(m, q)
        chi[m] = i
        C.append({"n": c[0], "p": c[1], "f": c[3], "o": [r for q in polys(f["geometry"]) for r in q[:1] for r in [linea(r, 45)] if r], "a": collections.defaultdict(set)})
    n = len(C); conta = lambda x: np.bincount(x[x >= 0], minlength=n) * HA
    terr = conta(chi.ravel()); tot = np.zeros((H, W), bool); anni, mesi, P = [], np.zeros((n, 12)), []
    for j, (y, v) in enumerate(sorted(json.load(open(SRC)).items())):
        anno, mese = np.zeros((H, W), bool), {}
        for f in v:
            mm = int(f["properties"]["FIREDATE"][5:7]) - 1; u = mese.setdefault(mm, np.zeros((H, W), bool))
            for q in polys(f["geometry"]):
                xs, ys = [c[0] for c in q[0]], [c[1] for c in q[0]]
                a, b = max(0, int((min(xs) - X0) * KX / R) - 1), max(0, int((min(ys) - Y0) * KY / R) - 1)
                z = np.zeros((H, W), bool); riempi(z, q); u |= z
                sotto = z[b:int((max(ys) - Y0) * KY / R) + 2, a:int((max(xs) - X0) * KX / R) + 2]; ids = chi[b:b + sotto.shape[0], a:a + sotto.shape[1]][sotto]
                rs = [r for r in (linea(r, 40) for r in q) if r]
                if rs:
                    P.append([j] + rs)
                    for i in set(ids[ids >= 0].tolist()): C[i]["a"][0].add(len(P) - 1)
        for mm, u in mese.items(): mesi[:, mm] += conta(chi[u]); anno |= u
        anni.append(conta(chi[anno])); tot |= anno
    uni = conta(chi[tot])
    out = []
    for i, c in enumerate(C):
        out.append([c["n"], c["p"], round(terr[i]), round(uni[i], 1), [round(a[i], 1) for a in anni], [round(x, 1) for x in mesi[i]], c["f"], c["o"], sorted(c["a"][0])])
    s = {"u": U, "sicilia": {"ha": round(terr.sum()), "un": round(uni.sum()), "mesi": [round(x) for x in mesi.sum(0)]}, "comuni": out, "aree": P}
    json.dump(s, open("web/data/report_comuni.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(s["sicilia"], "poligoni", len(P), "senza fuoco", sum(x[3] == 0 for x in out))
    for nome in ("Ciminna", "Palermo", "Bivona", "Lampedusa e Linosa"): print([x[:7] for x in out if x[0] == nome])
    print("quota max", sorted(((round(x[3] / x[2] * 100), x[0]) for x in out), reverse=True)[:4], "omonimi", [k for k, v in collections.Counter(x[0] for x in out).items() if v > 1])
