(async () => {
  const NR = prompt('Hvilket biblioteksnummer skal jeg lede efter? (fx 746100)', '746100');
  if (!NR) return;
  const ud = [], uddrag = (t) => { const i = t.indexOf(NR); return t.slice(Math.max(0, i - 200), i + 200).replace(/\s+/g, ' '); };
  const tjek = (hvor, t) => { if (typeof t === 'string' && t.includes(NR)) ud.push(hvor + ' (' + t.length + ' tegn)\n   …' + uddrag(t) + '…'); };
  for (const [navn, st] of [['localStorage', localStorage], ['sessionStorage', sessionStorage]]) {
    for (let i = 0; i < st.length; i++) { const k = st.key(i); tjek(navn + ' · ' + k, st.getItem(k)); }
  }
  try {
    for (const c of await caches.keys()) {
      const cache = await caches.open(c);
      for (const req of await cache.keys()) {
        const res = await cache.match(req);
        const type = (res && res.headers.get('content-type')) || '';
        if (!/json|text|javascript/.test(type)) continue;
        tjek('Cache ' + c + ' · ' + req.url.replace(location.origin, ''), await res.text());
      }
    }
  } catch (e) { ud.push('Cache kunne ikke læses: ' + e.message); }
  try {
    const dbs = indexedDB.databases ? await indexedDB.databases() : [];
    for (const { name } of dbs) {
      const db = await new Promise((ok, fejl) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = () => fejl(r.error); });
      for (const s of db.objectStoreNames) {
        const alle = await new Promise((ok) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => ok(r.result); r.onerror = () => ok([]); });
        alle.forEach((v, i) => { let t = ''; try { t = JSON.stringify(v); } catch (_) {} tjek('IndexedDB ' + name + ' · ' + s + ' #' + i, t); });
      }
      db.close();
    }
  } catch (e) { ud.push('IndexedDB kunne ikke læses: ' + e.message); }
  const t = ud.length ? ud.join('\n\n') : 'Ingen steder fundet med ' + NR;
  console.log(t); try { copy(t); console.log('Kopieret – sæt det ind i chatten.'); } catch (_) {}
})();
