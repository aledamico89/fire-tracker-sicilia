const $ = id => document.getElementById(id), nf = n => n.toLocaleString('it-IT'), {css, esc, small} = FT;
const HOME = [[12.35, 36.6], [15.72, 38.84]], light = () => document.documentElement.dataset.theme === 'light';
const map = FT.map({maxPitch:0, dragRotate:false, touchPitch:false, bounds:HOME, fitBoundsOptions:{padding:FT.pad(16)}, maxBounds:[[5, 31.5], [23, 43.5]], maxZoom:13,
  style:{version:8, sources:{sat:FT.sat}, layers:[{id:'sea', type:'background', paint:{'background-color':css('--sea')}},
    {id:'sat', type:'raster', source:'sat', paint:FT.tone()}]}});
map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
let still = true; map.on('movestart', e => { if (e.originalEvent) still = false; });
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? {duration:0} : {};
const home = (o = {}) => { still = true; map.fitBounds(HOME, {padding:FT.pad(16), ...o}); };
const ro = new ResizeObserver(() => { map.resize(); if (still) home({duration:0}); }); ro.observe($('map')); ro.observe(document.querySelector('.under'));

const get = f => fetch('data/' + f).then(r => { if (!r.ok) throw Error(f); return r.json(); });
Promise.all([get('history.json'), get('ufficiali.json'), get('comuni.geojson'), new Promise(r => map.once('style.load', r))])
.then(([H, U, G]) => {
  const C = H.comuni, Y0 = H.years[0], Y1 = H.years.at(-1), YL = H.years.map(String), ign = C.map(c => c[4]), sum = a => a.reduce((x, y) => x + y, 0), cens = U.n.map(sum), ett = U.ha.map(sum), U0 = U.years[0], U1 = U.years.at(-1), UL = U.years.map(String);
  const order = v => [...v.keys()].sort((a, b) => v[b] - v[a]), RK = {sat:order(ign), uff:order(cens)}, perAnno = v => UL.map((_, k) => v.reduce((t, r) => t + r[k], 0));
  const tot = H.ign.reduce((a, b) => a + b), rec = H.cells.filter(c => c[2] >= 5).length;
  $('sUff').textContent = nf(sum(cens)); $('sHa').textContent = nf(sum(ett)); $('sIgn').textContent = nf(tot); $('sRec').textContent = nf(rec);

  let vista = 'cells', sel = -1;   // uff: incendi censiti, sat: inneschi da satellite, cells: dove brucia spesso
  map.addSource('com', {type:'geojson', data:G});
  map.addSource('cells', {type:'geojson', data:{type:'FeatureCollection', features:H.cells.map(c => ({type:'Feature', properties:{y:c[2]}, geometry:{type:'Point', coordinates:[c[0], c[1]]}}))}});
  map.addLayer({id:'com-fill', type:'fill', source:'com', paint:{'fill-opacity':.8}});
  map.addLayer({id:'cells', type:'circle', source:'cells', paint:{'circle-radius':['interpolate', ['exponential', 2], ['zoom'], 7, 1.3, 10, 6, 13, 48]}});
  map.addLayer({id:'veil', type:'fill', source:'com', paint:{}});   // il comune scelto resta pieno, gli altri arretrano appena
  map.addLayer({id:'com-line', type:'line', source:'com', paint:{'line-width':.5}});
  map.addLayer({id:'on', type:'line', source:'com', filter:['==', ['id'], -1], layout:{'line-join':'round'}, paint:{'line-width':2.5}});
  C.forEach((c, i) => map.setFeatureState({source:'com', id:i}, {v:c[4], u:cens[i]}));

  const CELL = [['--e2', 1], ['--e3', 2], ['--e4', 5], ['--e5', 10]], COM = [['--e1', 1], ['--e2', 5], ['--e3', 15], ['--e4', 40], ['--e5', 100]];
  function draw() {   // colori, legenda e grafici: si rifanno quando cambiano tema o vista
    const L = light(), cells = vista === 'cells', uff = vista === 'uff', vis = (l, v) => map.setLayoutProperty(l, 'visibility', v ? 'visible' : 'none'), step = (v, S, zero) => ['step', v, zero, ...S.flatMap(([c, n]) => [n, css(c)])];
    map.setPaintProperty('sea', 'background-color', css('--sea')); Object.entries(FT.tone()).forEach(([k, v]) => map.setPaintProperty('sat', k, v)); vis('cells', cells); vis('com-fill', !cells);
    map.setPaintProperty('com-fill', 'fill-opacity', L ? .88 : .8);
    map.setPaintProperty('com-fill', 'fill-color', step(['coalesce', ['feature-state', uff ? 'u' : 'v'], 0], COM, 'rgba(0,0,0,0)'));
    map.setPaintProperty('cells', 'circle-color', step(['get', 'y'], CELL.slice(1), css('--e2'))); map.setPaintProperty('cells', 'circle-opacity', ['step', ['get', 'y'], L ? .7 : .55, 2, .8, 5, .95]);
    map.setPaintProperty('com-line', 'line-color', css('--edge')); map.setPaintProperty('com-line', 'line-opacity', L ? .5 : .18); map.setPaintProperty('on', 'line-color', css('--sel'));
    map.setPaintProperty('veil', 'fill-color', css('--sea')); map.setPaintProperty('veil', 'fill-opacity', sel < 0 ? 0 : ['case', ['==', ['id'], sel], 0, .38]); map.setFilter('on', ['==', ['id'], sel]);
    $('keyT').textContent = cells ? `Quanti anni diversi ha bruciato ogni chilometro quadrato, dal ${Y0}` : uff ? `Incendi censiti dal Corpo Forestale per comune, ${U0}–${U1}` : `Inneschi stimati dai satelliti per comune, dal ${Y0}`;
    $('key').innerHTML = (cells ? CELL : COM).map(([c, n], i, S) => { const m = S[i + 1]; return `<li><i style="--c:var(${c})"></i>${!m ? n + ' o più' : m[1] - n === 1 ? n : n + '–' + (m[1] - 1)}</li>`; }).join('');
    [...$('viste').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.v === vista));
    const cosa = uff ? 'Incendi' : 'Inneschi', wd7 = uff ? U.wday : H.wday, we = Math.round((sum(wd7.slice(5)) / 2 / (sum(wd7.slice(0, 5)) / 5) - 1) * 100);
    $('tYear').textContent = cosa + ' per anno'; $('tTop').textContent = uff ? 'Comuni con più incendi censiti' : 'Comuni con più inneschi da satellite';
    $('wNote').textContent = `Sabato e domenica: +${we}% rispetto alla media dei giorni feriali. Il meteo non conosce il calendario: è un indizio di origine umana.`;
    $('top').innerHTML = RK[uff ? 'uff' : 'sat'].slice(0, 10).map((i, k) => `<li><button data-i="${i}" type="button"><span class="n">${k + 1}</span><span class="nm">${esc(C[i][0])} <span class="small mut">${esc(C[i][1])}</span></span><span class="v">${nf(uff ? cens[i] : C[i][4])}</span></button></li>`).join('');
    FT.bars($('cYear'), uff ? perAnno(U.n) : H.ign, uff ? UL : YL, {title:cosa + ' per anno'}); FT.bars($('cMonth'), uff ? U.month : H.month, ['G','F','M','A','M','G','L','A','S','O','N','D'], {title:cosa + ' per mese'});
    FT.bars($('cWday'), wd7, ['lun','mar','mer','gio','ven','sab','dom'], {title:cosa + ' per giorno della settimana'});
    if (sel >= 0) FT.bars($('cCom'), uff ? U.ha[sel] : C[sel][3], uff ? UL : YL, {title:(uff ? 'Ettari bruciati per anno a ' : 'Rilevazioni per anno a ') + C[sel][0]});
  }

  function show(i, zoom) {
    sel = i; FT.mem.set(i < 0 ? null : C[i][0] + '|' + C[i][1]); $('q').value = i < 0 ? '' : C[i][0]; $('card').hidden = i < 0;
    const uff = vista === 'uff', posto = p => [1, 8, 11].includes(p) ? "all'" + p : 'al ' + p;
    if (i < 0) {
      $('ans').textContent = uff ? `Dal ${U0} al ${U1} in Sicilia ci sono stati ${nf(sum(cens))} incendi censiti` : `Dal ${Y0} i satelliti hanno visto circa ${nf(Math.round(tot / 100) * 100)} inneschi in Sicilia`;
      $('lead').textContent = uff ? `Sono quelli rilevati dal Corpo Forestale, per ${nf(Math.round(sum(ett) / 1000) * 1000)} ettari. I roghi di sterpaglie o rifiuti spesso non ci sono.` : `Comprendono anche roghi agricoli e di rifiuti. ${nf(rec)} aree di circa 1 km² sono bruciate in almeno cinque anni diversi.`;
    } else {
      const c = C[i], serie = uff ? U.n[i] : c[3], Y = uff ? U.years : H.years, tt = uff ? cens[i] : c[4], yrs = serie.filter(v => v).length, last = serie.map(v => v > 0).lastIndexOf(true), pos = RK[uff ? 'uff' : 'sat'].indexOf(i) + 1;
      $('ans').textContent = uff ? (tt ? `${c[0]}: ${nf(tt)} ${tt === 1 ? 'incendio censito' : 'incendi censiti'} dal ${U0} al ${U1}` : `${c[0]}: nessun incendio censito dal ${U0} al ${U1}`) : tt ? `${c[0]}: ${nf(tt)} ${tt === 1 ? 'innesco visto' : 'inneschi visti'} dai satelliti dal ${Y0}` : `${c[0]}: nessun innesco visto dal ${Y0}`;
      $('lead').textContent = !tt ? (uff ? 'Il censimento può non comprendere i roghi piccoli o su terreni agricoli.' : 'I satelliti non hanno rilevato inneschi. Incendi piccoli o brevi possono sfuggire.')
        : `È ${posto(pos)}º posto su ${C.length} comuni per ${uff ? 'incendi censiti dal Corpo Forestale' : 'inneschi stimati dai satelliti'}.`;
      $('cName').textContent = c[0]; $('cSub').textContent = c[1] + (c[2] ? ` · ${nf(c[2])} residenti` : '');
      $('kUff').textContent = nf(cens[i]); $('kHa').textContent = nf(ett[i]); $('kIgn').textContent = nf(c[4]); $('kYrs').textContent = `${yrs} su ${Y.length}`; $('kLast').textContent = last >= 0 ? Y[last] : 'nessuno';
      $('tCom').textContent = uff ? 'Ettari bruciati per anno' : 'Rilevazioni da satellite per anno';
    }
    if (!small.matches) $('data').scrollTop = 0;
    if (zoom) { if (i < 0) home(calm()); else { still = false; const g = G.features[i].geometry, p = g.coordinates.flat(g.type === 'Polygon' ? 1 : 2), x = p.map(q => q[0]), y = p.map(q => q[1]);
      map.fitBounds([[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]], {padding:FT.pad(small.matches ? 50 : 70), maxZoom:10, ...calm()}); } }
    draw();
  }
  FT.combo($('q'), $('ql'), C, () => sel, i => show(i, true));
  map.on('click', 'veil', e => show(e.features[0].id, false));
  map.on('mouseenter', 'veil', () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', 'veil', () => map.getCanvas().style.cursor = '');
  $('viste').onclick = e => { const b = e.target.closest('button'); if (b) { vista = b.dataset.v; show(sel, false); } };
  $('top').onclick = e => { const b = e.target.closest('button'); if (b) { show(+b.dataset.i, true); if (small.matches) $('mapw').scrollIntoView(); } };
  $('close').onclick = () => { show(-1, true); $('q').focus({preventScroll:small.matches}); }; $('print').onclick = () => print();
  addEventListener('ft-tema', draw); let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; draw(); } });
  document.fonts.ready.then(draw);
  // comune dal link (?c=numero) oppure l'ultimo scelto
  const q = new URLSearchParams(location.search).get('c'), old = FT.mem.get(), i = /^\d+$/.test(q || '') && C[+q] ? +q : C.findIndex(c => c[0] + '|' + c[1] === old);
  show(i, false);
}).catch(e => { console.error(e); $('ans').textContent = 'Non riesco a caricare lo storico'; $('lead').textContent = 'Controlla la connessione e ricarica la pagina. Se il problema continua, riprova tra qualche minuto.'; });
