const $ = id => document.getElementById(id);
const nf = n => n.toLocaleString('it-IT');
function bars(cv, vals, labels, hi = -1, color = '#ff6a00') {
  const w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d'), m = Math.max(...vals, 1), n = vals.length, bw = w / n, lh = 12;
  cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; g.scale(devicePixelRatio, devicePixelRatio);
  g.font = '10px system-ui'; g.textAlign = 'center';
  vals.forEach((v, i) => { const bh = v / m * (h - lh - 2); g.fillStyle = i === hi ? '#ffd166' : color; g.globalAlpha = hi < 0 || i === hi ? 1 : .6;
    g.fillRect(i * bw + 1, h - lh - bh, bw - 2, bh); g.globalAlpha = 1;
    if (labels[i]) { g.fillStyle = '#8d8a85'; g.fillText(labels[i], i * bw + bw / 2, h - 1); } });
}
const map = new maplibregl.Map({container:'map', maxPitch:0, dragRotate:false, touchPitch:false, center:[14.1, 37.55], zoom:7.4, style:{version:8, sources:{
  sat: FT.sat},
  layers:[{id:'sat', type:'raster', source:'sat', paint:{'raster-contrast':-.15, 'raster-brightness-max':.55, 'raster-saturation':-.6}}]}});
map.addControl(new maplibregl.NavigationControl({showCompass:false}), 'top-right');
FT.enhance(map, {flat:true});
new ResizeObserver(() => map.resize()).observe($('map'));

