// Elementi condivisi: menu delle sezioni, crediti, mappa di base (Sentinel-2 di EOX, uso non commerciale), rilievo ombreggiato, cielo, edifici 3D
(() => {
  // tema: scelta salvata solo in questo browser, altrimenti quello del dispositivo
  const R = document.documentElement, mqL = matchMedia('(prefers-color-scheme: light)'), saved = () => { try { return localStorage.getItem('ft-tema'); } catch { return null; } };
  const paint = () => { const t = saved() || (mqL.matches ? 'light' : 'dark'); R.dataset.theme = t; document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'light' ? '#ffffff' : '#141518');
    const b = document.querySelector('#theme'); if (b) { const l = t === 'light' ? 'Tema chiaro attivo, passa a quello scuro' : 'Tema scuro attivo, passa a quello chiaro'; b.setAttribute('aria-label', l); b.title = l;   // l'icona mostra il tema attivo
      b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t === 'light' ? '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>' : '<path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7z"/>'}</svg>`; } dispatchEvent(new Event('ft-tema')); };
  paint(); mqL.addEventListener('change', paint);
  const P = [['./', 'Evento 2023'], ['storico.html', 'Storico'], ['rischio.html', 'Rischio'], ['catasto.html', "Dopo l'incendio"], ['report.html', 'Report']];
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
    document.querySelector('#stampa')?.addEventListener('click', () => print());
    document.querySelector('#cita')?.addEventListener('click', async e => {
      const b = e.currentTarget, c = document.querySelector('#cit');
      try { await navigator.clipboard.writeText(c.textContent); b.textContent = 'Citazione copiata'; setTimeout(() => b.textContent = 'Copia citazione', 2500); }
      catch { c.parentNode.classList.add('on'); c.scrollIntoView({ block: 'center' }); getSelection().selectAllChildren(c); }  // senza permesso: la mostra già selezionata
    });
    const nav = document.createElement('nav'); nav.setAttribute('aria-label', 'Sezioni');
    nav.innerHTML = P.map(([h, t]) => `<a href="${h}"${h == here || (h == './' && here == 'index.html') ? ' class="on" aria-current="page"' : ''}>${t}</a>`).join('');
    const foot = document.createElement('div'); foot.className = 'ft-foot';
    foot.innerHTML = `© 2026 <a href="https://alessiodamico.com/?utm_source=fire-tracker&amp;utm_medium=referral&amp;utm_campaign=fire-tracker-sicilia&amp;utm_content=footer" target="_blank" rel="noopener">Alessio D'Amico</a> · ideazione e design<br>` +
      `Codice open source <a href="https://github.com/aledamico89/fire-tracker-sicilia" target="_blank" rel="noopener">MIT</a> · dati © delle rispettive fonti<br><a href="note.html">Privacy e note legali</a>`;
    nav.className = 'nav'; document.querySelector('#nav').append(nav); document.querySelector('#data').append(foot); nav.querySelector('[aria-current]')?.scrollIntoView?.({block:'nearest', inline:'center'});
    document.querySelector('#theme').onclick = () => { try { localStorage.setItem('ft-tema', R.dataset.theme === 'light' ? 'dark' : 'light'); } catch { /* senza memoria vale solo il dispositivo */ } paint(); }; paint();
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
  small: matchMedia('(max-width:1023px)'),
  css: v => getComputedStyle(document.documentElement).getPropertyValue(v).trim(),
  esc: s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`),
  // comune scelto: resta solo in questo browser
  mem: {get() { try { return localStorage.getItem('ft-comune'); } catch { return null; } }, set(v) { try { v ? localStorage.setItem('ft-comune', v) : localStorage.removeItem('ft-comune'); } catch { /* navigazione privata */ } }},
  // mappa con comandi in italiano; sul telefono si muove con due dita, così la pagina scorre
  map(o, compass = false) {
    const m = new maplibregl.Map({container:'map', attributionControl:false, cooperativeGestures:FT.small.matches,
      locale:{'CooperativeGesturesHandler.MobileHelpText':compass ? 'Usa due dita per muovere la mappa. Spostale insieme su o giù per inclinarla' : 'Usa due dita per muovere la mappa', 'CooperativeGesturesHandler.WindowsHelpText':'Tieni premuto Ctrl e scorri per ingrandire', 'CooperativeGesturesHandler.MacHelpText':'Tieni premuto ⌘ e scorri per ingrandire',
        'NavigationControl.ZoomIn':'Ingrandisci', 'NavigationControl.ZoomOut':'Riduci', 'NavigationControl.ResetBearing':'Torna a nord', 'Map.Title':'Mappa', 'Popup.Close':'Chiudi'}, ...o});
    // con la mappa a due dita MapLibre ne chiede tre per inclinare: qui ne bastano due, come nelle altre mappe
    if (compass && m.touchPitch?._map) m.touchPitch._map = Object.create(m, {cooperativeGestures:{value:{isEnabled:() => false}}});
    m.ready = new Promise(r => m.once('load', r));
    // crediti obbligatori in una riga sottile in fondo alla barra sotto la mappa; «altre fonti» apre l'elenco completo con i link
    const src = document.querySelector('.src'); if (src) { const d = document.createElement('div'); d.className = 'ft-cred';
      d.innerHTML = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> by EOX, Copernicus Sentinel 2024 · <details><summary>altre fonti</summary><div class="all"></div></details>';
      d.querySelector('.all').innerHTML = src.innerHTML; src.replaceWith(d); }
    m.addControl(new maplibregl.NavigationControl({showCompass:compass, visualizePitch:compass}), 'bottom-left');
    FT.small.addEventListener('change', e => m.cooperativeGestures[e.matches ? 'enable' : 'disable']());
    return m;
  },
  // margini per inquadrare un luogo nello spazio libero tra i pannelli (computer) o con un bordo uguale (telefono)
  pad(n) {
    if (FT.small.matches) return n; const r = s => document.querySelector(s).getBoundingClientRect();
    return {left:r('#intro').right + n, right:innerWidth - r('#data').left + n, top:r('#nav').bottom + n, bottom:innerHeight - r('.under').top + n};
  },
  // sfondo dal satellite: stessa immagine nei due temi, scurita o schiarita
  tone() { const L = document.documentElement.dataset.theme === 'light'; return {'raster-brightness-min':L ? .79 : 0, 'raster-brightness-max':L ? 1 : .55, 'raster-contrast':L ? .6 : -.15, 'raster-saturation':L ? -.25 : -.6}; },
  // punto di uno strato sotto il dito o il mouse; col dito basta toccare vicino
  near(map, p, layer) {
    const d = matchMedia('(pointer:coarse)').matches ? 12 : 2;
    return map.getLayer(layer) ? map.queryRenderedFeatures([[p.x - d, p.y - d], [p.x + d, p.y + d]], {layers:[layer]})[0] : undefined;
  },
  // etichetta di un punto: segue il mouse, con un tocco o un clic resta aperta finché non si tocca altrove
  tip(map, layer, key, html) {
    const p = new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:12}); let cur = null, fixed = false;
    const close = () => { p.remove(); cur = null; fixed = false; };
    const show = f => { cur = key(f.properties); p.setLngLat(f.geometry.coordinates).setHTML(html(f.properties)); if (!p.isOpen()) p.addTo(map); };
    map.on('mousemove', layer, e => { const f = e.features[0]; if (key(f.properties) !== cur) { fixed = false; show(f); } });
    map.on('mouseleave', layer, () => { if (!fixed) close(); });
    map.on('click', e => { const f = FT.near(map, e.point, layer); if (f) { show(f); fixed = true; } else close(); });
    return {close, refresh(F) { if (cur === null) return; const f = F.find(f => key(f.properties) === cur); f ? show(f) : close(); }};   // i valori cambiano con l'ora
  },
  // ricerca con suggerimenti: frecce, Invio, Esc e tocco. C = [[nome, provincia], …], sel() = scelto ora, pick(i) = scelta
  combo(q, ql, C, sel, pick) {
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').trim(), key = C.map(c => norm(c[0])); let hits = [], cur = -1;
    const shut = () => { ql.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); cur = -1; };
    const mark = j => { cur = j; [...ql.children].forEach((li, x) => li.setAttribute('aria-selected', x === j)); const li = ql.children[j]; if (li?.id) { q.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({block:'nearest'}); } };
    const list = () => { const s = norm(q.value); if (!s) return shut(); const a = [...key.keys()];
      hits = [...a.filter(i => key[i].startsWith(s)), ...a.filter(i => !key[i].startsWith(s) && key[i].includes(s))].slice(0, 8);
      ql.innerHTML = hits.map((i, j) => `<li role="option" id="qo${j}" aria-selected="false" data-i="${i}"><span>${FT.esc(C[i][0])}</span><span>${FT.esc(C[i][1])}</span></li>`).join('') || '<li class="none" role="option" aria-disabled="true">Nessun comune con questo nome</li>';
      ql.hidden = false; q.setAttribute('aria-expanded', 'true'); if (hits.length) mark(0); };
    const all = () => { shut(); if (sel() >= 0) pick(-1); else q.value = ''; };   // ricerca vuota = di nuovo tutta la Sicilia
    const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Cancella e mostra tutta la Sicilia'); q.after(x);
    x.onpointerdown = e => e.preventDefault(); x.onclick = () => { all(); q.focus({preventScroll:true}); };
    q.oninput = () => norm(q.value) ? list() : all(); q.onfocus = () => q.select();
    q.onkeydown = e => { if (e.key === 'Escape') { shut(); return; } if (e.key === 'Enter') { e.preventDefault(); if (ql.hidden) list(); if (hits[cur] !== undefined) { const i = hits[cur]; shut(); pick(i); if (FT.small.matches) q.blur(); } return; }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); if (ql.hidden) list(); else if (hits.length) mark((cur + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length); } };
    // sul telefono il tocco toglie il fuoco alla casella prima del clic: l'elenco si chiude un attimo dopo, così il clic arriva
    ql.onpointerdown = ql.onmousedown = e => e.preventDefault();
    ql.onclick = e => { const li = e.target.closest('[data-i]'); if (li) { clearTimeout(t); shut(); pick(+li.dataset.i); q.value = C[+li.dataset.i][0]; q.blur(); } };
    let t; q.onblur = () => { clearTimeout(t); t = setTimeout(() => { if (document.activeElement === q) return; shut(); q.value = sel() < 0 ? '' : C[sel()][0]; }, 250); };
  },
  // grafico a barre nei colori del tema; le etichette si diradano da sole se non c'è spazio
  bars(cv, v, lab, {hi = -1, f = null, title = ''} = {}) {
    const r = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    cv.width = w * r; cv.height = h * r; const g = cv.getContext('2d'); g.scale(r, r); g.font = '13px "Rethink Sans",system-ui'; g.textAlign = 'center';
    const mx = Math.max(...v, 1), bw = w / v.length, top = f ? 18 : 2, base = h - 19, wd = Math.max(...lab.map(l => g.measureText(l).width)) + 8, st = wd > bw ? Math.ceil((wd + 10) / bw) : 1, gap = bw > 24 ? 4 : 2;
    v.forEach((y, i) => { const bh = y ? Math.max(2, (base - top) * y / mx) : 0; g.fillStyle = hi < 0 || i === hi ? FT.css('--acc') : FT.css('--bar'); g.beginPath(); g.roundRect(i * bw + gap / 2, base - bh, bw - gap, bh, [Math.min(3, bh), Math.min(3, bh), 0, 0]); g.fill();
      const near = hi >= 0 && i !== hi && Math.abs(i - hi) * bw < wd;
      if (lab[i] && (i === hi || (i % st === 0 && !near))) { g.fillStyle = FT.css(i === hi ? '--txt' : '--mut'); g.fillText(lab[i], Math.min(w - wd / 2 + 4, Math.max(wd / 2 - 4, i * bw + bw / 2)), h - 4); }
      if (f && y) { g.fillStyle = FT.css('--txt'); g.fillText(f(y), i * bw + bw / 2, base - bh - 5); } });
    const j = v.indexOf(mx); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `${title}: massimo ${(f || String)(mx)}${lab[j] ? ' (' + lab[j] + ')' : ''}`);
  },
  sat: {type:'raster', tileSize:256, maxzoom:14, tiles:['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg']},
  // dem: nome di una sorgente raster-dem già presente nella pagina (evita di scaricare due volte il rilievo)
  enhance(map, {dem = null, hill = true, buildings = true} = {}) {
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
      try { map.setSky({'sky-color':'#0f1a2a', 'horizon-color':'#3b4859', 'fog-color':'#2a3340', 'sky-horizon-blend':.7, 'horizon-fog-blend':.6, 'fog-ground-blend':.5,
        'atmosphere-blend':['interpolate', ['linear'], ['zoom'], 0, 1, 10, 0]}); } catch (_) {}
    };
    map.ready.then(go);
  }
};
