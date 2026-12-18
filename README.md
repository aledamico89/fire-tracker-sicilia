# Fire Tracker Sicilia

Ideazione e design: **Alessio D'Amico** · [alessiodamico.com](https://alessiodamico.com/?utm_source=github&utm_medium=referral&utm_campaign=fire-tracker-sicilia&utm_content=readme)

Dashboard open source per visualizzare e studiare gli incendi in Sicilia.
Prima tappa: **replay degli incendi del 22–28 luglio 2023** (Palermo, 24–25 luglio) con focolai satellitari, vento orario e terreno 3D.

**Demo:** https://aledamico89.github.io/fire-tracker-sicilia/

## Cosa mostra
- Focolai rilevati da satellite (NASA FIRMS, MODIS + VIIRS), colorati per età: giallo = appena rilevato, rosso scuro = più di 12 ore.
- Vento a 10 m, temperatura e umidità orarie (rianalisi ERA5 via Open-Meteo).
- Terreno 3D, timeline con play e istogramma dei focolai.

## Analisi dell'evento
- **Pericolo incendi:** Fire Weather Index (FWI) giornaliero calcolato dai dati meteo, classi EFFIS. Il 25 luglio a Palermo: 57,5, classe *estremo*.
- **Qualità dell'aria:** PM10 orario in 9 città (modello CAMS). Picchi vicino a 90 µg/m³ a Palermo e Messina, limite UE 50.
- **Comuni colpiti:** comuni con almeno un focolaio e popolazione residente (160 nell'intera settimana).

## Storico 2001–2025 (`storico.html`)
- 28.793 rilevazioni satellitari MODIS (Etna, impianti industriali e falsi positivi esclusi), circa 15.600 inneschi stimati.
- **Dove brucia sempre:** 725 aree di circa 1 km² bruciate in almeno 5 anni diversi.
- **Quando:** stagionalità; nel weekend gli inneschi sono il 12% in più che nei giorni feriali, un indizio di origine umana.
- **Scheda comune** stampabile in PDF: inneschi, anni con incendi, ultimo anno, posizione in Sicilia. Monreale è prima e ha bruciato in tutti i 25 anni.

## Rischio previsto (`rischio.html`)
- **Pericolo meteo:** FWI per ognuno dei 391 comuni, oggi e i 6 giorni successivi, ricalcolato **ogni mattina** in automatico da GitHub Actions (`scripts/forecast.py`).
- **Priorità:** pericolo meteo + propensione storica del comune. Formula trasparente, spiegata nella pagina.
- **Modello ML:** probabilità di innesco per comune e giorno, espressa come multiplo della media siciliana.
- Scheda comune con temperatura, umidità, vento e collegamento alla scheda storica.

### Modello ML (`scripts/model.py`)
Gradient boosting (scikit-learn) su 2,1 milioni di casi comune × giorno, 2012–2026. Input: meteo ERA5, indici FWI e loro andamento, storico e stagionalità del comune (**solo anni precedenti**), inneschi recenti nel comune e nei dintorni, quota, superficie, densità abitativa, calendario. Etichetta: innesco visto da MODIS o VIIRS (nessun focolaio entro 2 km nei 3 giorni prima). Verifica: ogni anno dal 2018 al 2026 è previsto da un modello addestrato solo sugli anni precedenti.

| Metodo | Inneschi nei 39 comuni indicati ogni giorno | Inneschi nel 10% dei casi più a rischio | AUROC | AUPRC |
|---|---|---|---|---|
| Modello ML | 53% | 73% | 0,92 | 0,199 |
| Modello ML, a 6 giorni | 53% | 72% | 0,91 | 0,193 |
| Priorità (meteo + storico) | 37% | 45% | 0,83 | 0,092 |
| Solo meteo (FWI) | 19% | 39% | 0,80 | 0,049 |
| Solo storico del comune | 46% | 46% | 0,81 | 0,064 |

Ogni mattina `scripts/inneschi.py` aggiunge gli inneschi del giorno prima; il modello si riaddestra a mano con `model.py`. Limiti: la verifica usa il meteo osservato (ERA5, griglia di 50 km), la previsione quotidiana quello previsto al centro del comune; i satelliti non vedono i fuochi più piccoli o sotto le nuvole.

## Dopo l'incendio (`catasto.html`) — pilota Monreale 2023
**Panoramica del comune:** ettari bruciati, quota di territorio, edifici e strade esposti, versanti a rischio di erosione, CO₂, danno stimato e costo degli interventi, cosa deve fare il Comune, aree in ordine di priorità.
**Scheda di ogni area:** resoconto scritto (cosa è bruciato, gravità, pendenze, case, strade, Natura 2000), interventi proposti con tempi e costi, vincoli, particelle. **Visore prima/dopo** Sentinel-2 a 10 m: il browser scarica solo il riquadro dell'area dai file Cloud-Optimized GeoTIFF su AWS, senza ospitare immagini nel repository; download PNG.
**Rassegna stampa:** per i principali eventi, una frase di sintesi con parole nostre, i fatti riportati (evacuati, mezzi, strade chiuse) e il link alla fonte, numerati come una bibliografia. Gli articoli sono abbinati a un'area solo se data e località coincidono.
**Dati catastali riservati:** le particelle sono in un file cifrato (AES-256-GCM, chiave derivata con PBKDF2-SHA256), sbloccabile nella pagina solo con la chiave consegnata al Comune; la decifratura avviene nel browser, senza server.
Le stime di costo sono ordini di grandezza con parametri, fonti e affidabilità dichiarati nella pagina (scheda "Metodo e fonti").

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
python3 scripts/fetch_era5.py   # ~1 h, limiti Open-Meteo
python3 scripts/inneschi.py    # inneschi VIIRS dal 2012
python3 scripts/model.py       # richiede scikit-learn, ~7 min
python3 scripts/demo_rischio.py
python3 scripts/forecast.py
```
Scrivono `web/data/*.json`. Libreria standard Python, salvo `model.py` e la parte ML di `forecast.py` (scikit-learn). Il calcolo FWI (`scripts/fwi.py`) riproduce il caso di riferimento di Van Wagner.

## Vedere in locale
```bash
python3 -m http.server 8000 -d web
```

## Roadmap
1. Analisi evento e storico (fatto) · dati live (prossimo)
2. Rischio previsto FWI per comune (fatto) · modello machine learning (fatto)
3. Catasto incendi automatico: pilota Monreale 2023 (fatto) · altri anni e comuni, validazione con il Corpo Forestale
4. Simulatore di propagazione interattivo

## Limiti
Prototipo di ricerca e divulgazione, **non è un sistema di allerta**. Un focolaio è un pixel caldo visto dal satellite, non un perimetro; fumo e nuvole possono nasconderlo. Il meteo è una rianalisi su griglia di circa 50 km.

## Fonti e licenze
- Codice: MIT.
- Focolai: [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov). Meteo e aria: [Open-Meteo](https://open-meteo.com) (CC BY 4.0), Copernicus ERA5 e CAMS. Comuni: [openpolis](https://github.com/openpolis/geojson-italy) (CC BY 4.0), popolazione © OpenStreetMap (ODbL).
- Terreno: Mapzen Terrain Tiles (AWS Open Data). Immagini: EOxCloudless 2024 by EOX IT Services GmbH (contiene dati Copernicus Sentinel modificati), CC BY-NC-SA 4.0, solo uso non commerciale. Strade, nomi ed edifici: OpenFreeMap / OpenStreetMap (ODbL). Mezzi aerei: posizioni ADS-B da adsb.lol (ODbL), tracce parziali (`scripts/aerei.py`, archivi letti a flusso: ~9 GB → 110 kB).

Costruito con [Claude Code](https://claude.com/claude-code).