Promise.all([fetch('data/history.json').then(r => r.json()), fetch('data/comuni.geojson').then(r => r.json()), new Promise(r => map.once('style.load', r))])
.then(([H, G]) => {
  const C = H.comuni, ign = C.map(c => c[4]), rank = [...ign.keys()].sort((a, b) => ign[b] - ign[a]);
  FT.search(map, C.map(c => c[0]), G, i => show(i));
  $('sDet').textContent = nf(H.det.reduce((a, b) => a + b));
  $('sIgn').textContent = nf(H.ign.reduce((a, b) => a + b));
  $('sRec').textContent = nf(H.cells.filter(c => c[2] >= 5).length);
  const yl = H.years.map(y => y % 5 === 0 && y < H.years.at(-1) ? y : ''), drawAll = () => {
    bars($('cYear'), H.ign, yl);
    bars($('cMonth'), H.month, ['G','F','M','A','M','G','L','A','S','O','N','D']);
    bars($('cWday'), H.wday, ['lun','mar','mer','gio','ven','sab','dom'], -1);
  };
  const wk = (H.wday[5] + H.wday[6]) / 2, wd = H.wday.slice(0, 5).reduce((a, b) => a + b) / 5;
  $('wNote').textContent = `Sabato e domenica: +${Math.round((wk / wd - 1) * 100)}% di inneschi rispetto alla media dei giorni feriali. Il meteo non conosce il calendario: è un indizio di origine umana.`;
  $('top').innerHTML = rank.slice(0, 10).map(i => `<li data-i="${i}"><span>${C[i][0]} <small style="color:var(--mut)">${C[i][1]}</small></span><b>${nf(C[i][4])}</b></li>`).join('');

  const CELL_C = ['step', ['get','y'], '#6b2a14', 2, '#a3360f', 5, '#ff6a00', 10, '#ffd166'];
  const COM_C = ['step', ['coalesce', ['feature-state','v'], 0], 'rgba(0,0,0,0)', 1, '#4a2414', 5, '#7a3412', 15, '#b8460b', 40, '#ff6a00', 100, '#ffd166'];
  map.addSource('com', {type:'geojson', data:G});
  map.addSource('cells', {type:'geojson', data:{type:'FeatureCollection', features:H.cells.map(c => ({type:'Feature', properties:{y:c[2]}, geometry:{type:'Point', coordinates:[c[0], c[1]]}}))}});
  map.addLayer({id:'com-fill', type:'fill', source:'com', layout:{visibility:'none'}, paint:{'fill-color':COM_C, 'fill-opacity':.75}});
  map.addLayer({id:'cells', type:'circle', source:'cells', paint:{'circle-color':CELL_C, 'circle-opacity':['step',['get','y'],.45,2,.75,5,.95],
    'circle-radius':['interpolate',['exponential',2],['zoom'],7,1.3,10,6,13,48]}});
  map.addLayer({id:'com-line', type:'line', source:'com', paint:{'line-color':['case',['boolean',['feature-state','sel'],false],'#fff','rgba(255,255,255,.18)'],
    'line-width':['case',['boolean',['feature-state','sel'],false],2.5,.5]}});
  map.addLayer({id:'com-hit', type:'fill', source:'com', paint:{'fill-opacity':0}});
  C.forEach((c, i) => map.setFeatureState({source:'com', id:i}, {v:c[4]}));

  const legend = (items, title) => $('leg').innerHTML = title + items.map(([c, l]) => `<i style="background:${c}" title="${l}"></i>${l}`).join('');
  const view = cells => {
    $('vCells').classList.toggle('on', cells); $('vCom').classList.toggle('on', !cells);
    map.setLayoutProperty('cells', 'visibility', cells ? 'visible' : 'none');
    map.setLayoutProperty('com-fill', 'visibility', cells ? 'none' : 'visible');
    cells ? legend([['#6b2a14','1'],['#a3360f','2'],['#ff6a00','5'],['#ffd166','10+']], 'anni con fuoco:&nbsp;')
          : legend([['#4a2414','1'],['#7a3412','5'],['#b8460b','15'],['#ff6a00','40'],['#ffd166','100+']], 'inneschi:&nbsp;');
  };
  $('vCells').onclick = () => view(true); $('vCom').onclick = () => view(false); view(true);

  let sel = -1;
  function show(i) {
    if (sel >= 0) map.setFeatureState({source:'com', id:sel}, {sel:false});
    sel = i; map.setFeatureState({source:'com', id:i}, {sel:true});
    const c = C[i], yrs = c[3].filter(v => v).length, lastI = c[3].map(v => v > 0).lastIndexOf(true);
    $('cName').textContent = c[0]; $('cSub').textContent = `Provincia ${c[1]}` + (c[2] ? ` · ${nf(c[2])} residenti` : '');
    $('kIgn').textContent = nf(c[4]); document.querySelectorAll('.yrR').forEach(e => e.textContent = H.years[0] + '–' + H.years.at(-1)); $('kYrs').textContent = yrs; $('kLast').textContent = lastI >= 0 ? H.years[lastI] : '–';
    $('kRank').textContent = c[4] ? rank.indexOf(i) + 1 + 'º su ' + C.length : '–';
    $('card').style.display = 'block'; bars($('cCom'), c[3], yl);
  }
  map.on('click', 'com-hit', e => show(e.features[0].id));
  map.on('mouseenter', 'com-hit', () => map.getCanvas().style.cursor = 'pointer');
  map.on('mouseleave', 'com-hit', () => map.getCanvas().style.cursor = '');
  $('top').onclick = e => { const li = e.target.closest('li'); if (li) show(+li.dataset.i); };
  $('close').onclick = () => { $('card').style.display = 'none'; if (sel >= 0) map.setFeatureState({source:'com', id:sel}, {sel:false}); sel = -1; };
  addEventListener('resize', () => { drawAll(); if (sel >= 0) bars($('cCom'), C[sel][3], yl); });
  drawAll();
  const q = new URLSearchParams(location.search).get('c'); if (q !== null && C[+q]) show(+q);
});

// pulsanti: niente codice dentro l'HTML, così la regola di sicurezza (CSP) può vietare ogni script estraneo
const ACT = {print: () => print()};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return;
  const [f, ...a] = b.dataset.do.split(','); ACT[f]?.(...a.map(x => /^-?\d+$/.test(x) ? +x : x)); });
