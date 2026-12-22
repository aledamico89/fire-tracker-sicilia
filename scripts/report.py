"""Compone web/report.html, il report «Un decimo della Sicilia», e i due CSV da scaricare.
Numeri e mappe da data/raw/effis_sicilia/report.json (scripts/report_dati.py). Vittime e fonti sono scritte qui sotto, senza nomi.
Uso: python3 scripts/report.py && python3 scripts/versione.py"""
import csv, json, math, re

D = json.load(open("data/raw/effis_sicilia/report.json"))
A = {int(k): v for k, v in D["anni"].items()}
AGG = "22 dicembre 2026"
SIF = {2010: 20003, 2011: 13385, 2012: 55741, 2013: 5087, 2014: 20554, 2015: 6777, 2016: 27728, 2017: 39481, 2018: 10897, 2019: 13094, 2020: 23823, 2021: 57443, 2022: 24629, 2023: 57533, 2024: 13181, 2025: 31703}
it = lambda n: f"{round(n):,}".replace(",", ".")
k = lambda n: it(round(n, -2))

TIT = "Un decimo della Sicilia"
F = {  # fonti: chiave -> (chi, titolo, data, indirizzo)
 "effis": ("EFFIS, Copernicus", "Aree bruciate da satellite, livello modis.ba.poly", "consultato il 22 dicembre 2026", "https://forest-fire.emergency.copernicus.eu/"),
 "sif": ("Corpo Forestale della Regione Siciliana", "Sistema informativo forestale, incendi 2010–2025", "", "https://sif.regione.sicilia.it/"),
 "istat": ("ISTAT", "Il censimento permanente della popolazione in Sicilia, anno 2024", "aprile 2026", "https://www.istat.it/wp-content/uploads/2026/04/19_Focus_Censimento_Popolazione_-Sicilia_2024.pdf"),
 "g311": ("Regione Siciliana", "Deliberazione della Giunta n. 311", "26 luglio 2023", "https://www2.regione.sicilia.it/deliberegiunta/file/giunta/allegati/N.311_26.07.2023.pdf"),
 "cdm": ("Regione Siciliana", "Stato di emergenza per gli incendi in Sicilia", "27 febbraio 2024", "https://www.regione.sicilia.it/la-regione-informa/cdm-ok-stato-emergenza-incendi-sicilia-schifani-soddisfatti-obiettivo"),
 "live": ("LiveUnict", "Incendi in Sicilia, nuovi fondi dal governo", "29 gennaio 2025", "https://catania.liveuniversity.it/2025/01/29/incendi-sicilia-fondi-governo"),
 "gds50": ("Giornale di Sicilia", "Dichiarato lo stato d'emergenza, 50 milioni di danni", "11 agosto 2026", "https://gds.it/articoli/cronaca/2026/08/11/incendi-in-sicilia-dichiarato-lo-stato-demergenza-50-milioni-di-danni-91549585-52b7-426c-be8e-9d64564a03ae/"),
 "tp630": ("TP24", "Un'estate da 630 milioni di euro di danni", "16 agosto 2026", "https://www.tp24.it/2026/08/16/ambiente/incendi-in-sicilia-un-estate-da-630-milioni-di-euro-danni/238243"),
 "mod": ("Il Moderatore", "Stato di emergenza per incendi e caldo in Sicilia", "11 agosto 2026", "https://www.ilmoderatore.it/stato-emergenza-incendi-caldo-sicilia/"),
 "camp": ("Siciliaweb", "Si sente male nel suo terreno e muore tra le fiamme", "maggio 2021", "https://siciliaweb.it/blog-detail/post/493522/si-sente-male-nel-suo-terreno-e-muore-tra-le-fiamme"),
 "pat1": ("ANSA", "Vuole spegnere fiamme nel Catanese, muore agricoltore", "11 agosto 2021", "https://www.ansa.it/sicilia/notizie/2021/08/11/vuole-spegnere-fiamme-nel-catanese-muore-agricoltore_6a2490f1-db9f-4aa9-a4da-a0f4f456b14f.html"),
 "pat2": ("BlogSicilia", "Vuole spegnere le fiamme, muore a Paternò", "agosto 2021", "https://www.blogsicilia.it/catania/incendi-sicilia-fiamme-muore-agricoltore-paterno/626056/"),
 "pie": ("Giornale di Sicilia", "Pietraperzia, dà fuoco alle sterpaglie e muore", "28 maggio 2022", "https://enna.gds.it/articoli/cronaca/2022/05/28/pietraperzia-da-fuoco-alle-sterpaglie-e-muore-bruciato-un-medico-di-caltanissetta-e81c01f8-264d-47f5-a518-2ecfdbc5a8aa/"),
 "poz1": ("ANSA", "Brucia le sterpaglie, muore ustionato nel Ragusano", "24 giugno 2022", "https://www.ansa.it/sicilia/notizie/2022/06/24/brucia-le-sterpaglie-muore-ustionato-nel-ragusano_32a2f544-1579-4a0b-9cf0-39cbb391219d.html"),
 "poz2": ("Il Sicilia", "Terreno in fiamme a Pozzallo", "giugno 2022", "https://ilsicilia.it/terreno-in-fiamme-a-pozzallo-morto-ustionato-un-uomo/"),
 "cen1": ("ANSA", "Incendia sterpaglie, muore avvolto dalle fiamme", "29 aprile 2023", "https://www.ansa.it/sicilia/notizie/2023/04/29/incendia-sterpaglie-muore-avvolto-dalle-fiamme_62f7084f-2353-42e8-9c8f-9f327aada1d6.html"),
 "cen2": ("LiveSicilia", "Tragedia nell'Ennese", "aprile 2023", "https://livesicilia.it/tragedia-nellennese-ingegnere-muore-avvolto-dalle-fiamme/"),
 "agr1": ("Giornale di Sicilia", "Agrigento, un malore prima di essere travolto dalle fiamme", "26 maggio 2023", "https://agrigento.gds.it/articoli/cronaca/2023/05/26/agrigento-un-malore-prima-di-essere-travolto-dalle-fiamme-nel-suo-terreno-chi-era-la-vittima-118c5c0b-e99d-4910-ab5b-7d9ac6ee4ea6/"),
 "agr2": ("Prima Pagina Trapani", "Agrigento, travolto dalle fiamme nel suo terreno", "maggio 2023", "https://www.primapaginatrapani.it/agrigento-uomo-muore-carbonizzato-travolto-dalle-fiamme-nel-suo-terreno"),
 "dire": ("Dire", "Emergenza incendi in Sicilia, 3 morti nel Palermitano", "25 luglio 2023", "https://www.dire.it/25-07-2023/940091-incendi-palermo-brucia-scirocco/"),
 "mon1": ("Giornale di Sicilia", "Morto il forestale di Monreale, è la quarta vittima", "14 agosto 2023", "https://palermo.gds.it/articoli/cronaca/2023/08/14/morto-il-forestale-caduto-a-monreale-mentre-spegneva-un-rogo-e-la-quarta-vittima-degli-incendi-6b7dacfb-13b6-4dfe-93c4-9a68cde4335e/"),
 "mon2": ("LiveSicilia", "Morto in ospedale l'operaio ferito a Monreale", "14 agosto 2023", "https://livesicilia.it/incendi-palermo-morto-ospedale-operaio-ustionato-monreale/"),
 "can1": ("BlogSicilia", "Canicattì, brucia le sterpaglie e muore", "giugno 2024", "https://www.blogsicilia.it/agrigento/tragedia-canicatti-brucia-sterpaglie-muore-carbonizzato/1022417/"),
 "can2": ("Diretta Sicilia", "Dà alle fiamme sterpaglie e muore", "7 giugno 2024", "https://www.direttasicilia.it/2024/06/07/da-alle-fiamme-sterpaglie-e-muore-carbonizzato/"),
 "sal1": ("Castelvetrano News", "Tragedia a Salemi", "maggio 2025", "https://castelvetranonews.it/notizie/cronaca/salemi/tragedia-a-salemi-uomo-morto-carbonizzato-in-campagna/"),
 "sal2": ("Prima Pagina Castelvetrano", "Tragico incidente nelle campagne di Salemi", "maggio 2025", "https://www.primapaginacastelvetrano.it/tragico-incidente-nelle-campagne-di-salemi-uomo-muore-carbonizzato"),
 "scg1": ("BlogSicilia", "Trovato morto dai vigili del fuoco durante un incendio", "agosto 2025", "https://www.blogsicilia.it/palermo/uomo-trovato-morto-santa-cristina-gela-vigili-fuoco-belmonte-mezzagno-incendio/1170673/"),
 "scg2": ("Diretta Sicilia", "La tragica fine di un 55enne", "21 agosto 2025", "https://www.direttasicilia.it/2025/08/21/corpo-semi-carbonizzato-nelle-campagne-la-tragica-fine-di-un-55enne-di-belmonte-mezzagno/"),
 "gio1": ("MessinaToday", "Incendio a Gioiosa Marea", "giugno 2026", "https://www.messinatoday.it/cronaca/incendio-gioiosa-marea-morto-anziano.html"),
 "gio2": ("Quotidiano di Sicilia", "Tragico incendio a Gioiosa Marea", "giugno 2026", "https://qds.it/incendio-messina-gioiosa-marea-morto-anziano-carbonizzato-cronaca-vigilidelfuoco/"),
 "par1": ("BlogSicilia", "Morto mentre cerca di spegnere un incendio", "8 giugno 2026", "https://www.blogsicilia.it/palermo/morto-mentre-cerca-di-spegnere-un-incendio-eseguita-lautopsia-al-policlinico/1268765/"),
 "med": ("Mediterranea24", "Due morti in otto giorni", "15 giugno 2026", "https://www.mediterranea24.it/sicilia-iniziano-le-annose-fiamme-della-stagione-calda-2-morti-in-8-giorni/"),
 "bor": ("TP24", "Operaio forestale muore a Borgetto", "15 giugno 2026", "https://www.tp24.it/2026/06/15/cronaca/tragedia-in-sicilia-operaio-forestale-muore-a-borgetto-mentre-cerca-di-spegnere-un-incendio/235365"),
 "mar1": ("Giornale di Sicilia", "Marsala, muore tra le fiamme mentre brucia sterpaglie", "13 luglio 2026", "https://trapani.gds.it/articoli/cronaca/2026/07/13/marsala-un-anziano-muore-tra-le-fiamme-mentre-brucia-sterpaglie-865225ec-c94e-41fe-a3dc-91fe61a43949/"),
 "mar2": ("Trapanisi", "Tragedia nelle campagne di Marsala", "luglio 2026", "https://www.trapanisi.it/tragedia-nelle-campagne-di-marsala-muore-tra-le-fiamme-dopo-aver-incendiato-sterpaglie/"),
 "cal1": ("AgenSIR", "Oltre 1.400 interventi, morto un caporeparto a Caltanissetta", "23 luglio 2026", "https://www.agensir.it/quotidiano/2026/7/23/incendi-in-sicilia-oltre-1-400-interventi-dei-vigili-del-fuoco-morto-un-caporeparto-a-caltanissetta/"),
 "cal2": ("Mediterranea24", "Sicilia in fiamme, evacuazioni e un vigile del fuoco morto", "luglio 2026", "https://www.mediterranea24.it/sicilia-in-fiamme-oltre-1-400-interventi-evacuazioni-e-un-vigile-del-fuoco-morto/"),
 "cim1": ("Limen", "Incendi boschivi in Sicilia", "3 settembre 2026", "https://www.limen.it/incendi-boschivi-sicilia/"),
 "cim2": ("Tempostretto", "Un'altra vittima degli incendi in Sicilia", "settembre 2026", "https://www.tempostretto.it/news/unaltra-vittima-degli-incendi-in-sicilia-muore-il-26enne-di-cimmina.html"),
}
GR = {"s": "Bruciavano sterpaglie", "f": "Raggiunti dal fuoco o senza soccorsi", "d": "Cercavano di fermare un incendio", "l": "Erano lì per lavoro"}
V = [  # anno, giorno, luogo, età, gruppo, che cosa si sa, fonti
 (2021, "10 maggio", "Campobello di Licata (AG)", "73", "s", "Un malore mentre bruciava sterpaglie nel suo terreno.", "camp"),
 (2021, "agosto", "Paternò (CT)", "30", "d", "Portava acqua su un incendio con il trattore, che si è ribaltato.", "pat1 pat2"),
 (2022, "28 maggio", "Pietraperzia (EN)", "n.d.", "s", "Bruciava sterpaglie. Causa da accertare.", "pie"),
 (2022, "24 giugno", "Pozzallo (RG)", "72", "s", "Bruciava un cumulo di sterpaglie. Causa da accertare.", "poz1 poz2"),
 (2023, "29 aprile", "Centuripe (EN)", "71", "s", "Ripuliva il terreno con il fuoco, che gli è sfuggito.", "cen1 cen2"),
 (2023, "25 maggio", "Agrigento", "87", "d", "Cercava di spegnere un incendio nel terreno accanto. Ipotesi di malore per il fumo.", "agr1 agr2"),
 (2023, "25 luglio", "Cinisi (PA)", "78", "f", "In casa durante l'incendio. Causa da accertare.", "dire mon1"),
 (2023, "25 luglio", "Cinisi (PA)", "76", "f", "In casa durante l'incendio. Causa da accertare.", "dire mon1"),
 (2023, "25 luglio", "San Martino delle Scale (PA)", "88", "f", "In casa. I soccorsi, bloccati dalle fiamme, non sono arrivati.", "dire mon1"),
 (2023, "agosto", "Monreale (PA)", "67", "l", "Operaio forestale ferito il 24 luglio mentre spegneva, morto in ospedale.", "mon1 mon2"),
 (2024, "7 giugno", "Canicattì (AG)", "76", "s", "Bruciava sterpaglie, il vento ha allargato il fuoco.", "can1 can2"),
 (2025, "fine maggio", "Salemi (TP)", "69", "s", "Bruciava sterpaglie nel suo terreno. Possibile malore.", "sal1 sal2"),
 (2025, "21 agosto", "Santa Cristina Gela (PA)", "55", "f", "Trovato dai vigili del fuoco durante lo spegnimento. Origine dell'incendio non chiarita.", "scg1 scg2"),
 (2026, "3 giugno", "Gioiosa Marea (ME)", "90", "f", "Trovato nell'area bruciata. Causa da accertare.", "gio1 gio2"),
 (2026, "6–7 giugno", "Partinico (PA)", "52", "d", "Cercava di fermare il fuoco nel terreno di famiglia. Causa da accertare.", "par1 med"),
 (2026, "13 giugno", "Borgetto (PA)", "61", "l", "Operaio forestale, si è accasciato durante lo spegnimento. Causa da accertare.", "bor med"),
 (2026, "13 luglio", "Marsala (TP)", "77", "s", "Bruciava sterpaglie, le fiamme si sono allargate in fretta.", "mar1 mar2"),
 (2026, "luglio", "Caltanissetta", "59", "l", "Vigile del fuoco, colto da malore durante un intervento.", "cal1 cal2"),
 (2026, "1° settembre", "Ciminna (PA)", "26", "d", "Ustionato a fine agosto mentre difendeva casa e terreno, morto in ospedale.", "cim1 cim2"),
]
assert len(V) == 19 and all(x in F for v in V for x in v[6].split())
ordine = []
def cita(m):
    r = []
    for x in m[1].split():
        if x not in ordine: ordine.append(x)
        r.append(ordine.index(x) + 1)
    r = [f'<a href="#f{n}">{n}</a>' for n in sorted(r)]
    return '<sup class="c">[' + ", ".join(r) + "]</sup>"

