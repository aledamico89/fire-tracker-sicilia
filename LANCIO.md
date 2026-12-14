# Lancio primavera 2027 — checklist

Obiettivo: online "per tutti" ad **aprile 2027**, prima che i Comuni approvino il catasto 2026.
Legenda: **A** = Alessio · **C** = Claude · ✅ fatto · ⏳ in corso · ⛔ bloccato

## 1. Dati aggiornati (dicembre–gennaio)
- [x] **C** Validazione bozza Monreale 2023 con EFFIS (accordo 76% boschi, 2% coltivi) ✅
- [x] **C** Coltivi non confermati "da verificare", esclusi dai totali ✅
- [x] **C** Script pronti per l'anno in corso (`scripts/firms.py`) ✅
- [x] **A** Chiave gratuita NASA FIRMS (solo email): https://firms.modaps.eosdis.nasa.gov/api/map_key/ → salvarla in `.secrets/firms_key`  ✅
- [x] **C** Storico 2001–2026 ✅
- [x] **C** Catasto 2026 Monreale + confronto EFFIS ✅
- [x] **C** Palermo 2023 e Bivona 2026 ✅
- [x] **C** Agrigento 2026 ✅ (in EFFIS mancano gli incendi 31 luglio–12 agosto, verificati sulle immagini satellitari)
- [ ] **C** Agrigento: rivedere gli incendi di fine agosto–settembre che EFFIS vede e noi solo in parte
- [x] **A** Catania 2026 sostituita con Carlentini 2026 (1.432 ha, accordo 95%; Catania 13%) ✅
- [x] **C** Particelle catastali complete per le 6 bozze online (prima ne trovavamo circa 1 su 6) ✅
- [ ] **A** Se hai già dato a qualcuno l'elenco particelle di Monreale 2023: sostituirlo, era incompleto
- [ ] **C** Aree protette per Palermo, Bivona, Carlentini e Agrigento: server europeo EEA fermo, riprovare
- [x] **A+C** Scelta dei comuni pilota ✅
- [ ] **C** Satelliti: dopo lo stop di Suomi NPP (nov 2026) usare NOAA-20/21

## 2. Credibilità (gennaio–febbraio)
- [x] **C** Testo richiesta shapefile ufficiali (Ispettorati di Palermo, Agrigento e Siracusa) ✅
- [ ] **A** Completarla, firmarla e inviarla via PEC a comando.corpo.forestale@certmail.regione.sicilia.it (unica per tutti gli Ispettorati); risposta entro 30 giorni, max 60 (o farla inviare dal Comune)
- [ ] **C** Perimetri ufficiali 2026: attesi entro il 1° aprile 2027 (per il 2025 la scadenza era il 1° aprile 2026) → confronto prima del lancio
- [ ] **A** Trovare un Comune / Corpo Forestale che verifichi una bozza sul campo → frase "validato con…"
- [ ] **C** Confronto del nostro indice di pericolo con quello EFFIS (22–28 luglio 2023 e estate 2026)
- [ ] **C** Pagina Rischio: storico delle previsioni vs focolai reali (quanto ci abbiamo preso)

