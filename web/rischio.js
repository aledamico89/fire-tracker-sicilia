const $ = id => document.getElementById(id);
const FWI_C = [[5.2,'Molto basso','#4caf50'],[11.2,'Basso','#cddc39'],[21.3,'Moderato','#ffc107'],[38,'Alto','#ff7043'],[50,'Molto alto','#d32f2f'],[1e9,'Estremo','#b04bd6']];
const PRI_C = [['Bassa','#3d6b4a'],['Media','#ffc107'],['Alta','#ff5a1f'],['Massima','#b04bd6']];
const HIST_L = ['bassa','media','alta'];
const fcls = v => FWI_C.findIndex(c => v < c[0]);
const pcls = s => s >= 6 ? 3 : s >= 4 ? 2 : s >= 2 ? 1 : 0;
const dayFmt = d => new Date(d + 'T12:00Z').toLocaleDateString('it-IT', {weekday:'short', day:'numeric', timeZone:'Europe/Rome'});

const map = new maplibregl.Map({container:'map', maxPitch:0, dragRotate:false, touchPitch:false, center:[14.1, 37.55], zoom:7.4, style:{version:8, sources:{
  sat: FT.sat},
  layers:[{id:'sat', type:'raster', source:'sat', paint:{'raster-brightness-max':.5, 'raster-saturation':-.7}}]}});
map.addControl(new maplibregl.NavigationControl({showCompass:false}), 'top-right');
FT.enhance(map, {flat:true});
new ResizeObserver(() => map.resize()).observe($('map'));

const ML_C = [[.5,'Molto bassa','#3d6b4a'],[1,'Bassa','#8bc34a'],[2,'Media','#ffc107'],[5,'Alta','#ff7043'],[10,'Molto alta','#d32f2f'],[1e9,'Estrema','#b04bd6']];
const mcls = r => ML_C.findIndex(c => r < c[0]);
const FEAT_IT = {tmax:'temperatura', rhmin:'umidità', wmax:'vento', prec:'pioggia', ffmc:'secchezza combustibile fine', dmc:'secchezza strato organico', dc:'siccità profonda',
  isi:'indice di propagazione', bui:'combustibile disponibile', fwi:'FWI', dry_days:'giorni senza pioggia', lat:'latitudine', lon:'longitudine', elev:'quota', area_km2:'superficie',
  log_dens:'densità abitativa', hist_rate:'storico del comune', doy:'periodo dell\'anno', weekday:'giorno della settimana', festivo:'weekend/festivi'};
Promise.all(['forecast.json', 'history.json', 'comuni.geojson'].map(f => fetch('data/' + f).then(r => r.json()))
  .concat(fetch('data/model.json').then(r => r.ok ? r.json() : null).catch(() => null), new Promise(r => map.once('style.load', r))))