tot, N = sum(a["ha"] for a in A.values()), len(V)
uso = {c: sum(a[c] for a in A.values()) for c in ("coltivi", "pascoli", "macchia", "boschi", "natura2000")}
CAMPO, AB = .714, 4787390  # campo da calcio 105 x 68 m; residenti al censimento 31.12.2024
import datetime
giorni = (datetime.date.fromisoformat(A[2026]["ultimo"]) - datetime.date(2021, 1, 1)).days + 1
campi = lambda ha: ha / CAMPO
m1, m2 = (sum(SIF[y] for y in r) / len(r) for r in (range(2010, 2021), range(2021, 2026)))
vb = f'viewBox="0 0 1000 {D["alto"]}"'
defs = f'<svg width="0" height="0" class="defs" aria-hidden="true"><defs><path id="terra" d="{D["terra"]}"/>' + "".join(f'<path id="b{y}" d="{p}"/>' for y, p in D["strati"].items()) + "</defs></svg>"
hero = f'<svg {vb} role="img" aria-label="Mappa della Sicilia con tutte le aree bruciate tra il 2021 e il 2026"><use href="#terra" class="t"/>' + "".join(f'<use href="#b{y}" class="b"/>' for y in A) + "</svg>"
sei = "".join(f'<li><svg {vb} role="img" aria-label="Aree bruciate nel {y}"><use href="#terra" class="t"/><use href="#b{y}" class="b"/></svg><p><b>{y}</b><span>{k(a["ha"])} ha</span><small>{it(round(campi(a["ha"]), -3) / 1000)} mila campi da calcio</small></p></li>' for y, a in A.items())
lato = (D["unione"] / 100) ** .5; KM = 1000 / ((15.72 - 11.85) * 111320 * math.cos(math.radians(37.5)) / 1000)
def forma(nome, d):  # riquadro della forma, in unità della mappa
    p = [tuple(map(float, c.split())) for c in re.split(r"[MLZ]+", d) if c]; x, y = zip(*p)
    return min(x), min(y), max(x) - min(x), max(y) - min(y)
