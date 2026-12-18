const $ = id => document.getElementById(id);
const FWI_C = [[5.2,'Molto basso','#4caf50'],[11.2,'Basso','#cddc39'],[21.3,'Moderato','#ffc107'],[38,'Alto','#ff7043'],[50,'Molto alto','#d32f2f'],[1e9,'Estremo','#b04bd6']];
const PRI_C = [['Bassa','#3d6b4a'],['Media','#ffc107'],['Alta','#ff5a1f'],['Massima','#b04bd6']];
const HIST_L = ['bassa','media','alta'];
const fcls = v => FWI_C.findIndex(c => v < c[0]);
const pcls = s => s >= 6 ? 3 : s >= 4 ? 2 : s >= 2 ? 1 : 0;
const dayFmt = d => new Date(d + 'T12:00Z').toLocaleDateString('it-IT', {weekday:'short', day:'numeric', timeZone:'Europe/Rome'});

const map = new maplibregl.Map({container:'map', maxPitch:0, dragRotate:false, touchPitch:false, center:[14.1, 37.55], zoom:7.4, style:{version:8, sources:{
  sat: FT.sat},
  layers:[{id:'sat', type:'raster', source:'sat', paint:{'raster-contrast':-.15, 'raster-brightness-max':.5, 'raster-saturation':-.7}}]}});
map.addControl(new maplibregl.NavigationControl({showCompass:false}), 'top-right');
FT.enhance(map, {flat:true});
new ResizeObserver(() => map.resize()).observe($('map'));

const ML_C = [[.5,'Molto bassa','#3d6b4a'],[1,'Bassa','#8bc34a'],[2,'Media','#ffc107'],[5,'Alta','#ff7043'],[10,'Molto alta','#d32f2f'],[1e9,'Estrema','#b04bd6']];
const mcls = r => ML_C.findIndex(c => r < c[0]);
const FEAT_IT = {tmax:'temperatura', rhmin:'umidità', wmax:'vento', prec:'pioggia', ffmc:'secchezza combustibile fine', dmc:'secchezza strato organico', dc:'siccità profonda',
  isi:'indice di propagazione', bui:'combustibile disponibile', fwi:'FWI', dry_days:'giorni senza pioggia', lat:'latitudine', lon:'longitudine', elev:'quota', area_km2:'superficie',
  log_dens:'densità abitativa', hist_rate:'storico del comune', doy:'periodo dell\'anno', weekday:'giorno della settimana', festivo:'weekend/festivi',
  temp_7g:'temperatura della settimana', pioggia_30g:'pioggia del mese', fwi_anomalia:'FWI rispetto alle ultime due settimane', stagione_comune:'stagione tipica del comune', inneschi_30g:'inneschi recenti nel comune', inneschi_365g:'inneschi dell\'ultimo anno', regione_3g:'inneschi recenti in Sicilia', vicini_7g:'inneschi recenti nei comuni vicini'};
Promise.all(['forecast.json', 'history.json', 'comuni.geojson', 'demo_rischio.json'].map(f => fetch('data/' + f).then(r => r.json()))
  .concat(fetch('data/model.json').then(r => r.ok ? r.json() : null).then(m => m && m.attendibilita ? m : null).catch(() => null), new Promise(r => map.once('style.load', r))))
