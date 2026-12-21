const $ = id => document.getElementById(id);
const LV = ['molto basso', 'basso', 'moderato', 'alto', 'molto alto', 'estremo'], LVF = ['molto bassa', 'bassa', 'media', 'alta', 'molto alta', 'estrema'], PRI = ['bassa', 'media', 'alta', 'massima'];
const PK = [1, 2, 4, 5];   // colore di ogni priorità nella scala a sei livelli
const fcls = v => [5.2, 11.2, 21.3, 38, 50].filter(c => v >= c).length, mcls = r => [.5, 2, 5, 12, 25].filter(c => r >= c).length, pcls = s => s >= 6 ? 3 : s >= 4 ? 2 : s >= 2 ? 1 : 0;
const up = s => s[0].toUpperCase() + s.slice(1), num = (v, d = 0) => v.toLocaleString('it-IT', {maximumFractionDigits:d});
const {css, esc, small} = FT;
const fmt = (d, o) => new Date(d + 'T12:00Z').toLocaleDateString('it-IT', {timeZone:'Europe/Rome', ...o});
const HOME = [[12.35, 36.6], [15.72, 38.84]];
const map = FT.map({maxPitch:0, dragRotate:false, touchPitch:false, bounds:HOME, fitBoundsOptions:{padding:FT.pad(16)}, maxBounds:[[5, 31.5], [23, 43.5]], maxZoom:13,
  style:{version:8, glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources:{sat:FT.sat}, layers:[{id:'sea', type:'background', paint:{'background-color':css('--sea')}},
    {id:'sat', type:'raster', source:'sat', paint:FT.tone()}]}});
map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
let still = true; map.on('movestart', e => { if (e.originalEvent) still = false; });
const home = (o = {}) => { still = true; map.fitBounds(HOME, {padding:FT.pad(16), ...o}); };
let zoomed = false;
const ro = new ResizeObserver(() => { map.resize(); if (still && !zoomed) home({duration:0}); }); ro.observe($('map')); ro.observe(document.querySelector('.under'));

