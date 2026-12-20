# Fire Tracker Sicilia

Ideazione e design: **Alessio D'Amico** · [alessiodamico.com](https://alessiodamico.com/?utm_source=github&utm_medium=referral&utm_campaign=fire-tracker-sicilia&utm_content=readme)

Progetto open source per capire dove, quando e quanto brucia la Sicilia, con dati satellitari e meteo pubblici. È pensato per Comuni, protezione civile, scuole e ricerca.

Lancio pubblico previsto per la **primavera 2027**: fino ad allora il sito è online come prototipo.

**Demo:** https://aledamico89.github.io/fire-tracker-sicilia/

## Le quattro sezioni
| Sezione | A cosa serve |
|---|---|
| [Evento 2023](https://aledamico89.github.io/fire-tracker-sicilia/) | Rivedere ora per ora gli incendi del 22–28 luglio 2023 |
| [Storico](https://aledamico89.github.io/fire-tracker-sicilia/storico.html) | Vedere dove e quando brucia dal 2001, comune per comune |
| [Rischio](https://aledamico89.github.io/fire-tracker-sicilia/rischio.html) | Leggere il pericolo meteo dei prossimi 7 giorni nei 391 comuni |
| [Dopo l'incendio](https://aledamico89.github.io/fire-tracker-sicilia/catasto.html) | Partire da una bozza per il catasto delle aree bruciate |

Tutte funzionano su computer e telefono, con tema chiaro e scuro.

## Evento 2023 (`index.html`)
- Focolai rilevati da satellite (NASA FIRMS, MODIS + VIIRS), colorati per età: giallo = appena rilevato, rosso scuro = più di 12 ore.
- Vento a 10 m, temperatura e umidità orarie (rianalisi ERA5 via Open-Meteo).
- Terreno 3D, timeline con play e istogramma dei focolai.

### Analisi dell'evento
- **Pericolo incendi:** Fire Weather Index (FWI) giornaliero calcolato dai dati meteo, classi EFFIS. Il 25 luglio a Palermo: 57,5, classe *estremo*.
- **Qualità dell'aria:** PM10 orario in 9 città (modello CAMS). Picchi vicino a 90 µg/m³ a Palermo e Messina, limite UE 50.
- **Comuni colpiti:** comuni con almeno un focolaio e popolazione residente (160 nell'intera settimana).

## Storico 2001–2026 (`storico.html`)
- 30.026 rilevazioni satellitari MODIS (Etna, impianti industriali e falsi positivi esclusi), circa 16.100 inneschi stimati.
- **Incendi censiti dal Corpo Forestale**, 2010–2025: 15.093 incendi e circa 421.000 ettari, comune per comune. Sono diversi dagli inneschi da satellite, che comprendono roghi agricoli e di rifiuti.
- **Dove brucia spesso:** 815 aree di circa 1 km² bruciate in almeno 5 anni diversi.
- **Quando:** stagionalità; nel weekend gli inneschi sono il 12% in più che nei giorni feriali, un indizio di origine umana.
- **Scheda comune** stampabile in PDF: inneschi, anni con incendi, ultimo anno, posizione in Sicilia. Monreale è prima e ha bruciato in tutti i 26 anni.

## Rischio previsto (`rischio.html`)
Tre viste: **Oggi**, pubblica, mostra solo il pericolo meteo; **Demo 2023** mostra la schermata completa con i dati del luglio 2023; **Per gli enti** contiene probabilità e priorità di oggi, cifrate e apribili solo con una chiave (`scripts/enti.py`; non ancora attiva).

- **Pericolo meteo:** FWI per ognuno dei 391 comuni, oggi e i 6 giorni successivi, ricalcolato **ogni mattina** in automatico da GitHub Actions (`scripts/forecast.py`).
- **Priorità** (enti e demo): pericolo meteo + propensione storica del comune. Formula trasparente, spiegata nella pagina.
- **Modello ML** (enti e demo): probabilità di un incendio censito per comune e giorno, con l'attendibilità misurata nella verifica.
- Scheda comune con temperatura, umidità, vento e collegamento alla scheda storica.

### Modello ML (riservato)
Stima la probabilità di un incendio censito per comune e giorno. Impara dagli incendi censiti dal Corpo Forestale della Regione Siciliana, dai satelliti NASA e dal meteo. Verifica: ogni anno dal 2018 al 2025 è previsto da un modello addestrato solo sugli anni precedenti (7.183 incendi).

**Il modello e il codice di addestramento non sono in questo repository e non sono coperti dalla licenza MIT.** Chi li avesse potrebbe ricalcolare le probabilità di oggi, che per prudenza non sono pubbliche. Sono pubblici i risultati della verifica e, a fine stagione, il registro delle previsioni. Enti e ricercatori possono chiedere di esaminare il metodo. Senza il modello il resto del progetto funziona: la previsione contiene solo il pericolo meteo.

| Metodo | Incendi nel 10% dei casi più a rischio | Ettari nel 10% dei casi più a rischio | Incendi nei 39 comuni indicati ogni giorno | AUROC | AUPRC |
|---|---|---|---|---|---|
| Modello ML | 73% | 84% | 44% | 0,92 | 0,090 |
| Modello ML, a 6 giorni | 73% | 82% | 44% | 0,92 | 0,089 |
| Stagione storica del comune | 67% | 66% | 43% | 0,89 | 0,067 |
| Priorità (meteo + storico) | 53% | 75% | 32% | 0,87 | 0,052 |
| Solo meteo (FWI) | 48% | 71% | 15% | 0,84 | 0,029 |

Il confronto che conta è con la **stagione storica**: sapere dove e quando un comune brucia di solito. Il vantaggio del modello è chiaro sugli ettari, piccolo nella scelta dei comuni giorno per giorno. Nella fascia più alta ne indicava 27 su 100 e ne sono successi 24.

**Prova con le previsioni meteo reali** (maggio–ottobre 2024 e 2025, 1.588 incendi): per ogni giorno il modello riceve solo ciò che si sapeva allora.

| Metodo | Incendi nel 10% dei casi più a rischio | Ettari nel 10% dei casi più a rischio | Incendi nei 39 comuni indicati ogni giorno |
|---|---|---|---|
| Modello, 1 giorno prima | 54% | 70% | 42% |
| Modello, 3 giorni prima | 52% | 68% | 42% |
| Modello, 6 giorni prima | 50% | 53% | 41% |
| Stagione storica del comune | 49% | 52% | 40% |
| Solo meteo previsto (FWI), 1 giorno prima | 25% | 48% | 11% |

Queste percentuali sono più basse della tabella sopra soprattutto perché riguardano solo i mesi caldi. Fino a 3 giorni il modello fa meglio della stagione storica, soprattutto sugli ettari; a 6 giorni il vantaggio non è dimostrato.

Limiti: due sole stagioni con previsioni reali. Il censimento riguarda soprattutto boschi, pascoli e terreni vicini. Il modello si riaddestra a mano, dopo il 1° aprile, quando esce l'anno nuovo.

### Registro delle previsioni (`scripts/registro.py`)
Ogni mattina la previsione del giorno viene aggiunta, cifrata, a `web/data/registro.json`. A fine stagione, pubblicando la chiave, chiunque può confrontarla con gli incendi avvenuti. Si attiva con il segreto `FT_REGISTRO` su GitHub.

## Dopo l'incendio (`catasto.html`)
Sei bozze online: Monreale 2023 e 2026, Palermo 2023, Agrigento, Bivona e Carlentini 2026. Ogni bozza è confrontata con i perimetri europei EFFIS.

**Panoramica del comune:** ettari bruciati, quota di territorio, edifici e strade esposti, versanti a rischio di erosione, CO₂, danno stimato e costo degli interventi, cosa deve fare il Comune, aree in ordine di priorità.
**Scheda di ogni area:** resoconto scritto (cosa è bruciato, gravità, pendenze, case, strade, Natura 2000), interventi proposti con tempi e costi, vincoli, particelle. **Visore prima/dopo** Sentinel-2 a 10 m: il browser scarica solo il riquadro dell'area dai file Cloud-Optimized GeoTIFF su AWS, senza ospitare immagini nel repository; download PNG.
**Rassegna stampa:** per i principali eventi, una frase di sintesi con parole nostre, i fatti riportati (evacuati, mezzi, strade chiuse) e il link alla fonte, numerati come una bibliografia. Gli articoli sono abbinati a un'area solo se data e località coincidono.
**Dati catastali riservati:** le particelle sono in un file cifrato (AES-256-GCM, chiave derivata con PBKDF2-SHA256), sbloccabile nella pagina solo con la chiave consegnata al Comune; la decifratura avviene nel browser, senza server.
Le stime di costo sono ordini di grandezza con parametri, fonti e affidabilità dichiarati nella pagina (scheda "Metodo").

Bozza automatica del **catasto delle aree percorse dal fuoco**, che la legge 353/2000 (art. 10) impone a ogni comune: su boschi e pascoli bruciati scattano 15 anni di destinazione immutabile, 10 anni di divieto di edificazione, pascolo e caccia, 5 anni senza rimboschimenti con fondi pubblici.
- Perimetri da Sentinel-2 (dNBR prima/dopo ogni incendio visto da MODIS/VIIRS, 20 m), gravità, copertura del suolo ESA WorldCover.
- Vincoli e scadenze per ogni area; **elenco foglio/particella** dalla cartografia catastale dell'Agenzia delle Entrate (archivio regionale, CC BY 4.0).
- Export CSV (pronto per l'ufficio tecnico), GeoJSON (per QGIS), stampa per l'albo.
- Le aree agricole bruciate da settembre in poi sono marcate "da verificare" (le arature somigliano al fuoco). Bozza da validare con i rilievi del Corpo Forestale.

```bash
pip install rasterio pyproj shapely scipy
python3 scripts/burned.py Monreale 2023
python3 scripts/particelle.py monreale 2023   # particelle in chiaro: lanciare subito riservato.py
python3 scripts/riservato.py monreale 2023    # cifra le particelle (chiave in .secrets/, fuori da git)
python3 scripts/impact.py monreale 2023      # pendenze, edifici, strade, Natura 2000
python3 scripts/localita.py monreale 2023    # località OSM vicine a ogni area
python3 scripts/stampa.py monreale 2023      # rassegna stampa curata: verifica link, abbina articoli e aree
```

## Rigenerare i dati
```bash
python3 scripts/prepare_data.py
```
```bash
python3 scripts/analysis.py
python3 scripts/history.py
python3 scripts/ufficiali.py   # incendi censiti (SIF), dal 1° aprile anche l'anno prima
python3 scripts/forecast.py
```
Scrivono `web/data/*.json`. Libreria standard Python, salvo la cifratura (cryptography) e il modello riservato (scikit-learn). Il calcolo FWI (`scripts/fwi.py`) riproduce il caso di riferimento di Van Wagner.

## Dopo ogni modifica a js o css
```bash
python3 scripts/versione.py
```
Aggiunge a ogni file un'impronta, così il browser non mescola pagine nuove e codice vecchio. La pubblicazione lo rilancia comunque.

## Vedere in locale
```bash
python3 -m http.server 8000 -d web
```

## Roadmap
1. Analisi evento e storico (fatto) · dati live (prossimo)
2. Rischio previsto FWI per comune (fatto) · modello machine learning (fatto)
3. Catasto incendi automatico: cinque comuni pilota (fatto) · confronto con i rilievi del Corpo Forestale (prossimo)
4. Simulatore di propagazione interattivo

## Limiti
Prototipo di ricerca e divulgazione, **non è un sistema di allerta**. Un focolaio è un pixel caldo visto dal satellite, non un perimetro; fumo e nuvole possono nasconderlo. Il meteo è una rianalisi su griglia di circa 50 km.

## Fonti e licenze
- Codice di questo repository: MIT. Modello predittivo: riservato, non incluso.
- Incendi censiti: [Sistema Informativo Forestale](https://sif.regione.sicilia.it/), Corpo Forestale della Regione Siciliana. Il servizio non dichiara una licenza: qui ci sono solo totali per comune, non i perimetri.
- Focolai: [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov). Meteo e aria: [Open-Meteo](https://open-meteo.com) (CC BY 4.0), Copernicus ERA5 e CAMS. Comuni: [openpolis](https://github.com/openpolis/geojson-italy) (CC BY 4.0), popolazione © OpenStreetMap (ODbL).
- Terreno: Mapzen Terrain Tiles (AWS Open Data). Immagini: EOxCloudless 2024 by EOX IT Services GmbH (contiene dati Copernicus Sentinel modificati), CC BY-NC-SA 4.0, solo uso non commerciale. Strade, nomi ed edifici: OpenFreeMap / OpenStreetMap (ODbL). Mezzi aerei: posizioni ADS-B da adsb.lol (ODbL), tracce parziali (`scripts/aerei.py`, archivi letti a flusso: ~9 GB → 110 kB).

Costruito con [Claude Code](https://claude.com/claude-code).
