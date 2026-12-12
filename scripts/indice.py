"""Indice delle bozze di catasto pubblicate (web/data/catasti.json) per il menu della pagina."""
import glob, json, os, re
idx = {}
for p in sorted(glob.glob("web/data/catasto_*_*.json")):
    slug, y = re.match(r".*catasto_(.+)_(\d{4})\.json", p).groups()
    if not os.path.exists(p.replace("catasto_", "impatto_")): continue  # bozza incompleta: non in menu
    d = json.load(open(p))
    ha = sum(f["properties"]["ha"] for f in d["features"] if f["properties"].get("affidabilita") == "alta")
    idx.setdefault(slug, {"c": slug, "nome": d["comune"], "anni": {}})["anni"][y] = round(ha)
json.dump(sorted(idx.values(), key=lambda x: x["nome"]), open("web/data/catasti.json", "w"), ensure_ascii=False, separators=(",", ":"))
print({v["nome"]: v["anni"] for v in idx.values()})
