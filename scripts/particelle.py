"""Particelle catastali toccate da ogni area bruciata, dall'archivio completo dell'Agenzia delle Entrate
(data/raw/catasto/SICILIA.zip, https://wfs-download.cartografia.agenziaentrate.eu/wfsdownload/SICILIA.zip, CC BY 4.0).
Una particella conta se è bruciata per almeno 400 m² (un pixel Sentinel-2) o per almeno il 10%.
Scrive le particelle IN CHIARO nel file pubblico: subito dopo va lanciato riservato.py.
Uso: python3 scripts/particelle.py monreale 2026 [--prova]"""
import io, json, re, sys, zipfile
import numpy as np, shapely
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform

ZIP, MIN_M2, MIN_Q = "data/raw/catasto/SICILIA.zip", 400, .1
FW = Transformer.from_crs(4326, 32633, always_xy=True).transform

def load(nome):
    """(riferimento, geometria UTM 33N) di tutte le particelle del comune."""
    tag = "_" + nome.upper().replace(" ", "_") + ".ZIP"
    Z = zipfile.ZipFile(ZIP)
    for prov in Z.namelist():
        P = zipfile.ZipFile(io.BytesIO(Z.read(prov)))
        n = [x for x in P.namelist() if x.upper().endswith(tag) and re.match(r"\w{4}" + re.escape(tag), x.upper())]
        if not n: continue
        C = zipfile.ZipFile(io.BytesIO(P.read(n[0])))
        t = C.read(next(x for x in C.namelist() if x.endswith("_ple.gml"))).decode("utf8")
        refs, geo = [], []
        for m in re.finditer(r'<CP:CadastralParcel gml:id="CadastralParcel\.IT\.AGE\.PLA\.([^"]+)">(.*?)</CP:CadastralParcel>', t, re.S):
            pol = []
            for g in re.findall(r"<gml:Polygon.*?</gml:Polygon>", m[2], re.S):
                R = []
                for r in re.findall(r"<gml:posList[^>]*>([^<]+)<", g):
                    a = np.array(r.split(), float).reshape(-1, 2)
                    if len(a) >= 4: R.append(np.column_stack(FW(a[:, 1], a[:, 0])))
                if R: pol.append(shapely.Polygon(R[0], R[1:]))
            if pol: refs.append(m[1]); geo.append(shapely.make_valid(shapely.union_all(shapely.make_valid(pol))))
        print(n[0], "particelle nel comune:", len(refs), "su", re.search(r'numberMatched="(\d+)"', t)[1])
        return refs, np.array(geo)
    raise SystemExit(f"{nome} non trovato in {ZIP}")

def match(d):
    refs, geo = load(d["comune"]); tree = shapely.STRtree(geo); area = shapely.area(geo); out = {}
    for f in d["features"]:
        g = shapely.make_valid(transform(FW, shape(f["geometry"]))); shapely.prepare(g)
        i = tree.query(g, predicate="intersects")
        a = shapely.area(shapely.intersection(geo[i], g))
        ok = i[(a >= MIN_M2) | (a >= MIN_Q * area[i])]
        # F377_010900.136 → comune F377, foglio 109, particella 136 (strade e acque non hanno numero)
        r = sorted({refs[k] for k in ok if re.match(r"\w{4}_\d{4}\w{2}\.\w*\d", refs[k])})
        out[str(f["properties"]["id"])] = [[x.split("_")[0], int(x.split("_")[1][:4]), x.split(".", 1)[1]] for x in r]
    return out

if __name__ == "__main__":
    p = f"web/data/catasto_{sys.argv[1]}_{sys.argv[2]}.json"; d = json.load(open(p)); par = match(d)
    U = {tuple(x) for v in par.values() for x in v}
    print("particelle:", len(U), "| fogli:", len({x[:2] for x in U}), "| aree senza particelle:", sum(not v for v in par.values()))
    if "--prova" not in sys.argv:
        for f in d["features"]: f["properties"]["particelle"] = par[str(f["properties"]["id"])]
        json.dump(d, open(p, "w"), ensure_ascii=False, separators=(",", ":"))
