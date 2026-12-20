"""Incendi censiti dal Corpo Forestale della Regione Siciliana (SIF), per comune e giorno. Solo attributi, senza perimetri.
Scrive data/raw/ufficiali.csv (giorno, comune, ettari) e web/data/ufficiali.json (totali per la pagina Storico).
L'anno nuovo esce entro il 1° aprile: rilanciare questo script."""
import csv, json, re, unicodedata, urllib.parse, urllib.request
from collections import defaultdict
from datetime import datetime, timezone

URL = "https://sifweb.regione.sicilia.it/arcgis/rest/services/incendi_unico/MapServer/0/query"
P, COM = "DATI_WEB.DBO.DFCNSIINCD_DENORM.", "DATI_WEB.DBO.AAAMAMCOMU.DESCRIPTION"
# nomi scritti in modo diverso da ISTAT
ALIAS = {"MILITELLOVALDICATANIA": "MILITELLOINVALDICATANIA", "CALATAFIMI": "CALATAFIMISEGESTA", "BORGHETTO": "BORGETTO", "ALISUPERIORE": "ALI",
         "PORTOPALO": "PORTOPALODICAPOPASSERO", "LAMPEDUSA": "LAMPEDUSAELINOSA", "MAZZARASANTANDREA": "MAZZARRASANTANDREA"}

def ask(**q):
    r = json.load(urllib.request.urlopen(URL, data=urllib.parse.urlencode({**q, "f": "json"}).encode(), timeout=120))
    if "error" in r: raise RuntimeError(r["error"])
    return r

def key(s): return re.sub("[^A-Z]", "", unicodedata.normalize("NFD", s.upper()).encode("ascii", "ignore").decode())

if __name__ == "__main__":
    C = json.load(open("web/data/history.json"))["comuni"]; idx = {key(c[0]): i for i, c in enumerate(C)}
    idx["TRIPI"] = next(i for k, i in idx.items() if k.startswith("TRIPI"))
    ids = sorted(ask(where="1=1", returnIdsOnly="true")["objectIds"]); rows, seen, lost = [], 0, defaultdict(int)
    for i in range(0, len(ids), 500):
        for f in ask(objectIds=",".join(map(str, ids[i:i + 500])), outFields="*", returnGeometry="false")["features"]:
            a = f["attributes"]; seen += 1; k = key(a[COM] or ""); c = idx.get(ALIAS.get(k, k)); t = a[P + "DTAINIZIOFUOCO"]
            if c is None or t is None: lost[a[COM] or "senza comune" if c is None else "senza data"] += 1; continue
            rows.append((datetime.fromtimestamp(t / 1000 + 7200, timezone.utc).date(), c, a[P + "TOTSUP"] or 0))
    assert seen == len(ids), f"scaricati {seen} record su {len(ids)}"
    rows.sort(); Y0, Y1, n = 2010, rows[-1][0].year, len(C); rows = [r for r in rows if r[0].year >= Y0]
    csv.writer(open("data/raw/ufficiali.csv", "w")).writerows((d.isoformat(), c, round(h, 2)) for d, c, h in rows)
    ha, N, A = [0] * n, [[0] * (Y1 - Y0 + 1) for _ in C], [[0] * (Y1 - Y0 + 1) for _ in C]; mon, wd = [0] * 12, [0] * 7
    for d, c, h in rows:
        ha[c] += h; N[c][d.year - Y0] += 1; A[c][d.year - Y0] += h; mon[d.month - 1] += 1; wd[d.weekday()] += 1
    json.dump({"years": list(range(Y0, Y1 + 1)), "n": N, "ha": [[round(h) for h in a] for a in A], "month": mon, "wday": wd}, open("web/data/ufficiali.json", "w"), separators=(",", ":"))
    print("incendi:", len(rows), "| ettari:", round(sum(ha)), "| anni:", Y0, "-", Y1, "| esclusi:", dict(lost))
