"""Previsione completa riservata agli enti: un solo file cifrato (AES-256-GCM), apribile da ogni chiave attiva.
La chiave del file cambia a ogni aggiornamento; per ogni ente se ne salva una copia cifrata con la sua chiave (PBKDF2-SHA256).
Chiavi: variabile FT_ENTI (JSON, su GitHub Actions) oppure .secrets/enti.json (escluso da git): {"nome ente": "chiave"}.
Nuovo ente: python3 scripts/enti.py aggiungi "Comune di X". Revoca: python3 scripts/enti.py togli "Comune di X" (vale dal prossimo aggiornamento)."""
import base64, json, os, random, secrets, sys

KEYS, OUT, ITER = ".secrets/enti.json", "web/data/previsione_enti.json", 600_000

def load():
    if os.environ.get("FT_ENTI"): return json.loads(os.environ["FT_ENTI"])
    return json.load(open(KEYS)) if os.path.exists(KEYS) else {}

def encrypt(data):
    """Scrive OUT, oppure lo elimina se non c'è nessuna chiave attiva."""
    ks = list(load().values())
    if os.path.exists(OUT): os.remove(OUT)
    if not ks: print("nessun ente: previsione riservata non creata"); return
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
    from cryptography.hazmat.primitives import hashes
    enc = lambda x: base64.b64encode(x).decode()
    def seal(key, raw):
        iv = secrets.token_bytes(12); return {"iv": enc(iv), "ct": enc(AESGCM(key).encrypt(iv, raw, None))}
    master, salt = secrets.token_bytes(32), secrets.token_bytes(16)
    wraps = [seal(PBKDF2HMAC(hashes.SHA256(), 32, salt, ITER).derive(k.encode()), master) for k in ks]
    random.SystemRandom().shuffle(wraps)   # l'ordine non dice a quale ente appartiene una copia
    json.dump({"iter": ITER, "salt": enc(salt), "keys": wraps, **seal(master, json.dumps(data, separators=(",", ":")).encode())}, open(OUT, "w"))
    print("previsione riservata cifrata per", len(ks), "enti")

if __name__ == "__main__":
    cmd, name = sys.argv[1], sys.argv[2]
    ks = json.load(open(KEYS)) if os.path.exists(KEYS) else {}
    if cmd == "aggiungi":
        if name in ks: sys.exit("esiste già: prima toglilo")
        a = "abcdefghjkmnpqrstuvwxyz23456789"
        ks[name] = "-".join("".join(secrets.choice(a) for _ in range(5)) for _ in range(5))
    elif cmd == "togli": del ks[name]
    else: sys.exit(__doc__)
    os.makedirs(".secrets", exist_ok=True)
    with open(os.open(KEYS, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as fh: json.dump(ks, fh, indent=1, ensure_ascii=False)
    print("enti attivi:", ", ".join(ks) or "nessuno", "| chiavi in", KEYS)
