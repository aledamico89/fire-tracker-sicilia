"""Cosa c'è da proteggere in ogni comune: boschi, macchia e pascoli, coltivi (ESA WorldCover 2021, CC BY 4.0),
edifici e edifici a ridosso della vegetazione (OpenStreetMap, ODbL), aree Natura 2000 (EEA).
Griglia unica a 50 m (UTM 33N), letta a pezzi dai server e salvata in data/raw/terreno.npz.
Edificio "a ridosso": nella sua cella o in quelle accanto (entro 50-70 m) c'è vegetazione naturale (alberi, arbusti, prati)
in una macchia continua di almeno 25 ettari, dove un incendio può correre. Alberi = classe WorldCover, comprende anche uliveti e agrumeti.
Uso: python3 scripts/esposizione.py → web/data/esposizione.json (una riga per comune, nell'ordine di comuni.geojson)"""
import json, os, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, osmium, rasterio
from rasterio.enums import Resampling
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from rasterio.warp import transform, transform_geom
from scipy.ndimage import binary_dilation, label

RES, CRS, RAW = 50, "EPSG:32633", "data/raw"
WC = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N{:02d}E{:03d}_Map.tif"
PBF = f"{RAW}/osm/isole-latest.osm.pbf"   # https://download.geofabrik.de/europe/italy/isole.html
N2K = "https://bio.discomap.eea.europa.eu/arcgis/rest/services/ProtectedSites/Natura2000Sites/MapServer/{}/query?"
F = json.load(open("web/data/comuni.geojson"))["features"]; n = len(F)

def griglia():
    """Copertura del suolo e comune per ogni cella; si scarica una volta sola."""
    p = f"{RAW}/terreno.npz"
    if os.path.exists(p): z = np.load(p); return z["suolo"], z["comune"], z["orig"]
    G = [transform_geom("EPSG:4326", CRS, f["geometry"]) for f in F]
    P = np.array([q[:2] for g in G for poly in g["coordinates"] for q in poly[0]]); x0, y0 = np.floor(P.min(0) / 1000) * 1000 - 1000; x1, y1 = np.ceil(P.max(0) / 1000) * 1000 + 1000
    w, h = int((x1 - x0) / RES), int((y1 - y0) / RES); T = from_origin(x0, y1, RES, RES)
    com = rasterize([(g, i + 1) for i, g in enumerate(G)], (h, w), transform=T, dtype="int16")
    def leggi(t):
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MAX_RETRY=5, GDAL_HTTP_RETRY_DELAY=3), rasterio.open(WC.format(*t), overview_level=1) as s, \
             WarpedVRT(s, crs=CRS, transform=T, width=w, height=h, resampling=Resampling.mode, nodata=0) as v: return v.read(1)
    with ThreadPoolExecutor(4) as ex: R = list(ex.map(leggi, [(36, 12), (36, 15), (39, 12), (39, 15)]))
    suolo = np.zeros((h, w), np.uint8)
    for r in R: suolo = np.where(r > 0, r, suolo)
    np.savez_compressed(p, suolo=suolo, comune=com, orig=[x0, y1, RES]); return suolo, com, np.array([x0, y1, RES])

class Edifici(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.x, s.y = [], []
    def way(s, w):
        if "building" not in w.tags or w.tags["building"] == "no": return
        try: c = [(nd.lon, nd.lat) for nd in w.nodes]
        except osmium.InvalidLocationError: return
        s.x.append(sum(a for a, _ in c) / len(c)); s.y.append(sum(b for _, b in c) / len(c))

def natura(T, shape):
    p = f"{RAW}/natura2000_sicilia.json"
    if not os.path.exists(p):
        nat = []
        for lay in (0, 1, 2):
            q = urllib.parse.urlencode({"geometry": "11.9,36.4,15.7,38.9", "geometryType": "esriGeometryEnvelope", "inSR": 4326, "outSR": 4326, "where": "1=1",
                                        "spatialRel": "esriSpatialRelIntersects", "outFields": "SITECODE", "maxAllowableOffset": .0003, "f": "geojson"})
            nat += json.load(urllib.request.urlopen(N2K.format(lay) + q, timeout=300))["features"]
        json.dump(nat, open(p, "w"))
    nat = [f["geometry"] for f in json.load(open(p)) if f.get("geometry")]
    return rasterize([(transform_geom("EPSG:4326", CRS, g), 1) for g in nat], shape, transform=T, dtype="uint8").astype(bool), len(nat)

if __name__ == "__main__":
    suolo, com, (x0, y1, _) = griglia(); T = from_origin(x0, y1, RES, RES); h, w = suolo.shape; ha = RES * RES / 1e4
    conta = lambda m: np.bincount(com[m], minlength=n + 1)[1:]
    bosco, macchia, coltivi = conta(suolo == 10) * ha, conta((suolo == 20) | (suolo == 30)) * ha, conta(suolo == 40) * ha
    nat, k = natura(T, (h, w)); print("siti Natura 2000", k, flush=True)
    E = Edifici(); E.apply_file(PBF, locations=True); X, Y = transform("EPSG:4326", CRS, E.x, E.y)
    c, r = ((np.array(X) - x0) // RES).astype(int), ((y1 - np.array(Y)) // RES).astype(int); ok = (r >= 0) & (r < h) & (c >= 0) & (c < w); r, c = r[ok], c[ok]
    lab, _ = label((suolo == 10) | (suolo == 20) | (suolo == 30)); big = np.bincount(lab.ravel()) >= 25 / ha; big[0] = False
    veg = binary_dilation(big[lab], np.ones((3, 3), bool))
    cb = com[r, c]; edif = np.bincount(cb, minlength=n + 1)[1:]; rid = np.bincount(cb[veg[r, c]], minlength=n + 1)[1:]
    out = [[round(bosco[i]), round(macchia[i]), round(coltivi[i]), int(edif[i]), int(rid[i]), round(conta(nat)[i] * ha)] for i in range(n)]
    json.dump({"colonne": ["alberi_ha", "macchia_pascoli_ha", "coltivi_ha", "edifici", "edifici_a_ridosso", "natura2000_ha"],
               "fonti": "ESA WorldCover 2021 (CC BY 4.0), OpenStreetMap (ODbL), Natura 2000 (EEA)", "comuni": out},
              open("web/data/esposizione.json", "w"), separators=(",", ":"))
    A = np.array(out); print("edifici", len(r), "| a ridosso", int(A[:, 4].sum()), f"({A[:, 4].sum() / A[:, 3].sum():.0%})", "| bosco ha", int(A[:, 0].sum()),
          "| Natura 2000 ha", int(A[:, 5].sum()), "| comuni senza edifici", int((A[:, 3] == 0).sum()))
