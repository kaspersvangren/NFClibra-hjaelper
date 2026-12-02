/*
 * Kører i Ciceros egen side (ikke i udvidelsens afskærmede del), så opslag kan bruge Ciceros eget login.
 *
 * Cicero sender sin adgangsbillet (Authorization: Bearer …) med hvert opslag til /FBS/rest/.
 * Her huskes den seneste billet i sidens hukommelse – den gemmes ikke, forlader aldrig siden
 * og bruges kun til læse-opslag hos Cicero selv, når udvidelsen beder om det.
 *
 * Udvidelsens øvrige del beder om beholdning for et faustnummer med en hændelse
 * og får kun tallene og placeringerne tilbage – aldrig billetten.
 *
 * IMS: når Cicero henter materialelisten på en post (fetchMaterialOnRecord), sendes kun
 * materialenummer → internt id videre (ingen lånerdata). Udvidelsen kan så bede om et materiales
 * IMS-oplysninger og får kun hyldetekst, IMS-placering og status tilbage.
 */
(() => {
  'use strict';
  if (window.__nhCiceroSide) return;
  window.__nhCiceroSide = true;

  const X = XMLHttpRequest.prototype;
  const open = X.open, setHeader = X.setRequestHeader, send = X.send;
  let billet = null, agency = null;
  const ventere = [];

  const udloeb = (b) => {
    try {
      const p = JSON.parse(atob(b.split(' ')[1].split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return p.exp ? p.exp * 1000 : Infinity;
    } catch (_) { return Infinity; } // ukendt form: brug den, og lad et evt. 401 afgøre det
  };
  const frisk = (b) => !!b && udloeb(b) - Date.now() > 15000;

  X.open = function (m, u) {
    try {
      this.__nhUrl = String(u);
      const a = this.__nhUrl.match(/\/FBS\/rest\/cloud\/(DK-\d+)\//);
      if (a) agency = a[1];
    } catch (_) {}
    return open.apply(this, arguments);
  };
  // Hvor mange af Ciceros egne opslag er i gang? (bruges til at vente, til en post er færdighentet)
  let igang = 0;
  const meld = () => window.dispatchEvent(new CustomEvent('nh-net', { detail: JSON.stringify({ igang, t: Date.now() }) }));
  X.send = function () {
    try {
      if (!this.__nhEgen && /\/FBS\/rest\//.test(this.__nhUrl || '')) {
        igang++; meld();
        this.addEventListener('loadend', () => { igang = Math.max(0, igang - 1); meld(); }, { once: true });
        if (/\/bibliographicrecord\/fetchMaterialOnRecord/.test(this.__nhUrl)) this.addEventListener('load', materialliste, { once: true });
      }
    } catch (_) {}
    return send.apply(this, arguments);
  };

  // Materialenummer → internt id fra Ciceros egen materialeliste. Kun de to felter sendes videre.
  function materialliste() {
    try {
      if (this.status !== 200) return;
      const data = this.responseType === 'json' ? this.response : JSON.parse(this.responseText);
      const par = (Array.isArray(data) ? data : []).map((m) => [String(m.materialNumber || ''), m.materialId && m.materialId.id])
        .filter(([nr, id]) => nr && Number.isFinite(id));
      if (par.length) window.dispatchEvent(new CustomEvent('nh-materialer', { detail: JSON.stringify(par) }));
    } catch (_) {}
  }

  X.setRequestHeader = function (k, v) {
    try {
      if (!this.__nhEgen && /^authorization$/i.test(k) && /^Bearer\s/.test(v) && /\/FBS\/rest\//.test(this.__nhUrl || '')) {
        if (v !== billet) {
          billet = v;
          ventere.splice(0).forEach((f) => f());
        }
      }
    } catch (_) {}
    return setHeader.apply(this, arguments);
  };

  /** Venter på en billet, der ikke er ved at udløbe (Cicero laver selv nye, når den bruges) */
  function frisBillet(ms) {
    if (frisk(billet)) return Promise.resolve(billet);
    return new Promise((res) => {
      const t = setTimeout(() => res(frisk(billet) ? billet : null), ms);
      ventere.push(() => { if (frisk(billet)) { clearTimeout(t); res(billet); } });
    });
  }

  function post(url, body, auth, metode = 'POST') {
    return new Promise((res) => {
      const x = new XMLHttpRequest();
      x.__nhEgen = true;
      open.call(x, metode, url);
      setHeader.call(x, 'Accept', 'application/json, text/plain, */*');
      if (body != null) setHeader.call(x, 'Content-Type', 'application/json');
      setHeader.call(x, 'Authorization', auth);
      x.onload = () => res({ status: x.status, text: x.responseText });
      x.onerror = () => res({ status: 0, text: '' });
      send.call(x, body != null ? JSON.stringify(body) : null);
    });
  }

  async function beholdning(faust) {
    if (!agency) return { fejl: 'ukendt bibliotek' };
    for (let forsoeg = 0; forsoeg < 2; forsoeg++) {
      const auth = await frisBillet(forsoeg ? 10000 : 4000);
      if (!auth) return { fejl: 'intet login' };
      const r = await post(`/FBS/rest/cloud/${agency}/bibliographicrecord/bibliographicRecordDetails`,
        { bibliographicRecordId: { value: faust, externalValue: '' }, marc21: null, searchBranchIds: [] }, auth);
      if (r.status === 401 || r.status === 403) { if (billet === auth) billet = null; continue; }
      if (r.status !== 200) return { fejl: 'HTTP ' + r.status };
      try {
        const c = JSON.parse(r.text).bibliographicRecordCirculationInfo || {};
        return {
          eks: c.numberOfMaterials, hjemme: c.availableMaterials, udlaant: c.loanedMaterials,
          bestilt: c.orderedMaterials, res: c.reservedMaterials,
          placeringer: (c.placementInfos || []).map((p) => ({ placering: p.placement, eks: p.numberOfMaterials, udlaant: p.loanedMaterials })),
        };
      } catch (_) { return { fejl: 'uventet svar' }; }
    }
    return { fejl: 'intet login' };
  }

  window.addEventListener('nh-beholdning-hent', (e) => {
    let d;
    try { d = JSON.parse(e.detail); } catch (_) { return; }
    if (!d || !/^\d{6,12}$/.test(String(d.faust))) return;
    beholdning(String(d.faust)).then((svar) =>
      window.dispatchEvent(new CustomEvent('nh-beholdning-svar', { detail: JSON.stringify({ id: d.id, faust: d.faust, ...svar }) })));
  });

  async function ims(mid) {
    if (!agency) return { fejl: 'ukendt bibliotek' };
    for (let forsoeg = 0; forsoeg < 2; forsoeg++) {
      const auth = await frisBillet(forsoeg ? 10000 : 4000);
      if (!auth) return { fejl: 'intet login' };
      const r = await post(`/FBS/rest/cloud/${agency}/material/materialinfo/${mid}`, null, auth, 'GET');
      if (r.status === 401 || r.status === 403) { if (billet === auth) billet = null; continue; }
      if (r.status !== 200) return { fejl: 'HTTP ' + r.status };
      try {
        const l = JSON.parse(r.text).materialLogisticsInformation || {};
        return { aktiv: !!l.materialLogisticsIntegrationEnabled, hylde: l.placementText || '', sted: l.locationNames || '', status: l.statusText || '' };
      } catch (_) { return { fejl: 'uventet svar' }; }
    }
    return { fejl: 'intet login' };
  }

  window.addEventListener('nh-ims-hent', (e) => {
    let d;
    try { d = JSON.parse(e.detail); } catch (_) { return; }
    if (!d || !/^\d{1,15}$/.test(String(d.mid))) return;
    ims(String(d.mid)).then((svar) =>
      window.dispatchEvent(new CustomEvent('nh-ims-svar', { detail: JSON.stringify({ id: d.id, mid: d.mid, ...svar }) })));
  });
})();
