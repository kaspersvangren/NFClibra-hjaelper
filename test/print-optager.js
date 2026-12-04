(() => {
  if (window.nhStop) { console.log('Optageren kører allerede. Skriv nhStop() for at stoppe.'); return; }
  const t0 = performance.now(), L = [], ms = () => String(Math.round(performance.now() - t0)).padStart(6);
  const log = (...a) => { if (L.length < 1500) L.push(ms() + '  ' + a.join(' ')); };
  const kort = (s, n = 160) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
  const sti = (u) => { try { const x = new URL(String(u && u.url || u), location.href); return (x.origin === location.origin ? '' : x.origin) + x.pathname + x.search.slice(0, 80); } catch (_) { return kort(u, 120); } };
  const SEDDEL = /k(ø|&oslash;|\\u00f8)reseddel|knudepunkt|afs(æ|&aelig;)tningsbibliotek|modtagende bibliotek/i;
  const SPOR = /print|udskri|template|skabelon|transport|seddel|slip|route|rute|label|receipt/i;
  const LOKAL = /^(https?|wss?):\/\/(localhost|127\.0\.0\.1)(:\d+)?/i;
  const form = (d) => {   // Cicero Print: felternes navne og korte værdier – lange tekster kun som længde
    if (typeof d !== 'string') return '[' + (d && d.constructor && d.constructor.name) + ' ' + (d && (d.size || d.byteLength || '')) + ']';
    try { const o = JSON.parse(d); const vis = (x, dybde) => x && typeof x === 'object' ? (Array.isArray(x) ? '[' + x.length + ' stk' + (x.length ? ': ' + vis(x[0], dybde + 1) : '') + ']' : '{' + Object.keys(x).map((k) => k + ':' + (dybde > 2 ? '…' : vis(x[k], dybde + 1))).join(', ') + '}') : typeof x === 'string' ? (x.length <= 40 ? JSON.stringify(x) : '«tekst ' + x.length + ' tegn»') : String(x); return vis(o, 0); }
    catch (_) { return '«tekst ' + d.length + ' tegn»'; } };
  const cp = (hvor, url, d) => { log('CICERO PRINT', hvor, url, form(d)); indhold(typeof d === 'string' ? d : '', 'Cicero Print'); };
  const indhold = (tekst, hvor) => { if (SEDDEL.test(tekst)) log('SEDDEL i ' + hvor + ' (' + tekst.length + ' tegn):', kort(tekst, 4000)); };

  const X = XMLHttpRequest.prototype, oOpen = X.open, oSend = X.send;
  X.open = function (m, u) { this.__po = m + ' ' + sti(u); return oOpen.apply(this, arguments); };
  X.send = function (b) {
    const n = this.__po, krop = typeof b === 'string' ? b : '';
    if (LOKAL.test(n.split(' ')[1] || '')) cp('XHR', n, b);
    log('XHR>', n, !LOKAL.test(n.split(' ')[1] || '') && SPOR.test(n + krop) ? kort(krop, 300) : '');
    this.addEventListener('loadend', () => {
      let type = ''; try { type = this.getResponseHeader('content-type') || ''; } catch (_) {}
      let tekst = ''; try { tekst = (this.responseType === '' || this.responseType === 'text') ? this.responseText : (this.responseType === 'json' ? JSON.stringify(this.response) : '[' + this.responseType + ']'); } catch (_) {}
      log('XHR<', this.status, n, type.split(';')[0], tekst.length + ' tegn');
      indhold(tekst, 'svar på ' + n);
    });
    return oSend.apply(this, arguments);
  };
  const oFetch = window.fetch;
  window.fetch = function (u, o) {
    const n = 'FETCH ' + ((o && o.method) || (u && u.method) || 'GET') + ' ' + sti(u), krop = o && typeof o.body === 'string' ? o.body : '';
    if (LOKAL.test(sti(u))) cp('FETCH', n, o && o.body);
    log('NET>', n, !LOKAL.test(sti(u)) && SPOR.test(n + krop) ? kort(krop, 300) : '');
    return oFetch.apply(this, arguments).then((r) => {
      const type = (r.headers.get('content-type') || '').split(';')[0];
      log('NET<', r.status, n, type);
      if (/text|html|json/.test(type)) r.clone().text().then((t) => indhold(t, 'svar på ' + n), () => {});
      return r;
    }, (e) => { log('NET!', n, kort(e && e.message)); throw e; });
  };
  const WSP = window.WebSocket && WebSocket.prototype, oWsSend = WSP && WSP.send;
  if (WSP) WSP.send = function (d) {   // fanger også forbindelser, der var åbne før optageren
    const t = typeof d === 'string' ? d : '[' + (d && d.constructor && d.constructor.name) + ' ' + (d && (d.size || d.byteLength)) + ']';
    if (LOKAL.test(this.url)) cp('WEBSOCKET', this.url, d);
    else { log('WEBSOCKET sender til', this.url, t.length + ' tegn', kort(t, 300)); indhold(t, 'websocket'); }
    if (!this.__po) { this.__po = 1; this.addEventListener('message', (e) => log('WEBSOCKET svar fra', this.url, kort(e.data, 200))); }
    return oWsSend.apply(this, arguments);
  };
  const oPrint = window.print;
  window.print = function () { log('PRINT window.print() på siden'); indhold(document.body.innerText, 'siden ved print'); return oPrint.apply(this, arguments); };
  addEventListener('beforeprint', () => log('PRINT beforeprint'));
  addEventListener('afterprint', () => log('PRINT afterprint'));
  const oOpenW = window.open;
  window.open = function (u) { log('WINDOW.OPEN', sti(u)); const w = oOpenW.apply(this, arguments);
    try { if (w) { const op = w.print; w.print = function () { log('PRINT i nyt vindue'); try { indhold(w.document.documentElement.outerHTML, 'nyt vindue'); } catch (_) {} return op.apply(this, arguments); }; } } catch (_) {}
    return w; };
  const oBlob = URL.createObjectURL;
  URL.createObjectURL = function (o) { const u = oBlob.apply(this, arguments); log('BLOB', o && o.type, o && o.size, 'bytes'); if (o && /text|html/.test(o.type || '')) o.text().then((t) => indhold(t, 'blob'), () => {}); return u; };
  addEventListener('message', (e) => log('BESKED fra', e.origin || '(samme side)', kort(typeof e.data === 'string' ? e.data : JSON.stringify(e.data), 300)));
  try { if (window.chrome && chrome.runtime && chrome.runtime.sendMessage) { const oSM = chrome.runtime.sendMessage; chrome.runtime.sendMessage = function (...a) { log('UDVIDELSE-besked', kort(JSON.stringify(a), 400)); return oSM.apply(this, a); }; } } catch (_) {}
  const mo = new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.tagName === 'IFRAME') {
        log('IFRAME tilføjet', n.src ? sti(n.src) : '(uden adresse)', n.srcdoc ? 'srcdoc ' + n.srcdoc.length + ' tegn' : '');
        if (n.srcdoc) indhold(n.srcdoc, 'iframe srcdoc');
        const kig = () => { try { const w = n.contentWindow; if (!w) return; const op = w.print;
          w.print = function () { log('PRINT i iframe'); try { indhold(w.document.documentElement.outerHTML, 'iframe ved print'); } catch (_) {} return op.apply(this, arguments); };
          indhold(w.document.documentElement.outerHTML, 'iframe'); } catch (_) { log('IFRAME kan ikke læses (anden adresse)'); } };
        kig(); n.addEventListener('load', kig);
      } else if (SEDDEL.test(n.textContent || '')) indhold(n.outerHTML, 'nyt element <' + n.tagName.toLowerCase() + '>');
    }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true });
  window.nhStop = () => {
    mo.disconnect(); X.open = oOpen; X.send = oSend; window.fetch = oFetch; window.print = oPrint; window.open = oOpenW; URL.createObjectURL = oBlob; if (WSP) WSP.send = oWsSend;
    window.nhLog = L.join('\n'); delete window.nhStop;
    try { copy(window.nhLog); console.log('FÆRDIG – kopieret. Sæt det ind i chatten.'); }
    catch (_) { console.log('FÆRDIG – skriv  copy(nhLog)  og tryk Enter, og sæt det så ind i chatten.'); }
  };
  setTimeout(() => window.nhStop && window.nhStop(), 1800000);
  console.log('Lytter. Få køresedlen ud nu. Skriv  nhStop()  og tryk Enter, når køresedlen er printet (ellers stopper den selv efter 30 minutter).');
})();
