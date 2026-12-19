const $ = id => document.getElementById(id);
// testi da fonti esterne (OpenStreetMap, EEA, catasto): neutralizzati prima di finire nella pagina
const esc = s => String(s).replace(/[&<>"'`]/g, c => '&#' + c.charCodeAt(0) + ';');
const clean = o => typeof o == 'string' ? esc(o) : Array.isArray(o) ? o.map(clean) : o && typeof o == 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, clean(v)])) : o;
const Q = new URLSearchParams(location.search), ok = (v, re, d) => re.test(v || '') ? v : d,   // solo nomi e anni validi
  C = ok(Q.get('c'), /^[a-z_]+$/, 'monreale'), Y = ok(Q.get('y'), /^\d{4}$/, '2023');
const GR = [['bassa','#ffd166'],['medio-bassa','#ff9f1c'],['medio-alta','#ff6a00'],['alta','#d62828']];
const GR_TXT = {'bassa':'la vegetazione è stata colpita in superficie e ricrescerà in fretta', 'medio-bassa':'il fuoco ha bruciato erba e arbusti, parte delle piante resterà viva',
  'medio-alta':'gran parte della vegetazione è morta, il suolo è rimasto in buona parte scoperto', 'alta':'la vegetazione è stata distrutta quasi del tutto e il suolo è nudo'};
const LC = {10:['Bosco','#2e7d32'],20:['Arbusteto e macchia','#8d9b3a'],30:['Prato e pascolo','#c5b358'],40:['Coltivi','#e0a96d'],50:['Edificato','#9e9e9e'],60:['Suolo nudo','#bcaaa4'],80:['Acqua','#4fc3f7'],90:['Zona umida','#4db6ac']};
// Parametri di stima: [basso, alto], unità, fonte, affidabilità. Modificabili.
const PAR = {
  biomassa: {10:[20,40], 20:[10,25], 30:[2,5], 40:[2,4], u:'t di sostanza secca bruciata per ha', f:'IPCC 2006/2019, Vol. 4, Tab. 2.4; studi mediterranei (MediNet 2018)', a:'media'},
  co2: {v:1.6, u:'t CO₂ per t bruciata', f:'Andreae 2019, Atmos. Chem. Phys. 19, 8523', a:'alta'},
  auto: {v:1.5, u:'t CO₂ per auto all\'anno', f:'auto media italiana, ~11.000 km a 135 g/km', a:'media'},
  danno: {v:[4000, 10000], u:'€/ha di bosco e macchia', f:'basso: costo di ricostituzione (prezzario forestazione Emilia-Romagna 2015); alto: stima Coldiretti 2017 (spegnimento, bonifica, ripristino)', a:'bassa'},
  rimbo: {v:[4000, 6400], u:'€/ha rimboschimento', f:'prezzario forestazione Emilia-Romagna 2015 (1.500 piante/ha)', a:'media'},
  versanti: {v:[1340, 3350], u:'€/ha di versante ripido trattato', f:'mulching e fascinate 0,67 €/m² (prezzario MiTE) sul 20–50% della superficie: interventi mirati su impluvi e sopra case e strade', a:'bassa'},
  pulizia: {v:[800, 1500], u:'€/ha decespugliamento fascia 200 m', f:'stima indicativa da prezzari regionali (voce ripulitura terreni cespugliati)', a:'bassa'},
  canadair: {v:[13000, 15000], u:'€ per ora di volo Canadair', f:'stampa nazionale (servizio completo)', a:'bassa'},
  elicottero: {v:[5296, 5296], u:'€ per ora di elicottero (IVA inclusa)', f:'Regione Siciliana, analisi prezzi 2024', a:'alta'}};
