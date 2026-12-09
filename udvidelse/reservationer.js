/*
 * Reservationer pr. titel: Ciceros reservationssøgning giver én række pr. reservation (fx 3000+).
 * cicero-side.js samler svaret pr. faust; her vises en knap "Vis pr. titel" og et panel med
 * Titel · Forfatter · Faust · Res. · Eks. · Hjemme · Res./eks., sorteret efter res. pr. eksemplar,
 * med filter, Kopiér (til Excel) og klik på titel → katalogsøgning.
 */
(() => {
  'use strict';
  const NH = window.NH;
  if (!NH || NH.reservationerModul) return;
  NH.reservationerModul = true;

  let data = null, sti = '', sortering = { k: 'prEks', ned: true }, minPrEks = '';

  window.addEventListener('nh-reservationer', (e) => {
    try { data = JSON.parse(e.detail); } catch (_) { return; }
    for (const t of data.titler) t.prEks = t.eks > 0 ? t.res / t.eks : Infinity;
    sti = location.pathname;
    if (panel.style.display === 'flex') tegn();
    vis();
  });

  // ---------- Knappen ----------
  const knap = NH.add(`<button type="button" class="nh-res-knap" style="position:fixed;top:78px;right:24px;z-index:2147483000;display:none;
    padding:7px 14px;border:0;border-radius:18px;background:#1976d2;color:#fff;font:600 13px system-ui,'Segoe UI',sans-serif;
    cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.35)"></button>`);
  knap.addEventListener('click', aabn);
  function vis() {
    const til = NH.cfg.resPrTitel && data && location.pathname === sti;
    knap.style.display = til ? 'block' : 'none';
    if (til) knap.textContent = 'Vis pr. titel (' + data.titler.length + ' titler)';
    if (!til && panel.style.display === 'flex') luk();
  }
  setInterval(vis, 500);
  NH.onCfg(vis);

  // ---------- Panelet ----------
  const panel = NH.add(`<div class="nh-res-panel" role="dialog" aria-label="Reservationer pr. titel" style="position:fixed;inset:56px max(24px, calc(50vw - 600px));
    z-index:2147483001;display:none;flex-direction:column;background:#262626;color:#ececec;border-radius:10px;
    box-shadow:0 10px 40px rgba(0,0,0,.55);font:13px/1.4 system-ui,'Segoe UI',sans-serif;overflow:hidden">
    <style>
      .nh-res-panel .top{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid #3a3a3a;flex-wrap:wrap}
      .nh-res-panel .top b{font-size:15px}
      .nh-res-panel .info{color:#a0a0a0;flex:1}
      .nh-res-panel label{color:#a0a0a0}
      .nh-res-panel input{width:56px;margin-left:6px;padding:4px 6px;border:1px solid #555;border-radius:5px;background:#1e1e1e;color:#ececec;font:inherit}
      .nh-res-panel button{padding:5px 12px;border:1px solid #555;border-radius:6px;background:#333;color:#ececec;font:inherit;cursor:pointer}
      .nh-res-panel button:hover{background:#3d3d3d}
      .nh-res-panel .rul{overflow:auto;flex:1}
      .nh-res-panel table{border-collapse:collapse;width:100%}
      .nh-res-panel th{position:sticky;top:0;background:#2e2e2e;text-align:left;font-weight:600;padding:8px 10px;cursor:pointer;white-space:nowrap;user-select:none}
      .nh-res-panel th.tal,.nh-res-panel td.tal{text-align:right}
      .nh-res-panel td{padding:6px 10px;border-top:1px solid #333;vertical-align:top}
      .nh-res-panel tr:hover td{background:#2f2f2f}
      .nh-res-panel td.titel a{color:#8ab4f8;text-decoration:none;cursor:pointer}
      .nh-res-panel td.titel a:hover{text-decoration:underline}
      .nh-res-panel .ingen{color:#ffb74d}
      .nh-res-panel .tom{padding:24px;color:#a0a0a0;text-align:center}
    </style>
    <div class="top">
      <b>Reservationer pr. titel</b><span class="info"></span>
      <label>Mindst<input type="number" min="0" step="0.5" class="min" placeholder="0"> res. pr. eks.</label>
      <button type="button" class="kop">Kopiér</button>
      <button type="button" class="luk" aria-label="Luk">✕</button>
    </div>
    <div class="rul"><table><thead><tr></tr></thead><tbody></tbody></table></div>
  </div>`);
  const $ = (s) => panel.querySelector(s);
  const KOL = [
    { k: 'titel', n: 'Titel' }, { k: 'forfatter', n: 'Forfatter' }, { k: 'faust', n: 'Faust' },
    { k: 'res', n: 'Res.', tal: 1 }, { k: 'eks', n: 'Eks.', tal: 1 }, { k: 'hjemme', n: 'Hjemme', tal: 1 }, { k: 'prEks', n: 'Res./eks.', tal: 1 },
  ];
  const prEksTekst = (t) => (t.eks > 0 ? (Math.round(t.prEks * 10) / 10).toFixed(1).replace('.', ',') : 'ingen eks.');
  function raekker() {
    const min = parseFloat(String(minPrEks).replace(',', '.'));
    let r = data ? data.titler.filter((t) => !(min > 0) || t.prEks >= min) : [];
    const { k, ned } = sortering;
    r = r.slice().sort((a, b) => {
      const x = a[k], y = b[k];
      const c = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'da');
      return (ned ? -c : c) || b.res - a.res || String(a.titel).localeCompare(String(b.titel), 'da');
    });
    return r;
  }
  function tegn() {
    const hoved = $('thead tr');
    hoved.textContent = '';
    for (const c of KOL) {
      const th = document.createElement('th');
      th.textContent = c.n + (sortering.k === c.k ? (sortering.ned ? ' ↓' : ' ↑') : '');
      if (c.tal) th.className = 'tal';
      th.addEventListener('click', () => {
        sortering = sortering.k === c.k ? { k: c.k, ned: !sortering.ned } : { k: c.k, ned: !!c.tal };
        tegn();
      });
      hoved.append(th);
    }
    const krop = $('tbody');
    krop.textContent = '';
    const r = raekker();
    $('.info').textContent = data ? `${data.titler.length} titler · ${data.i_alt} reservationer` + (r.length !== data.titler.length ? ` · ${r.length} vist` : '') : '';
    if (!r.length) {
      const tr = document.createElement('tr'), td = document.createElement('td');
      td.colSpan = KOL.length; td.className = 'tom'; td.textContent = 'Ingen titler med det filter.';
      tr.append(td); krop.append(tr); return;
    }
    for (const t of r) {
      const tr = document.createElement('tr');
      for (const c of KOL) {
        const td = document.createElement('td');
        if (c.tal) td.className = 'tal';
        if (c.k === 'titel') {
          td.className = 'titel';
          const a = document.createElement('a');
          a.textContent = t.titel || '(uden titel)';
          a.title = 'Åbn i katalogsøgningen';
          a.addEventListener('click', () => { luk(); if (NH.katalog) NH.katalog({ cql: t.faust }); });
          td.append(a);
        } else if (c.k === 'prEks') {
          td.textContent = prEksTekst(t);
          if (!(t.eks > 0)) td.classList.add('ingen');
        } else td.textContent = t[c.k];
        tr.append(td);
      }
      krop.append(tr);
    }
  }
  function aabn() { if (!data) return; panel.style.display = 'flex'; tegn(); $('.min').value = minPrEks; }
  function luk() { panel.style.display = 'none'; }
  $('.luk').addEventListener('click', luk);
  $('.min').addEventListener('input', (e) => { minPrEks = e.target.value; tegn(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.style.display === 'flex') luk(); }, true);

  // Kopiér som tabulatorsepareret tekst (sættes direkte ind i Excel)
  $('.kop').addEventListener('click', async () => {
    const r = raekker();
    const ren = (v) => String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ');
    const tekst = [KOL.map((c) => c.n).join('\t'), ...r.map((t) => KOL.map((c) => ren(c.k === 'prEks' ? prEksTekst(t) : t[c.k])).join('\t'))].join('\r\n');
    let ok = false;
    try { await navigator.clipboard.writeText(tekst); ok = true; } catch (_) {}
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = tekst; ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.append(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove();
    }
    NH.toast(ok ? `${r.length} titler kopieret – klar til Excel` : 'Kunne ikke kopiere');
  });
})();
