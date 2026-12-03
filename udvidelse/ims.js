/*
 * IMS-placering på fanen Materialer: en grå linje under Placering med IMS-hyldeteksten, fx
 *   Hovedbiblioteket/Voksen/Udlån/Krimi
 *   [IMS] VO krimi/spænd Jeo - Ka
 * Musen over linjen viser IMS-placeringen (hvis den er en anden end hyldeteksten) og IMS-status.
 *
 * Materialenummer → internt id kommer fra Ciceros egen materialeliste (cicero-side.js),
 * og hvert materiale slås op med Ciceros eget login – kun synlige rækker, højst 3 ad gangen,
 * og svarene huskes i 2 minutter, så længe siden er åben.
 */
(() => {
  'use strict';
  const NH = window.NH;
  if (!NH || NH.ims) return;
  NH.ims = true;

  const CACHE_MS = 120000, SAMTIDIGE = 3;
  const ider = new Map();  // materialenummer → id
  const svar = new Map();  // id → { t, d }
  const igangMid = new Set();
  const venter = new Map();
  const koe = [];
  let naesteId = 1, aktive = 0;

  window.addEventListener('nh-materialer', (e) => {
    try { for (const [nr, id] of JSON.parse(e.detail)) ider.set(String(nr), id); } catch (_) {}
    planlaeg();
  });
  window.addEventListener('nh-ims-svar', (e) => {
    let d;
    try { d = JSON.parse(e.detail); } catch (_) { return; }
    const f = venter.get(d.id);
    if (f) { venter.delete(d.id); f(d); }
  });

  function koer() {
    while (aktive < SAMTIDIGE && koe.length) {
      const mid = koe.shift();
      aktive++;
      const id = naesteId++;
      const faerdig = (d) => {
        clearTimeout(t); aktive--; igangMid.delete(mid);
        svar.set(mid, { t: Date.now(), d });
        planlaeg(); koer();
      };
      const t = setTimeout(() => { venter.delete(id); faerdig({ fejl: 'intet svar' }); }, 20000);
      venter.set(id, faerdig);
      window.dispatchEvent(new CustomEvent('nh-ims-hent', { detail: JSON.stringify({ id, mid }) }));
    }
  }
  function bestil(mid) {
    if (igangMid.has(mid)) return;
    igangMid.add(mid);
    koe.push(mid);
    koer();
  }
  const frisk = (mid) => { const c = svar.get(mid); return c && Date.now() - c.t < CACHE_MS ? c.d : null; };

  // ---------- Find rækkerne ----------
  const ord = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const HOVED = 'th, [role="columnheader"], mat-header-cell, .mat-mdc-header-cell';
  const CELLE = 'td, [role="cell"], [role="gridcell"], mat-cell, .mat-mdc-cell';

  function placeringsHoveder() {
    return [...document.querySelectorAll(HOVED)].filter((h) => /^placering\b/.test(ord(h.textContent)) && h.textContent.length < 60 && NH.visible(h));
  }
  function materialeId(row) {
    for (const n of NH.textNodes(row, 200)) {
      if (n.parentElement && n.parentElement.closest('[data-nh-ims]')) continue;
      const id = ider.get(n.data.trim());
      if (id != null) return id;
    }
    return null;
  }

  // Tager udgangspunkt i rækkerne (dem med et kendt materialenummer). Overskriften "Placering" findes ud fra
  // placeringen på skærmen – den nærmeste ovenover – så det virker, også når Cicero har overskrifterne i en
  // anden tabel end rækkerne (faste overskrifter over et rulle-felt).
  function opdater() {
    if (!NH.cfg.ims) return fjernAlle();
    if (!ider.size) return;
    const hoveder = placeringsHoveder().map((h) => ({ h, r: h.getBoundingClientRect() }));
    if (!hoveder.length) return;
    for (const row of document.querySelectorAll(NH.ROW_SEL)) {
      if (row.querySelector(HOVED) || row.closest('thead')) continue;
      const rr = row.getBoundingClientRect();
      if (!rr.width || rr.bottom < 0 || rr.top > innerHeight) continue;   // kun synlige rækker
      const mid = materialeId(row);
      if (mid == null) continue;
      let bedst = null;
      for (const o of hoveder) {
        const cx = (o.r.left + o.r.right) / 2;
        if (o.r.bottom > rr.top + 2 || cx < rr.left || cx > rr.right) continue;
        if (!bedst || o.r.bottom > bedst.r.bottom) bedst = o;
      }
      if (!bedst) continue;
      const cx = (bedst.r.left + bedst.r.right) / 2;
      const celle = [...row.querySelectorAll(CELLE)].find((c) => { const r = c.getBoundingClientRect(); return r.left <= cx && r.right >= cx; });
      if (!celle) continue;
      const gl = celle.querySelector('[data-nh-ims]');
      const d = frisk(mid);
      if (!d) { bestil(mid); continue; }
      if (d.fejl || !d.aktiv || !d.hylde) { if (gl) gl.remove(); continue; }
      if (gl && gl.dataset.nhIms === String(mid) && gl._ims === d) continue;
      if (gl) gl.remove();
      celle.appendChild(linje(mid, d));
    }
  }
  function linje(mid, d) {
    const el = document.createElement('div');
    el.setAttribute('data-nh-ims', String(mid));
    el.style.cssText = 'display:flex;align-items:flex-start;gap:6px;font-size:.84em;opacity:.68;margin-top:3px;line-height:1.3;cursor:default;white-space:normal';
    const maerke = document.createElement('span');
    maerke.textContent = 'IMS';
    maerke.setAttribute('aria-hidden', 'true');
    // Lille grå boks i tekstens egen farve; står ud for første linje, også når teksten brydes
    maerke.style.cssText = 'flex:none;font-size:.78em;line-height:1.35;padding:0 4px;margin-top:.12em;border:1px solid currentColor;border-radius:3px;letter-spacing:.02em;user-select:none';
    const tekst = document.createElement('span');
    tekst.textContent = d.hylde;   // eget element, så Ctrl+C kun tager hyldeteksten
    el.append(maerke, tekst);
    el._ims = d;
    return el;
  }
  function fjernAlle() {
    document.querySelectorAll('[data-nh-ims]').forEach((el) => el.remove());
    skjulTip();
  }

  // ---------- IMS-placering og status ved musen ----------
  const tip = NH.add(`<div class="nh-ims-tip" style="position:fixed;display:none;pointer-events:none;max-width:460px;padding:8px 10px;
    border-radius:6px;background:#323232;color:#fff;font:12px/1.45 system-ui,'Segoe UI',sans-serif;box-shadow:0 3px 12px rgba(0,0,0,.4)"></div>`);
  function visTip(el) {
    const d = el._ims;
    const linjer = [];
    if (d.sted && ord(d.sted) !== ord(d.hylde)) linjer.push('IMS-placering: ' + d.sted);
    if (d.status) linjer.push('Status: ' + d.status);
    if (!linjer.length) return skjulTip();
    tip.textContent = '';
    linjer.forEach((l, i) => { if (i) tip.append(document.createElement('br')); tip.append(l); });
    tip.style.display = 'block';
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, hh = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
    tip.style.top = (r.bottom + 6 + hh > innerHeight - 8 ? r.top - hh - 6 : r.bottom + 6) + 'px';
  }
  function skjulTip() { tip.style.display = 'none'; }
  document.addEventListener('mouseover', (e) => {
    const el = e.target && e.target.closest && e.target.closest('[data-nh-ims]');
    if (el && el._ims) visTip(el); else skjulTip();
  }, true);

  // ---------- Hold øje ----------
  let t = 0;
  function planlaeg() { clearTimeout(t); t = setTimeout(opdater, 120); }
  new MutationObserver((muts) => {
    const vores = (m) => {
      const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      if (el && el.closest('[data-nh-ims]')) return true;
      const noder = [...m.addedNodes, ...m.removedNodes];
      return noder.length > 0 && noder.every((n) => n.nodeType === 1 && n.hasAttribute('data-nh-ims'));
    };
    if (muts.every(vores)) return; // vores egne ændringer
    planlaeg();
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  addEventListener('scroll', () => { skjulTip(); planlaeg(); }, { capture: true, passive: true });
  NH.onCfg(planlaeg);
})();
