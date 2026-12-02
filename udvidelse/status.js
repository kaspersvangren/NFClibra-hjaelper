/*
 * Placeringer i Ciceros status-tooltip ("2 materiale(r) hjemme / 5 materiale(r) i alt"):
 * under Ciceros egne linjer tilføjes, hvor de hjemmeværende eksemplarer står –
 * først på den filial, man står på (øverst til højre i Cicero), derefter andre filialer.
 * Opslaget er det samme som beholdningen (beholdning.js / cicero-side.js): Ciceros eget login, kun læsning.
 * "Hjemme" pr. placering = eksemplarer minus udlånte (Ciceros svar har ikke mere end det pr. placering).
 */
(() => {
  'use strict';
  const NH = window.NH;
  if (!NH || NH.status) return;
  NH.status = true;

  const HJEMME = /(\d+)\s*materiale\(r\)\s*hjemme/i;
  const MARK = 'data-nh-placeringer';

  // ---------- Hvilken filial står man på ----------
  let egenFilial = null;
  try { egenFilial = sessionStorage.getItem('nhEgenFilial'); } catch (_) {}
  /**
   * Ciceros top viser brugernavn og filial øverst til højre ("kassva / Hovedbiblioteket").
   * Kendte filialnavne (fra placeringerne) foretrækkes; ellers den nederste tekstlinje i det hjørne.
   */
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

  // ---------- Tooltip'en ----------
  function overflade(el) {
    return el.closest('.mdc-tooltip__surface, .mat-mdc-tooltip-surface, .mat-tooltip') || el;
  }

  function linje(tekst, tal, klasse) {
    const d = document.createElement('div');
    d.style.whiteSpace = 'nowrap';
    if (klasse === 'h') { d.style.cssText += 'font-weight:600;font-size:.88em;opacity:.7;margin-top:3px;'; d.textContent = tekst; return d; }
    if (klasse === 'mut') { d.style.opacity = '.6'; d.textContent = tekst; return d; }
    d.append(tekst + ': ');
    const b = document.createElement('b');
    b.style.fontWeight = '600';
    b.textContent = String(tal);
    d.append(b);
    return d;
  }

  /**
   * Cicero placerede tooltip'en, før linjerne kom til, så den kan rage ud over vinduet nu.
   * Skub den ind (8 px fra kanten), bryd lange linjer, hvis den er bredere end vinduet,
   * og læg den over rækken i stedet for under, hvis den går ud over bunden.
   */
  function tilpas(surf, rowRect) {
    const pane = surf.closest('.cdk-overlay-pane') || surf.closest('.mat-mdc-tooltip, .mat-tooltip') || surf;
    const M = 8;
    pane.style.transform = '';
    let r = surf.getBoundingClientRect();
    if (r.width > innerWidth - 2 * M) {
      surf.style.maxWidth = innerWidth - 2 * M + 'px';
      surf.querySelectorAll('[' + MARK + '] div').forEach((d) => { d.style.whiteSpace = 'normal'; });
      r = surf.getBoundingClientRect();
    }
    let dx = 0, dy = 0;
    if (r.right > innerWidth - M) dx = innerWidth - M - r.right;
    if (r.left + dx < M) dx = M - r.left;
    if (rowRect) {
      const overRaekken = r.top < rowRect.bottom && r.bottom > rowRect.top;
      if (r.bottom > innerHeight - M || overRaekken) {
        const op = rowRect.top - 4 - r.bottom;          // over rækken
        const ned = rowRect.bottom + 4 - r.top;         // under rækken
        if (r.top + op >= M) dy = op;
        else if (r.bottom + ned <= innerHeight - M) dy = ned;
        else dy = Math.max(M - r.top, innerHeight - M - r.bottom);
      }
    }
    if (dx || dy) pane.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px)`;
  }

  function skriv(surf, data, rowRect) {
    const hjemme = (data.placeringer || [])
      .map((p) => ({ ...p, hjemme: (p.eks || 0) - (p.udlaant || 0) }))
      .filter((p) => p.hjemme > 0 && p.placering);
    if (!hjemme.length) return;
    const filialer = [...new Set((data.placeringer || []).map((p) => String(p.placering || '').split('/')[0]))];
    const egen = findFilial(filialer);
    const her = [], andre = [];
    for (const p of hjemme) {
      const [filial, ...rest] = p.placering.split('/');
      if (egen && filial === egen) her.push({ navn: rest.join('/') || filial, n: p.hjemme });
      else andre.push({ navn: `${filial}${rest.length ? ' · ' + rest.join('/') : ''}`, n: p.hjemme });
    }
    const boks = document.createElement('div');
    boks.setAttribute(MARK, '');
    boks.style.cssText = 'text-align:left;white-space:normal;';
    const streg = document.createElement('div');
    streg.style.cssText = 'height:1px;background:currentColor;opacity:.2;margin:6px 0 4px;';
    boks.append(streg);
    if (egen) {
      boks.append(linje('Hjemme her', 0, 'h'));
      if (her.length) her.forEach((x) => boks.append(linje(x.navn, x.n)));
      else boks.append(linje('Ingen', 0, 'mut'));
      if (andre.length) {
        boks.append(linje('Andre filialer', 0, 'h'));
        andre.forEach((x) => boks.append(linje(x.navn, x.n)));
      }
    } else {
      // Filialen kunne ikke aflæses: alle placeringer, med filialnavn
      boks.append(linje('Hjemme', 0, 'h'));
      andre.concat(her).forEach((x) => boks.append(linje(x.navn, x.n)));
    }
    if (!surf.isConnected || surf.querySelector('[' + MARK + ']')) return;
    surf.style.maxWidth = 'none';
    surf.append(boks);
    tilpas(surf, rowRect);
  }

  async function nyTooltip(el) {
    if (!NH.cfg.placeringer) return;
    const tekst = el.textContent || '';
    const m = tekst.match(HJEMME);
    if (!m || +m[1] === 0) return;
    const surf = overflade(el);
    if (surf.querySelector('[' + MARK + ']') || surf.__nhIgang) return;
    // Rækken, musen står på, giver faustnummeret
    const row = NH.mouse.x >= 0 ? NH.rowAt(NH.mouse.x, NH.mouse.y) : null;
    const faust = row && NH.rowValues(row).faust[0];
    if (!faust) return;
    surf.__nhIgang = true;
    const data = await NH.hentBeholdning(faust);
    surf.__nhIgang = false;
    if (data && !data.fejl && surf.isConnected) skriv(surf, data, row.isConnected ? row.getBoundingClientRect() : null);
  }

  // Ciceros tooltips ligger i CDK's overlay-lag; hold øje med, hvornår en dukker op
  new MutationObserver((muts) => {
    for (const m of muts) {
      for (const n of m.addedNodes) {
        if (n.nodeType === 3) { if (n.parentElement && HJEMME.test(n.data)) nyTooltip(n.parentElement); continue; }
        if (n.nodeType !== 1 || n.hasAttribute(MARK)) continue;
        const kandidater = [n, ...n.querySelectorAll('.mdc-tooltip__surface, .mat-mdc-tooltip-surface, .mat-mdc-tooltip, .mat-tooltip')];
        for (const k of kandidater) if (HJEMME.test(k.textContent || '')) { nyTooltip(k); break; }
      }
      if (m.type === 'characterData' && m.target.parentElement && HJEMME.test(m.target.data)) nyTooltip(m.target.parentElement);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
})();
