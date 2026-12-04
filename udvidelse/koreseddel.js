/*
 * Køresedler: fortæller sidens del (cicero-side.js) om "Ejer og materialenr. på køresedler" er slået til.
 * Selve tilføjelsen sker i cicero-side.js, når Cicero henter køresedlen.
 */
(() => {
  'use strict';
  const NH = window.NH;
  if (!NH || NH.koreseddelModul) return;
  NH.koreseddelModul = true;
  const meld = () => window.dispatchEvent(new CustomEvent('nh-koreseddel-cfg', { detail: JSON.stringify({ til: !!NH.cfg.koreseddel }) }));
  NH.onCfg(meld);
  meld();
})();
