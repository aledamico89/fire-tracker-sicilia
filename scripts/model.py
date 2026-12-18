"""Modello di probabilità di innesco per comune e giorno (Gradient Boosting).
Bersaglio: almeno un innesco visto da MODIS o VIIRS nel comune quel giorno (dal 2012, primo anno di VIIRS).
Verifica onesta: ogni anno dal 2018 è previsto da un modello che ha visto solo gli anni precedenti.
Poi riaddestra su tutto e salva models/fire_model.joblib, models/storico.json, web/data/model.json (attendibilità misurata) e
data/raw/verifica.npz (previsioni della verifica, usate da demo_rischio.py).
Per imparare dai mesi nuovi: fetch_era5.py (meteo), history.py e inneschi.py (satelliti), poi questo script."""
import csv, json, os
from datetime import date, timedelta
from multiprocessing import Pool
import numpy as np, joblib
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import roc_auc_score, average_precision_score
from features import FEATURES, WARM, daily, calendar, statics, weather_extra, season, neighbours, recent
from fetch_era5 import grid_points

FIRST, TEST0 = 2012, 2018
BANDS = [0, .005, .01, .02, .04, .07, .1, .15, .2, .3, .4, .5, 1.01]   # fasce di probabilità su cui si misura l'attendibilità
PARAMS = dict(learning_rate=.05, max_iter=400, max_leaf_nodes=31, min_samples_leaf=200, l2_regularization=1.0, early_stopping=True, random_state=0)
VARS = ["time", "temperature_2m_max", "relative_humidity_2m_min", "wind_speed_10m_max", "precipitation_sum"]

def _point(s):
    """Meteo di un punto: ogni giorno è calcolato sugli ultimi WARM giorni, come nella previsione quotidiana."""
    out = []
    for t in range(WARM, len(s[0])):
        w = daily(*[v[t - WARM:t + 1] for v in s]); out.append(w[-1] + weather_extra(w, WARM))
    return out

def build():
    """X (giorni x comuni x variabili), X6 (stessa cosa con inneschi noti solo fino a 7 giorni prima), y, giorni."""
    raw = None
    for Y in range(FIRST - 1, 2100):
        if not os.path.exists(f"data/raw/era5_{Y}.json"): break
        D = json.load(open(f"data/raw/era5_{Y}.json"))
        raw = [[list(g[v]) for v in VARS] for g in D] if raw is None else [[a + g[v] for a, v in zip(s, VARS)] for s, g in zip(raw, D)]
    cut = raw[0][0].index(f"{FIRST}-01-01") - WARM
    raw = [[v[cut:] for v in s] for s in raw]; days = raw[0][0][WARM:]
    assert all((date.fromisoformat(b) - date.fromisoformat(a)).days == 1 for a, b in zip(days, days[1:])), "giorni mancanti"
    with Pool() as p: W = np.array(p.map(_point, raw), np.float32)   # punti x giorni x variabili
    st = np.array(statics(), np.float32); _, gp = grid_points(); n, T = len(st), len(days)
    d0 = date(2001, 1, 1); off = (date.fromisoformat(days[0]) - d0).days; N = off + T
    def counts(path):
        a = np.zeros((N, n), np.float32)
        for d, c in csv.reader(open(path)):
            i = (date.fromisoformat(d) - d0).days
            if i < N: a[i, int(c)] += 1
        return a
    M = counts("data/raw/ignitions.csv"); U = np.maximum(M, counts("data/raw/inneschi_viirs.csv")); nb = neighbours(st)
    cal = np.array([calendar(d) for d in days], np.float32); yrs = np.array([int(d[:4]) for d in days])
    doy = np.array([(d0 + timedelta(i)).timetuple().tm_yday for i in range(N)])
    X, X6 = [], []
    for Y in sorted(set(yrs)):
        ix = np.where(yrs == Y)[0]; end = (date(Y, 1, 1) - d0).days
        past = np.zeros((367, n), np.float32); np.add.at(past, doy[:end], M[:end]); rate, sea = season(past, Y - 2001)
        for i in ix:
            base = [W[gp, i, :11], st, rate[:, None], np.tile(cal[i], (n, 1)), W[gp, i, 11:], sea[doy[off + i]][:, None]]
            for out, lead in ((X, 0), (X6, 6)):
                out.append(np.hstack(base + [recent(U[:off + i - lead], nb)]).astype(np.float32))
    all_ = np.zeros((367, n), int); last = int(days[-1][:4]); full = (date(last, 1, 1) - d0).days; np.add.at(all_, doy[:full], M[:full].astype(int))
    json.dump({"anni": last - 2001, "doy": [[int(d) for d in range(367) for _ in range(all_[d, c])] for c in range(n)]}, open("models/storico.json", "w"), separators=(",", ":"))
    return np.stack(X), np.stack(X6), (U[off:] > 0).astype(np.int8), days