## 3. Licenze e aspetti legali (gennaio) — possono bloccare il lancio
- [ ] Immagini di sfondo: scelto il confronto Esri / EOX, termini Esri verificati il 14/12/2026 (contratto E204 del 21/11/2025). Siti pubblici, commerciali e MapLibre ammessi; 2 mln riquadri/mese gratis; senza pay-as-you-go oltre soglia il servizio si ferma e non si paga; serve "Powered by Esri" + fonti sempre visibili; vietato ricalcare o salvare le immagini. **A**: creare l'account ArcGIS Location Platform, senza carta, e una chiave limitata al dominio. **C**: collegare la chiave, EOX di riserva, condizioni Esri in note.html
- [ ] **Avvocato**: contratto Esri, art. 10.1 (manleva anche per errori dell'applicazione, senza tetto) e 12.12 (legge della California)
- [ ] **C** Attribuzioni complete in mappa e "Metodo": OpenFreeMap/OpenMapTiles/OSM, Copernicus Sentinel, EFFIS, NASA FIRMS, Open-Meteo (CC BY 4.0), adsb.lol (ODbL), Mapzen/Tilezen DEM
- [ ] **C** Open-Meteo: gratis solo non commerciale e < 10.000 chiamate/giorno → verificare che il cron giornaliero resti sotto
- [x] **C** Pagina privacy e note legali (`web/note.html`) ✅
- [ ] **A** Farla rivedere da un avvocato, insieme all'avviso "non è il catasto ufficiale"
- [x] **C** Sicurezza del codice: librerie ospitate nel sito, script estranei bloccati, versioni bloccate ✅
- [ ] **A** Verifica in due passaggi attiva su GitHub
- [x] Link verso alessiodamico.com con parametri UTM, al posto della mail
- [x] Statistiche: GoatCounter (firetracker-sicilia.goatcounter.com), script ospitato nel sito, pulsante per escludersi in note.html
- [ ] **A** Decidere se ripulire la cronologia pubblica (email e vecchie particelle di Monreale)
- [ ] **A** Decidere se il progetto resta non commerciale (condiziona EOX e Open-Meteo)
- [ ] **A+C** Avviso "non è il catasto ufficiale": testo definitivo, magari rivisto da un legale

## 4. Qualità (febbraio–marzo)
- [ ] **C** Prove ancora aperte: Storico/Rischio su telefono, clic sul punto nella pagina Evento, messaggio aerei su mobile
- [ ] **C** iPhone Safari, Android Chrome, Firefox desktop, rete lenta (3G)
- [ ] **C** Accessibilità: contrasti, tastiera, testi alternativi
- [ ] **C** Peso pagine: dati > 500 KB da alleggerire (meteo comuni, aerei, EFFIS)
- [ ] **C** Allarme se l'aggiornamento giornaliero del Rischio fallisce
- [ ] **A** Giro completo "da utente" su ogni pagina, lista di ritocchi di design
- [ ] **A** 3–5 tester esterni (un tecnico comunale, un insegnante, un giornalista)

## 5. Comunicazione (marzo)
- [ ] **A** Dominio (es. firetracker.it / incendisicilia.it) → **C** lo collega a GitHub Pages
- [ ] **A+C** Pagina "Chi siamo / Per i Comuni": cosa fa, come chiedere il catasto, contatti
- [ ] **C** Anteprima social (immagine + testo) per ogni pagina
- [ ] **A** Kit stampa: 3 immagini, 1 video breve, comunicato
- [ ] **A** Articolo con Balarm, data concordata

## 6. Lancio (aprile)
- [ ] **C** Blocco modifiche una settimana prima, controllo finale di tutti i link e dati
- [ ] **A** Uscita stampa + social
- [ ] **A+C** Prima settimana: raccolta segnalazioni e correzioni rapide

## Dopo il lancio (estate 2027)
- Previsione e focolai in tempo reale durante la stagione
- Catasto 2027 automatico a fine stagione per tutti i comuni

## Link da condividere (UTM)
`utm_source` = chi pubblica, `utm_campaign` = iniziativa. Sempre minuscolo, senza spazi né accenti.
- Balarm: `https://aledamico89.github.io/fire-tracker-sicilia/?utm_source=balarm&utm_campaign=lancio-2027`
- LinkedIn: `https://aledamico89.github.io/fire-tracker-sicilia/?utm_source=linkedin&utm_campaign=lancio-2027`
- Comuni (esempio Monreale): `https://aledamico89.github.io/fire-tracker-sicilia/catasto.html?c=monreale&y=2023&utm_source=comune-monreale&utm_campaign=comuni`
- Portfolio: `https://aledamico89.github.io/fire-tracker-sicilia/?utm_source=alessiodamico&utm_campaign=portfolio`
