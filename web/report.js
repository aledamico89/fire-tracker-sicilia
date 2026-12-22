// Report: scheda di un comune e confronti prima/dopo. Il file dei comuni si scarica intero: la scelta resta sul dispositivo, senza essere inviata né salvata.
(() => {
  const $ = s => document.querySelector(s), it = v => v.toLocaleString('it-IT', { useGrouping: 'always' }), CAMPO = .714, MESI = 'gen feb mar apr mag giu lug ago set ott nov dic'.split(' ');
  const ha = v => it(v < 10 ? Math.round(v * 10) / 10 : v < 1000 ? Math.round(v) : Math.round(v / 10) * 10);
  const pct = v => v && v < 1 ? 'meno dell\'1%' : Math.round(v) + '%';
  const piano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’\s-]+/g, ' ').trim().toLowerCase();

  // prima e dopo
  document.querySelectorAll('.pd').forEach(p => p.querySelector('input').addEventListener('input', e => p.style.setProperty('--x', e.target.value + '%')));
  const sch = [...document.querySelectorAll('#pdt button')];
  sch.forEach((b, i) => b.addEventListener('click', () => { sch.forEach((c, j) => c.setAttribute('aria-pressed', j === i)); document.querySelectorAll('.pds>li').forEach((l, j) => l.classList.toggle('on', j === i)); }));

  // stampa: le foto ancora da caricare vanno aspettate, altrimenti restano vuote
  const foto = () => { const F = [...document.querySelectorAll('.pd img')]; F.forEach(i => i.loading = 'eager'); return Promise.race([Promise.all(F.map(i => i.decode().catch(() => 0))), new Promise(r => setTimeout(r, 6000))]); };
  $('#stampa')?.addEventListener('click', async () => { await foto(); print(); }); addEventListener('beforeprint', foto);

  // ricerca
  const q = $('#cq'), ls = $('#cl'), out = $('#sch'); if (!q) return;
  let D, attesa, att = -1, C;
  const carica = () => attesa ||= fetch('data/report_comuni.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => D = d).catch(() => { attesa = null; $('#cm').textContent = 'Dati non caricati. Controlla la connessione e riprova.'; });
  const chiudi = () => { ls.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); att = -1; };
  // campo vuoto: via anche la scheda, si riparte da capo
  const azzera = () => { q.value = ''; $('#cx').hidden = true; $('#cm').textContent = ''; chiudi(); if (out.hidden) return; out.hidden = true; C = null; $('#cy').value = 2001; $('#mio').classList.remove('on'); $('#cs').textContent = 'Ricerca azzerata.'; };
  const cerca = async () => {
    if (!q.value.trim()) return azzera();
    $('#cx').hidden = false;
    if (!D) await carica(); if (!D) return;
    const t = piano(q.value); if (!t) return chiudi();
    const r = D.comuni.map((c, i) => [i, piano(c[0]).startsWith(t) ? 0 : piano(c[0]).includes(t) ? 1 : 2]).filter(x => x[1] < 2).sort((a, b) => a[1] - b[1]).slice(0, 7);
    ls.replaceChildren(...r.map(([i], k) => { const l = document.createElement('li'); l.id = 'co' + k; l.role = 'option'; l.dataset.i = i; l.setAttribute('aria-selected', 'false'); l.textContent = `${D.comuni[i][0]} (${D.comuni[i][1]})`; return l; }));
    $('#cm').textContent = r.length ? '' : 'Nessun comune con questo nome.'; att = -1; ls.hidden = !r.length; q.setAttribute('aria-expanded', String(!!r.length));
  };
  q.addEventListener('focus', () => { $('#cm').textContent = ''; carica(); }); q.addEventListener('input', cerca);
  $('#cx').addEventListener('click', () => { azzera(); q.focus(); });
  q.addEventListener('keydown', e => {
    const L = [...ls.children]; if (e.key === 'Escape') return chiudi(); if (ls.hidden || !L.length) return;
    if (e.key === 'Enter') { e.preventDefault(); return mostra(+L[Math.max(att, 0)].dataset.i); }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault(); att = (att + (e.key === 'ArrowDown' ? 1 : att < 0 ? 0 : -1) + L.length) % L.length;
    L.forEach((l, i) => l.setAttribute('aria-selected', String(i === att))); q.setAttribute('aria-activedescendant', 'co' + att);
  });
  ls.addEventListener('mousedown', e => e.preventDefault());
  ls.addEventListener('click', e => { const l = e.target.closest('li'); if (l) mostra(+l.dataset.i); });
  q.addEventListener('blur', () => setTimeout(chiudi, 150));

  // nota sulla privacy: si chiude toccando fuori o con Esc
  const pv = $('.pv'); document.addEventListener('click', e => { if (!pv.contains(e.target)) pv.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') pv.open = false; });

  // disegno: coordinate a differenze, y verso nord
  const punti = r => { const p = []; let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) p.push([x += r[i], y += r[i + 1]]); return p; };
  const via = r => 'M' + punti(r).map(p => p[0] + ' ' + -p[1]).join('L') + 'Z';
  function mappa(c) {
    const P = c[7].map(punti).flat(), xs = P.map(p => p[0]), ys = P.map(p => -p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, m = Math.max(w, h) * .03;
    const km = [10, 5, 2, 1, .5].find(k => k * 1000 / D.u < w * .4) || .5, L = km * 1000 / D.u, f = Math.max(w, h) / 24, o = c[7].map(via).join('');
    return `<svg viewBox="${x0 - m} ${y0 - m} ${w + 2 * m} ${h + 2 * m + f * 2.4}" role="img" aria-label="Forma del comune con le aree bruciate dal 2021 al 2026"><defs><clipPath id="cp"><path d="${o}"/></clipPath></defs><path d="${o}" class="t"/><g clip-path="url(#cp)">${c[8].map(i => `<path d="${D.aree[i].slice(1).map(via).join('')}" fill-rule="evenodd" class="b"/>`).join('')}</g><path d="M${x0} ${y0 + h + f * 2.2}h${L}" class="sc"/><text x="${x0}" y="${y0 + h + f * 1.8}" font-size="${f}">${it(km)} km</text></svg>`;
  }
  // grafici a colonne: scala con numeri tondi e valore della colonna sotto il dito o il puntatore
  const scala = (mx, u) => { const s = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(s => mx / s <= 4) || 2000, t = Math.max(1, Math.ceil(mx / s)) * s; return [t, Array.from({ length: t / s + 1 }, (_, i) => `<span style="--h:${i * s / t * 100}%">${it(i * s)}${u}</span>`).join('')]; };
  const punta = (id, base) => {
    const o = $('#' + id), b = o.parentNode.querySelector('.bl');
    const su = l => { o.querySelector('.at')?.classList.remove('at'); if (!l) { b.hidden = true; return; } l.classList.add('at'); b.textContent = l.dataset.t; b.hidden = false; const R = o.parentNode.getBoundingClientRect(), r = l.getBoundingClientRect(), w = b.offsetWidth / 2; b.style.left = Math.min(Math.max(r.left - R.left + r.width / 2, w), R.width - w) + 'px'; };
    const da = e => { const r = o.getBoundingClientRect(), n = o.children.length; su(o.children[Math.min(n - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * n)))]); };
    o.addEventListener('pointermove', da); o.addEventListener('pointerdown', da); o.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') su(base?.()); });
    return () => su(base?.());
  };
  addEventListener('resize', () => { if (C) { puM(); puA(); } });
  const LM = 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split(' ');
  const puM = punta('cmc'), puA = punta('cyc', () => $('#cyc').children[$('#cy').value - 2001]);
  function mostra(i) {
    const c = C = D.comuni[i], [n, p, terr, uni, anni, mesi] = c, s = D.sicilia, a = /^A/.test(n) ? 'Ad ' : 'A ', t = mesi.reduce((x, y) => x + y, 0), q1 = uni / terr * 100, q2 = s.un / s.ha * 100, campi = Math.round(uni / CAMPO);
    q.value = n; $('#cx').hidden = false; chiudi(); q.blur(); $('#cn').textContent = `${n} (${p})`;
    $('#cf').innerHTML = uni ? `Dal 2021 il fuoco ha toccato <b>${ha(uni)} ettari</b>, quanto <b>${campi === 1 ? 'un campo' : it(campi > 1000 ? Math.round(campi / 10) * 10 : Math.max(campi, 1)) + ' campi'} da calcio</b>.` : 'Dal 2021 i satelliti europei non hanno registrato aree bruciate. Non vedono però gli incendi piccoli: non vuol dire che non ce ne siano stati.';
    $('#cmap').innerHTML = mappa(c);
    $('#cp1').innerHTML = `<li><span>${n}</span><i style="--w:${q1}%"></i><b>${uni ? pct(q1) : '0%'}</b></li><li class="fd"><span>Sicilia</span><i style="--w:${q2}%"></i><b>${pct(q2)}</b></li>`;
    $('#ca').innerHTML = anni.map((v, k) => `<li><span>${2021 + k}</span><b>${v ? ha(v) : '–'}</b></li>`).join('');
    const st = s.mesi.reduce((x, y) => x + y, 0), M = mesi.map(v => t ? v / t * 100 : 0), S = s.mesi.map(v => v / st * 100), [top, gr] = scala(Math.max(...M, ...S), '%'), k = M.indexOf(Math.max(...M)), kn = LM[k];
    $('#cms').hidden = !t;
    $('#cmt').textContent = t ? `${a}${n} il mese peggiore è ${kn}: ${M[k] > 99.5 ? 'quasi tutto è bruciato allora' : `${pct(M[k])} degli ettari bruciati`}. ${k === 6 ? `Lo stesso vale per la Sicilia, con il ${pct(S[6])}` : `In Sicilia è luglio, con il ${pct(S[6])}`}.` : '';
    $('#cmc').innerHTML = M.map((v, j) => `<li data-t="${LM[j]}: ${n} ${pct(v)}, Sicilia ${pct(S[j])}"><b class="vh">${LM[j]}: ${pct(v)}, Sicilia ${pct(S[j])}</b><i style="--h:${v / top * 100}%"></i><em style="--h:${S[j] / top * 100}%"></em><span aria-hidden="true">${MESI[j]}</span></li>`).join(''); $('#cmg').innerHTML = gr; puM();
    out.hidden = false; da(); $('#mio').classList.add('on'); $('#cs').textContent = `Scheda di ${n} aggiornata qui sotto.`;
    out.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function da() {
    if (!C) return; const f = C[6], y = +$('#cy').value, v = f.slice(y - 2001), t = v.reduce((a, b) => a + b, 0), n = v.filter(Boolean).length, mx = Math.max(...f, 1), w = 2001 + f.indexOf(mx), [tp, ga] = scala(mx, '');
    $('#cyo').textContent = y; $('#cy').setAttribute('aria-valuetext', y);
    $('#cyt').innerHTML = t ? `${y === 2026 ? 'Nel 2026' : `Dal ${y} al 2026`} il satellite ha visto <b>${t === 1 ? 'un focolaio' : it(t) + ' focolai'}</b>${y === 2026 ? '' : `, in <b>${n} ${n === 1 ? 'anno' : 'anni'} su ${v.length}</b>`}.` : `${y === 2026 ? 'Nel 2026' : `Dal ${y} al 2026`} il satellite non ha visto focolai.`;
    $('#cyc').innerHTML = f.map((x, j) => `<li class="${j + 2001 < y ? 'no' : ''}" data-t="${2001 + j}: ${x === 1 ? 'un focolaio' : it(x) + ' focolai'}"><b class="vh">${2001 + j}: ${x}</b><i style="--h:${x / tp * 100}%"></i></li>`).join(''); $('#cyg').innerHTML = ga; puA();
    $('#cyw').textContent = Math.max(...f) ? `L'anno con più focolai è il ${w}: ${it(mx)}.` : '';
  }
  $('#cy').addEventListener('input', da);
  $('#csp').addEventListener('click', () => { document.body.classList.add('solo'); print(); });
  addEventListener('afterprint', () => document.body.classList.remove('solo'));
})();
