"""Demo pubblica della pagina Rischio: cosa avrebbe indicato il modello il 22-28 luglio 2023, accanto agli inneschi reali.
Usa le previsioni della verifica (model.py): per il 2023 vengono da un modello addestrato solo sul 2012-2022.
Meteo ERA5 (osservato a posteriori, non una previsione). Scrive web/data/demo_rischio.json."""
import csv, json
from collections import Counter
import numpy as np
from features import DAILY
from inneschi import union

V = np.load("data/raw/verifica.npz"); dates = V["days"].tolist(); DAYS = [f"2023-07-{g}" for g in range(22, 29)]
k0 = dates.index(DAYS[0]); P, Y, B = (V[k][k0:k0 + 7] for k in ("p", "y", "x")); n = P.shape[1]; f = DAILY.index
seen = union(*[[(d, int(c)) for d, c in csv.reader(open(f"data/raw/{q}.csv")) if d in DAYS] for q in ("ignitions", "inneschi_viirs")])
ign = [[seen.get((d, c), 0) for c in range(n)] for d in DAYS]
assert ((np.array(ign) > 0) == (Y > 0)).all(), "righe non allineate"
col = lambda name, nd=0: [[round(float(B[k, c, f(name)]), nd) if nd else round(float(B[k, c, f(name)])) for k in range(7)] for c in range(n)]
json.dump({"days": DAYS, "fwi": col("fwi", 1), "p": [[round(float(P[k, c]), 5) for k in range(7)] for c in range(n)],
           "tmax": col("tmax"), "rhmin": col("rhmin"), "wmax": col("wmax"), "ign": ign}, open("web/data/demo_rischio.json", "w"), separators=(",", ":"))
for k, d in enumerate(DAYS):
    hit = [c for c in range(n) if ign[k][c]]; top = set(np.argsort(-P[k])[:39].tolist()); fo = set(np.argsort(-B[k, :, f("fwi")])[:39].tolist())
    print(d, "comuni con innesco:", len(hit), "| nei 39 indicati dal modello:", sum(c in top for c in hit), "| dal solo meteo:", sum(c in fo for c in hit))
