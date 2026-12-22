document.addEventListener('DOMContentLoaded', () => {
  const box = document.getElementById('fBox'), cnt = document.getElementById('fCnt');
  const upd = () => { cnt.textContent = `(${box.querySelectorAll('input[type=checkbox]:checked').length} attivi)`; };
  box.addEventListener('change', upd); upd();
});

const $ = id => document.getElementById(id);
const PALERMO = [13.36, 38.12];
const fmtL = new Intl.DateTimeFormat('it-IT', {timeZone:'Europe/Rome', weekday:'long', day:'numeric', month:'long', hour:'2-digit', minute:'2-digit'});
const fmt = new Intl.DateTimeFormat('it-IT', {timeZone:'Europe/Rome', weekday:'short', day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit'});

const {css, small} = FT;
const map = FT.map({
  center: [13.55, 37.95], zoom: 9, pitch: 55, bearing: -10, maxPitch: 75,
  style: {version: 8, sources: {
    sat: FT.sat,
    dem: {type:'raster-dem', encoding:'terrarium', tileSize:256, maxzoom:14,
      tiles:[FT_DEM]}
  }, layers: [
    {id:'sat', type:'raster', source:'sat', paint:{'raster-contrast':-.15, 'raster-brightness-max':.75, 'raster-saturation':-.3}},
    {id:'shade', type:'hillshade', source:'dem', paint:{'hillshade-exaggeration':.35, 'hillshade-shadow-color':'#000'}}
  ], sky: {}}
}, true);
FT.enhance(map, {dem:'dem', hill:false});
if (small.matches) map.jumpTo({...map.cameraForBounds([[12.4, 36.65], [15.65, 38.3]], {padding:8}), pitch:25, bearing:0});
new ResizeObserver(() => map.resize()).observe($('map'));
map.once('idle', () => map.resize());

function arrowIcon() {
  const s = 48, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(s/2, s-6); g.lineTo(s/2, 12); g.stroke();
  g.beginPath(); g.moveTo(s/2, 4); g.lineTo(s/2-8, 16); g.lineTo(s/2+8, 16); g.fill();
  return g.getImageData(0, 0, s, s);
}

Promise.all([
  fetch('data/hotspots.json').then(r => r.json()),
  fetch('data/weather.json').then(r => r.json()),
  fetch('data/analysis.json').then(r => r.json()),
  new Promise(r => map.on('load', r))
]).then(([hot, wx, an]) => {
  const FWI_C = [[5.2,'Molto basso'],[11.2,'Basso'],[21.3,'Moderato'],[38,'Alto'],[50,'Molto alto'],[1e9,'Estremo']].map((c, k) => [...c, css('--k' + k)]);   // stessa scala della pagina Rischio
  addEventListener('ft-tema', () => { FWI_C.forEach((c, k) => c[2] = css('--k' + k)); lastHour = -1; render(); });
  const PM_C = [[20,'Buona','#50f0e6'],[40,'Discreta','#50ccaa'],[50,'Moderata','#f0e641'],[100,'Scadente','#ff5050'],[150,'Pessima','#c0304a'],[1e9,'Molto pessima','#9d3bb0']];
  const band = (C, v) => C.find(c => v < c[0]);
  let palAir = an.air.find(a => a.name === 'Palermo');
  function spark(cv, vals, cur, color, opt = {}) {
    const w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d'), m = opt.max || Math.max(...vals), n = vals.length;
    cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; g.scale(devicePixelRatio, devicePixelRatio);
    const y = v => h - 2 - Math.min(v || 0, m) / m * (h - 4);
    if (opt.bars) { const bw = w / n; vals.forEach((v, i) => { g.globalAlpha = i === cur ? 1 : .4; g.fillStyle = color(v); g.fillRect(i * bw + 2, y(v), bw - 4, h - y(v)); }); }
    else { const x = i => i / (n - 1) * w; g.strokeStyle = css('--txt'); g.lineWidth = 1.5; g.beginPath(); vals.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](x(i), y(v))); g.stroke();
      g.fillStyle = color(vals[cur]); g.beginPath(); g.arc(x(cur), y(vals[cur]), 4, 0, 7); g.fill(); }
    if (opt.ref) { g.globalAlpha = 1; g.strokeStyle = css('--k4'); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(0, y(opt.ref)); g.lineTo(w, y(opt.ref)); g.stroke(); g.setLineDash([]); }
    g.globalAlpha = 1;
  }
  const t0 = wx.t0, t1 = t0 + (wx.points[0].ws.length - 1) * wx.step;
  const slider = $('slider'); slider.min = t0; slider.max = t1;
  let t = Date.UTC(2023, 6, 24, 10) / 1000; // 24 luglio, mattina
  let pal = wx.points.reduce((a, p) => Math.hypot(p.lon-PALERMO[0], p.lat-PALERMO[1]) < Math.hypot(a.lon-PALERMO[0], a.lat-PALERMO[1]) ? p : a);

  map.setTerrain({source:'dem', exaggeration:1.4});
  map.addImage('arrow', arrowIcon(), {sdf:true});
  map.addSource('fire', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  map.addSource('wind', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  map.addSource('fwi', {type:'geojson', data:{type:'FeatureCollection', features: wx.points.map((p, k) => ({type:'Feature', id:k, properties:{},
    geometry:{type:'Polygon', coordinates:[[[p.lon-.25,p.lat-.25],[p.lon+.25,p.lat-.25],[p.lon+.25,p.lat+.25],[p.lon-.25,p.lat+.25],[p.lon-.25,p.lat-.25]]]}}))}});
  map.addLayer({id:'fwi', type:'fill', source:'fwi', layout:{visibility:'none'}, paint:{'fill-color':['coalesce',['feature-state','c'],'#000'], 'fill-opacity':.35}});
  map.addSource('air', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  map.addLayer({id:'air', type:'circle', source:'air', paint:{'circle-radius':['interpolate',['linear'],['zoom'],7,7,11,14],
    'circle-color':['get','c'], 'circle-opacity':.85, 'circle-stroke-color':'#000', 'circle-stroke-width':1.5}});
  const airTip = FT.tip(map, 'air', p => p.name, p => `<div style="font-weight:600">${p.name}</div><div><b style="font-size:22px">${p.v}</b> µg/m³ PM10</div><div class="lv" style="--c:${p.c}">${p.q}</div><div style="color:var(--mut);font-size:14px">${p.v > 50 ? (p.v / 50).toLocaleString('it-IT', {maximumFractionDigits:1}) + ' volte il limite UE giornaliero (50)' : 'entro il limite UE giornaliero (50)'}</div>`);
  map.addLayer({id:'wind', type:'symbol', source:'wind', layout:{
    'icon-image':'arrow', 'icon-rotate':['get','rot'], 'icon-rotation-alignment':'map', 'icon-allow-overlap':true,
    'icon-size':['interpolate',['linear'],['get','ws'],0,.35,40,1.1]},
    paint:{'icon-color':'#cfe8ff', 'icon-opacity':.75}});
  map.addLayer({id:'glow', type:'circle', source:'fire', filter:['<',['get','age'],6], paint:{
    'circle-radius':['interpolate',['linear'],['zoom'],7,6,12,26], 'circle-color':'#ff6a00', 'circle-blur':1,
    'circle-opacity':['interpolate',['linear'],['get','age'],0,.55,6,0]}});
  map.addLayer({id:'fire', type:'circle', source:'fire', paint:{
    'circle-radius':['interpolate',['linear'],['zoom'],7,['+',1.5,['min',['/',['get','frp'],40],3]],12,['+',4,['min',['/',['get','frp'],10],8]]],
    'circle-color':['interpolate',['linear'],['get','age'],0,'#ffe066',3,'#ff6a00',12,'#b3001b',13,'#3a2a2a'],
    'circle-opacity':['case',['>',['get','age'],12],.55,.95]}});

  const fireData = () => ({type:'FeatureCollection', features: hot.filter(p => p[2] <= t).map(p => ({type:'Feature',
    geometry:{type:'Point', coordinates:[p[0], p[1]]}, properties:{age:(t - p[2]) / 3600, frp:p[3]}}))});
  const windData = i => ({type:'FeatureCollection', features: wx.points.map(p => ({type:'Feature',
    geometry:{type:'Point', coordinates:[p.lon, p.lat]}, properties:{rot:(p.wd[i] + 180) % 360, ws:p.ws[i]}}))});

  // istogramma focolai ogni 3 h
  const cv = $('hist'), bins = new Array(Math.ceil((t1 - t0) / 10800) + 1).fill(0);
  hot.forEach(p => { const b = Math.floor((p[2] - t0) / 10800); if (b >= 0 && b < bins.length) bins[b]++; });
  function drawHist() {
    const w = cv.clientWidth, h = cv.clientHeight, g = cv.getContext('2d'), m = Math.max(...bins), bw = w / bins.length;
    cv.width = w * devicePixelRatio; cv.height = h * devicePixelRatio; g.scale(devicePixelRatio, devicePixelRatio);
    bins.forEach((v, i) => { const x = i * bw, past = t0 + i * 10800 <= t;
      g.fillStyle = css(past ? '--acc' : '--bar'); const bh = v ? Math.max(2, Math.sqrt(v / m) * (h - 20)) : 0; g.fillRect(x + .5, h - bh, bw - 1, bh); });
    g.fillStyle = css('--mut'); g.font = '13px "Rethink Sans",system-ui';
    for (let d = t0; d < t1 - 43200; d += 86400) g.fillText(new Date(d * 1000).toLocaleDateString('it-IT', {day:'numeric', ...(w > 980 ? {weekday:'long', month:'long'} : w > 560 ? {weekday:'short', month:'short'} : w > 380 ? {month:'short'} : {}), timeZone:'Europe/Rome'}), (d - t0) / (t1 - t0) * w + 2, 13);
  }

  let lastHour = -1, lastSeen = -1;
  function render() {
    const i = Math.max(0, Math.min(wx.points[0].ws.length - 1, Math.floor((t - t0) / wx.step)));
    map.getSource('fire').setData(fireData());
    if (i !== lastHour) {
      lastHour = i; map.getSource('wind').setData(windData(i));
      $('sT').textContent = Math.round(Math.max(...wx.points.map(p => p.t[i]))) + '°';
      $('sW').textContent = Math.round(pal.ws[i]) + ' km/h';
      const d = Math.min(an.days.length - 1, Math.floor(i / 24)), fser = pal.fwi || an.fwi[wx.points.indexOf(pal)], fv = fser[d], fc = band(FWI_C, fv);
      an.fwi.forEach((f, k) => map.setFeatureState({source:'fwi', id:k}, {c: band(FWI_C, f[d])[2]}));
      $('aF').textContent = Math.round(fv); $('aFc').textContent = fc[1]; $('aFc').style.setProperty('--c', fc[2]);
      spark($('cF'), fser, d, v => band(FWI_C, v)[2], {bars:true, max:70});
      const AF = an.air.map(a => { const v = Math.round(a[ 'pm10' ][i] || 0);
        return {type:'Feature', geometry:{type:'Point', coordinates:[a.lon, a.lat]}, properties:{name:a.name, v, c:band(PM_C, v)[2], q:band(PM_C, v)[1]}}; });
      map.getSource('air').setData({type:'FeatureCollection', features:AF}); airTip.refresh(AF);
      const pv = Math.round(palAir.pm10[i] || 0), pc = band(PM_C, pv);
      $('aP').textContent = pv; $('aPc').textContent = pc[1]; $('aPc').style.setProperty('--c', pc[2]);
      spark($('cP'), palAir.pm10, i, v => band(PM_C, v || 0)[2], {ref:50, max:100});
    }
    const cnt = {}; let seen = 0;
    hot.forEach((p, k) => { if (p[2] <= t) { seen++; const c = an.hc[k]; if (c >= 0) cnt[c] = (cnt[c] || 0) + 1; } });
    if (seen !== lastSeen) {
      lastSeen = seen; const ids = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
      $('aC').textContent = ids.length;
      const res = ids.reduce((s, c) => s + (an.comuni[c][2] || 0), 0);
      $('aCp').textContent = !ids.length ? '' : res >= 1e6 ? (res / 1e6).toLocaleString('it-IT', {maximumFractionDigits:1}) + ' milioni di residenti in tutto' : Math.round(res / 1000) + ' mila residenti in tutto';
      $('aL').innerHTML = ids.slice(0, 5).map(c => `<li><span>${an.comuni[c][0]} <span class="small mut">${an.comuni[c][1]}</span></span><b>${cnt[c]} focolai</b></li>`).join('');
    }
    const act = hot.filter(p => p[2] <= t && t - p[2] < 43200).length, wide = $('bar').clientWidth > 600; $('sAct').textContent = act;
    $('sTot').textContent = hot.filter(p => p[2] <= t).length;
    $('clock').firstChild.textContent = (wide ? fmtL : fmt).format(new Date(t * 1000)).replace(' alle ore ', ', ').replace(' alle ', ', '); $('cN').textContent = wide ? ` · ${act} focolai in 12 ore` : '';
    slider.value = t; slider.setAttribute('aria-valuetext', $('clock').firstChild.textContent); drawHist();
  }

  let playing = false, last = 0;
  function loop(now) {
    if (!playing) return;
    if (last) t += (now - last) / 1000 * +$('speed').value;
    last = now;
    if (t >= t1) { t = t1; toggle(); }
    render(); requestAnimationFrame(loop);
  }
  const icon = () => { $('play').innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${playing ? 'M5 3h5v18H5zM14 3h5v18h-5z' : 'M6 3l15 9-15 9z'}"/></svg>`; $('play').setAttribute('aria-label', playing ? 'Pausa' : 'Avvia'); }; icon();
  function toggle() { playing = !playing; last = 0; icon(); if (playing) requestAnimationFrame(loop); }
  $('play').onclick = toggle;
  // velocità: 1× = un'ora di incendi al secondo, poi 2× e 4×
  $('speed').onclick = e => { const b = e.currentTarget, x = {1:2, 2:4, 4:1}[b.value / 3600] || 1, h = x === 1 ? '1 ora' : x + ' ore';
    b.value = 3600 * x; b.innerHTML = `<b>${x}×</b><span> · ${h} al secondo</span>`; b.setAttribute('aria-label', `Velocità: ${h} di incendi al secondo. Tocca per cambiarla`); };
  new ResizeObserver(() => { document.documentElement.style.setProperty('--barh', $('bar').parentElement.offsetHeight + 'px'); render(); }).observe($('bar').parentElement);
  slider.oninput = () => { t = +slider.value; render(); };
  cv.onclick = e => { t = t0 + e.offsetX / cv.clientWidth * (t1 - t0); render(); };
  $('lFire').onchange = e => ['fire','glow'].forEach(l => map.setLayoutProperty(l, 'visibility', e.target.checked ? 'visible' : 'none'));
  ['Air', 'Fwi'].forEach(n => $('l' + n).onchange = e => { map.setLayoutProperty(n.toLowerCase(), 'visibility', e.target.checked ? 'visible' : 'none'); if (n === 'Air') airTip.close(); });
  addEventListener('resize', () => { lastHour = -1; render(); });
  $('l3d').onchange = e => { map.setTerrain(e.target.checked ? {source:'dem', exaggeration:1.4} : null); map.easeTo({pitch: e.target.checked ? 55 : 0}); };
  addEventListener('resize', drawHist);
  // tocco sulla mappa: dati solo sulla terraferma siciliana (comune riconosciuto dal confine ISTAT),
  // meteo e pericolo interpolati tra i punti di griglia ERA5 a terra (quelli in mare falsano umidità e vento)
  const DIR = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'], ptPop = new maplibregl.Popup({closeButton:true, offset:8});
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const rings = g => g.type == 'Polygon' ? [g.coordinates] : g.coordinates;
  const inRing = (x, y, r) => { let o = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) != (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) o = !o; } return o; };
  const inGeom = (x, y, g) => rings(g).some(pol => inRing(x, y, pol[0]) && !pol.slice(1).some(h => inRing(x, y, h)));
  let GEO = null;
  const geo = () => GEO || (GEO = Promise.all([fetch('data/comuni.geojson').then(r => r.json()), fetch('data/history.json').then(r => r.json()), fetch('data/meteo_comuni.json').then(r => r.ok ? r.json() : null).catch(() => null)]).then(([g, h, M]) => {
    const F = g.features.map((f, k) => { const c = rings(f.geometry).flat(3); const xs = c.filter((_, j) => j % 2 == 0), ys = c.filter((_, j) => j % 2);
      return {k, g: f.geometry, n: h.comuni[k][0], pr: h.comuni[k][1], bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]}; });
    const find = (x, y) => F.find(f => x >= f.bb[0] && x <= f.bb[2] && y >= f.bb[1] && y <= f.bb[3] && inGeom(x, y, f.g));
    const land = wx.points.map((p, k) => ({p, k})).filter(o => find(o.p.lon, o.p.lat));
    return {find, land, M};
  }));
  const kmTo = (a, b, x, y) => Math.hypot((a - x) * 88, (b - y) * 111);   // km approssimati a 38° N
  map.on('click', async e => {
    if (!e.silent && ['air', 'ac-pos'].some(l => FT.near(map, e.point, l))) return;
    const {lng, lat} = e.lngLat, G = await geo(), com = G.find(lng, lat);
    if (!com) { ptPop.setLngLat(e.lngLat).setHTML('<div style="font-weight:600">Fuori dalla terraferma siciliana</div><div style="color:var(--mut);font-size:14px;max-width:220px">Nessun dato di pericolo incendi qui: l\'indice vale solo per la vegetazione a terra.</div>').addTo(map); return; }
    // pesi a distanza inversa sui punti di griglia a terra entro 60 km (altrimenti il più vicino)
    let W = G.land.map(o => ({...o, d: kmTo(o.p.lon, o.p.lat, lng, lat)})).sort((x, y) => x.d - y.d);
    const nearest = W[0].d; W = W.filter(o => o.d <= 60); if (!W.length) W = [G.land.map(o => ({...o, d: kmTo(o.p.lon, o.p.lat, lng, lat)})).sort((x, y) => x.d - y.d)[0]];
    const w = W.map(o => 1 / Math.max(o.d, 1) ** 2), sw = w.reduce((s, v) => s + v, 0);
    const n = wx.points[0].ws.length, comb = key => Array.from({length: n}, (_, i) => W.reduce((s, o, j) => s + o.p[key][i] * w[j], 0) / sw);
    const U = Array.from({length: n}, (_, i) => W.reduce((s, o, j) => s - o.p.ws[i] * Math.sin(o.p.wd[i] * Math.PI / 180) * w[j], 0) / sw);
    const V = Array.from({length: n}, (_, i) => W.reduce((s, o, j) => s - o.p.ws[i] * Math.cos(o.p.wd[i] * Math.PI / 180) * w[j], 0) / sw);
    const M = G.M, k = com.k, own = M && M.t[k] && M.t[k].every(v => v !== null) && M.ws[k].every(v => v !== null);
    pal = own ? {lon: lng, lat, t: M.t[k], rh: M.rh[k], ws: M.ws[k], wd: M.wd[k], fwi: M.fwi[k]} : {lon: lng, lat, t: comb('t'), rh: comb('rh'), ws: U.map((u, i) => Math.hypot(u, V[i])), wd: U.map((u, i) => (Math.atan2(-u, -V[i]) * 180 / Math.PI + 360) % 360),
      fwi: an.fwi[0].map((_, d) => W.reduce((s, o, j) => s + an.fwi[o.k][d] * w[j], 0) / sw)};
    palAir = an.air.reduce((a, p) => kmTo(p.lon, p.lat, lng, lat) < kmTo(a.lon, a.lat, lng, lat) ? p : a);
    const aKm = Math.round(kmTo(palAir.lon, palAir.lat, lng, lat));
    $('sWl').textContent = 'Vento a ' + com.n; $('hF').textContent = com.n;
    $('hP').textContent = palAir.name + (aKm > 5 ? ` (a ${aKm} km)` : '');
    lastHour = -1; render();
    const i = Math.max(0, Math.min(n - 1, Math.floor((t - t0) / wx.step))), d = Math.min(an.days.length - 1, Math.floor(i / 24)), fv = pal.fwi[d], fc = band(FWI_C, fv);
    if (e.silent) return;
    ptPop.setLngLat(e.lngLat).setHTML(`<div style="font-weight:600">${esc(com.n)} <span style="color:var(--mut);font-weight:400">${esc(com.pr)}</span></div>
      <div class="lv" style="--c:${fc[2]}">Pericolo ${fc[1].toLowerCase()}, indice ${Math.round(fv)}</div>
      <div>Vento ${Math.round(pal.ws[i])} km/h da ${DIR[Math.round(pal.wd[i] / 45) % 8]} · ${Math.round(pal.t[i])}° · umidità ${Math.round(pal.rh[i])}%</div>
      <div style="color:var(--mut);font-size:14px;max-width:240px">${own ? 'Rianalisi ERA5-Land (~9 km) al centro del comune: condizioni del territorio comunale, non del singolo versante.' : `Stima interpolata da ${W.length} punti ERA5 a terra (griglia ~50 km, il più vicino a ${Math.round(nearest)} km).`}</div>`).addTo(map);
  });
  // valore iniziale: Palermo calcolato allo stesso modo (non dal punto di griglia più vicino, che è in mare)
  map.fire('click', {lngLat: new maplibregl.LngLat(13.36, 38.115), point: map.project([13.36, 38.115]), silent: true});
  document.fonts.ready.then(() => { lastHour = -1; render(); });
  dispatchEvent(new CustomEvent('ev-ready', {detail:{map, wx, hot, an, now: () => t}}));
  render();
});