qd = lato * KM; ft, fp = forma("t", D["trapani"]["d"]), forma("p", D["palermo"]["d"]); alt = max(qd, ft[3], fp[3])
def voce(w, disegno, n, t): return f'<li><svg style="width:calc((100cqw - 2*var(--gp) - 64px)*{w / (qd + ft[2] + fp[2]):.4f})" viewBox="0 0 {w:.1f} {alt:.1f}" aria-hidden="true">{disegno}</svg><b>{n}</b><span>{t}</span></li>'
conf = voce(qd, f'<rect y="{alt - qd:.1f}" width="{qd:.1f}" height="{qd:.1f}" class="b"/>', f'{k(D["unione"])} ha', "toccati dal fuoco in sei anni") + "".join(
    voce(f[2], f'<path d="{D[c]["d"]}" transform="translate({-f[0]:.1f} {alt - f[1] - f[3]:.1f})" class="g"/>', f'{k(D[c]["ha"])} ha', t) for c, f, t in (("trapani", ft, "provincia di Trapani"), ("palermo", fp, f'comune di Palermo: ci sta {int(D["unione"] / D["palermo"]["ha"])} volte')))
barre = lambda R, mx, u: "".join(f'<li><span>{n}</span><i style="--w:{v / mx * 100:.1f}%"></i><b>{u(v)}</b></li>' for n, v in R)
usi = barre([("Coltivi", uso["coltivi"]), ("Pascoli e altra vegetazione naturale", uso["pascoli"]), ("Macchia", uso["macchia"]), ("Boschi", uso["boschi"])], uso["coltivi"], lambda v: f"{v / tot * 100:.0f}%")
top = max(SIF.values())
anni = "".join(f'<li title="{y}: {it(v)} ettari"><b>{it(round(v, -2)) if y in (2012, 2021, 2023) else ""}</b><i style="--h:{v / top * 100:.1f}%"></i><span><em>20</em>{y % 100}</span></li>' for y, v in SIF.items())
medie = "".join(f'<div class="md" style="--h:{m / top * 100:.1f}%;--a:{a};--n:{n}"><span>media {k(m)}</span></div>' for m, a, n in ((m1, 0, 11), (m2, 11, 5)))
croce = '<div class="hd"></div>' + "".join(f'<div class="hd">{y}</div>' for y in A) + '<div class="hd">Totale</div>'
for g, t in GR.items():
    croce += f'<div class="rw">{t}</div>' + "".join('<div class="ce">' + "".join(f'<a class="p {g}" href="#v{i + 1}" title="{v[2]}, {v[1]} {y}" aria-label="{v[2]}, {v[1]} {y}"></a>' for i, v in enumerate(V) if v[0] == y and v[4] == g) + "</div>" for y in A) + f'<div class="to">{sum(v[4] == g for v in V)}</div>'
