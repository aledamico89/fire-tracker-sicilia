// Elementi condivisi: menu delle sezioni, crediti, mappa di base (Sentinel-2 di EOX, uso non commerciale), rilievo ombreggiato, cielo, edifici 3D
(() => {
  const P = [['./', 'Evento 2023'], ['storico.html', 'Storico'], ['rischio.html', 'Rischio'], ['catasto.html', "Dopo l'incendio"]];
  const here = location.pathname.split('/').pop() || 'index.html';
  // Statistiche anonime (GoatCounter, senza cookie). Non si conta chi si è escluso o ha attivo "non tracciarmi" nel browser.
  const skip = v => { try { if (v !== undefined) v ? localStorage.setItem('skipgc', 't') : localStorage.removeItem('skipgc'); return localStorage.getItem('skipgc') === 't'; } catch { return true; } };
  const dnt = navigator.globalPrivacyControl || navigator.doNotTrack === '1';
  if (!dnt && !skip()) {
    const q = new URLSearchParams(location.search), c = q.get('c'), y = q.get('y');
    window.goatcounter = { path: '/' + (here === 'index.html' ? '' : here) + (here === 'catasto.html' && /^[a-z-]+$/.test(c || '') ? `?c=${c}` + (/^\d{4}$/.test(y || '') ? `&y=${y}` : '') : '') };
    const g = document.createElement('script'); g.async = true; g.src = 'vendor/goatcounter.js';
    g.dataset.goatcounter = 'https://firetracker-sicilia.goatcounter.com/count'; document.head.append(g);
  }
  document.addEventListener('DOMContentLoaded', () => {
    const opt = document.querySelector('#gcopt'), st = document.querySelector('#gcst');
    if (opt) {
      const show = () => { const off = dnt || skip(); opt.hidden = !!dnt; opt.textContent = off ? 'Torna a essere contato' : 'Non contare le mie visite';
        st.textContent = dnt ? 'Il tuo browser chiede di non essere tracciato: le tue visite non vengono contate.' : off ? 'Le visite da questo browser non vengono contate.' : 'Le visite da questo browser vengono contate in forma anonima.'; };
      opt.onclick = () => { skip(!skip()); show(); }; show();
    }
    const nav = document.createElement('nav'); nav.className = 'ft-nav'; nav.setAttribute('aria-label', 'Sezioni');
    nav.innerHTML = P.map(([h, t]) => `<a href="${h}"${h == here || (h == './' && here == 'index.html') ? ' class="on" aria-current="page"' : ''}>${t}</a>`).join('');
    const foot = document.createElement('div'); foot.className = 'ft-foot';
    foot.innerHTML = `© 2026 <a href="https://alessiodamico.com/?utm_source=fire-tracker&amp;utm_medium=referral&amp;utm_campaign=fire-tracker-sicilia&amp;utm_content=footer" target="_blank" rel="noopener">Alessio D'Amico</a> · ideazione e design<br>` +
      `Codice open source <a href="https://github.com/aledamico89/fire-tracker-sicilia" target="_blank" rel="noopener">MIT</a> · dati © delle rispettive fonti<br><a href="note.html">Privacy e note legali</a>`;
    document.body.append(nav); setTimeout(() => document.body.classList.add('ft-ready'), 1500);
    // telefono: il pannello dati diventa una scheda dal basso (nella pagina evento è l'analisi; il pannello livelli resta in alto)
    const ana = document.querySelector('#ana'), side = document.querySelector('#side'), sheet = ana || side, card = document.querySelector('#card'), bar = document.querySelector('#bar');
    (sheet || document.querySelector('main') || document.body).append(foot);
    // fonte delle immagini sempre visibile: resta sopra la barra del tempo e, sul telefono, sopra la scheda
    const lift = () => { const m = matchMedia('(max-width:700px)').matches, t = [bar, m && sheet].filter(e => e && e.offsetHeight).map(e => e.getBoundingClientRect().top);
      document.documentElement.style.setProperty('--ft-b', (t.length ? Math.max(0, Math.min(innerHeight * .8, innerHeight - Math.min(...t))) : 0) + 'px');
      document.documentElement.style.setProperty('--ft-r', (!m && card && card.offsetWidth ? Math.max(0, innerWidth - card.getBoundingClientRect().left) : 0) + 'px'); };
    [bar, sheet, card].forEach(e => { if (e) { new ResizeObserver(lift).observe(e); e.addEventListener('transitionend', lift); } }); addEventListener('resize', lift); lift();
    if (ana && side) side.classList.add('ft-sheet-top');
    const fit = () => document.body.style.setProperty('--ft-bottom', bar && matchMedia('(max-width:700px)').matches ? Math.round(innerHeight - bar.getBoundingClientRect().top + 6) + 'px' : '0px');
    fit(); addEventListener('resize', fit);
    if (sheet) { sheet.classList.add('ft-sheet'); if (ana) sheet.style.setProperty('--ft-peek', '120px');
      const h = document.createElement('button'); h.className = 'ft-handle'; h.setAttribute('aria-label', 'Apri o chiudi il pannello dati');
      sheet.prepend(h); FT.drag(h, sheet, open => sheet.classList.toggle('open', open)); }
    if (card) { const x = document.createElement('button'); x.className = 'ft-close'; x.textContent = '× Torna alla mappa';
      const close = () => { typeof window.hide == 'function' ? window.hide() : card.style.display = 'none'; }; x.onclick = close; card.prepend(x);
      const ch = document.createElement('div'); ch.className = 'ft-handle'; card.prepend(ch); FT.drag(ch, card, open => open || close(), true);
      new MutationObserver(() => { if (card.style.display == 'block') sheet?.classList.remove('open'); }).observe(card, {attributes:true, attributeFilter:['style']}); }
  });
})();

