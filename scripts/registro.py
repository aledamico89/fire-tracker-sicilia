"""Registro delle previsioni: ogni mattina aggiunge a web/data/registro.json la previsione del giorno, cifrata (AES-256-GCM).
A fine stagione, pubblicando la chiave, chiunque può confrontare ciò che era stato previsto con ciò che è successo.
Va eseguito dopo forecast.py. Chiave: variabile FT_REGISTRO (su GitHub Actions) oppure .secrets/registro.key. Si crea con: python3 scripts/registro.py chiave
Contenuto di ogni giorno, per i 391 comuni: probabilità x 10.000 e FWI x 10, oggi e a 1, 3, 6 giorni (numeri interi a 16 bit)."""
import array, base64, json, os, secrets, sys, time, urllib.error, urllib.request, zlib

SITE, OUT, DAY, KEY = "https://aledamico89.github.io/fire-tracker-sicilia/data/registro.json", "web/data/registro.json", "data/raw/p_oggi.json", ".secrets/registro.key"
LEADS = [0, 1, 3, 6]

def previous():
    """Copia pubblicata del registro. Se il sito non risponde si ferma: meglio non pubblicare che perdere i giorni già registrati."""
    for k in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(SITE, headers={"User-Agent": "fire-tracker-sicilia/0.1"}), timeout=60))
        except urllib.error.HTTPError as e:
            if e.code == 404: return {"giorni": {}}   # primo giorno
        except (OSError, ValueError): pass
        time.sleep(10 * (k + 1))
    sys.exit("registro pubblicato non raggiungibile: non sovrascrivo nulla")

def pack(d):
    a = array.array("H", [min(65535, round(r[k] * m)) for t, m in ((d["p"], 10_000), (d["fwi"], 10)) for k in LEADS for r in t])
    if sys.byteorder == "big": a.byteswap()
    return zlib.compress(a.tobytes(), 9)

def unpack(raw):
    a = array.array("H"); a.frombytes(zlib.decompress(raw)); n = len(a) // 8
    if sys.byteorder == "big": a.byteswap()
    v = [list(a[i * n:(i + 1) * n]) for i in range(8)]
    return {"p": [[x / 10_000 for x in r] for r in v[:4]], "fwi": [[x / 10 for x in r] for r in v[4:]]}

def cipher():
    k = os.environ.get("FT_REGISTRO") or (open(KEY).read().strip() if os.path.exists(KEY) else "")
    if not k: return None
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    return AESGCM(base64.b64decode(k))

def seal(c, day, raw):
    iv = secrets.token_bytes(12); return base64.b64encode(iv + c.encrypt(iv, raw, day.encode())).decode()

def unseal(c, day, s):
    b = base64.b64decode(s); return unpack(c.decrypt(b[:12], b[12:], day.encode()))

if __name__ == "__main__":
    if sys.argv[1:] == ["chiave"]:
        if os.path.exists(KEY): sys.exit("la chiave esiste già")
        os.makedirs(".secrets", exist_ok=True)
        with open(os.open(KEY, os.O_WRONLY | os.O_CREAT, 0o600), "w") as f: f.write(base64.b64encode(secrets.token_bytes(32)).decode())
        sys.exit("chiave creata in " + KEY)
    R, c = previous(), cipher()
    if c and os.path.exists(DAY):
        d = json.load(open(DAY)); day = d["days"][0]
        if day not in R["giorni"]: R["giorni"][day] = seal(c, day, pack(d))   # la prima previsione del giorno non si riscrive
    json.dump({"scadenze": LEADS, "giorni": R["giorni"]}, open(OUT, "w"), separators=(",", ":"))
    print("registro:", len(R["giorni"]), "giorni", "" if c else "| chiave assente: oggi non registrato")