.then(([F, H, G, M]) => {
  const hasML = !!(F.p && M);
  if (hasML) {
    $('mM').hidden = false; $('mlBox').hidden = false; $('mlTest').textContent = `${M.test}, ${M.n_test_ign.toLocaleString('it-IT')} inneschi`;
    $('mlTab').innerHTML = '<tr style="color:var(--txt)"><td></td><td>AUROC</td><td>AUPRC</td><td>Top 10%</td></tr>' + Object.entries(M.metrics).map(([k, v]) =>
      `<tr><td>${k}</td><td>${v.auroc}</td><td>${v.auprc}</td><td>${Math.round(v.top10 * 100)}%</td></tr>`).join('');
    $('mlImp').textContent = M.importance.slice(0, 5).map(([k]) => FEAT_IT[k] || k).join(', ');
  }
  const ratio = (i, d) => F.p[i][d] / M.base_rate;
  const C = H.comuni, n = C.length, sorted = C.map(c => c[4]).sort((a, b) => b - a);
  FT.search(map, C.map(c => c[0]), G, i => show(i));
  const t10 = sorted[Math.floor(n * .1)], t40 = sorted[Math.floor(n * .4)];
  const hist = C.map(c => c[4] > t10 ? 2 : c[4] > t40 ? 1 : 0);
  let day = 0, mode = 'F', sel = -1;
  $('run').textContent = 'Previsione aggiornata il ' + new Date(F.run).toLocaleString('it-IT', {day:'numeric', month:'long', hour:'2-digit', minute:'2-digit', timeZone:'Europe/Rome'});
  $('days').innerHTML = F.days.map((d, i) => { const [w, num] = dayFmt(d).split(' '); return `<button data-i="${i}">${i ? w : 'oggi'}<b>${num}</b></button>`; }).join('');

  map.addSource('com', {type:'geojson', data:G});
  map.addLayer({id:'fill', type:'fill', source:'com', paint:{'fill-color':['coalesce',['feature-state','c'],'#000'], 'fill-opacity':.7}});
  map.addLayer({id:'line', type:'line', source:'com', paint:{'line-color':['case',['boolean',['feature-state','sel'],false],'#fff','rgba(0,0,0,.35)'],
    'line-width':['case',['boolean',['feature-state','sel'],false],2.5,.5]}});

  function render() {
    [...$('days').children].forEach((b, i) => b.classList.toggle('on', i === day));
    $('mF').classList.toggle('on', mode === 'F'); $('mP').classList.toggle('on', mode === 'P'); $('mM').classList.toggle('on', mode === 'M');
    const fc = F.fwi.map(f => fcls(f[day])), pc = fc.map((c, i) => pcls(c + hist[i])), mc = hasML ? F.p.map((_, i) => mcls(ratio(i, day))) : [];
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
    if (sel >= 0) show(sel);
  }
  function show(i) {
    if (sel >= 0 && sel !== i) map.setFeatureState({source:'com', id:sel}, {sel:false});
    sel = i; map.setFeatureState({source:'com', id:i}, {sel:true});
    const v = F.fwi[i][day], fc = fcls(v), pc = pcls(fc + hist[i]);
    $('cName').textContent = C[i][0]; $('cSub').textContent = `Provincia ${C[i][1]} · ${dayFmt(F.days[day])}`;
    $('cF').textContent = Math.round(v); $('cFc').textContent = FWI_C[fc][1]; $('cFc').style.background = FWI_C[fc][2];
    $('cP').textContent = 'Priorità ' + PRI_C[pc][0].toLowerCase(); $('cP').style.background = PRI_C[pc][1];
    $('cM').innerHTML = hasML ? `Modello ML: probabilità di innesco <b>${(F.p[i][day] * 100).toLocaleString('it-IT', {maximumFractionDigits:1})}%</b> · <b>×${ratio(i, day).toFixed(1).replace('.', ',')}</b> la media siciliana` : '';
    $('cT').textContent = F.tmax[i][day] + '°'; $('cRH').textContent = F.rhmin[i][day] + '%'; $('cW').textContent = F.wmax[i][day] + ' km/h';
    $('cHist').textContent = `Propensione storica ${HIST_L[hist[i]]}: ${C[i][4]} inneschi stimati e incendi in ${C[i][3].filter(x => x).length} anni su 25 (2001–2025).`;
    $('cLink').href = 'storico.html?c=' + i; $('card').style.display = 'block';
    const cv = $('cCh'), w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d'), vals = F.fwi[i], m = Math.max(40, ...vals), bw = w / 7;
    cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; g.scale(devicePixelRatio, devicePixelRatio);
    g.font = '10px system-ui'; g.textAlign = 'center';
    vals.forEach((x, j) => { const bh = Math.max(2, x / m * (h - 26)); g.globalAlpha = j === day ? 1 : .55; g.fillStyle = FWI_C[fcls(x)][2];
      g.fillRect(j * bw + 3, h - 12 - bh, bw - 6, bh); g.globalAlpha = 1; g.fillStyle = '#e9e6e1'; g.fillText(Math.round(x), j * bw + bw / 2, h - 15 - bh);
      g.fillStyle = '#8d8a85'; g.fillText(j ? dayFmt(F.days[j]).split(' ')[0] : 'oggi', j * bw + bw / 2, h - 1); });
  }
  $('days').onclick = e => { const b = e.target.closest('button'); if (b) { day = +b.dataset.i; render(); } };
  $('mF').onclick = () => { mode = 'F'; render(); }; $('mP').onclick = () => { mode = 'P'; render(); }; $('mM').onclick = () => { mode = 'M'; render(); };
  $('top').onclick = e => { const li = e.target.closest('li'); if (li) show(+li.dataset.i); };
  map.on('click', 'fill', e => show(e.features[0].id));
  map.on('mouseenter', 'fill', () => map.getCanvas().style.cursor = 'pointer');
  map.on('mouseleave', 'fill', () => map.getCanvas().style.cursor = '');
  $('close').onclick = () => { $('card').style.display = 'none'; map.setFeatureState({source:'com', id:sel}, {sel:false}); sel = -1; };
  render();
});