def lift(y, s, top=.1):
    k = int(len(s) * top); return y[np.argsort(-s)[:k]].sum() / y.sum()

def daily_lift(Y, S, k=39):
    """Quota di inneschi caduti nei k comuni (10%) indicati come più a rischio giorno per giorno."""
    o = np.argsort(-S, 1)[:, :k]; return np.take_along_axis(Y, o, 1).sum() / Y.sum()

def reliability(y, p):
    """Per fascia di probabilità indicata: quante volte l'innesco c'è stato davvero."""
    b = np.digitize(p, BANDS) - 1
    return [{"da": BANDS[k], "a": min(1, BANDS[k + 1]), "casi": int((b == k).sum()), "inneschi": int(y[b == k].sum()), "atteso": round(float(p[b == k].mean()), 4)} for k in range(len(BANDS) - 1) if (b == k).any()]

if __name__ == "__main__":
    X, X6, Yd, days = build(); T, n, F = X.shape; f = FEATURES.index; assert F == len(FEATURES)
    yr = np.array([int(d[:4]) for d in days]); fit = lambda s, **k: HistGradientBoostingClassifier(**{**PARAMS, **k}).fit(X[s].reshape(-1, F), Yd[s].ravel())
    print("giorni:", T, days[0], days[-1], "| casi:", T * n, "| con innesco:", int(Yd.sum()), "| tasso:", round(Yd.mean(), 5), flush=True)
    P, P6, iters = np.zeros((T, n)), np.zeros((T, n)), []
    for Y in range(TEST0, yr[-1] + 1):
        te = yr == Y; m = fit(yr < Y); iters.append(m.n_iter_)
        P[te] = m.predict_proba(X[te].reshape(-1, F))[:, 1].reshape(-1, n); P6[te] = m.predict_proba(X6[te].reshape(-1, F))[:, 1].reshape(-1, n)
        print(Y, "AUROC", round(roc_auc_score(Yd[te].ravel(), P[te].ravel()), 3), "top10", round(lift(Yd[te].ravel(), P[te].ravel()), 3), flush=True)
    t = yr >= TEST0; Yt = Yd[t]; y = Yt.ravel(); fw, hi = X[t, :, f("fwi")], X[t, :, f("hist_rate")]
    pri = np.digitize(fw, [5.2, 11.2, 21.3, 38, 50]) + np.digitize(hi, np.quantile(hi, [.6, .9])) + fw / 1000
    metrics = {}
    for k, s in {"Modello ML": P[t], "Modello ML, a 6 giorni": P6[t], "Priorità (meteo + storico)": pri, "Solo meteo (FWI)": fw, "Solo storico del comune": hi}.items():
        r = s.ravel(); metrics[k] = {"auroc": round(float(roc_auc_score(y, r)), 3), "auprc": round(float(average_precision_score(y, r)), 3), "top10": round(float(lift(y, r)), 3), "giorno10": round(float(daily_lift(Yt, s)), 3)}
        print(f"{k:28s}", metrics[k], flush=True)
    base = float(Yd.mean()); att = reliability(y, P[t].ravel())
    print("attendibilità per fascia:", [(a["casi"], round(a["inneschi"] / max(1, a["casi"]), 4), a["atteso"]) for a in att], flush=True)
    s = yr == yr[-2]; Xs, ys = X[s].reshape(-1, F), Yd[s].ravel()
    pi = permutation_importance(fit(yr < yr[-2]), Xs, ys, scoring="average_precision", n_repeats=3, random_state=0)
    imp = sorted(zip(FEATURES, pi.importances_mean), key=lambda v: -v[1]); print("importanza:", [(k, round(float(v), 4)) for k, v in imp[:9]])
    joblib.dump(fit(yr > 0, early_stopping=False, max_iter=int(np.median(iters))), "models/fire_model.joblib", compress=3)
    np.savez_compressed("data/raw/verifica.npz", p=P[t].astype(np.float32), y=Yt, x=X[t][:, :, :11], days=np.array(days)[t])
    json.dump({"features": FEATURES, "base_rate": base, "fino": days[-1], "train": f"{FIRST}–{yr[-1]}", "test": f"{TEST0}–{yr[-1]}", "casi": T * n, "inneschi": int(Yd.sum()), "n_test_ign": int(Yt.sum()),
               "metrics": metrics, "attendibilita": att, "importance": [[k, round(float(v), 5)] for k, v in imp]}, open("web/data/model.json", "w"), indent=1, ensure_ascii=False)
    print("salvato, iterazioni:", iters)