const fmt = (n, d = 0) => (+n).toLocaleString('it-IT', {maximumFractionDigits: d, minimumFractionDigits: d});
const eur = ([a, b]) => { const u = b < 1e5 ? [1e3, 0, 'mila €'] : [1e6, 1, 'mln €'], x = fmt(a / u[0], u[1]), y = fmt(b / u[0], u[1]); return (x == y ? `circa ${y}` : `${x}–${y}`) + ' ' + u[2]; };
const dt = s => s.split('-').reverse().join('/');
const MESI = ['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
const dTxt = s => `${+s.slice(8)} ${['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'][+s.slice(5, 7) - 1]}`;
const plus = (s, y) => dt((+s.slice(0, 4) + y) + s.slice(4));
const day = (s, n) => { const x = new Date(s); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const UTM = '+proj=utm +zone=33 +datum=WGS84 +units=m +no_defs';
const coords = g => g.type == 'Polygon' ? g.coordinates.flat() : g.coordinates.flat(2);
const bbox = g => { const c = coords(g); return [Math.min(...c.map(p => p[0])), Math.min(...c.map(p => p[1])), Math.max(...c.map(p => p[0])), Math.max(...c.map(p => p[1]))]; };
const areaHa = g => (g.type == 'Polygon' ? [g.coordinates] : g.coordinates).reduce((s, pol) => s + pol.reduce((t, r, i) => {
  const k = 111320 * Math.cos(r[0][1] * Math.PI / 180); let a = 0; for (let j = 0; j < r.length - 1; j++) a += r[j][0] * k * r[j + 1][1] * 111320 - r[j + 1][0] * k * r[j][1] * 111320; return t + (i ? -1 : 1) * Math.abs(a / 2); }, 0), 0) / 1e4;

const {css, small} = FT, sky = () => document.documentElement.dataset.theme === 'light' ? .95 : .6;   // tema chiaro: foto più luminosa
const map = FT.map({bounds:[[12.93, 37.77], [13.43, 38.11]], fitBoundsOptions:{padding:20}, style:{version:8, sources:{sat:FT.sat},
  layers:[{id:'sat', type:'raster', source:'sat', paint:{'raster-contrast':-.15, 'raster-brightness-max':sky(), 'raster-saturation':-.5}}]}}, true);
FT.enhance(map);
let still = true; map.on('movestart', e => { if (e.originalEvent) still = false; });
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? {duration:0} : {};
const home = o => { still = true; const b = bbox(D.confine); map.fitBounds([[b[0], b[1]], [b[2], b[3]]], {padding:FT.pad(small.matches ? 14 : 24), ...o}); };
const ro = new ResizeObserver(() => { map.resize(); if (still && D) home({duration:0}); }); ro.observe($('map')); ro.observe(document.querySelector('.under'));
let charts = () => {}, HEAD = '', NAT = true, D, I = {}, A = [], S = [], sel = null;
const FATTI = {mezzi_aerei:'mezzi aerei', evacuati:'evacuati', case:'edifici danneggiati', edifici:'edifici danneggiati', feriti:'feriti', vittime:'vittime', squadre:'squadre a terra', strade:'strade chiuse', ettari:'ettari dichiarati', cause:'cause'};
const chips = f => Object.entries(f || {}).filter(([, v]) => v).map(([k, v]) => `<span>${FATTI[k] || k.replace(/_/g, ' ')}: ${v}</span>`).join('');
const art = a => `<li><b>${dt(a.data)} · ${a.testata}</b> — ${a.sintesi} <a href="${a.url}" target="_blank" rel="noopener noreferrer" title="${a.titolo}">[${a.n}]</a>${a.match == 'probabile' ? ' <span class="small mut">(corrispondenza probabile)</span>' : ''}<div class="chips">${chips(a.fatti)}</div></li>`;
const bib = L => `<ol class="bib">${L.map(a => `<li value="${a.n}">${a.testata}, «${a.titolo}», ${dt(a.data)}. <a href="${a.url}" target="_blank" rel="noopener noreferrer">link</a></li>`).join('')}</ol>`;
$('tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; [...$('tabs').children].forEach(x => x.setAttribute('aria-pressed', x == b)); ['tD', 'tA', 'tM'].forEach(t => $(t).hidden = t != b.dataset.t); if (b.dataset.t == 'tD') charts(); };

// ---------- stima per area ----------
function est(p, im) {
  const lc = k => (p.lc[k] || 0) * p.ha, nat = lc(10) + lc(20) + lc(30);
  const sev = {bassa:.25, 'medio-bassa':.5, 'medio-alta':.8, alta:1}[p.gravita];
  const bio = [0, 1].map(i => [10, 20, 30, 40].reduce((s, k) => s + lc(k) * PAR.biomassa[k][i], 0) * Math.max(sev, .4));
  const co2 = bio.map(b => b * PAR.co2.v);
  const ripidi = p.ha * (im?.pend_ripida_pct || 0), urg = ripidi * sev;
  const nb = im ? im.edifici_dentro + im.edifici_200m : 0;
  const iv = [];
  if (p.vincolo) iv.push({t:'Ordinanza: divieto di pascolo e caccia, avvio dei vincoli', q:`${fmt(p.ha, 1)} ha`, c:[0, 0], w:'subito', k:'adm'});
  if (urg >= 1) iv.push({t:'Stabilizzazione dei versanti ripidi (fascine, palizzate, mulching)', q:`${fmt(urg, 1)} ha`, c:PAR.versanti.v.map(v => v * urg), w:'prima delle piogge autunnali', k:'urg'});
  if (im?.strade_km > .2) iv.push({t:`Controllo strade: cunette, massi, alberi pericolanti (${im.strade.filter(n => !/^strade /.test(n)).concat(im.strade.filter(n => /^strade /.test(n))).slice(0, 3).join(', ')})`, q:`${fmt(im.strade_km, 1)} km`, c:null, w:'subito', k:'urg'});
  if (nb > 0 && lc(10) > 1) iv.push({t:'Abbattimento alberi bruciati vicino a case e strade', q:`${nb} edifici vicini`, c:null, w:'entro 3 mesi', k:'urg'});
  if (lc(10) >= 2 && sev >= .8) iv.push({t:'Ricostituzione del bosco (dopo 1–2 anni di osservazione)', q:`${fmt(lc(10), 1)} ha`, c:PAR.rimbo.v.map(v => v * lc(10)), w:'dal 2° anno', k:'rec'});
  else if (nat >= 2) iv.push({t:'Rigenerazione naturale della macchia: monitoraggio, niente pascolo', q:`${fmt(nat, 1)} ha`, c:[0, 0], w:'2–3 anni', k:'rec'});
  if (nb > 0) { const fascia = Math.min(nb * .8, p.ha * .5); iv.push({t:'Prevenzione: pulizia della fascia di 200 m attorno agli edifici', q:`${nb} edifici, ~${fmt(fascia, 0)} ha`, c:PAR.pulizia.v.map(v => v * fascia), w:'ogni anno entro giugno', k:'prev'}); }
  if (im && Object.keys(im.natura2000).length) iv.push({t:'Coordinamento con l\'ente gestore del sito Natura 2000', q:Object.keys(im.natura2000).join(', '), c:[0, 0], w:'subito', k:'adm'});
  const danno = PAR.danno.v.map(v => v * (lc(10) + lc(20)) * Math.max(sev, .4));
  const costo = [0, 1].map(i => iv.reduce((s, x) => s + (x.c ? x.c[i] : 0), 0));
  const score = urg * 2 + Math.min(nb, 50) * 1.5 + (im?.strade_km || 0) * 8 + (p.vincolo ? p.ha * .05 : 0) + (im && Object.keys(im.natura2000).length ? 10 : 0);
  return {nat, sev, co2, ripidi, urg, nb, iv, danno, costo, score};
}

Promise.all([fetch(`data/catasto_${C}_${Y}.json`).then(r => r.json()), fetch(`data/impatto_${C}_${Y}.json`).then(r => r.ok ? r.json() : {aree:{}}).catch(() => ({aree:{}})),
  fetch('data/history.json').then(r => r.json()), fetch(`data/stampa_${C}_${Y}.json`).then(r => r.ok ? r.json() : []).catch(() => [])]).then(([d, im, h, st]) => {
  S = clean(st).filter(a => /^https:\/\//.test(a.url)).sort((a, b) => a.data < b.data ? -1 : 1); S.forEach((a, i) => a.n = i + 1);
  d.features.forEach(f => f.properties = clean(f.properties)); d.comune = esc(d.comune); h.comuni.forEach(c => c[0] = esc(c[0]));
  D = d; I = clean(im.aree); NAT = im.natura_ok !== false;
  D.features.forEach(f => { f.properties.E = est(f.properties, I[f.properties.id]); });
  const sc = D.features.map(f => f.properties.E.score).sort((a, b) => b - a);
  const tA = sc[Math.min(9, sc.length - 1)], tM = sc[Math.min(39, sc.length - 1)];
  D.features.forEach(f => { const s = f.properties.E.score; f.properties.prio = s >= tA && s > 5 ? 'alta' : s >= tM && s > 2 ? 'media' : 'bassa'; });
  A = D.features.map(f => f.properties);
  document.title = `Dopo l'Incendio — ${d.comune} ${d.anno}`;
  $('selC').innerHTML = `<option>${d.comune} · ${d.anno}</option>`;
  fetch('data/catasti.json').then(r => r.json()).then(L => {
    $('selC').innerHTML = L.flatMap(x => Object.entries(x.anni).map(([y, ha]) => `<option value="${x.c}|${y}"${x.c == C && y == Y ? ' selected' : ''}>${x.nome} · ${y}</option>`)).join('');
    $('selC').onchange = e => { const [c, y] = e.target.value.split('|'); location.search = `?c=${c}&y=${y}`; }; }).catch(() => {});
  dashboard(h);
  if (S.length) { $('pressBox').hidden = false; $('press').innerHTML = S.map(art).join('') + `<li style="border:0"><span class="small mut">Fonti</span>${bib(S)}</li>`; }
  $('mTh').textContent = d.metodo.soglia_dnbr; $('mD').textContent = d.metodo.dist_focolaio_m; $('mA').textContent = fmt(d.metodo.area_min_ha, 1);
  const V = d.validazione; $('mEf').innerHTML = V ? `EFFIS, il servizio europeo Copernicus per gli incendi, pubblica i perimetri delle aree bruciate (linea tratteggiata azzurra). Nel comune EFFIS conta <b>${fmt(V.ha_effis)} ha</b>; la nostra bozza ne copre il <b>${Math.round(V.effis_coperto * 100)}%</b>. Su boschi e pascoli coincidiamo al <b>${Math.round(V.accordo_boschi * 100)}%</b>, sui coltivi la quota è <b>${Math.round(V.accordo_coltivi * 100)}%</b>: lì il segnale è quasi sempre mietitura, stoppie o aratura. Per questo un'area su coltivi resta "da verificare", esclusa dai totali, finché EFFIS non ne conferma almeno il ${Math.round(V.soglia * 100)}%. Boschi e pascoli restano nei totali anche senza riscontro EFFIS. Sugli incendi piccoli EFFIS è meno completo: lì un mancato riscontro pesa meno.${V.nota ? ' <b>' + V.nota + '</b>' : ''}` : 'Confronto non disponibile.';
  $('pTab').innerHTML = '<tbody>' + Object.entries(PAR).map(([k, p]) => `<tr><th scope="row">${p.u}<br><span class="mut">${p.f}</span></th><td>${p.v ? (Array.isArray(p.v) ? p.v.map(x => fmt(x)).join('–') : fmt(p.v, 1)) : 'per classe'}<br><span class="mut">affidabilità ${p.a}</span></td></tr>`).join('') + '</tbody>';
  $('onlyV').onchange = $('onlyP').onchange = list; list(); printable(); home({duration:0});
  const layers = () => {
  map.addSource('conf', {type:'geojson', data:{type:'Feature', geometry:d.confine}});
  map.addSource('a', {type:'geojson', data:d, promoteId:'id'});
  map.addLayer({id:'conf', type:'line', source:'conf', paint:{'line-color':'#fff', 'line-width':1.5, 'line-dasharray':[3, 2], 'line-opacity':.7}});
  map.addLayer({id:'af', type:'fill', source:'a', paint:{'fill-color':['match', ['get', 'gravita'], ...GR.flat(), '#999'], 'fill-opacity':['case', ['boolean', ['feature-state', 'sel'], false], .95, ['get', 'vincolo'], .75, ['==', ['get', 'affidabilita'], 'alta'], .45, .12]}});
  fetch(`data/effis_${C}_${Y}.json`).then(r => r.ok ? r.json() : null).catch(() => null).then(e => { if (!e) return;
    map.addSource('ef', {type:'geojson', data:e});
    map.addLayer({id:'ef', type:'line', source:'ef', paint:{'line-color':'#7ee0ff', 'line-width':1.6, 'line-dasharray':[2, 1.5]}});
    $('efW').hidden = false; $('onlyE').onchange = () => map.setLayoutProperty('ef', 'visibility', $('onlyE').checked ? 'visible' : 'none'); });
  map.addLayer({id:'al', type:'line', source:'a', paint:{'line-color':['case', ['boolean', ['feature-state', 'sel'], false], '#00e5ff', ['get', 'vincolo'], '#fff', 'rgba(255,255,255,.35)'], 'line-width':['case', ['boolean', ['feature-state', 'sel'], false], 3, ['get', 'vincolo'], 1.4, .6]}});
  map.on('click', 'af', e => show(e.features[0].properties.id, false));
  map.on('mouseenter', 'af', () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', 'af', () => map.getCanvas().style.cursor = '');
  list();
  const s = +Q.get('a'); if (s) show(s, true);
  }; map.loaded() ? layers() : map.on('load', layers);
}).catch(e => { console.error(e); $('ans').textContent = 'Non riesco a caricare questa scheda'; $('lead').textContent = 'Controlla la connessione e ricarica la pagina, oppure scegli un altro comune.'; });
$('key').innerHTML = GR.map(g => `<li><i style="--c:${g[1]}"></i>${g[0]}</li>`).join('') + '<li><i style="--c:transparent;box-shadow:0 0 0 2px var(--txt)"></i>con vincolo</li>';

// ---------- panoramica ----------
function dashboard(h) {
  const B = A.filter(p => p.affidabilita == 'alta'), sum = f => B.reduce((s, p) => s + f(p), 0), sum2 = f => [0, 1].map(i => sum(p => f(p)[i]));
  const ha = sum(p => p.ha), haV = sum(p => p.vincolo ? p.ha : 0), comHa = areaHa(D.confine);
  const nb = sum(p => p.E.nb), inB = sum(p => I[p.id]?.edifici_dentro || 0), co2 = sum2(p => p.E.co2), danno = sum2(p => p.E.danno), costo = sum2(p => p.E.costo);
  const urg = sum(p => p.E.urg), skm = sum(p => I[p.id]?.strade_km || 0), n2k = new Set(A.flatMap(p => Object.keys(I[p.id]?.natura2000 || {})));
  const ci = h.comuni.findIndex(c => c[0] == D.comune), det = ci >= 0 ? h.comuni[ci][3] : [], yi = h.years.indexOf(+D.anno);
  const rank = det.length ? det.filter(v => v > det[yi]).length + 1 : 0;
  const haX = A.reduce((s, p) => s + (p.affidabilita == 'alta' ? 0 : p.ha), 0), V = D.validazione;
  const big = [...B].sort((a, b) => b.ha - a.ha)[0];
  HEAD = `Nel ${D.anno} ${/^A/.test(D.comune) ? 'ad' : 'a'} ${D.comune} sono bruciati circa ${fmt(ha)} ettari`; $('ans').innerHTML = HEAD;
  const pct = ha / comHa * 100;
  $('lead').innerHTML = `È il <b>${fmt(pct, pct < 1 ? 1 : 0)}% del territorio comunale</b>${rank == 1 ? ', <b>l\'anno peggiore dal 2001</b>' : ''}. ` +
    (haX ? `Altri ${fmt(haX)} ha su coltivi non sono confermati da EFFIS: spesso sono mietitura, stoppie o arature. Vanno verificati e sono esclusi dai totali. ` : '') +
    `L'incendio più esteso è iniziato il ${dTxt(big.dal)} (${fmt(big.ha)} ha). <b>${fmt(haV)} ettari</b> sono boschi e pascoli: lì scattano i vincoli di legge. ` +
    (Object.keys(I).length ? `${fmt(nb)} edifici si trovano dentro o a meno di 200 m dalle aree bruciate e ${fmt(urg)} ettari di versanti ripidi sono ora esposti a erosione e frane.` : '');
  $('kpi').innerHTML = [[fmt(ha), 'ettari bruciati', `${B.length} aree: boschi, pascoli o confermate da EFFIS`], [fmt(haX), 'ha da verificare', `${A.length - B.length} aree su coltivi`], [fmt(haV), 'ha di boschi e pascoli', 'soggetti a vincolo'],
    [fmt(nb), 'edifici esposti', `${fmt(inB)} dentro le aree`], [fmt(urg), 'ha di versanti a rischio', 'erosione e colate di fango'],
    [`${fmt(co2[0] / 1e3, 0)}–${fmt(co2[1] / 1e3, 0)} mila t`, 'CO₂ emessa', `come ${fmt(co2[0] / PAR.auto.v / 1e3, 0)}–${fmt(co2[1] / PAR.auto.v / 1e3, 0)} mila auto in un anno`],
    [eur(danno), 'danno a boschi e macchia', 'ordine di grandezza'], [eur(costo), 'costo interventi proposti', 'stabilizzazione, ripristino, prevenzione'],
    [fmt(skm, 0) + ' km', 'di strade entro 100 m', NAT ? `${n2k.size} siti Natura 2000 toccati` : 'aree protette: dato non ancora disponibile']]
    .map(k => `<div><b>${k[0]}</b><span>${k[1]}</span><span class="mut">${k[2]}</span></div>`).join('');
  const pc = sum(p => p.n_particelle || 0);
  $('todo').innerHTML = [
    [`Approvare il catasto ${D.anno} delle aree percorse dal fuoco`, `${A.filter(p => p.vincolo).length} aree con vincolo, ${A.some(p => p.n_particelle != null) ? fmt(pc) + ' particelle individuate' : 'particelle da estrarre'}. Pubblicazione all'albo e osservazioni per 30 giorni.`],
    [`Ordinanza di divieto di pascolo e caccia`, `${fmt(haV)} ha di boschi e pascoli, per 10 anni.`],
    [`Mettere in sicurezza i versanti prima delle piogge`, `${fmt(urg)} ha ripidi e bruciati gravemente: ${eur(sum2(p => p.E.iv.find(x => x.k == 'urg' && x.c)?.c || [0, 0]))}.`],
    [`Controllare strade ed edifici esposti`, `${fmt(skm, 0)} km di strade e ${fmt(nb)} edifici: caduta massi, fango, alberi pericolanti.`],
    [`Verificare le aree "da verificare"`, `${A.filter(p => p.affidabilita != 'alta').length} aree su coltivi non confermate da EFFIS: possibile mietitura, stoppie o aratura. Serve un sopralluogo o il confronto delle foto prima/dopo.`],
    [`Prevenzione per la prossima estate`, `Pulizia della fascia di 200 m attorno a ${fmt(nb)} edifici e ordinanza sui terreni incolti entro giugno.`]]
    .map(t => `<li>${t[0]}<small>${t[1]}</small></li>`).join('');
  $('plan').innerHTML = [...B].sort((a, b) => b.E.score - a.E.score).slice(0, 6).map(p => {
    const m = p.E.iv.filter(x => x.k != 'adm')[0] || p.E.iv[0];
    return `<li><button type="button" data-i="${p.id}">Area ${p.id} · ${fmt(p.ha)} ha · ${dTxt(p.dal)}<small>${m ? m.t + ' — ' + m.q : ''}${p.E.costo[1] ? ' · ' + eur(p.E.costo) : ''}</small></button></li>`; }).join('');
  const mon = Array(12).fill(0); B.forEach(p => mon[+p.dal.slice(5, 7) - 1] += p.ha);
  const lcT = {}; B.forEach(p => Object.entries(p.lc).forEach(([k, v]) => lcT[k] = (lcT[k] || 0) + v * p.ha));
  const lcE = Object.entries(lcT).sort((a, b) => b[1] - a[1]);
  $('lcBar').innerHTML = lcE.map(([k, v]) => `<i style="width:${v / ha * 100}%;background:${(LC[k] || ['', '#666'])[1]}"></i>`).join('');
  $('lcLeg').innerHTML = lcE.map(([k, v]) => `<li><i style="--c:${(LC[k] || ['', '#666'])[1]}"></i>${(LC[k] || ['Altro'])[0]} ${fmt(v)} ha</li>`).join('');
  charts = () => { FT.bars($('chM'), mon.slice(4, 11), MESI.slice(4, 11), {f:v => fmt(v), title:'Ettari bruciati per mese'}); if (det.length) FT.bars($('chY'), det, h.years.map(String), {hi:yi, title:'Rilevamenti per anno'}); };
  document.fonts.ready.then(charts);
  if (det.length) {
    $('yrR').textContent = 'dal ' + h.years[0] + ' al ' + h.years.at(-1);
    $('yNote').textContent = `${D.anno}: ${det[yi]} rilevamenti MODIS (l'unico satellite con dati dal 2001: conta meno focolai di quelli usati per la mappa), media ${fmt(det.reduce((a, b) => a + b) / det.length, 0)} l'anno.${rank == 1 ? ' Massimo della serie.' : ` ${rank}° anno peggiore.`}`; }
}

// ---------- elenco ----------
function list() {
  const oV = $('onlyV').checked, oP = $('onlyP').checked;
  const flt = ['all', ...(oV ? [['get', 'vincolo']] : []), ...(oP ? [['in', ['get', 'id'], ['literal', A.filter(p => p.prio == 'alta').map(p => p.id)]]] : [])];
  if (map.getLayer('af')) { map.setFilter('af', flt); map.setFilter('al', flt); }
  $('list').innerHTML = A.filter(p => (!oV || p.vincolo) && (!oP || p.prio == 'alta')).map(p =>
    `<li><button type="button" data-i="${p.id}"><span class="n">${p.id}</span><span>${fmt(p.ha, 1)} ha, ${dt(p.dal)}<br><span class="small mut">${p.vincolo ? 'bosco e pascolo' : 'coltivi'}${p.affidabilita == 'alta' ? '' : ', da verificare'}</span></span><span class="tag ${p.prio == 'alta' ? 'pA' : p.prio == 'media' ? 'pM' : 'pB'}">${p.prio}</span></button></li>`).join('') || '<li class="mut">Nessuna area con questi filtri.</li>';
  $('nA').textContent = `Aree: ${$('list').querySelectorAll('button').length} su ${A.length}`;
}

// ---------- scheda area: resoconto ----------
function show(id, fly) {
  const f = D.features.find(f => f.properties.id == id), p = f.properties, im = I[id], E = p.E;
  const fs = (i, v) => map.getSource('a') && map.setFeatureState({source:'a', id:i}, {sel:v});
  if (sel) fs(sel, false);
  sel = id; fs(id, true);
  const b = bbox(f.geometry);
  if (fly) { still = false; map.fitBounds([[b[0], b[1]], [b[2], b[3]]], {padding:FT.pad(small.matches ? 50 : 60), maxZoom:15, ...calm()}); }
  const lc = Object.entries(p.lc).sort((a, b) => b[1] - a[1]);
  const lcTxt = lc.filter(x => x[1] >= .1).map(([k, v]) => `${(LC[k] || ['altro'])[0].toLowerCase()} (${Math.round(v * 100)}%)`).join(', ');
  const n2k = im ? Object.values(im.natura2000) : [];
  const when = p.dal == p.al ? `il ${dTxt(p.dal)}` : `tra il ${dTxt(p.dal)} e il ${dTxt(p.al)}`;
  const story = [
    `<p>${when.charAt(0).toUpperCase() + when.slice(1)} ${p.dal.slice(0, 4)} il fuoco ha percorso <b>${fmt(p.ha, 1)} ettari</b>${im ? `, tra ${im.quota[0]} e ${im.quota[1]} m di quota` : ''}. Prima dell'incendio c'erano soprattutto ${lcTxt}. I satelliti hanno registrato ${p.focolai} punti di fuoco.</p>`,
    `<p>Gravità <b>${p.gravita}</b>: ${GR_TXT[p.gravita]}.${p.affidabilita != 'alta' ? ' <span class="warn">Area su coltivi non confermata da EFFIS: il segnale può essere mietitura, stoppie o aratura, va verificato con le immagini.</span>' : ''}${p.effis != null ? ` EFFIS (Copernicus) ne conferma il ${Math.round(p.effis * 100)}%${p.ha < 30 && !p.effis ? ', ma sugli incendi piccoli è meno completo' : ''}.` : ''}</p>`,
    im ? `<p>${im.pend_ripida_pct > .2 ? `<b>Il ${Math.round(im.pend_ripida_pct * 100)}% dell'area ha pendenze oltre il 30%</b> (media ${fmt(im.pend_media)}%): senza vegetazione, le prime piogge possono portare via il suolo e causare colate di fango a valle.` : `Pendenze moderate (media ${fmt(im.pend_media)}%): rischio di erosione contenuto.`}
      ${E.nb ? ` <b>${im.edifici_dentro} edifici dentro l'area e ${im.edifici_200m} a meno di 200 m</b>: è la fascia di interfaccia tra vegetazione e abitato, la più pericolosa per le persone.` : ' Nessun edificio nelle vicinanze.'}
      ${im.strade_km > .2 ? ` Coinvolge ${fmt(im.strade_km, 1)} km di strade (${im.strade.filter(n => !/^strade /.test(n)).concat(im.strade.filter(n => /^strade /.test(n))).slice(0, 3).join(', ')}).` : ''}
      ${n2k.length ? ` Ricade nel sito Natura 2000 <b>${n2k.map(n => n[0]).join(', ')}</b> (${fmt(n2k.reduce((s, n) => s + n[1], 0), 1)} ha): area protetta per habitat e specie europee.` : ''}</p>` : '',
    `<p>Emissioni stimate: <b>${fmt(E.co2[0])}–${fmt(E.co2[1])} t di CO₂</b>, quanto ${fmt(E.co2[0] / PAR.auto.v)}–${fmt(E.co2[1] / PAR.auto.v)} auto in un anno.${p.vincolo ? ` Su questi terreni i vincoli di legge durano fino al ${plus(p.dal, 15)}.` : ''}</p>`].join('');
  const rk = (l, t, v) => `<div class="${l}"><b>${t}</b>${v}</div>`;
  const risk = im ? [rk(im.pend_ripida_pct > .3 && E.sev >= .5 ? 'hi' : im.pend_ripida_pct > .15 ? 'me' : 'lo', 'Erosione e frane', `${fmt(E.ripidi, 1)} ha ripidi`),
    rk(im.edifici_dentro > 0 ? 'hi' : im.edifici_200m > 0 ? 'me' : 'lo', 'Case', `${E.nb} edifici esposti`),
    rk(im.strade_km > 1 ? 'hi' : im.strade_km > .2 ? 'me' : 'lo', 'Strade', `${fmt(im.strade_km, 1)} km`),
    rk(n2k.length ? 'hi' : 'lo', 'Natura', n2k.length ? 'area protetta' : (NAT ? 'fuori aree protette' : 'dato non disponibile'))].join('') : '';
  const pc = R ? p.particelle || [] : [], fogli = {}; pc.forEach(([, fg, pa]) => (fogli[fg] = fogli[fg] || []).push(pa));
  $('card').innerHTML = `<div class="head"><h2>Area ${p.id}</h2><span class="tag ${p.prio == 'alta' ? 'pA' : p.prio == 'media' ? 'pM' : 'pB'}">priorità ${p.prio}</span></div>
    <p class="small">${p.dal == p.al ? dt(p.dal) : dt(p.dal) + ' – ' + dt(p.al)} · ${fmt(p.ha, 1)} ha · gravità ${p.gravita}</p>
    <div class="acts"><button class="btn main" type="button" style="flex:1 1 100%;background:var(--txt)" data-do="viewer,${p.id}">Guarda prima e dopo dal satellite</button><a class="btn" href="https://www.google.com/maps/@?api=1&map_action=map&center=${((b[1] + b[3]) / 2).toFixed(5)}%2C${((b[0] + b[2]) / 2).toFixed(5)}&zoom=${Math.max(13, Math.min(18, Math.floor(Math.log2(360 * 3 / Math.max(b[2] - b[0], b[3] - b[1], .001)))))}&basemap=satellite" target="_blank" rel="noopener noreferrer">Google Maps</a><button class="btn" type="button" data-do="hide">Tutte le aree</button></div>
    <section><h3>Cosa è successo</h3>${story}</section>
    ${(() => { const L = S.filter(a => (a.aree || []).includes(p.id)); return L.length ? `<section><h3>Cosa hanno riportato i giornali</h3><ol class="src2">${L.map(art).join('')}</ol>${bib(L)}</section>` : ''; })()}
    <section><h3>Rischi</h3><div class="risk">${risk || '<p>Dati di impatto non disponibili.</p>'}</div></section>
    <section><h3>Interventi proposti</h3><table>${E.iv.map(x => `<tr><td>${x.t}<br><span class="small mut">${x.q} · ${x.w}</span></td><td>${x.c ? (x.c[1] ? eur(x.c) : 'atto amministrativo') : 'da sopralluogo'}</td></tr>`).join('')}
      <tr><td><b>Totale stimato</b></td><td><b>${E.costo[1] ? eur(E.costo) : 'nessun costo'}</b></td></tr></table></section>
    <section><h3>Stima dei danni</h3><table>
      <tr><td>Danno a boschi e macchia<br><span class="small mut">ordine di grandezza, vedi Metodo e fonti</span></td><td>${E.danno[1] ? eur(E.danno) : 'nessuno'}</td></tr>
      <tr><td>Biomassa bruciata</td><td>${fmt(E.co2[0] / PAR.co2.v)}–${fmt(E.co2[1] / PAR.co2.v)} t</td></tr>
      <tr><td>Coltivi bruciati<br><span class="small mut">da quantificare con le denunce degli agricoltori</span></td><td>${fmt((p.lc[40] || 0) * p.ha, 1)} ha</td></tr></table></section>
    <section><h3>Vincoli di legge</h3>${p.vincolo ? `<table><tr><td>Destinazione d'uso immutabile</td><td>fino al ${plus(p.dal, 15)}</td></tr><tr><td>Divieto di costruire, pascolo e caccia</td><td>fino al ${plus(p.dal, 10)}</td></tr><tr><td>Niente rimboschimenti pubblici non autorizzati</td><td>fino al ${plus(p.dal, 5)}</td></tr></table>`
      : `<p class="small mut">Prevalgono coltivi (bosco e pascolo ${Math.round(p.bosco_pascolo * 100)}%): vincoli da valutare particella per particella.</p>`}</section>
    <section><h3>Copertura del suolo</h3><div class="mix">${lc.map(([k, v]) => `<i style="width:${v * 100}%;background:${(LC[k] || ['', '#666'])[1]}"></i>`).join('')}</div>
    <ul class="key left">${lc.map(([k, v]) => `<li><i style="--c:${(LC[k] || ['', '#666'])[1]}"></i>${(LC[k] || ['Altro'])[0]} ${Math.round(v * 100)}%</li>`).join('')}</ul></section>
    <section><h3>Particelle catastali${p.n_particelle == null ? '' : ` (${p.n_particelle})`}</h3>${p.n_particelle == null ? '<p>Non ancora estratte per questa bozza.</p>' : R ? `<div class="parc">${Object.entries(fogli).map(([fg, ps]) => `<b>Foglio ${fg}</b>: ${ps.join(', ')}`).join('<br>') || 'nessuna'}</div>` : lockBox()}</section>`;
  $('ans').textContent = `Area ${p.id}: ${fmt(p.ha, 1)} ettari bruciati`; $('lead').hidden = $('tabs').hidden = $('pan').hidden = true; $('card').hidden = false;
  if (fly !== null) { if (small.matches) (fly ? $('mapw') : $('card')).scrollIntoView({block:fly ? 'start' : 'nearest'}); else $('data').scrollTop = 0; }
}
function hide() { $('card').hidden = true; $('lead').hidden = $('tabs').hidden = $('pan').hidden = false; $('ans').innerHTML = HEAD; home(calm()); if (!small.matches) $('data').scrollTop = 0; if (sel) map.setFeatureState({source:'a', id:sel}, {sel:false}); sel = null; }

// ---------- visore prima/dopo: scarica solo il riquadro dell'area dai file Sentinel-2 (COG) ----------
let V = null, vwN = 0;   // vwN cambia a ogni apertura o chiusura: i download di un'area precedente vengono ignorati
const vwSide = {pre: ['cA', 'wA', 'dA', 'lA'], post: ['cB', 'wB', 'dB', 'lB']};
function vwBusy(k, on) { const [c, w] = vwSide[k]; $(w).hidden = !on; $('vw').querySelectorAll(`[data-do$=",${c}"],[data-do="save,${c},${k == 'pre' ? 'prima' : 'dopo'}"]`).forEach(b => b.disabled = on || !V); }
function vwBlank(k) { const cv = $(vwSide[k][0]), c = cv.getContext('2d'); c.setLineDash([]); c.fillStyle = '#141518'; c.fillRect(0, 0, cv.width, cv.height); }
function vwOff() { vwN++; $('vw').style.display = 'none'; $('card').querySelector('[data-do^=viewer]')?.focus(); }
async function stac(lon, lat, from, to) {
  const r = await fetch('https://earth-search.aws.element84.com/v1/search', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({
    collections:['sentinel-2-l2a'], intersects:{type:'Point', coordinates:[lon, lat]}, datetime:`${from}T00:00:00Z/${to}T23:59:59Z`,
    query:{'eo:cloud_cover':{lt:15}}, limit:60, sortby:[{field:'properties.datetime', direction:'asc'}]})});
  return (await r.json()).features.filter(f => f.assets.visual);
}
async function viewer(id) {
  const n = ++vwN; V = null;
  for (const k of ['pre', 'post']) { const [c, , d, l] = vwSide[k]; $(c).style.visibility = 'hidden'; $(d).textContent = $(l).textContent = ''; vwBusy(k, true); }
  $('sl').style.visibility = 'hidden';
  const f = D.features.find(f => f.properties.id == id), p = f.properties;
  $('vw').style.display = 'flex'; $('vX').focus(); $('vT').textContent = `Area ${id} — ${fmt(p.ha, 1)} ha, incendio del ${dt(p.dal)}`; $('vst').textContent = 'Cerco le immagini…';
  const b = bbox(f.geometry), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  const stop = t => { vwBusy('pre', false); vwBusy('post', false); $('vst').textContent = t; };
  let pre, post;
  try { [pre, post] = await Promise.all([stac(cx, cy, day(p.dal, -45), day(p.dal, -1)), stac(cx, cy, day(p.al, 1), day(p.al, 45))]); }
  catch { if (n == vwN) stop('Non riesco a cercare le immagini. Controlla la connessione e riprova.'); return; }
  if (n != vwN) return;
  if (!pre.length || !post.length) return stop('Nessuna immagine limpida disponibile in quel periodo.');
  const u = coords(f.geometry).map(c => proj4('EPSG:4326', UTM, c)), xs = u.map(c => c[0]), ys = u.map(c => c[1]);
  const m = Math.max(400, (Math.max(...xs) - Math.min(...xs)) * .25, (Math.max(...ys) - Math.min(...ys)) * .25);
  V = {id, f, n, t: {pre: 0, post: 0}, pre: pre.reverse(), post, i: {pre: 0, post: 0}, box: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m]};
  const [x0, y0, x1, y1] = V.box, w0 = Math.round((x1 - x0) / 10), h0 = Math.round((y1 - y0) / 10), s = Math.min(1, 2000 / Math.max(w0, h0));
  V.W = Math.round(w0 * s); V.H = Math.round(h0 * s);
  const z = Math.min(cmp.clientWidth / V.W, cmp.clientHeight / V.H);
  for (const k of ['pre', 'post']) { const cv = $(vwSide[k][0]); cv.width = V.W; cv.height = V.H; cv.style.width = V.W * z + 'px'; cv.style.height = V.H * z + 'px'; vwBlank(k); cv.style.visibility = ''; }
  $('sl').style.visibility = ''; { const r = $('cB').getBoundingClientRect(); slide({clientX: r.left + r.width / 2}); }
  await Promise.all([draw('pre'), draw('post')]);
}
async function step(k, d) { if (!V) return; const n = V[k].length, i = V.i[k] + d; if (i < 0 || i >= n) return; V.i[k] = i; await draw(k); }
async function draw(k) {
  const v = V, t = ++v.t[k], old = () => v != V || v.n != vwN || t != v.t[k];   // old(): nel frattempo è stata chiesta un'altra area o data
  const it = v[k][v.i[k]], cv = $(k == 'pre' ? 'cA' : 'cB'), [x0, y0, x1, y1] = v.box, {W, H} = v;
  vwBlank(k); vwBusy(k, true);
  $(k == 'pre' ? 'dA' : 'dB').textContent = ' ' + dt(it.properties.datetime.slice(0, 10)) + ` (${Math.round(it.properties['eo:cloud_cover'])}% nubi) `;
  $(k == 'pre' ? 'lA' : 'lB').textContent = (k == 'pre' ? 'Prima · ' : 'Dopo · ') + dt(it.properties.datetime.slice(0, 10));
  $('vst').textContent = 'Scarico il riquadro…';
  try {
    const tif = await GeoTIFF.fromUrl(it.assets.visual.href);
    const r = await tif.readRasters({bbox:[x0, y0, x1, y1], width:W, height:H, interleave:true, resampleMethod:'bilinear'});
    if (old()) return;
    const im = new ImageData(W, H); for (let i = 0, j = 0; i < r.length; i += 3, j += 4) { im.data[j] = r[i]; im.data[j + 1] = r[i + 1]; im.data[j + 2] = r[i + 2]; im.data[j + 3] = 255; }
    const c = cv.getContext('2d'); c.putImageData(im, 0, 0);
    c.strokeStyle = '#00e5ff'; c.lineWidth = Math.max(1.5, W / 700); c.setLineDash([6, 4]);
    const g = V.f.geometry; (g.type == 'Polygon' ? [g.coordinates] : g.coordinates).forEach(pol => pol.forEach(ring => { c.beginPath();
      ring.forEach((pt, i) => { const [x, y] = proj4('EPSG:4326', UTM, pt); const px = (x - x0) / (x1 - x0) * W, py = (y1 - y) / (y1 - y0) * H; i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.stroke(); }));
    c.setLineDash([]); c.font = `${Math.max(11, W / 70)}px Rethink Sans, system-ui`; const tx = `Sentinel-2 · ${dt(it.properties.datetime.slice(0, 10))} · Fire Tracker Sicilia · elaborazione sperimentale`;
    c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, H - Math.max(11, W / 70) * 1.8, c.measureText(tx).width + 16, Math.max(11, W / 70) * 1.8); c.fillStyle = '#fff'; c.fillText(tx, 8, H - Math.max(11, W / 70) * .55);
    vwBusy(k, false);
    if ($('wA').hidden && $('wB').hidden) $('vst').textContent = `${W}×${H} px · ${fmt((x1 - x0) / 1000, 1)}×${fmt((y1 - y0) / 1000, 1)} km`;
  } catch (e) { if (old()) return; vwBusy(k, false); $('vst').textContent = 'Errore nel caricare l\'immagine: ' + e.message; }
}
const cmp = $('cmp'); let drag = false;
const slide = e => { const r = $('cB').getBoundingClientRect(), x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
  $('cA').style.clipPath = `inset(0 ${100 - x * 100}% 0 0)`; $('sl').style.left = (r.left - cmp.getBoundingClientRect().left + x * r.width) + 'px'; };
cmp.onpointerdown = e => { drag = true; cmp.setPointerCapture(e.pointerId); slide(e); }; cmp.onpointerup = cmp.onpointercancel = () => drag = false; cmp.onpointermove = e => drag && slide(e);
function save(c, nm) { $(c).toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${C}_${Y}_area${V.id}_${nm}_${(nm == 'prima' ? $('dA') : $('dB')).textContent.trim().slice(0, 10).replaceAll('/', '-')}.png`; a.click(); }); }
function tab(c) { $(c).toBlob(b => window.open(URL.createObjectURL(b), '_blank')); }

// ---------- dati catastali riservati: file cifrato AES-256-GCM, chiave per comune ----------
let R = false;
async function unlock(k) {
  const e = await fetch(`data/riservato_${C}_${Y}.json`).then(r => r.json()), b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(k.trim()), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({name:'PBKDF2', salt:b(e.salt), iterations:e.iter, hash:'SHA-256'}, km, {name:'AES-GCM', length:256}, false, ['decrypt']);
  const par = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM', iv:b(e.iv)}, key, b(e.ct))));
  A.forEach(p => p.particelle = clean(par[p.id] || [])); R = true; printable();   // chiave solo in memoria, mai salvata
}
async function tryUnlock() { $('kMsg').textContent = 'Verifico…';
  try { await unlock($('kIn').value); if (sel) show(sel, null); } catch (_) { $('kMsg').textContent = 'Chiave non valida.'; } }
function ask(then) { const k = prompt('Chiave di accesso ai dati catastali del Comune'); if (k) unlock(k).then(then).catch(() => alert('Chiave non valida.')); }
const lockBox = () => `<p class="small">Riservate all'amministrazione comunale. Inserisci la chiave di accesso.</p>
  <div class="acts"><input class="field" id="kIn" aria-label="Chiave di accesso" type="password" autocomplete="off" placeholder="Chiave di accesso" data-enter="tryUnlock" style="flex:2 1 160px;width:auto;min-width:0"><button class="btn" type="button" data-do="tryUnlock">Sblocca</button></div><p class="small warn" id="kMsg" role="status"></p>`;

// ---------- documenti ----------
function rows() {
  const r = [['area', 'priorita', 'data_inizio', 'data_fine', 'ettari_area', 'gravita', 'bosco_pascolo_pct', 'vincolo', 'affidabilita', 'codice_comune', 'foglio', 'particella', 'edificazione_vietata_fino', 'destinazione_immutabile_fino']];
  A.forEach(p => (p.particelle?.length ? p.particelle : [['', '', '']]).forEach(([cc, fg, pa]) =>
    r.push([p.id, p.prio, p.dal, p.al, p.ha, p.gravita, Math.round(p.bosco_pascolo * 100), p.vincolo ? 'si' : 'da valutare', p.affidabilita, cc, fg, pa, p.vincolo ? plus(p.dal, 10) : '', p.vincolo ? plus(p.dal, 15) : ''])));
  return r;
}
function dl(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; a.click(); }
const AVV = 'BOZZA SPERIMENTALE da dati satellitari (Sentinel-2, NASA FIRMS) - non è il catasto ufficiale del Comune - da validare con i rilievi del Corpo Forestale';
$('bCsv').onclick = () => A.every(p => p.n_particelle == null) ? alert('Particelle catastali non ancora estratte per questa bozza.') : R ? csv() : ask(csv);
const csv = () => dl(`catasto_incendi_${C}_${Y}.csv`, '﻿' + AVV + '\n' + rows().map(r => r.join(';')).join('\n'), 'text/csv');
$('bGeo').onclick = () => dl(`aree_percorse_${C}_${Y}.geojson`, JSON.stringify({type:'FeatureCollection', avviso:AVV, features:D.features.map(f => ({...f, properties:{...f.properties, E:undefined}}))}), 'application/geo+json');
function printable() {
  $('print').innerHTML = `<h1>Comune di ${D.comune} — Aree percorse dal fuoco ${D.anno} (bozza)</h1>
    <p><b>${AVV}.</b> Elaborazione automatica ai sensi dell'art. 10 L. 353/2000. Aree: ${A.length}, ettari: ${fmt(A.reduce((s, p) => s + p.ha, 0), 1)}, di cui ${fmt(A.reduce((s, p) => s + (p.affidabilita == 'alta' ? 0 : p.ha), 0), 1)} su coltivi da verificare (non confermati da EFFIS).</p>
    <table><tr><th>Area</th><th>Data</th><th>Ettari</th><th>Bosco/pascolo</th><th>Vincolo</th><th>Particelle (foglio: particelle)</th></tr>
    ${A.map(p => { const fo = {}; (p.particelle || []).forEach(([, fg, pa]) => (fo[fg] = fo[fg] || []).push(pa));
      return `<tr><td>${p.id}</td><td>${dt(p.dal)}</td><td>${fmt(p.ha, 1)}</td><td>${Math.round(p.bosco_pascolo * 100)}%</td><td>${p.vincolo ? 'sì, fino al ' + plus(p.dal, 15) : 'da valutare'}</td><td>${Object.entries(fo).map(([f, ps]) => `F.${f}: ${ps.join(', ')}`).join('; ')}</td></tr>`; }).join('')}</table>`;
}

// pulsanti: niente codice dentro l'HTML, così la regola di sicurezza (CSP) può vietare ogni script estraneo
[$('plan'), $('list')].forEach(l => l.onclick = e => { const b = e.target.closest('[data-i]'); if (b) show(+b.dataset.i, true); });
addEventListener('ft-tema', () => { if (map.getLayer('sat')) map.setPaintProperty('sat', 'raster-brightness-max', sky()); charts(); });
let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; charts(); } });
const ACT = {print: () => print(), vwOff, hide, save, step, tab, tryUnlock, viewer};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return;
  const [f, ...a] = b.dataset.do.split(','); ACT[f]?.(...a.map(x => /^-?\d+$/.test(x) ? +x : x)); });
document.addEventListener('keydown', e => { if (e.key == 'Escape' && $('vw').style.display == 'flex') return vwOff(); if (e.key == 'Enter' && e.target.dataset?.enter) ACT[e.target.dataset.enter]?.(); });