const get = f => fetch('data/' + f).then(r => { if (!r.ok) throw Error(f); return r.json(); });
Promise.all([get('forecast.json'), get('history.json'), get('comuni.geojson'), get('demo_rischio.json'), get('ufficiali.json'), get('model.json').then(m => m.attendibilita ? m : null).catch(() => null), get('esposizione.json').catch(() => null), new Promise(r => map.once('style.load', r))])
.then(([LIVE, H, G, DEMO, U, M, ES]) => {
  // tre viste: oggi (pubblica, solo meteo), demo (luglio 2023, completa), enti (previsione di oggi completa, con chiave)
  let view = 'oggi', F = LIVE, full = false, P = null, locked = false, day = 0, mode = 'F', sel = -1;
  delete LIVE.p;
  const C = H.comuni, n = C.length, sum = a => a.reduce((x, y) => x + y, 0), cens = U.n.map(sum), sorted = [...cens].sort((a, b) => b - a), T10 = Math.round(n * .1);
  const hist = cens.map(c => c > sorted[Math.floor(n * .1)] ? 2 : c > sorted[Math.floor(n * .4)] ? 1 : 0);
  const ratio = (i, d) => F.p[i][d] / M.base_rate;
  const raw = (i, d) => mode === 'F' ? fcls(F.fwi[i][d]) : mode === 'P' ? pcls(fcls(F.fwi[i][d]) + hist[i]) : mcls(ratio(i, d));
  const names = () => mode === 'F' ? LV : mode === 'P' ? PRI : LVF, col = k => mode === 'P' ? PK[k] : k;
  const isToday = i => view !== 'demo' && F.days[i] === new Date().toLocaleDateString('sv', {timeZone:'Europe/Rome'});
  const when = i => isToday(i) ? 'oggi' : i && isToday(i - 1) ? 'domani' : fmt(F.days[i], {weekday:'long', day:'numeric'});
  if (M) {
    const pc = v => Math.round(v * 100) + '%', A = M.metrics;
    $('mlBox').hidden = false; $('mlTest').textContent = `${M.test}, ${num(M.n_test_ign)} incendi censiti`;
    $('mlN').textContent = `${num(M.casi / 1e6, 1)} milioni di casi, ${num(M.inneschi)} con almeno un incendio`;
    $('mlTab').innerHTML = '<thead><tr><th scope="col">Metodo</th><th scope="col">39 comuni al giorno</th><th scope="col">Top 10%, incendi</th><th scope="col">Top 10%, ettari</th><th scope="col">AUROC</th></tr></thead><tbody>' + Object.entries(A).map(([k, v]) =>
      `<tr><th scope="row">${esc(k)}</th><td>${pc(v.giorno10)}</td><td>${pc(v.top10)}</td><td>${pc(v.ettari10)}</td><td>${num(v.auroc, 3)}</td></tr>`).join('') + '</tbody>';
    const V = M.previsioni, [g1, g3, g6, st] = V.righe;
    $('att').innerHTML = `<h2>Quanto è affidabile</h2><p>Prova con le previsioni meteo fatte davvero, ${V.test}. Nel 10% di giorni e comuni indicati il giorno prima come più a rischio sono caduti il <b>${pc(g1[1])} degli incendi</b> e il <b>${pc(g1[2])} degli ettari</b>. Guardando solo la stagione storica del comune: ${pc(st[1])} e ${pc(st[2])}.</p><p class="small mut">Fino a 3 giorni il vantaggio resta, soprattutto sugli ettari. Dal quarto giorno cala.</p>` + (V.giorni ? `<div class="tabw" tabindex="0" role="region" aria-label="Attendibilità per giorno"><table><thead><tr><th scope="col">Giorni prima</th>${V.giorni.map((_, i) => `<th scope="col">${i + 1}</th>`).join('')}<th scope="col">Stagione</th></tr></thead><tbody><tr><th scope="row">Incendi</th>${V.giorni.map(g => `<td>${pc(g[0])}</td>`).join('')}<td>${pc(st[1])}</td></tr><tr><th scope="row">Ettari</th>${V.giorni.map(g => `<td>${pc(g[1])}</td>`).join('')}<td>${pc(st[2])}</td></tr></tbody></table></div><p class="small mut">Quota caduta nel 10% di giorni e comuni indicati come più a rischio.</p>` : '');
    $('mlPrev').innerHTML = '<thead><tr><th scope="col">Metodo</th><th scope="col">39 comuni al giorno</th><th scope="col">Top 10%, incendi</th><th scope="col">Top 10%, ettari</th></tr></thead><tbody>' + V.righe.map(r => `<tr><th scope="row">${r[0]}</th><td>${pc(r[3])}</td><td>${pc(r[1])}</td><td>${pc(r[2])}</td></tr>`).join('') + '</tbody>';
    $('mlPrevN').textContent = `${V.test}, ${num(V.n)} incendi censiti`;
  }
  // quanto vale la previsione fatta N giorni prima (prova con le previsioni meteo reali)
  const lead = d => { const G = M.previsioni.giorni, st = M.previsioni.righe[3][2]; if (!G) return ''; const g = Math.min(Math.max(d, 1), G.length);
    return ` Previsione a ${g} ${g === 1 ? 'giorno' : 'giorni'}: nei casi indicati come più a rischio cadevano il ${Math.round(G[g - 1][1] * 100)}% degli ettari bruciati (stagione storica ${Math.round(st * 100)}%).` + (g > 3 ? ' <span class="warn">Oltre i 3 giorni l\'attendibilità cala.</span>' : ''); };
  const rel = p => { const a = M.attendibilita.find(a => p < a.a) || M.attendibilita.at(-1), v = a.inneschi / a.casi * 100;
    return `quando il modello indicava tra ${num(a.da * 100, 1)} e ${num(a.a * 100, 1)}%, c'è stato un incendio ${num(v, v < 10 ? 1 : 0)} volte su 100 (${num(a.casi)} casi nella verifica)`; };

  async function unlock(k) {
    const r = await fetch('data/previsione_enti.json', {cache:'no-store'}); if (!r.ok) throw 'file';
    const e = await r.json(), b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), S = crypto.subtle;
    const km = await S.importKey('raw', new TextEncoder().encode(k.trim()), 'PBKDF2', false, ['deriveKey']);
    const kk = await S.deriveKey({name:'PBKDF2', salt:b(e.salt), iterations:e.iter, hash:'SHA-256'}, km, {name:'AES-GCM', length:256}, false, ['decrypt']);
    let key = null; for (const w of e.keys) try { key = await S.decrypt({name:'AES-GCM', iv:b(w.iv)}, kk, b(w.ct)); break; } catch { /* copia di un altro ente */ }
    if (!key) throw 'chiave';
    const d = JSON.parse(new TextDecoder().decode(await S.decrypt({name:'AES-GCM', iv:b(e.iv)}, await S.importKey('raw', key, 'AES-GCM', false, ['decrypt']), b(e.ct))));
    if (d.days[0] !== LIVE.days[0] || d.p.length !== n) throw 'date';
    P = d.p;   // chiave e previsione restano solo in memoria: ricaricando la pagina vanno reinserite
  }
  $('lockF').onsubmit = async ev => { ev.preventDefault(); const bt = $('lockF').querySelector('button'); if (!$('lockK').value.trim()) { $('lockM').textContent = 'Scrivi la chiave di accesso.'; return; }
    bt.disabled = true; $('lockM').textContent = 'Verifico la chiave…';
    try { await unlock($('lockK').value); $('lockK').value = ''; $('lockM').textContent = ''; if (view === 'enti') setView('enti'); }
    catch (x) { $('lockM').textContent = x === 'chiave' ? 'Chiave non valida o disattivata. Controlla di averla copiata per intero.' : x === 'date' ? 'La previsione riservata è in aggiornamento: ricarica la pagina tra qualche minuto.' : 'Previsione riservata non disponibile al momento. Riprova più tardi.'; }
    bt.disabled = false; };

  function setView(v) {
    view = v; locked = v === 'enti' && !P;
    F = v === 'demo' ? DEMO : v === 'enti' && P ? {...LIVE, p:P} : LIVE; full = v === 'demo' || (v === 'enti' && !!P);
    mode = full && M ? 'M' : 'F'; day = v === 'demo' ? 2 : 0;
    [...$('views').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
    $('lock').hidden = !locked; $('find').hidden = locked; $('modes').hidden = !full || !M; $('rankW').hidden = !full; $('tips').hidden = full; $('att').hidden = !full || !M;
    map.setLayoutProperty('ign', 'visibility', v === 'demo' ? 'visible' : 'none');
    render();
  }

  // mappa
  const ring = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => p[0]).sort((a, b) => b.length - a.length)[0];
  const box = r => { const xs = r.map(p => p[0]), ys = r.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const inside = (x, y, r) => { let k = false; for (let a = 0, b = r.length - 1; a < r.length; b = a++) if ((r[a][1] > y) !== (r[b][1] > y) && x < (r[b][0] - r[a][0]) * (y - r[a][1]) / (r[b][1] - r[a][1]) + r[a][0]) k = !k; return k; };
  // punto ben dentro il comune (non in un comune che ne contiene un altro): il più lontano dai confini su una griglia 9x9
  const RG = G.features.map(ring), BX = RG.map(box), ctr = RG.map((r, i) => { const b = BX[i], isl = RG.filter((q, j) => j !== i && BX[j][0] > b[0] && BX[j][1] > b[1] && BX[j][2] < b[2] && BX[j][3] < b[3] && inside(...q[0], r)), edge = [r, ...isl].flat(), g = G.features[i].geometry;
    for (const q of isl) (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).find(p => inside(...q[0], p[0]))?.push(q);   // i comuni interni diventano buchi: non si colorano con chi li circonda
    let best = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], bd = -1;
    for (let u = 1; u < 10; u++) for (let v = 1; v < 10; v++) { const x = b[0] + (b[2] - b[0]) * u / 10, y = b[1] + (b[3] - b[1]) * v / 10; if (!inside(x, y, r) || isl.some(q => inside(x, y, q))) continue;
      let m = 1e9; for (const e of edge) m = Math.min(m, (e[0] - x) ** 2 * .63 + (e[1] - y) ** 2); if (m > bd) { bd = m; best = [x, y]; } }
    return best; });
  const CITY = ['Palermo', 'Catania', 'Messina', 'Siracusa', 'Ragusa', 'Agrigento', 'Caltanissetta', 'Enna', 'Trapani'], sc = {type:'FeatureCollection', features:[]};
  map.addSource('com', {type:'geojson', data:G}); map.addSource('ign', {type:'geojson', data:sc});
  map.addSource('nom', {type:'geojson', data:{type:'FeatureCollection', features:C.map((c, i) => ({type:'Feature', properties:{i, t:c[0], k:CITY.includes(c[0]) ? 1 : 0}, geometry:{type:'Point', coordinates:ctr[i]}}))}});
  map.addLayer({id:'fill', type:'fill', source:'com', paint:{'fill-color':['coalesce', ['feature-state', 'c'], 'rgba(0,0,0,0)']}});
  map.addLayer({id:'line', type:'line', source:'com', paint:{'line-opacity':.7, 'line-width':.6}});
  map.addLayer({id:'on', type:'line', source:'com', filter:['==', ['id'], -1], layout:{'line-join':'round'}, paint:{'line-width':3}});
  map.addLayer({id:'ign', type:'circle', source:'ign', layout:{visibility:'none'}, paint:{'circle-radius':['interpolate', ['linear'], ['zoom'], 6, 4, 9, 8], 'circle-color':'#fff', 'circle-stroke-color':'#111', 'circle-stroke-width':2}});
  const txt = {'text-field':['get', 't'], 'text-font':['Noto Sans Regular'], 'text-size':13, 'text-max-width':7, 'text-anchor':'top', 'text-offset':[0, .45]};
  map.addLayer({id:'city', type:'symbol', source:'nom', filter:['==', ['get', 'k'], 1], layout:txt}); map.addLayer({id:'name', type:'symbol', source:'nom', minzoom:9, filter:['==', ['get', 'k'], 0], layout:{...txt, 'text-size':12}});
  let pal = [];
  const skin = () => { const light = document.documentElement.dataset.theme === 'light';
    // tema scuro: sotto i colori si vede il terreno dal satellite, di più dove il pericolo è basso
    pal = [0, 1, 2, 3, 4, 5].map(k => css('--k' + k) + ['80', 'a6', 'cc', 'd9', 'e0', 'e6'][k]); Object.entries(FT.tone()).forEach(([k, v]) => map.setPaintProperty('sat', k, v)); map.setPaintProperty('line', 'line-opacity', light ? .45 : .2); map.setPaintProperty('sea', 'background-color', css('--sea')); map.setPaintProperty('line', 'line-color', css('--edge')); map.setPaintProperty('on', 'line-color', css('--sel'));
    ['city', 'name'].forEach(l => { map.setPaintProperty(l, 'text-color', light ? '#1c1d21' : '#fff'); map.setPaintProperty(l, 'text-halo-color', light ? 'rgba(255,255,255,.9)' : 'rgba(14,15,17,.85)'); map.setPaintProperty(l, 'text-halo-width', 1.6); });
    for (let i = 0; i < n; i++) map.setFeatureState({source:'com', id:i}, {c:pal[col(raw(i, day))]}); };
  addEventListener('ft-tema', skin);

  // la risposta prima dei dettagli
  function answer(k) {
    const w = when(day), date = up(fmt(F.days[day], {weekday:'long', day:'numeric', month:'long', year:'numeric'}));
    const src = view === 'demo' ? `<span class="warn">Dati del passato, non di oggi.</span> È la schermata completa che vedono gli enti, con i dati veri di ${fmt(F.days[day], {weekday:'long', day:'numeric', month:'long', year:'numeric'})}.`
      : `${date}. Aggiornata alle ${new Date(LIVE.run).toLocaleTimeString('it-IT', {hour:'2-digit', minute:'2-digit', timeZone:'Europe/Rome'})}${fmt(LIVE.run.slice(0, 10), {}) === fmt(LIVE.days[0], {}) ? '' : ' del ' + fmt(LIVE.run.slice(0, 10), {day:'numeric', month:'long'})}.`;
    let t, l = src; const cnt = c => k.filter(x => x >= c).length, com = c => c === 1 ? `1 comune su ${n} è` : `${c} comuni su ${n} sono`;
    if (locked) { t = 'Previsione completa per gli enti'; l = ''; }
    else if (sel >= 0) { const c = raw(sel, day); t = `${C[sel][0]}, ${w}: ` + (mode === 'F' ? `pericolo ${LV[c]}` : mode === 'P' ? `priorità ${PRI[c]}` : `probabilità di incendio ${num(F.p[sel][day] * 100, F.p[sel][day] < .1 ? 1 : 0)}%`);
      if (view === 'oggi' && c >= 3) l = `<b>Non accendere fuochi.</b> Se vedi fumo, allontanati e chiama il 112 o il 1515. ${src}`; }
    else if (mode === 'M') { const o = order(); t = `${up(w)} il fuoco è più probabile a ${C[o[0]][0]}, ${C[o[1]][0]} e ${C[o[2]][0]}`; }
    else if (mode === 'P') t = `${up(w)} ${com(cnt(3))} a priorità massima`;
    else t = cnt(4) ? `${up(w)}: ${com(cnt(4))} in pericolo molto alto o estremo` : cnt(3) ? `${up(w)}: ${com(cnt(3))} in pericolo alto` : `${up(w)} nessun comune è in pericolo alto`;
    $('ans').textContent = t; $('lead').innerHTML = l;
  }
  const order = () => { const v = mode === 'F' ? i => F.fwi[i][day] : mode === 'M' ? i => F.p[i][day] : i => raw(i, day) * 1000 + F.fwi[i][day]; return [...Array(n).keys()].sort((a, b) => v(b) - v(a)); };

  function render() {
    [...$('modes').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode));
    const k = C.map((_, i) => raw(i, day)), L = names(); skin(); answer(k);
    // settimana: il comune scelto oppure il livello più diffuso in Sicilia
    const wk = F.days.map((_, d) => { if (sel >= 0) return raw(sel, d); const q = L.map(() => 0); for (let i = 0; i < n; i++) q[raw(i, d)]++; return q.indexOf(Math.max(...q)); });
    $('weekT').textContent = `${sel >= 0 ? C[sel][0] : 'Livello più diffuso in Sicilia'}. Barra piena: ${mode === 'F' ? 'pericolo estremo' : mode === 'P' ? 'priorità massima' : 'probabilità estrema'}`;
    const foc = document.activeElement?.dataset?.d;
    $('days').innerHTML = F.days.map((d, i) => `<button type="button" data-d="${i}" aria-pressed="${i === day}" aria-label="${esc(up(fmt(d, {weekday:'long', day:'numeric', month:'long'})))}, ${L[wk[i]]}"><i class="k${col(wk[i])}" style="--l:${wk[i] + 1};--n:${L.length}"></i><span>${isToday(i) ? 'oggi' : fmt(d, {weekday:'short'})}</span><b>${fmt(d, {day:'numeric'})}</b></button>`).join('');
    if (foc !== undefined) $('days').querySelector(`[data-d="${foc}"]`)?.focus();
    $('legT').textContent = mode === 'F' ? 'Comuni per livello di pericolo' : mode === 'P' ? 'Comuni per priorità' : 'Comuni per probabilità di incendio';
    $('leg').innerHTML = L.map((l, j) => { const m = k.filter(x => x === j).length; return `<li class="k${col(j)}${m ? '' : ' zero'}"><i></i>${up(l)}<b>${m}</b></li>`; }).reverse().join('');
    if (full) { const o = order(), ig = view === 'demo' ? F.ign[day] : null;
      $('topT').textContent = mode === 'F' ? 'Pericolo meteo più alto' : mode === 'M' ? 'Probabilità più alta' : 'Priorità più alta';
      $('top').innerHTML = o.slice(0, 10).map((i, j) => `<li><button type="button" data-i="${i}"><span class="n">${j + 1}</span><span class="nm">${esc(C[i][0])} <small class="mut">${esc(C[i][1])}</small>${ig && ig[i] ? ' <span class="ig">incendio</span>' : ''}</span><span class="v lv k${col(k[i])}">${mode === 'F' ? num(F.fwi[i][day]) : mode === 'M' ? num(F.p[i][day] * 100, 1) + '%' : PRI[k[i]]}</span></button></li>`).join('');
      $('hit').hidden = !ig;
      if (ig) { const on = [...ig.keys()].filter(i => ig[i]), got = o.slice(0, T10).filter(i => ig[i]).length;
        map.getSource('ign').setData({type:'FeatureCollection', features:on.map(i => ({type:'Feature', properties:{}, geometry:{type:'Point', coordinates:ctr[i]}}))});
        $('hit').innerHTML = `<h2>Com'è andata</h2><p>` + (on.length ? `Il Corpo Forestale ha censito incendi in <b>${on.length} comuni</b> (punti bianchi sulla mappa). <b>${got}</b> ${got === 1 ? 'era' : 'erano'} tra i ${T10} indicati come più a rischio; tirando a caso sarebbero stati circa ${Math.round(on.length * .1) || 'meno di 1'}.` : 'Quel giorno non risultano incendi censiti.') + '</p>'; }
    } else $('hit').hidden = true;
    card();
  }
  function card() {
    $('card').hidden = sel < 0 || locked; map.setFilter('on', ['==', ['id'], locked ? -1 : sel]);
    const dim = sel >= 0 && !locked;   // il comune scelto resta pieno, gli altri arretrano ma si leggono ancora
    map.setPaintProperty('fill', 'fill-opacity', dim ? ['case', ['==', ['id'], sel], 1, .62] : 1);
    ['city', 'name'].forEach(l => map.setPaintProperty(l, 'text-opacity', dim ? ['case', ['==', ['get', 'i'], sel], 1, .8] : 1)); if (sel < 0 || locked) return;
    const i = sel, f = F.fwi[i][day], c = fcls(f);
    $('cName').textContent = C[i][0]; $('cSub').textContent = C[i][1]; $('cL').className = 'lv k' + c;
    $('cL').textContent = `Pericolo ${LV[c]}, indice ${num(f)}` + (full ? `. Priorità ${PRI[pcls(c + hist[i])]}` : '');
    $('cT').textContent = F.tmax[i][day] + '°'; $('cRH').textContent = F.rhmin[i][day] + '%'; $('cW').innerHTML = `${F.wmax[i][day]} <small>km/h</small>`;
    $('cM').hidden = !full || !M; if (full && M) $('cM').innerHTML = `<b>Probabilità di incendio ${num(F.p[i][day] * 100, 1)}%</b>, ${num(ratio(i, day), 1)} volte la media siciliana. Attendibilità: ${rel(F.p[i][day])}.` + lead(day);
    $('cHist').textContent = `Dal ${U.years[0]} al ${U.years.at(-1)}: ${num(cens[i])} ${cens[i] === 1 ? 'incendio censito' : 'incendi censiti'} dal Corpo Forestale, ${num(sum(U.ha[i]))} ettari.`;
    $('cEsp').hidden = !ES; if (ES) { const e = ES.comuni[i], k = ES.comuni.filter(x => x[4] > e[4]).length;
      $('cEsp').innerHTML = `<b>Da proteggere:</b> ${num(e[4])} edifici a ridosso di boschi, macchia o pascoli (${k < n / 10 ? 'tra i comuni più esposti di Sicilia' : k < n / 2 ? 'nella metà più esposta dei comuni' : 'nella metà meno esposta dei comuni'}), ${num(e[0])} ettari di alberi, ${num(e[1])} di macchia e pascoli${e[5] ? `, ${num(e[5])} in aree protette Natura 2000` : ''}.`; }
    $('cLink').href = 'storico.html?c=' + i;
  }
  function pick(i, zoom) {
    sel = i; FT.mem.set(i < 0 ? null : C[i][0] + '|' + C[i][1]); $('q').value = i < 0 ? '' : C[i][0];
    if (zoom) { const still0 = matchMedia('(prefers-reduced-motion: reduce)').matches ? {duration:0} : {}; zoomed = i >= 0;
      if (i < 0) home(still0); else { const b = box(ring(G.features[i])); map.fitBounds([[b[0], b[1]], [b[2], b[3]]], {padding:FT.pad(small.matches ? 55 : 80), maxZoom:9.2, ...still0}); } }
    render();
  }

  FT.combo($('q'), $('ql'), C, () => sel, i => pick(i, true));
  $('views').onclick = e => { const b = e.target.closest('button'); if (b) setView(b.dataset.v); }; $('goDemo').onclick = () => { setView('demo'); $('views').children[1].focus(); };
  $('modes').onclick = e => { const b = e.target.closest('button'); if (b) { mode = b.dataset.m; render(); } };
  $('days').onclick = e => { const b = e.target.closest('button'); if (b) { day = +b.dataset.d; render(); } };
  $('top').onclick = e => { const b = e.target.closest('button'); if (b) { pick(+b.dataset.i, true); if (small.matches) $('mapw').scrollIntoView(); else $('data').scrollTop = 0; } };
  map.on('click', 'fill', e => locked || pick(e.features[0].id, false));
  map.on('mouseenter', 'fill', () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', 'fill', () => map.getCanvas().style.cursor = '');
  $('close').onclick = () => { pick(-1, true); $('q').focus({preventScroll:small.matches}); };
  const old = FT.mem.get(); if (old) { sel = C.findIndex(c => c[0] + '|' + c[1] === old); if (sel >= 0) $('q').value = C[sel][0]; }
  setView(location.hash === '#demo' ? 'demo' : location.hash === '#enti' ? 'enti' : 'oggi');
}).catch(e => { console.error(e); $('ans').textContent = 'Non riesco a caricare la previsione'; $('lead').textContent = 'Controlla la connessione e ricarica la pagina. Se il problema continua, riprova tra qualche minuto.'; });
