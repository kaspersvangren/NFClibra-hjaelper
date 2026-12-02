(() => {
  const ud = [];
  const NH = window.NH;
  if (!NH) return console.log('FORKERT STED: vælg "NFClibra-hjælper" i rullelisten "top" øverst i konsollen, og prøv igen.');
  const ord = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const R = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round).join(',');
  try { ud.push('version ' + chrome.runtime.getManifest().version + ' · ims-modul ' + !!NH.ims + ' · kontakt ' + NH.cfg.ims); } catch (e) { ud.push('version ? ' + e.message); }
  const HOVED = 'th, [role="columnheader"], mat-header-cell, .mat-mdc-header-cell';
  const CELLE = 'td, [role="cell"], [role="gridcell"], mat-cell, .mat-mdc-cell';
  const hov = [...document.querySelectorAll(HOVED)].filter((h) => /placering/i.test(h.textContent));
  ud.push('overskrifter med "placering": ' + hov.length);
  hov.forEach((h) => ud.push('  ' + JSON.stringify(h.textContent).slice(0, 100) + ' længde ' + h.textContent.length + ' synlig ' + NH.visible(h) +
    ' match ' + /^placering\b/.test(ord(h.textContent).toLowerCase()) + ' @' + R(h.getBoundingClientRect())));
  const rows = [...document.querySelectorAll(NH.ROW_SEL)].filter((r) => NH.textNodes(r, 200).some((n) => /^\d{10}$/.test(n.data.trim())) && !r.querySelector(HOVED) && !r.closest('thead'));
  ud.push('rækker med materialenr.: ' + rows.length + ' (af ' + document.querySelectorAll(NH.ROW_SEL).length + ' rækker i alt)');
  rows.slice(0, 3).forEach((row) => {
    const rr = row.getBoundingClientRect();
    const nr = NH.textNodes(row, 200).map((n) => n.data.trim()).filter((t) => /^\d{10}$/.test(t));
    const hs = hov.map((h) => h.getBoundingClientRect()).filter((r) => { const cx = (r.left + r.right) / 2; return r.bottom <= rr.top + 2 && cx >= rr.left && cx <= rr.right; });
    const cx = hs.length ? (hs[0].left + hs[0].right) / 2 : null;
    const celler = [...row.querySelectorAll(CELLE)];
    const celle = cx == null ? null : celler.find((c) => { const r = c.getBoundingClientRect(); return r.left <= cx && r.right >= cx; });
    ud.push('  række @' + R(rr) + ' nr ' + JSON.stringify(nr) + ' · overskrift ovenover ' + hs.length + ' · celler ' + celler.length +
      ' · placeringscelle ' + (celle ? JSON.stringify(ord(celle.textContent)).slice(0, 60) : 'INGEN') + ' · linje ' + !!row.querySelector('[data-nh-ims]'));
  });
  let svar = 0;
  addEventListener('nh-materialer', (e) => ud.push('liste fanget: ' + String(e.detail).slice(0, 80)));
  addEventListener('nh-ims-svar', () => svar++);
  console.log('Tjekker. Klik nu på "Bibliografisk post" og derefter "Materialer" igen. Svaret kommer efter 8 sekunder.');
  setTimeout(() => {
    ud.push('IMS-svar modtaget: ' + svar + ' · linjer nu: ' + document.querySelectorAll('[data-nh-ims]').length);
    const tekst = ud.join('\n');
    console.log(tekst);
    try { navigator.clipboard.writeText(tekst).then(() => console.log('FÆRDIG – kopieret. Sæt det ind i chatten.'), () => console.log('FÆRDIG – markér teksten ovenfor, kopiér den og sæt den ind i chatten.')); }
    catch (_) { console.log('FÆRDIG – markér teksten ovenfor, kopiér den og sæt den ind i chatten.'); }
  }, 8000);
})();