// rilievo con il mare piatto: i tasselli terrarium vengono corretti nel browser (quote sotto zero → 0 m)
if (window.maplibregl) maplibregl.addProtocol('flatsea', async (p, ac) => {
  const r = await fetch(p.url.replace('flatsea://', 'https://'), {signal: ac.signal});
  if (!r.ok) throw new Error(r.status);
  const bmp = await createImageBitmap(await r.blob()), c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d', {willReadFrequently: true});
  g.drawImage(bmp, 0, 0); const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) if (d[i] < 128) { d[i] = 128; d[i + 1] = 0; d[i + 2] = 0; }   // quota = R·256 + G + B/256 − 32768
  g.putImageData(im, 0, 0);
  return {data: await (await c.convertToBlob({type: 'image/png'})).arrayBuffer()};
});
var FT_DEM = 'flatsea://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

window.FT = {
  // trascinamento verticale di una scheda: segue il dito, al rilascio decide aperta/chiusa; un tocco alterna
  drag(h, el, done, dismissOnly = false) {
    let y0 = null, h0 = 0, moved = false;
    h.addEventListener('pointerdown', e => { y0 = e.clientY; h0 = el.getBoundingClientRect().height; moved = false; h.setPointerCapture(e.pointerId); });
    h.addEventListener('pointermove', e => { if (y0 == null) return; const d = e.clientY - y0; if (Math.abs(d) > 6) moved = true;
      if (moved) { el.style.transition = 'none'; el.style.setProperty('max-height', Math.max(60, Math.min(innerHeight * .85, h0 - d)) + 'px', 'important'); } });
    const up = e => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; el.style.removeProperty('max-height'); el.style.transition = '';
      if (!moved) { if (!dismissOnly) done(!el.classList.contains('open')); return; }
      done(dismissOnly ? d < 80 : (h0 - d) > innerHeight * .35); };
    h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  },
  sat: {type:'raster', tileSize:256, maxzoom:14, tiles:['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg'],
    attribution:'<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> by <a href="https://eox.at" target="_blank" rel="noopener">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2024) · <a href="https://alessiodamico.com/?utm_source=fire-tracker&amp;utm_medium=referral&amp;utm_campaign=fire-tracker-sicilia&amp;utm_content=mappa" target="_blank">Alessio D\'Amico</a>'},
  // ricerca comune: campo con suggerimenti sotto il titolo del pannello; pick(i) apre la scheda
  search(map, names, G, pick) {
    const box = document.createElement('div'); box.className = 'ft-search';
    box.innerHTML = '<input list="ft-com" placeholder="Cerca un comune…" aria-label="Cerca un comune"><datalist id="ft-com"></datalist>';
    box.querySelector('datalist').innerHTML = names.map(n => `<option value="${String(n).replace(/[&<>"]/g, '')}">`).join('');
    document.querySelector('#side h1').after(box);
    const inp = box.querySelector('input'), norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    const go = () => { const q = norm(inp.value); if (!q) return; let i = names.findIndex(n => norm(n) == q); if (i < 0) i = names.findIndex(n => norm(n).startsWith(q)); if (i < 0) return;
      inp.value = names[i]; inp.blur(); pick(i);
      const c = G.features[i].geometry.coordinates.flat(G.features[i].geometry.type == 'Polygon' ? 1 : 2);
      map.fitBounds([[Math.min(...c.map(p => p[0])), Math.min(...c.map(p => p[1]))], [Math.max(...c.map(p => p[0])), Math.max(...c.map(p => p[1]))]], {padding:{left:380, right:380, top:80, bottom:80}, maxZoom:11.5}); };
    inp.addEventListener('change', go); inp.addEventListener('keydown', e => e.key == 'Enter' && go());
  },
  // dem: nome di una sorgente raster-dem già presente nella pagina (evita di scaricare due volte il rilievo)
  enhance(map, {dem = null, hill = true, buildings = true, flat = false} = {}) {
    if (flat) { hill = buildings = false; map.touchZoomRotate.disableRotation();
      if (matchMedia('(max-width:700px)').matches) map.once('styledata', () => map.jumpTo(map.cameraForBounds([[12.4, 36.6], [15.7, 38.35]], {padding:{top:60, bottom:190, left:6, right:6}}))); }
    // telefono: lo zoom su un'area lascia spazio alla scheda in basso
    const fb = map.fitBounds.bind(map), mq = matchMedia('(max-width:700px)');
    map.fitBounds = (b, o = {}) => fb(b, mq.matches ? {...o, padding:{top:60, bottom:Math.round(innerHeight * .6), left:24, right:24}} : o);
    const go = () => {
      const below = map.getStyle().layers[1]?.id;
      if (!dem) { dem = 'ft-dem'; map.addSource(dem, {type:'raster-dem', encoding:'terrarium', tileSize:256, maxzoom:14, tiles:[FT_DEM]}); }
      if (hill) map.addLayer({id:'ft-hill', type:'hillshade', source:dem, paint:{'hillshade-exaggeration':.4, 'hillshade-shadow-color':'#000', 'hillshade-highlight-color':'#fff', 'hillshade-accent-color':'#222'}}, below);
      if (buildings) {
        map.addSource('ft-omt', {type:'vector', url:'https://tiles.openfreemap.org/planet', attribution:'© OpenMapTiles © OpenStreetMap'});
        // da vicino la foto (10 m) sgrana: strade, nomi ed edifici OpenStreetMap aiutano a riconoscere i luoghi
        map.setGlyphs('https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf');
        const main = ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary'], true, false], txt = {'text-color':'#f4f1ea', 'text-halo-color':'rgba(10,11,13,.85)', 'text-halo-width':1.4};
        map.addLayer({id:'ft-road', type:'line', source:'ft-omt', 'source-layer':'transportation', minzoom:12, filter:['!=', ['get', 'class'], 'ferry'], layout:{'line-cap':'round', 'line-join':'round'},
          paint:{'line-color':'#f0e9dc', 'line-opacity':['interpolate', ['linear'], ['zoom'], 12, ['case', main, .25, 0], 14, ['case', main, .6, .3], 16, .65],
            'line-width':['interpolate', ['exponential', 1.5], ['zoom'], 12, ['case', main, 1, .4], 15, ['case', main, 3, 1.4], 18, ['case', main, 14, 7]]}}, below);
        map.addLayer({id:'ft-rname', type:'symbol', source:'ft-omt', 'source-layer':'transportation_name', minzoom:14, layout:{'symbol-placement':'line', 'text-field':['coalesce', ['get', 'name'], ['get', 'ref'], ''], 'text-font':['Noto Sans Regular'], 'text-size':12}, paint:txt});
        map.addLayer({id:'ft-place', type:'symbol', source:'ft-omt', 'source-layer':'place', minzoom:11.5, filter:['match', ['get', 'class'], ['city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood', 'isolated_dwelling'], true, false],
          layout:{'text-field':['coalesce', ['get', 'name:it'], ['get', 'name'], ''], 'text-font':['Noto Sans Regular'], 'text-size':13, 'text-max-width':8}, paint:txt});
        map.addLayer({id:'ft-bld', type:'fill-extrusion', source:'ft-omt', 'source-layer':'building', minzoom:14, paint:{'fill-extrusion-color':'#cfc8bc',
          'fill-extrusion-height':['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base':['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity':['interpolate', ['linear'], ['zoom'], 14, 0, 15, .8]}});
      }
      if (!flat) try { map.setSky({'sky-color':'#0f1a2a', 'horizon-color':'#3b4859', 'fog-color':'#2a3340', 'sky-horizon-blend':.7, 'horizon-fog-blend':.6, 'fog-ground-blend':.5,
        'atmosphere-blend':['interpolate', ['linear'], ['zoom'], 0, 1, 10, 0]}); } catch (_) {}
    };
    map.loaded() ? go() : map.once('load', go);
  }
};
