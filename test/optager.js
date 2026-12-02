(() => {
  const kort = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const t0 = performance.now(), L = [], ms = () => String(Math.round(performance.now() - t0)).padStart(5);
  const log = (...a) => { if (L.length < 800) L.push(ms() + '  ' + a.join(' ')); };
  const sti = (u) => String(u && u.url || u).replace(/^https?:\/\/[^/]+/, '').slice(0, 110);
  const X = XMLHttpRequest.prototype, oOpen = X.open, oSend = X.send;
  X.open = function (m, u) { this.__rec = m + ' ' + sti(u); return oOpen.apply(this, arguments); };
  X.send = function (b) {
    const n = this.__rec; log('NET>', n, typeof b === 'string' ? b.slice(0, 100) : '');
    this.addEventListener('loadend', () => log('NET<', this.status, n));
    return oSend.apply(this, arguments);
  };
  const oFetch = window.fetch;
  window.fetch = function (u) {
    const n = 'FETCH ' + sti(u); log('NET>', n);
    return oFetch.apply(this, arguments).then((r) => { log('NET<', r.status, n); return r; }, (e) => { log('NET!', n); throw e; });
  };
  const oErr = console.error;
  console.error = function (...a) { log('FEJL console', a.map((x) => kort(x && x.stack ? x.message + ' @ ' + x.stack.split('\n')[1] : String(x))).join(' ').slice(0, 300)); return oErr.apply(this, a); };
  window.addEventListener('error', (e) => log('FEJL side', kort(e.message).slice(0, 200), (e.filename || '').split('/').pop() + ':' + e.lineno), true);
  window.addEventListener('unhandledrejection', (e) => log('FEJL løfte', kort(String(e.reason && (e.reason.message || e.reason))).slice(0, 200)));
  let stop = null;
  ['pointerdown', 'mousedown', 'mouseup', 'click'].forEach((t) => document.addEventListener(t, (e) => {
    const fane = e.target.closest && e.target.closest('[role=tab]');
    log('KLIK', t, e.isTrusted ? 'dig' : 'udvidelse', fane ? 'FANE:' + fane.textContent.trim() : '"' + (e.target.textContent || '').trim().slice(0, 30) + '"');
    if (e.isTrusted && t === 'click' && !stop) stop = setTimeout(slut, 12000);
  }, true));
  let sidst = '';
  const billede = () => {
    const tl = [...document.querySelectorAll('[role=tablist]')].find((l) => /bibliografisk post/i.test(l.textContent));
    if (!tl) return 'ingen postfaner';
    const faner = [...tl.querySelectorAll('[role=tab]')].map((f) => (f.getAttribute('aria-selected') === 'true' ? '[' + kort(f.textContent) + ']' : kort(f.textContent))).join(' ');
    let g = tl; for (let i = 0; i < 6 && g.parentElement && !g.querySelector('[role=tabpanel]'); i++) g = g.parentElement;
    const paneler = [...g.querySelectorAll('[role=tabpanel]')].map((p, i) => {
      const synlig = p.offsetHeight > 0, tekst = kort(p.textContent);
      const raekker = p.querySelectorAll('tr, mat-row, [role=row]').length;
      if (!synlig) return 'P' + i + '(skjult)';
      const rk = p.querySelectorAll('tr, mat-row, [role=row]'), r1 = rk[1] ? kort(rk[1].textContent).slice(0, 40) : '';
      const ind = p.firstElementChild || p, b = ind.getBoundingClientRect(), cs = getComputedStyle(ind);
      const sted = '@' + Math.round(b.left) + ',' + Math.round(b.top) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height) + (cs.transform !== 'none' ? ' tf:' + cs.transform : '') + (cs.visibility !== 'visible' ? ' vis:' + cs.visibility : '') + (cs.opacity !== '1' ? ' op:' + cs.opacity : '');
      return 'P' + i + ':' + tekst.length + 't/' + raekker + 'r ' + sted + (r1 ? ' række1:"' + r1 + '"' : ' "' + tekst.slice(0, 40) + '"');
    }).join(' | ');
    if (paneler) return faner + '  ||  ' + paneler;
    let e = tl; while (e && !e.nextElementSibling) e = e.parentElement;
    const nab = e && e.nextElementSibling, tekst = kort(nab && nab.textContent);
    return faner + '  ||  indhold:' + tekst.length + 't/' + (nab ? nab.querySelectorAll('tr, mat-row, [role=row]').length : 0) + 'r "' + tekst.slice(0, 70) + '"';
  };
  const tjek = () => { const b = billede(); if (b !== sidst) { sidst = b; log('FANER', b); } };
  const mo = new MutationObserver(tjek);
  const iv = setInterval(tjek, 250);
  mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-selected', 'class', 'hidden', 'style'] });
  function slut() {
    mo.disconnect(); clearInterval(iv); console.error = oErr; X.open = oOpen; X.send = oSend; window.fetch = oFetch;
    window.nhLog = L.join('\n');
    try { copy(window.nhLog); console.log('FÆRDIG – kopieret. Sæt det ind i chatten.'); }
    catch (_) { console.log('FÆRDIG – skriv  copy(nhLog)  og tryk Enter, og sæt det så ind i chatten.'); }
  }
  console.log('Optager (2). Klik nu på status (fx 3/3). Den stopper selv efter 12 sekunder.');
})();
