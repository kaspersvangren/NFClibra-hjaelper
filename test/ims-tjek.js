(() => {
  const ud = [], t0 = performance.now(), ms = () => Math.round(performance.now() - t0);
  const kort = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const beskriv = (el) => el ? el.tagName.toLowerCase() + (el.getAttribute('role') ? '[role=' + el.getAttribute('role') + ']' : '') +
    (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '') : 'INGEN';
  const kaede = (el) => { const a = []; for (let e = el; e && a.length < 6 && e !== document.body; e = e.parentElement) a.push(beskriv(e)); return a.join(' < '); };
  const tekster = (re) => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (re.test(n.data.trim()) && n.parentElement.offsetHeight > 0) out.push(n); return out; };
  const dom = () => {
    const h = tekster(/^placering$/i);
    ud.push(ms() + ' DOM "Placering": ' + h.length + ' stk' + h.map((n) => '\n     ' + kaede(n.parentElement)).join(''));
    const nr = tekster(/^\d{10}$/).slice(0, 2);
    ud.push(ms() + ' DOM materialenr.: ' + nr.map((n) => '\n     ' + n.data.trim() + ': ' + kaede(n.parentElement)).join(''));
    ud.push(ms() + ' DOM linjer fra udvidelsen: ' + document.querySelectorAll('[data-nh-ims]').length);
  };
  dom();
  const X = XMLHttpRequest.prototype, oOpen = X.open, oSend = X.send;
  X.open = function (m, u) { this.__tj = String(u); return oOpen.apply(this, arguments); };
  X.send = function () {
    if (/fetchMaterialOnRecord|materialinfo/.test(this.__tj || '')) {
      const u = this.__tj.replace(/^https?:\/\/[^/]+/, '');
      this.addEventListener('loadend', () => ud.push(ms() + ' NET ' + this.status + ' type=' + (this.responseType || '""') + ' ' + u));
    }
    return oSend.apply(this, arguments);
  };
  addEventListener('nh-materialer', (e) => ud.push(ms() + ' UDV materialer: ' + String(e.detail).slice(0, 120)));
  addEventListener('nh-ims-hent', (e) => ud.push(ms() + ' UDV ims-hent: ' + e.detail));
  addEventListener('nh-ims-svar', (e) => ud.push(ms() + ' UDV ims-svar: ' + String(e.detail).slice(0, 200)));
  console.log('Tjekker. Klik nu på "Bibliografisk post" og derefter "Materialer" igen. Svaret kommer efter 10 sekunder.');
  setTimeout(() => {
    dom();
    X.open = oOpen; X.send = oSend;
    window.nhTjek = ud.join('\n');
    try { copy(window.nhTjek); console.log('FÆRDIG – kopieret. Sæt det ind i chatten.'); }
    catch (_) { console.log('FÆRDIG – skriv  copy(nhTjek)  og tryk Enter, og sæt det så ind i chatten.'); }
  }, 10000);
})();
