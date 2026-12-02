/*
 * Status i katalogets resultatliste ("2/5"):
 *
 * 1. Placeringer: når Ciceros status-tooltip ("2 materiale(r) hjemme / 5 materiale(r) i alt") dukker op,
 *    skjules den, og udvidelsen viser sin egen kopi med samme udseende: Ciceros linjer + hvor de
 *    hjemmeværende står – først den filial, man står på (øverst til højre i Cicero), derefter andre filialer.
 *    Kopien lægges til venstre for status (dækker ikke rækkerne under musen) og holder sig inden for vinduet.
 *    Opslaget er det samme som beholdningen: Ciceros eget login, kun læsning.
 *    "Hjemme" pr. placering = eksemplarer minus udlånte (Ciceros svar har ikke mere pr. placering).
 *
 * 2. Klik på status: Cicero åbner posten som ved klik på rækken; udvidelsen skifter derefter til fanen Materialer.
 */
(() => {
  'use strict';
  const NH = window.NH;
  if (!NH || NH.status) return;
  NH.status = true;

  const HJEMME = /(\d+)\s*materiale\(r\)\s*hjemme/i;
  const STATUS = /^\s*[•·]?\s*\d+\s*\/\s*\d+\s*$/;
  const CELLE = 'td, [role="cell"], [role="gridcell"], mat-cell, .mat-mdc-cell';

  // ---------- Hvilken filial står man på ----------
  let egenFilial = null;
  try { egenFilial = sessionStorage.getItem('nhEgenFilial'); } catch (_) {}
  /** Ciceros top viser brugernavn og filial øverst til højre; kendte filialnavne foretrækkes, ellers den nederste linje dér */
  function findFilial(kendte) {
    const linjer = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = n.data.trim();
      if (!t || t.length > 60 || !n.parentElement || n.parentElement.closest('.cdk-overlay-container')) continue;
      const r = NH.textRect(n);
      if (!r || r.top > 110 || r.bottom < 0 || r.left < innerWidth * 0.55) continue;
      linjer.push({ t, top: r.top });
    }
    const kendt = linjer.find((l) => kendte.includes(l.t));
    let f = kendt ? kendt.t : null;
    if (!f && linjer.length >= 2) {
      const l = linjer.filter((x) => /[A-ZÆØÅ]/.test(x.t[0]) && !/\d/.test(x.t)).sort((a, b) => b.top - a.top)[0];
      f = l ? l.t : null;
    }
    if (f && f !== egenFilial) {
      egenFilial = f;
      try { sessionStorage.setItem('nhEgenFilial', f); } catch (_) {}
    }
    return f || egenFilial;
  }

  // ---------- Udvidelsens egen tooltip ----------
  const tip = NH.add('<div class="nh-status" role="tooltip" style="position:fixed;display:none;pointer-events:none;box-sizing:border-box"></div>');
  let aktiv = null; // { surf, pane, timer }

  function skjul() {
    if (aktiv) {
      clearInterval(aktiv.timer);
      if (aktiv.pane) aktiv.pane.style.visibility = '';
      aktiv = null;
    }
    tip.style.display = 'none';
  }

  function linje(tekst, tal, art) {
    const d = document.createElement('div');
    if (art === 'h') { d.style.cssText = 'font-weight:600;font-size:.88em;opacity:.7;margin-top:3px;'; d.textContent = tekst; return d; }
    if (art === 'mut') { d.style.opacity = '.6'; d.textContent = tekst; return d; }
    if (art === 'cicero') { d.textContent = tekst; return d; }
    d.append(tekst + ': ');
    const b = document.createElement('b');
    b.style.fontWeight = '600';
    b.textContent = String(tal);
    d.append(b);
    return d;
  }

  function indhold(surf, data) {
    const hjemme = (data.placeringer || [])
      .map((p) => ({ ...p, hjemme: (p.eks || 0) - (p.udlaant || 0) }))
      .filter((p) => p.hjemme > 0 && p.placering);
    if (!hjemme.length) return null;
    const filialer = [...new Set((data.placeringer || []).map((p) => String(p.placering || '').split('/')[0]))];
    const egen = findFilial(filialer);
    const her = [], andre = [];
    for (const p of hjemme) {
      const [filial, ...rest] = p.placering.split('/');
      if (egen && filial === egen) her.push({ navn: rest.join('/') || filial, n: p.hjemme });
      else andre.push({ navn: `${filial}${rest.length ? ' · ' + rest.join('/') : ''}`, n: p.hjemme });
    }
    const f = document.createDocumentFragment();
    // Ciceros egne linjer, som de står
    (surf.innerText || surf.textContent || '').split('\n').map((s) => s.trim()).filter(Boolean)
      .forEach((s) => f.append(linje(s, 0, 'cicero')));
    const streg = document.createElement('div');
    streg.style.cssText = 'height:1px;background:currentColor;opacity:.2;margin:6px 0 4px;';
    f.append(streg);
    if (egen) {
      f.append(linje('Hjemme her', 0, 'h'));
      if (her.length) her.forEach((x) => f.append(linje(x.navn, x.n)));
      else f.append(linje('Ingen', 0, 'mut'));
      if (andre.length) {
        f.append(linje('Andre filialer', 0, 'h'));
        andre.forEach((x) => f.append(linje(x.navn, x.n)));
      }
    } else {
      f.append(linje('Hjemme', 0, 'h'));
      andre.concat(her).forEach((x) => f.append(linje(x.navn, x.n)));
    }
    return f;
  }

  /** Samme udseende som Ciceros tooltip */
  function kopierUdseende(surf) {
    const cs = getComputedStyle(surf);
    const s = tip.style;
    s.font = cs.font;
    s.letterSpacing = cs.letterSpacing;
    s.lineHeight = cs.lineHeight === 'normal' ? '1.45' : cs.lineHeight;
    s.color = cs.color;
    s.background = cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? cs.backgroundColor : '#e6e6e6';
    s.padding = cs.padding && cs.padding !== '0px' ? cs.padding : '6px 10px';
    s.borderRadius = cs.borderRadius && cs.borderRadius !== '0px' ? cs.borderRadius : '4px';
    s.boxShadow = cs.boxShadow && cs.boxShadow !== 'none' ? cs.boxShadow : '0 2px 10px rgba(0,0,0,.3)';
    s.textAlign = 'left';
  }

  /** Til venstre for status; ellers til højre; ellers under/over. Altid inden for vinduet. */
  function placer(anker) {
    const M = 8, G = 10;
    tip.style.maxWidth = innerWidth - 2 * M + 'px';
    tip.style.whiteSpace = 'nowrap';
    tip.style.left = '0px';
    tip.style.top = '0px';
    let w = tip.offsetWidth;
    if (w > innerWidth - 2 * M) { tip.style.whiteSpace = 'normal'; w = tip.offsetWidth; }
    const h = tip.offsetHeight;
    const midt = anker.top + anker.height / 2 - h / 2;
    const klemY = (y) => Math.max(M, Math.min(innerHeight - M - h, y));
    const klemX = (x) => Math.max(M, Math.min(innerWidth - M - w, x));
    let x, y;
    if (anker.left - G - w >= M) { x = anker.left - G - w; y = klemY(midt); }
    else if (anker.right + G + w <= innerWidth - M) { x = anker.right + G; y = klemY(midt); }
    else {
      x = klemX(anker.left);
      y = anker.bottom + 6 + h <= innerHeight - M ? anker.bottom + 6 : klemY(anker.top - 6 - h);
    }
    tip.style.left = Math.round(x) + 'px';
    tip.style.top = Math.round(y) + 'px';
  }

  async function nyTooltip(el) {
    if (!NH.cfg.placeringer) return;
    const m = (el.textContent || '').match(HJEMME);
    if (!m || +m[1] === 0) return;
    const surf = el.closest('.mdc-tooltip__surface, .mat-mdc-tooltip-surface, .mat-tooltip') || el;
    if (surf.__nhIgang || (aktiv && aktiv.surf === surf)) return;
    // Rækken og cellen, musen står på, giver faustnummer og placering af tooltip'en
    if (NH.mouse.x < 0) return;
    const stak = NH.stack(NH.mouse.x, NH.mouse.y);
    const row = NH.rowAt(NH.mouse.x, NH.mouse.y);
    const faust = row && NH.rowValues(row).faust[0];
    if (!faust) return;
    const celle = stak.map((e) => e.closest && e.closest(CELLE)).find((c) => c && row.contains(c)) || row;
    surf.__nhIgang = true;
    const data = await NH.hentBeholdning(faust);
    surf.__nhIgang = false;
    if (!data || data.fejl || !surf.isConnected) return;
    const f = indhold(surf, data);
    if (!f) return;
    skjul();
    tip.textContent = '';
    kopierUdseende(surf);
    tip.append(f);
    tip.style.display = 'block';
    placer((celle.isConnected ? celle : row).getBoundingClientRect());
    const pane = surf.closest('.cdk-overlay-pane') || surf.closest('.mat-mdc-tooltip, .mat-tooltip') || surf;
    pane.style.visibility = 'hidden';
    // Væk igen, når Ciceros tooltip forsvinder (eller er på vej væk)
    const timer = setInterval(() => {
      const t = surf.closest('.mat-mdc-tooltip, .mat-tooltip');
      if (!surf.isConnected || (t && /tooltip-hide/.test(t.className))) skjul();
    }, 80);
    aktiv = { surf, pane, timer };
  }

  // Ciceros tooltips ligger i CDK's overlay-lag; hold øje med, hvornår en dukker op
  new MutationObserver((muts) => {
    for (const m of muts) {
      for (const n of m.addedNodes) {
        if (n.nodeType === 3) { if (n.parentElement && HJEMME.test(n.data)) nyTooltip(n.parentElement); continue; }
        if (n.nodeType !== 1) continue;
        const kandidater = [n, ...n.querySelectorAll('.mdc-tooltip__surface, .mat-mdc-tooltip-surface, .mat-mdc-tooltip, .mat-tooltip')];
        for (const k of kandidater) if (HJEMME.test(k.textContent || '')) { nyTooltip(k); break; }
      }
      if (m.type === 'characterData' && m.target.parentElement && HJEMME.test(m.target.data)) nyTooltip(m.target.parentElement);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  addEventListener('scroll', skjul, { capture: true, passive: true });
  addEventListener('blur', skjul);
  NH.onCfg(() => { if (!NH.cfg.placeringer) skjul(); });

  // ---------- Klik på status → posten på fanen Materialer ----------
  const tekstAf = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
  /** Fanen "Materialer" i postens flyin – den fanegruppe, der også har "Bibliografisk post" (ikke katalogets egne faner) */
  function materialerFane() {
    for (const gruppe of document.querySelectorAll('[role="tablist"]')) {
      const faner = [...gruppe.querySelectorAll('[role="tab"]')];
      if (!faner.some((f) => tekstAf(f) === 'bibliografisk post')) continue;
      const m = faner.find((f) => tekstAf(f) === 'materialer');
      if (m && NH.visible(m)) return m;
    }
    return null;
  }
  /** Viser flyin'en netop den post (faustnummeret står i flyin'en uden for listen)? */
  function flyinViser(faust, fane) {
    for (let p = fane.parentElement; p && p !== document.body; p = p.parentElement) {
      const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) if (n.data.trim() === faust && !n.parentElement.closest(NH.ROW_SEL)) return true;
      if (p.querySelector(NH.ROW_SEL)) return false; // nået op til listen uden at finde posten
    }
    return false;
  }
  // Ciceros egne opslag (meldes af cicero-side.js): hvor mange er i gang, hvornår ændrede det sig, hvornår sås det sidste
  const net = { igang: 0, t: 0, set: 0 };
  window.addEventListener('nh-net', (e) => {
    try { const d = JSON.parse(e.detail); net.igang = d.igang; net.t = Date.now(); if (d.igang > 0) net.set = Date.now(); } catch (_) {}
  });
  // Tryk ned, slip og klik midt på elementet – som når man selv klikker
  const museklik = (el) => {
    const r = el.getBoundingClientRect();
    const o = { bubbles: true, cancelable: true, composed: true, view: window, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    const P = window.PointerEvent || MouseEvent;
    el.dispatchEvent(new P('pointerdown', { ...o, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 1 }));
    el.dispatchEvent(new MouseEvent('mousedown', { ...o, buttons: 1 }));
    try { el.focus({ preventScroll: true }); } catch (_) {}
    el.dispatchEvent(new P('pointerup', { ...o, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0 }));
    el.dispatchEvent(new MouseEvent('mouseup', { ...o, buttons: 0 }));
    el.dispatchEvent(new MouseEvent('click', { ...o, buttons: 0, detail: 1 }));
  };
  const valgt = (f) => f.getAttribute('aria-selected') === 'true' || /mdc-tab--active|mat-tab-label-active/.test(f.className);

  // Glider posten (en animation på et element, der rummer fanen)? Uendelige animationer (spinnere o.l.) tæller ikke.
  const glider = (f) => {
    try {
      return document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.contains
        && a.effect.target.contains(f) && a.effect.getComputedTiming().iterations !== Infinity);
    } catch (_) { return false; }
  };
  // Tjekkes ved hver skærmopdatering. Sand, når posten er landet og Ciceros opslag er færdige; falsk efter 4 s.
  const landet = (klikTid = Date.now()) => new Promise((res) => {
    const t0 = Date.now();
    let pos = '', siden = Date.now(), saaAnim = false, rolige = 0;
    (function trin() {
      if (Date.now() - t0 > 4000) return res(false);
      const f = materialerFane();
      if (f) {
        const r = f.getBoundingClientRect(), p = r.left.toFixed(1) + ',' + r.top.toFixed(1), flyttet = p !== pos;
        if (flyttet) { pos = p; siden = Date.now(); }
        const anim = glider(f);
        if (anim) saaAnim = true;
        rolige = anim || flyttet ? 0 : rolige + 1;               // to rolige skærmopdateringer: Cicero har fået besked om, at posten er landet
        const stille = saaAnim ? rolige >= 2 : Date.now() - siden >= 200;
        const roligt = net.igang === 0 && Date.now() - net.t >= 120;
        const hentet = net.set > klikTid || Date.now() - klikTid > 700; // ingen opslag set efter et øjeblik: posten var klar
        if (stille && ((roligt && hentet) || Date.now() - klikTid > 3000)) return res(true);
      }
      requestAnimationFrame(trin);
    })();
  });

  document.addEventListener('click', (e) => {
    if (!NH.cfg.statusKlik || e.button !== 0 || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
    const celle = e.target.closest && e.target.closest(CELLE);
    if (!celle || !STATUS.test(celle.textContent || '')) return;
    const row = celle.closest(NH.ROW_SEL);
    const faust = row && NH.rowValues(row).faust[0];
    if (!faust) return;
    skjul();
    // Cicero åbner selv posten (klik på rækken). Posten glider ind fra højre, og fanerne dukker op, før den er
    // færdighentet. Klikkes der, mens posten glider, skjuler Cicero fanens indhold, når den er på plads; klikkes der,
    // før posten er hentet, tegnes indholdet forfra. Derfor klikkes der på Materialer præcis én gang, som et rigtigt
    // museklik, i det øjeblik posten er landet og Ciceros egne opslag er færdige. Kan udvidelsen ikke se postens
    // animation, venter den i stedet, til posten har stået stille i 0,2 s. Lander posten ikke inden for 4 s: intet klik.
    const klikTid = Date.now();
    (async () => {
      const fane = await NH.waitFor(() => { const f = materialerFane(); return f && flyinViser(faust, f) ? f : null; }, 5000);
      if (!fane) return;
      if (await landet(klikTid)) { const f0 = materialerFane(); if (f0 && !valgt(f0)) museklik(f0); }
    })();
  }, true);
})();
