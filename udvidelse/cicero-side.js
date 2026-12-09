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
        const sti = new URL(this.__nhUrl, location.href).pathname;
        if (/\/ill\/\d+$/.test(sti)) this.addEventListener('load', fjernlaan, { once: true });
        const rp = sti.match(/\/ill\/print\/routePlan\/(\d+)$/);
        if (rp && koreseddelTil) skrivPaaKoreseddel(this, rp[1]);
        if (/\/reservationsearch\/search$/.test(sti)) this.addEventListener('load', reservationer, { once: true });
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

  // ---------- Reservationssøgning samlet pr. titel ----------
  // Ciceros svar har én række pr. reservation (fx 3000+). Her samles det pr. faust, og kun titel, forfatter,
  // faust og tallene (reservationer, eksemplarer, hjemme) sendes videre – intet om lånerne.
  function reservationer() {
    try {
      if (this.status !== 200) return;
      const d = this.responseType === 'json' ? this.response : JSON.parse(this.responseText);
      const liste = (d && d.reservationSearchInfos) || [];
      const titler = new Map();
      for (const r of liste) {
        const faust = String((r.recordId && r.recordId.value) || '');
        if (!faust) continue;
        let t = titler.get(faust);
        if (!t) titler.set(faust, t = { faust, titel: (r.title && r.title.value) || r.periodicalName || '', forfatter: (r.author && r.author.value) || '', res: 0, eks: 0, hjemme: 0, raekker: 0 });
        t.raekker++;
        t.res = Math.max(t.res, +r.numberOfReservationsOfRecord || 0);
        t.eks = Math.max(t.eks, +r.numberOfMaterialsInHolding || 0);
        t.hjemme = Math.max(t.hjemme, +r.numberOfAvailableMaterials || 0);
      }
      window.dispatchEvent(new CustomEvent('nh-reservationer', { detail: JSON.stringify({ i_alt: d.totalCount || liste.length, titler: [...titler.values()] }) }));
    } catch (_) {}
  }

  // ---------- Køresedler: ejer og materialenummer ----------
  // Når et fjernlån åbnes, huskes materialets id → materialenummer og ejer (biblioteket, der er bestilt fra).
  // Når Cicero henter køresedlen til det materiale (ill/print/routePlan/<id>), skrives de på sedlen, før Cicero
  // sender den videre til Cicero Print eller browserens print. Kun materiale- og biblioteksdata – intet om lånere.
  let koreseddelTil = false;
  window.addEventListener('nh-koreseddel-cfg', (e) => { try { koreseddelTil = !!JSON.parse(e.detail).til; } catch (_) {} });
  const fjernlaanInfo = new Map(); // materialets id → { nr, ejerId, ejerNavn }
  function fjernlaan() {
    try {
      if (this.status !== 200) return;
      const d = this.responseType === 'json' ? this.response : JSON.parse(this.responseText);
      const mid = d && d.materialVersionedId && d.materialVersionedId.id;
      if (mid == null) return;
      fjernlaanInfo.set(String(mid), { nr: d.materialNumber || '', ejerId: d.orderedFromBranchId || '', ejerNavn: d.orderedFromBranch || '' });
    } catch (_) {}
  }
  // Danske folkebiblioteker: DK-7 + kommunekode (3 cifre) + filial (2 cifre). Kommunekoder fra 2007 (Danmarks Statistik).
  const KOMMUNER = { 101: 'København', 147: 'Frederiksberg', 151: 'Ballerup', 153: 'Brøndby', 155: 'Dragør', 157: 'Gentofte', 159: 'Gladsaxe',
    161: 'Glostrup', 163: 'Herlev', 165: 'Albertslund', 167: 'Hvidovre', 169: 'Høje-Taastrup', 173: 'Lyngby-Taarbæk', 175: 'Rødovre',
    183: 'Ishøj', 185: 'Tårnby', 187: 'Vallensbæk', 190: 'Furesø', 201: 'Allerød', 210: 'Fredensborg', 217: 'Helsingør', 219: 'Hillerød',
    223: 'Hørsholm', 230: 'Rudersdal', 240: 'Egedal', 250: 'Frederikssund', 253: 'Greve', 259: 'Køge', 260: 'Halsnæs', 265: 'Roskilde',
    269: 'Solrød', 270: 'Gribskov', 306: 'Odsherred', 316: 'Holbæk', 320: 'Faxe', 326: 'Kalundborg', 329: 'Ringsted', 330: 'Slagelse',
    336: 'Stevns', 340: 'Sorø', 350: 'Lejre', 360: 'Lolland', 370: 'Næstved', 376: 'Guldborgsund', 390: 'Vordingborg', 400: 'Bornholm',
    410: 'Middelfart', 420: 'Assens', 430: 'Faaborg-Midtfyn', 440: 'Kerteminde', 450: 'Nyborg', 461: 'Odense', 479: 'Svendborg',
    480: 'Nordfyns', 482: 'Langeland', 492: 'Ærø', 510: 'Haderslev', 530: 'Billund', 540: 'Sønderborg', 550: 'Tønder', 561: 'Esbjerg',
    563: 'Fanø', 573: 'Varde', 575: 'Vejen', 580: 'Aabenraa', 607: 'Fredericia', 615: 'Horsens', 621: 'Kolding', 630: 'Vejle',
    657: 'Herning', 661: 'Holstebro', 665: 'Lemvig', 671: 'Struer', 706: 'Syddjurs', 707: 'Norddjurs', 710: 'Favrskov', 727: 'Odder',
    730: 'Randers', 740: 'Silkeborg', 741: 'Samsø', 746: 'Skanderborg', 751: 'Aarhus', 756: 'Ikast-Brande', 760: 'Ringkøbing-Skjern',
    766: 'Hedensted', 773: 'Morsø', 779: 'Skive', 787: 'Thisted', 791: 'Viborg', 810: 'Brønderslev', 813: 'Frederikshavn',
    820: 'Vesthimmerlands', 825: 'Læsø', 840: 'Rebild', 846: 'Mariagerfjord', 849: 'Jammerbugt', 851: 'Aalborg', 860: 'Hjørring' };
  const html = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function ejerTekst(info) {
    const id = String(info.ejerId || '').trim();
    const m = id.match(/^(?:DK-)?7(\d{3})\d{2}$/i);
    const kommune = m && KOMMUNER[+m[1]];
    const nummer = /^\d{6}$/.test(id) ? 'DK-' + id : id;
    const navn = kommune || (info.ejerNavn && info.ejerNavn !== id ? info.ejerNavn : '');
    return { navn, nummer };
  }
  function tilfoej(seddel, info) {
    if (typeof seddel !== 'string' || !/routeplan-title|K(ø|&oslash;)reseddel/i.test(seddel) || seddel.includes('nh-ejer')) return seddel;
    const { navn, nummer } = ejerTekst(info);
    if (!navn && !nummer && !info.nr) return seddel;
    // Fast i nederste højre hjørne af papiret
    const blok = '<div class="nh-ejer" style="position:fixed;right:12mm;bottom:12mm;margin:0;padding:10px 16px;border:2px solid #000;background:#fff;font-family:\'Times New Roman\'">' +
      (navn || nummer ? '<span style="font-size:16px">Ejer:</span><br><span style="font-size:26px;font-weight:bold">' + html(navn || nummer) + '</span>' +
        (navn && nummer ? ' <span style="font-size:16px">(' + html(nummer) + ')</span>' : '') : '') +
      (info.nr ? (navn || nummer ? '<br>' : '') + '<span style="font-size:16px">Materialenr.:</span> <span style="font-size:22px;font-weight:bold">' + html(info.nr) + '</span>' : '') +
      '</div>';
    const i = seddel.search(/<span class="footer"/i);
    if (i >= 0) return seddel.slice(0, i) + blok + seddel.slice(i);
    const j = seddel.search(/<\/body>/i);
    return j >= 0 ? seddel.slice(0, j) + blok + seddel.slice(j) : seddel + blok;
  }
  const RT = Object.getOwnPropertyDescriptor(X, 'responseText').get, RS = Object.getOwnPropertyDescriptor(X, 'response').get;
  function skrivPaaKoreseddel(xhr, mid) {
    let faerdig = null;
    const klar = () => xhr.readyState === 4 && xhr.status === 200 && fjernlaanInfo.has(mid);
    const lav = () => {
      if (faerdig !== null) return faerdig;
      const json = xhr.responseType === 'json';
      const raa = json ? JSON.stringify(RS.call(xhr)) : RT.call(xhr);
      try {
        const d = JSON.parse(raa), info = fjernlaanInfo.get(mid);
        faerdig = JSON.stringify(Array.isArray(d) ? d.map((s) => tilfoej(s, info)) : tilfoej(d, info));
      } catch (_) { faerdig = raa; }
      return faerdig;
    };
    try {
      Object.defineProperty(xhr, 'responseText', { configurable: true, get() { return klar() && xhr.responseType !== 'json' ? lav() : RT.call(xhr); } });
      Object.defineProperty(xhr, 'response', { configurable: true, get() {
        if (!klar()) return RS.call(xhr);
        const t = xhr.responseType;
        if (t === '' || t === 'text') return lav();
        if (t === 'json') { try { return JSON.parse(lav()); } catch (_) { return RS.call(xhr); } }
        return RS.call(xhr);
      } });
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
      const r = await post(`/FBS/rest/cloud/${agency}/material/materialInfo/${mid}`, null, auth, 'GET');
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