righe = "".join(f'<tr id="v{i + 1}"><td>{v[1]} {v[0]}</td><td><b>{v[2]}</b></td><td{' class="an0"' if v[3] == 'n.d.' else ''}>{v[3]}</td><td>{v[5]}</td><td>[[{v[6]}]]</td></tr>' for i, v in enumerate(V))
mln = lambda v: f"{v} mln €"
d26 = barre([("Boschi, aree naturali, vegetazione", 263), ("Aziende agricole", 159), ("Rimboschimento e messa in sicurezza", 157), ("Prima stima generale", 50)], 263, mln) + '<li class="fd"><span>Stanziati dalla Regione</span><i style="--w:9.5%"></i><b>25 mln €</b></li>'
d23 = barre([("Danni diretti", 60), ("Bonifica dei boschi", 50)], 263, mln) + '<li class="fd"><span>Stanziati dallo Stato</span><i style="--w:5.7%"></i><b>15 mln €</b></li>'

corpo = f"""
<header class="hero"><div class="tt"><p class="kk">Report sugli incendi, 2021–2026</p><h1>{TIT}</h1><p class="sb">È la superficie toccata dal fuoco in sei anni. Almeno {N} persone sono morte.</p></div>
<figure>{hero}<figcaption><b>Figura 1.</b> Tutte le aree bruciate dal 2021 al 2026. Dove il colore è più intenso il fuoco è passato più volte. Lampedusa e Linosa non sono disegnate. [[effis]]</figcaption></figure></header>

<ul class="nn"><li><b>{N}</b><span>persone morte, almeno</span></li><li><b>{k(D["unione"])}</b><span>ettari toccati dal fuoco, più dell'intera provincia di Trapani</span></li><li><b>{campi(tot) / giorni:.0f}</b><span>campi da calcio bruciati ogni giorno, in media, per sei anni</span></li></ul>

<section class="ab"><h2>In breve</h2><div><p>Tra il 2021 e il 2026 almeno {N} persone sono morte in Sicilia in incendi di vegetazione o mentre cercavano di spegnerli. Sette stavano bruciando sterpaglie. In tre anni su sei sono bruciati più di 70 mila ettari. Una stima completa dei danni non esiste: ci sono prime valutazioni per il 2023 e per il 2026, fatte con criteri diversi.</p>
<p class="me">Alessio D'Amico, Fire Tracker Sicilia. Versione del {AGG}. Elaborazione indipendente su dati pubblici, non sottoposta a revisione scientifica.</p>
<p class="acts"><button class="btn" id="stampa" type="button">Stampa o PDF</button><button class="btn" id="cita" type="button" aria-live="polite">Copia citazione</button><a class="btn" href="data/report_vittime.csv" download>Vittime (CSV)</a><a class="btn" href="data/report_ettari.csv" download>Ettari (CSV)</a></p></div></section>

<section><h2><i>1</i>Il territorio</h2><div><p class="ld">Il 2021, il 2023 e il 2026 hanno superato ciascuno i 70 mila ettari.</p>
<p>I satelliti europei hanno registrato in tutto {k(tot)} ettari bruciati. [[effis]] Molti terreni però sono bruciati più di una volta: la superficie toccata dal fuoco è di {k(D["unione"])} ettari, cioè il {D["unione"] / D["sicilia"] * 100:.0f}% dell'isola. Circa {k(D["due"])} ettari sono bruciati in almeno due anni diversi, {k(D["tre"])} in almeno tre.</p></div>
<figure class="w"><ul class="cf">{conf}</ul><figcaption><b>Figura 2.</b> La superficie toccata dal fuoco, raccolta in un quadrato, accanto alla provincia di Trapani e al comune di Palermo. Le tre forme sono alla stessa scala. Le isole di Trapani sono contate ma non disegnate.</figcaption></figure>
<figure class="w"><ol class="sei">{sei}</ol><figcaption><b>Figura 3.</b> Aree bruciate anno per anno, in ettari arrotondati. Il 2026 arriva al 6 dicembre. [[effis]]</figcaption></figure>
<div><p>Il {uso["coltivi"] / tot * 100:.0f}% è terreno agricolo, comprese le stoppie. Boschi e macchia insieme sono poco più di un quarto. Il {uso["natura2000"] / tot * 100:.0f}% della superficie bruciata si trova in aree protette della rete Natura 2000.</p></div>
<figure><ul class="ba">{usi}</ul><figcaption><b>Figura 4.</b> Che cosa è bruciato, in percentuale degli ettari 2021–2026. [[effis]]</figcaption></figure>
<div><p>I dati del Corpo Forestale partono dal 2010 e permettono un confronto più lungo. La media è passata da {k(m1)} ettari l'anno nel 2010–2020 a {k(m2)} nel 2021–2025. Gli anni sono molto diversi tra loro, quindi cinque anni non bastano a dimostrare una tendenza. [[sif]]</p></div>
<figure class="w"><div class="an"><ol>{anni}</ol>{medie}</div><figcaption><b>Figura 5.</b> Ettari bruciati ogni anno secondo il Corpo Forestale. Il 2026 non è ancora disponibile. Questi valori non coincidono con quelli da satellite, che seguono altri criteri. [[sif]]</figcaption></figure></section>

<section><h2><i>2</i>Le persone</h2><div><p class="ld">Più di una vittima su tre stava bruciando sterpaglie.</p>
<p>Abbiamo cercato nelle cronache le persone morte in incendi di vegetazione. Non esiste un elenco ufficiale, quindi {N} è un minimo. I casi recenti si trovano più facilmente: il numero non dimostra che le vittime stiano aumentando.</p></div>
<figure class="w"><div class="cr">{croce}</div><figcaption><b>Figura 6.</b> Ogni segno è una persona. In arancio chi stava bruciando sterpaglie. La divisione è nostra e segue le prime ricostruzioni: in molti casi la causa della morte non è stata accertata.</figcaption></figure>
<div><p>Quattro persone sono morte cercando di fermare un incendio con i propri mezzi. L'ultima aveva 26 anni e difendeva la casa e il terreno di famiglia a Ciminna.</p>
<p class="box"><b>Se vedi un incendio</b> allontanati e chiama il <b>112</b> o il <b>1515</b>. Non bruciare sterpaglie: nei periodi a rischio è vietato, e bastano pochi minuti di vento per perdere il controllo.</p></div>
<figure class="w"><table><caption><b>Tabella 1.</b> Le vittime trovate, in ordine di data. I nomi non sono riportati.</caption><thead><tr><th>Quando</th><th>Dove</th><th>Età</th><th>Che cosa si sa</th><th>Fonti</th></tr></thead><tbody>{righe}</tbody></table></figure></section>

<section><h2><i>3</i>I danni</h2><div><p class="ld">Le stime sono parziali. I fondi stanziati sono molto più bassi.</p>
<p>Per il 2026 la prima stima era di circa 50 milioni di euro. [[gds50]] Una ricognizione più ampia, riportata dalla stampa, aggiunge agricoltura e boschi e arriva a circa 630 milioni. [[tp630]] Non abbiamo trovato la delibera originale. L'emergenza riguarda anche il caldo, quindi una parte dei danni potrebbe non dipendere dal fuoco. [[mod]]</p>
<p>Per il luglio 2023 la Regione indicava circa 60 milioni di danni diretti e circa 50 per la bonifica dei boschi. I 200 milioni dell'agricoltura, spesso attribuiti agli incendi, nella delibera si riferiscono soprattutto all'ondata di calore. [[g311]] Lo Stato ha poi stanziato circa 15 milioni in due volte. [[cdm live]]</p></div>
<figure class="w"><ul class="nn te"><li><b>{round(629e6 / AB, -1):.0f} €</b><span>di danni stimati nel 2026 per ogni abitante della Sicilia</span></li><li class="fd"><b>{25e6 / AB:.0f} €</b><span>stanziati finora dalla Regione, per ogni abitante</span></li></ul><figcaption><b>Figura 7.</b> I circa 630 milioni di danni e i 25 milioni del primo stanziamento, divisi per 4,8 milioni di residenti. Per ogni 100 euro di danni stimati ne sono stati stanziati 4. Una parte dei danni può dipendere dal caldo. [[gds50 tp630 istat]]</figcaption></figure>
<figure class="w"><div class="du"><div><h3>2026, stime provvisorie</h3><ul class="ba">{d26}</ul></div><div><h3>Luglio 2023, prime stime</h3><ul class="ba">{d23}</ul></div></div><figcaption><b>Figura 8.</b> Danni stimati e fondi stanziati, sulla stessa scala. Le voci del 2023 potrebbero sovrapporsi. I due anni non sono confrontabili: le stime comprendono cose diverse. [[g311 cdm live gds50 tp630]]</figcaption></figure></section>

<section><h2><i>4</i>Che cosa non sappiamo</h2><div><ul class="ns"><li><b>Feriti.</b> Nessun totale ufficiale trovato.</li><li><b>Case e attività distrutte.</b> Nessun conteggio separato trovato.</li><li><b>Danni del 2021, 2022, 2024 e 2025.</b> Nessuna stima affidabile trovata.</li><li><b>Fumo e salute.</b> Nessuna stima per la Sicilia.</li><li><b>Mezzi aerei.</b> Non abbiamo trovato le ore di volo per singolo evento.</li></ul></div></section>

<section><h2><i>5</i>Metodo e limiti</h2><div>
<p><b>Aree bruciate.</b> Perimetri EFFIS delle nove province, dal 1° gennaio 2021 al 6 dicembre 2026. La superficie bruciata più volte è calcolata su una griglia di 50 metri. EFFIS perde molti incendi piccoli e può includere stoppie bruciate di proposito.</p>
<p><b>Vittime.</b> Ricerca su testate giornalistiche il {AGG}. Sono incluse le persone morte per il fuoco, per il fumo, per un malore o per un incidente legati a un incendio di vegetazione. Quando è stato possibile abbiamo usato due fonti. Per Campobello di Licata e Pietraperzia ne abbiamo una sola.</p>
<p><b>Paragoni.</b> Un campo da calcio misura 105 per 68 metri, cioè 0,714 ettari. La media giornaliera divide tutti gli ettari bruciati per i {it(giorni)} giorni del periodo: gli incendi veri si concentrano in estate. Le superfici di Trapani e Palermo sono calcolate sui confini comunali.</p>
<p><b>Danni.</b> Riportiamo le cifre pubblicate, senza sommarle tra anni diversi e senza dare un valore in euro alle vite.</p>
<p class="cit"><b>Come citare.</b> <span id="cit">D'Amico A., <i>{TIT}. Report sugli incendi, 2021–2026</i>, Fire Tracker Sicilia, versione del {AGG}. https://aledamico89.github.io/fire-tracker-sicilia/report.html</span></p>
<p>Manca una vittima o c'è un errore? <a href="https://alessiodamico.com/?utm_source=fire-tracker&amp;utm_medium=referral&amp;utm_campaign=fire-tracker-sicilia&amp;utm_content=report#contact" target="_blank" rel="noopener">Scrivici</a>, con una fonte.</p></div></section>
"""
corpo = re.sub(r" ?\[\[([\w ]+)\]\]", cita, corpo)
fonti = "".join(f'<li id="f{i + 1}">{F[x][0]}, <a href="{F[x][3]}" target="_blank" rel="noopener">{F[x][1]}</a>{", " + F[x][2] if F[x][2] else ""}.</li>' for i, x in enumerate(ordine))
testa = re.search(r"<!DOCTYPE.*?<style>", open("web/note.html").read(), re.S)[0]
testa = re.sub(r"<title>.*?</title>", f'<title>{TIT} · Fire Tracker Sicilia</title>\n<meta name="description" content="In sei anni il fuoco ha toccato un decimo della Sicilia. Vittime, territorio e danni dal 2021 al 2026, con le fonti.">', testa)
css = open("scripts/report.css").read()
open("web/report.html", "w").write(f"""{testa}
{css}</style>
</head>
<body>
{defs}
<div id="page">
  <div class="bar0"><div class="top"><a class="brand" href="./">Fire Tracker <span>Sicilia</span></a><button class="ico" id="theme" type="button"></button></div>
  <div id="nav"></div></div>
<main>{corpo}
<section class="fo"><h2>Fonti</h2><p class="me">Titoli abbreviati, senza i nomi delle vittime.</p><ol>{fonti}</ol></section></main>
<div id="data"></div>
</div>
</body>
</html>
""")
with open("web/data/report_vittime.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["anno", "giorno", "luogo", "eta", "gruppo", "che_cosa_si_sa", "fonti"]); w.writerows([*v[:4], GR[v[4]], v[5], " ".join(F[x][3] for x in v[6].split())] for v in V)
with open("web/data/report_ettari.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["anno", "ettari_effis", "di_cui_boschi", "macchia", "pascoli", "coltivi", "in_natura2000", "ettari_corpo_forestale"])
    w.writerows([y, *([A[y][c] for c in ("ha", "boschi", "macchia", "pascoli", "coltivi", "natura2000")] if y in A else [""] * 6), SIF.get(y, "")] for y in range(2010, 2027))
print(len(ordine), "fonti,", [x for x in F if x not in ordine], "non citate;", tot, round(m1), round(m2))