.then(([LIVE, H, G, DEMO, M]) => {
  // tre viste: oggi (pubblica, solo meteo), demo (luglio 2023, completa), enti (previsione di oggi completa, con chiave)
  let view = 'oggi', F = LIVE, full = false, P = null;
  delete LIVE.p;
  if (M) {
    const it = v => v.toLocaleString('it-IT'), pc = v => Math.round(v * 100) + '%', A = M.metrics;
    $('mlBox').hidden = false; $('mlTest').textContent = `${M.test}, ${it(M.n_test_ign)} casi con innesco`;
    $('mlN').textContent = `${it(Math.round(M.casi / 1e5) / 10)} milioni di casi, ${it(M.inneschi)} con innesco`;
    $('mlTab').innerHTML = '<tr style="color:var(--txt)"><td></td><td>39 comuni al giorno</td><td>Top 10%</td><td>AUROC</td></tr>' + Object.entries(A).map(([k, v]) =>
      `<tr><td>${k}</td><td>${pc(v.giorno10)}</td><td>${pc(v.top10)}</td><td>${it(v.auroc)}</td></tr>`).join('');
    $('att').innerHTML = `<b>Attendibilità: ${pc(A['Modello ML'].giorno10)}.</b> Nella verifica ${M.test}, è la quota di inneschi partiti nei 39 comuni che il modello metteva ogni giorno in cima. Col solo meteo: ${pc(A['Solo meteo (FWI)'].giorno10)}. A caso: 10%.`;
    $('mlImp').textContent = M.importance.slice(0, 5).map(([k]) => FEAT_IT[k] || k).join(', ');
  }
  const ratio = (i, d) => F.p[i][d] / M.base_rate;
  const rel = p => { const a = M.attendibilita.find(a => p < a.a) || M.attendibilita.at(-1), v = a.inneschi / a.casi * 100, f = x => (x * 100).toLocaleString('it-IT');
    return `nella verifica, quando indicava tra ${f(a.da)} e ${f(a.a)}% il fuoco è partito ${v.toLocaleString('it-IT', {maximumFractionDigits:v < 10 ? 1 : 0})} volte su 100 (${a.casi.toLocaleString('it-IT')} casi)`; };
  const C = H.comuni, n = C.length, sorted = C.map(c => c[4]).sort((a, b) => b - a);
  FT.search(map, C.map(c => c[0]), G, i => show(i));
  const t10 = sorted[Math.floor(n * .1)], t40 = sorted[Math.floor(n * .4)];
  const hist = C.map(c => c[4] > t10 ? 2 : c[4] > t40 ? 1 : 0);
  let day = 0, mode = 'F', sel = -1;
  const RUN = 'Previsione aggiornata il ' + new Date(LIVE.run).toLocaleString('it-IT', {day:'numeric', month:'long', hour:'2-digit', minute:'2-digit', timeZone:'Europe/Rome'});
  const today = i => view !== 'demo' && F.days[i] === new Date().toLocaleDateString('sv', {timeZone:'Europe/Rome'});
  const dayLbl = i => today(i) ? 'oggi' : dayFmt(F.days[i]).split(' ')[0];
  function setView(v) {
    view = v; const locked = v === 'enti' && !P;
    F = v === 'demo' ? DEMO : v === 'enti' && P ? {...LIVE, p:P} : LIVE; full = v === 'demo' || (v === 'enti' && !!P);
    mode = full && M ? 'M' : 'F'; day = v === 'demo' ? 2 : 0;
    [...$('views').children].forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); });
    $('run').textContent = v === 'demo' ? 'Sicilia, 22–28 luglio 2023' : RUN;
    $('demoBox').hidden = v !== 'demo'; $('lock').hidden = !locked; $('body').hidden = locked; $('modes').hidden = !full;
    $('topT').hidden = $('top').hidden = !full; $('tips').hidden = full; $('att').hidden = !full || !M; $('mM').hidden = !M;
    $('days').innerHTML = F.days.map((d, i) => `<button data-i="${i}">${dayLbl(i)}<b>${dayFmt(d).split(' ')[1]}</b></button>`).join('');
    map.setLayoutProperty('ign', 'visibility', v === 'demo' ? 'visible' : 'none');
    if (locked && sel >= 0) $('close').onclick();
    render();
  }
  async function unlock(k) {
    const r = await fetch('data/previsione_enti.json', {cache:'no-store'}); if (!r.ok) throw 'file';
    const e = await r.json(), b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), S = crypto.subtle;
    const km = await S.importKey('raw', new TextEncoder().encode(k.trim()), 'PBKDF2', false, ['deriveKey']);
    const kk = await S.deriveKey({name:'PBKDF2', salt:b(e.salt), iterations:e.iter, hash:'SHA-256'}, km, {name:'AES-GCM', length:256}, false, ['decrypt']);
    let raw = null; for (const w of e.keys) try { raw = await S.decrypt({name:'AES-GCM', iv:b(w.iv)}, kk, b(w.ct)); break; } catch { /* copia di un altro ente */ }
    if (!raw) throw 'chiave';
    const d = JSON.parse(new TextDecoder().decode(await S.decrypt({name:'AES-GCM', iv:b(e.iv)}, await S.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), b(e.ct))));
    if (d.days[0] !== LIVE.days[0] || d.p.length !== n) throw 'date';
    P = d.p;   // chiave e previsione restano solo in memoria: ricaricando la pagina vanno reinserite
  }
  $('lockF').onsubmit = async ev => { ev.preventDefault(); const bt = $('lockF').querySelector('button'); if (!$('lockK').value.trim()) return;
    bt.disabled = true; $('lockM').textContent = 'Verifico la chiave…';
    try { await unlock($('lockK').value); $('lockK').value = ''; $('lockM').textContent = ''; if (view === 'enti') setView('enti'); }
    catch (x) { $('lockM').textContent = x === 'chiave' ? 'Chiave non valida o disattivata.' : x === 'date' ? 'La previsione riservata è in aggiornamento: ricarica la pagina tra qualche minuto.' : 'Previsione riservata non disponibile al momento. Riprova più tardi.'; }
    bt.disabled = false; };
  $('views').onclick = e => { const b = e.target.closest('button'); if (b) setView(b.dataset.v); }; $('goDemo').onclick = () => setView('demo');

  map.addSource('com', {type:'geojson', data:G});
  map.addLayer({id:'fill', type:'fill', source:'com', paint:{'fill-color':['coalesce',['feature-state','c'],'#000'], 'fill-opacity':.7}});
  map.addLayer({id:'line', type:'line', source:'com', paint:{'line-color':['case',['boolean',['feature-state','sel'],false],'#fff','rgba(0,0,0,.35)'],
    'line-width':['case',['boolean',['feature-state','sel'],false],2.5,.5]}});

  // demo: un punto dove il satellite ha visto partire il fuoco (centro del comune, non la posizione esatta)
  const ctr = G.features.map(f => { const r = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]).sort((a, b) => b.length - a.length)[0], xs = r.map(p => p[0]), ys = r.map(p => p[1]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; });
  map.addSource('ign', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  map.addLayer({id:'ign', type:'circle', source:'ign', layout:{visibility:'none'}, paint:{'circle-radius':['interpolate', ['linear'], ['zoom'], 6, 4, 9, 8], 'circle-color':'#fff', 'circle-stroke-color':'#111', 'circle-stroke-width':2}});

  function render() {
    [...$('days').children].forEach((b, i) => b.classList.toggle('on', i === day));
    $('mF').classList.toggle('on', mode === 'F'); $('mP').classList.toggle('on', mode === 'P'); $('mM').classList.toggle('on', mode === 'M');
    const fc = F.fwi.map(f => fcls(f[day])), pc = fc.map((c, i) => pcls(c + hist[i])), mc = full && M ? F.p.map((_, i) => mcls(ratio(i, day))) : [];
    const col = i => mode === 'F' ? FWI_C[fc[i]][2] : mode === 'P' ? PRI_C[pc[i]][1] : ML_C[mc[i]][2];
    for (let i = 0; i < n; i++) map.setFeatureState({source:'com', id:i}, {c: col(i)});
    const classes = mode === 'F' ? FWI_C.map(c => [c[1], c[2]]) : mode === 'P' ? PRI_C : ML_C.map(c => [c[1], c[2]]), k = mode === 'F' ? fc : mode === 'P' ? pc : mc;
    $('leg').innerHTML = classes.map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('');
    $('dist').innerHTML = classes.map(([l, c], j) => { const m = k.filter(x => x === j).length; return m ? `<i style="width:${m / n * 100}%;background:${c}" title="${l}: ${m}"></i>` : ''; }).join('');
    const order = [...Array(n).keys()].sort((a, b) => mode === 'F' ? F.fwi[b][day] - F.fwi[a][day] : mode === 'M' ? F.p[b][day] - F.p[a][day] : (pc[b] - pc[a]) || (F.fwi[b][day] - F.fwi[a][day]));
    $('topT').textContent = mode === 'F' ? 'Comuni con pericolo più alto' : mode === 'M' ? 'Comuni con probabilità più alta' : 'Comuni con priorità più alta';
    const tag = i => mode === 'F' ? `<span class="tag" style="background:${FWI_C[fc[i]][2]}">${Math.round(F.fwi[i][day])}</span>`
      : mode === 'M' ? `<span class="tag" style="background:${ML_C[mc[i]][2]}">×${ratio(i, day).toFixed(1).replace('.', ',')}</span>`
      : `<span class="tag" style="background:${PRI_C[pc[i]][1]}">${PRI_C[pc[i]][0]}</span>`;
    $('top').innerHTML = order.slice(0, 10).map(i => `<li data-i="${i}"><span>${C[i][0]} <small style="color:var(--mut)">${C[i][1]}</small></span>${tag(i)}</li>`).join('');
    const hit = $('hit'); hit.hidden = view !== 'demo';
    if (view === 'demo') { const ig = F.ign[day], on = [...ig.keys()].filter(i => ig[i]), t = Math.round(n * .1), got = order.slice(0, t).filter(i => ig[i]).length;
      map.getSource('ign').setData({type:'FeatureCollection', features:on.map(i => ({type:'Feature', properties:{}, geometry:{type:'Point', coordinates:ctr[i]}}))});
      hit.innerHTML = on.length ? `<b>Com'è andata:</b> il satellite ha visto partire il fuoco in <b>${on.length} comuni</b> (punti bianchi). <b>${got}</b> ${got === 1 ? 'era' : 'erano'} tra i ${t} indicati come più a rischio; tirando a caso sarebbero stati circa ${Math.round(on.length * .1) || 'meno di 1'}.`
        : `<b>Com'è andata:</b> quel giorno il satellite non ha visto nuovi inneschi.`;
      [...$('top').children].forEach(li => ig[+li.dataset.i] && li.querySelector('span').insertAdjacentHTML('beforeend', ' <span class="ig">● innesco</span>')); }
    if (sel >= 0) show(sel);
  }
  function show(i) {
    if (sel >= 0 && sel !== i) map.setFeatureState({source:'com', id:sel}, {sel:false});
    sel = i; map.setFeatureState({source:'com', id:i}, {sel:true});
    const v = F.fwi[i][day], fc = fcls(v), pc = pcls(fc + hist[i]);
    $('cName').textContent = C[i][0]; $('cSub').textContent = `Provincia ${C[i][1]} · ${dayFmt(F.days[day])}`;
    $('cF').textContent = Math.round(v); $('cFc').textContent = FWI_C[fc][1]; $('cFc').style.background = FWI_C[fc][2];
    $('cP').hidden = !full; $('cH').textContent = view === 'demo' ? 'Pericolo dal 22 al 28 luglio 2023' : 'Pericolo nei prossimi 7 giorni';
    $('cP').textContent = 'Priorità ' + PRI_C[pc][0].toLowerCase(); $('cP').style.background = PRI_C[pc][1];
    $('cM').innerHTML = full && M ? `Modello ML: probabilità di innesco <b>${(F.p[i][day] * 100).toLocaleString('it-IT', {maximumFractionDigits:1})}%</b> · <b>×${ratio(i, day).toFixed(1).replace('.', ',')}</b> la media siciliana<br><small style="color:var(--mut)">Attendibilità: ${rel(F.p[i][day])}.</small>` : '';
    $('cT').textContent = F.tmax[i][day] + '°'; $('cRH').textContent = F.rhmin[i][day] + '%'; $('cW').textContent = F.wmax[i][day] + ' km/h';
    $('cHist').textContent = `Propensione storica ${HIST_L[hist[i]]}: ${C[i][4]} inneschi stimati e incendi in ${C[i][3].filter(x => x).length} anni su ${H.years.length} (${H.years[0]}–${H.years.at(-1)}).`;
    $('cLink').href = 'storico.html?c=' + i; $('card').style.display = 'block';
    const cv = $('cCh'), w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d'), vals = F.fwi[i], m = Math.max(40, ...vals), bw = w / 7;
    cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; g.scale(devicePixelRatio, devicePixelRatio);
    g.font = '10px system-ui'; g.textAlign = 'center';
    vals.forEach((x, j) => { const bh = Math.max(2, x / m * (h - 26)); g.globalAlpha = j === day ? 1 : .55; g.fillStyle = FWI_C[fcls(x)][2];
      g.fillRect(j * bw + 3, h - 12 - bh, bw - 6, bh); g.globalAlpha = 1; g.fillStyle = '#e9e6e1'; g.fillText(Math.round(x), j * bw + bw / 2, h - 15 - bh);
      g.fillStyle = '#8d8a85'; g.fillText(dayLbl(j), j * bw + bw / 2, h - 1); });
  }
  $('days').onclick = e => { const b = e.target.closest('button'); if (b) { day = +b.dataset.i; render(); } };
  $('mF').onclick = () => { mode = 'F'; render(); }; $('mP').onclick = () => { mode = 'P'; render(); }; $('mM').onclick = () => { mode = 'M'; render(); };
  $('top').onclick = e => { const li = e.target.closest('li'); if (li) show(+li.dataset.i); };
  map.on('click', 'fill', e => show(e.features[0].id));
  map.on('mouseenter', 'fill', () => map.getCanvas().style.cursor = 'pointer');
  map.on('mouseleave', 'fill', () => map.getCanvas().style.cursor = '');
  $('close').onclick = () => { $('card').style.display = 'none'; map.setFeatureState({source:'com', id:sel}, {sel:false}); sel = -1; };
  setView(location.hash === '#demo' ? 'demo' : location.hash === '#enti' ? 'enti' : 'oggi');
});
