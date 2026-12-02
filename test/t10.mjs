// Status i katalogets resultatliste: egen tooltip med placeringer (til venstre for status, inden for vinduet),
// Ciceros tooltip skjult imens, klik på status åbner posten på fanen Materialer
import puppeteer from 'puppeteer'; import chromium from '@sparticuz/chromium'; import fs from 'fs';
const U = new URL('../udvidelse/', import.meta.url).pathname, T = new URL('./', import.meta.url).pathname;
const side = fs.readFileSync(U + 'cicero-side.js', 'utf8');
const src = ['qrcodegen.js', 'felles.js', 'qr.js', 'forsider.js', 'kopier.js', 'genveje.js', 'cpr.js', 'beholdning.js', 'status.js']
  .map((f) => fs.readFileSync(U + f, 'utf8')).join('\n;\n').replace("mode: 'closed'", "mode: 'open'");
const stub = `window.__S={};window.__lyt=[];window.chrome={storage:{sync:{get:(d,cb)=>cb({...d,...window.__S}),set:(o)=>{const ch={};for(const k in o){ch[k]={newValue:o[k]};window.__S[k]=o[k];}window.__lyt.forEach(f=>f(ch,'sync'));}},onChanged:{addListener:(f)=>window.__lyt.push(f)}}};`;
const jwt = 'x.' + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600 })).toString('base64url') + '.y';
const P = (placement, n, l) => ({ placement, numberOfMaterials: n, loanedMaterials: l });
const DATA = {
  '111111111': [P('Hovedbiblioteket/Voksen/Udlån/Skønlitteratur', 2, 1), P('Mørkhøj/Voksen/Skønlitteratur', 1, 0), P('Værebro/Voksen', 2, 2)],
  '222222222': [P('Hovedbiblioteket/Voksen/Udlån/Skønlitteratur', 2, 2), P('Bibliografen Bagsværd/Børn/Billedbøger', 1, 0), P('Mørkhøj/Voksen', 1, 1)],
  '333333333': [P('Hovedbiblioteket/Voksen', 3, 3)],
};
let opslag = [];
const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), headless: 'shell', args: chromium.args });
const p = await b.newPage(); await p.setViewport({ width: 1200, height: 700 });
await p.evaluateOnNewDocument(`window.__billet = ${JSON.stringify(jwt)};` + side);
await p.evaluateOnNewDocument(stub + `document.addEventListener('DOMContentLoaded', () => { ${src}\n });`);
await p.setRequestInterception(true);
p.on('request', (r) => {
  const u = new URL(r.url());
  if (u.pathname.endsWith('bibliographicRecordDetails')) {
    const f = JSON.parse(r.postData()).bibliographicRecordId.value; opslag.push(f);
    const pl = DATA[f] || [];
    return setTimeout(() => r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ bibliographicRecordCirculationInfo: {
      numberOfMaterials: pl.reduce((a, x) => a + x.numberOfMaterials, 0), loanedMaterials: pl.reduce((a, x) => a + x.loanedMaterials, 0), placementInfos: pl } }) }), 450);
  }
  if (u.pathname.startsWith('/FBS/')) return r.respond({ status: 200, contentType: 'application/json', body: '{}' });
  r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(T + 'spa.html') });
});
p.on('pageerror', (e) => console.log('SIDEFEJL', e.message));
const w = (ms) => new Promise((r) => setTimeout(r, ms));
let fejl = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FEJL ') + n + (i ? '  — ' + i : '')); if (!c) fejl++; };
// Det, brugeren ser: vores tooltip hvis den vises, ellers Ciceros (hvis den er synlig)
const vist = () => p.evaluate(() => {
  const h = [...document.documentElement.children].find((e) => e.shadowRoot);
  const o = h && h.shadowRoot.querySelector('.nh-status');
  if (o && o.style.display === 'block') { const r = o.getBoundingClientRect(); return { hvem: 'nh', tekst: o.innerText.replace(/\n+/g, ' | '), r: { l: r.left, r: r.right, t: r.top, b: r.bottom } }; }
  const s = document.querySelector('.mdc-tooltip__surface');
  if (s && getComputedStyle(s).visibility !== 'hidden') return { hvem: 'cicero', tekst: s.innerText.replace(/\n+/g, ' | ') };
  return { hvem: 'ingen', tekst: null };
});
const celle = (f) => p.evaluate((f) => { const tr = document.querySelector(`tr[data-f="${f}"]`); const r = tr.cells[3].getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, x: r.left + 12, y: r.top + r.height / 2 }; }, f);
async function hover(f) {
  await p.mouse.move(5, 5); await w(250);
  const c = await celle(f);
  await p.mouse.move(c.x, c.y, { steps: 3 }); await w(900);
  return { ...(await vist()), c };
}
const inde = (r, vw, vh) => r.l >= 7.5 && r.r <= vw - 7.5 && r.t >= 7.5 && r.b <= vh - 7.5;

await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
let v = await hover('111111111');
ok('A: egen tooltip med Ciceros linjer + hjemme her og andre steder', v.hvem === 'nh' && v.tekst === '2 materiale(r) hjemme | 5 materiale(r) i alt | Hjemme her | Voksen/Udlån/Skønlitteratur: 1 | Andre filialer | Mørkhøj · Voksen/Skønlitteratur: 1', JSON.stringify(v.tekst));
ok('Ciceros tooltip er skjult imens', await p.evaluate(() => getComputedStyle(document.querySelector('.cdk-overlay-pane')).visibility === 'hidden'));
ok('Ligger til venstre for status, inden for vinduet', v.r.r <= v.c.l - 5 && inde(v.r, 1200, 700), JSON.stringify(v.r));
ok('Samme udseende som Ciceros (baggrund og tekstfarve)', await p.evaluate(() => { const h = [...document.documentElement.children].find((e) => e.shadowRoot); const o = getComputedStyle(h.shadowRoot.querySelector('.nh-status')); return o.backgroundColor === 'rgb(230, 230, 230)' && o.color === 'rgb(30, 30, 30)'; }));
await p.screenshot({ path: T + 'status-a.png', clip: { x: 0, y: 60, width: 720, height: 220 } });
await p.mouse.move(5, 5); await w(400);
ok('Musen væk: begge væk', (await vist()).hvem === 'ingen');
v = await hover('222222222');
ok('B: intet hjemme her', v.tekst === '1 materiale(r) hjemme | 4 materiale(r) i alt | Hjemme her | Ingen | Andre filialer | Bibliografen Bagsværd · Børn/Billedbøger: 1', v.tekst);
const før = opslag.length;
v = await hover('333333333');
ok('C: 0 hjemme – Ciceros egen, intet opslag', v.hvem === 'cicero' && v.tekst === '0 materiale(r) hjemme | 3 materiale(r) i alt' && opslag.length === før, JSON.stringify(v));

// Smalle og lave vinduer
for (const [vw, vh] of [[640, 300], [300, 520]]) {
  await p.setViewport({ width: vw, height: vh });
  await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
  v = await hover('111111111');
  ok(`Vindue ${vw}×${vh}: inden for kanterne`, v.hvem === 'nh' && inde(v.r, vw, vh), JSON.stringify(v.r));
}
await p.setViewport({ width: 1200, height: 700 });

// Klik på status → posten på fanen Materialer
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
const c = await celle('222222222');
await p.evaluate(() => { window.log = []; window.hænd = []; for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) document.addEventListener(t, (e) => { if (e.target.closest && e.target.closest('#flyin [role=tab]')) window.hænd.push(t); }, true); });
await p.mouse.click(c.x, c.y); await w(2600);
let st = await p.evaluate(() => ({ synlig: getComputedStyle(document.querySelector('#fanindhold')).visibility, hænd: window.hænd.join(','), log: window.log.slice(), valgt: [...document.querySelectorAll('#flyin [role=tab]')].find((f) => f.getAttribute('aria-selected') === 'true')?.textContent, indhold: document.querySelector('#fanindhold')?.textContent }));
ok('Klik på status: posten på fanen Materialer, ét klik, efter posten er hentet – indholdet står', st.valgt === 'Materialer' && st.indhold === 'Materialer' && st.synlig === 'visible' && !st.log.includes('for-tidligt') && !st.log.includes('klik-under-glid') && st.log.filter((x) => x === 'flyinfane:Materialer').length === 1, JSON.stringify(st));
ok('Klikket er et helt museklik: tryk ned, slip, klik', st.hænd === 'pointerdown,mousedown,pointerup,mouseup,click', st.hænd);
// Hvis Cicero selv vælger første fane bagefter: udvidelsen klikker ikke igen
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await p.evaluate(() => { window.log = []; });
await p.mouse.click(c.x, c.y);
await p.waitForFunction(() => window.log.includes('flyinfane:Materialer'), { timeout: 4000 });
await p.evaluate(() => window.__nulstil(100));   // Cicero vælger selv første fane lige efter udvidelsens klik
await w(1500);
st = await p.evaluate(() => ({ log: window.log.slice(), valgt: [...document.querySelectorAll('#flyin [role=tab]')].find((f) => f.getAttribute('aria-selected') === 'true')?.textContent }));
ok('Cicero skifter selv tilbage efter klikket: intet ekstra klik', st.log.filter((x) => x === 'flyinfane:Materialer').length === 1, JSON.stringify(st));
// Faner uden aflæselig valgt-tilstand: kun ét klik, aldrig flere
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await p.evaluate(() => { window.log = []; new MutationObserver(() => document.querySelectorAll('#flyin [role=tab][aria-selected]').forEach((f) => f.removeAttribute('aria-selected'))).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected'] }); });
await p.mouse.click(c.x, c.y); await w(2800);
const log3 = await p.evaluate(() => window.log.slice());
ok('Valgt fane kan ikke aflæses: præcis ét klik', log3.filter((x) => x === 'flyinfane:Materialer').length === 1, JSON.stringify(log3));
// Posten glider med en browser-animation: klik lige når den lander
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await p.evaluate(() => { window.log = []; window.__waapiGlid = true; });
await p.mouse.click(c.x, c.y); await w(2200);
const g = await p.evaluate(() => ({ log: window.log.slice(), tider: window.__tider, synlig: getComputedStyle(document.querySelector('#fanindhold')).visibility }));
const efter = Math.round(g.tider.klik - g.tider.slut);
ok('Animation: ét klik, lige efter posten er landet (højst 100 ms), indholdet står', g.log.filter((x) => x === 'flyinfane:Materialer').length === 1 && !g.log.includes('klik-under-glid') && g.synlig === 'visible' && efter >= 10 && efter <= 100, efter + ' ms ' + JSON.stringify(g.log));
// Uden synlig animation (stille-tjek): også inden for rimelig tid
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await p.evaluate(() => { window.log = []; });
await p.mouse.click(c.x, c.y); await w(2600);
const g2 = await p.evaluate(() => window.__tider);
const efter2 = Math.round(g2.klik - g2.slut);
ok('Uden animation: klik 0,15–0,35 s efter posten står stille', efter2 >= 150 && efter2 <= 350, efter2 + ' ms');
// Posten bliver ved med at bevæge sig: intet klik
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await p.evaluate(() => { window.log = []; window.__ryst = setInterval(() => { const fl = document.getElementById('flyin'); if (fl) fl.style.marginTop = (Date.now() % 7) + 'px'; }, 50); });
await p.mouse.click(c.x, c.y); await w(5500);
const log4 = await p.evaluate(() => { clearInterval(window.__ryst); return window.log.slice(); });
ok('Posten står aldrig stille: intet klik', !log4.includes('flyinfane:Materialer'), JSON.stringify(log4));
ok('Katalogets egen fane "Materialer" røres ikke', !st.log.some((x) => x.startsWith('katalogfane')) && !log3.some((x) => x.startsWith('katalogfane')));
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await p.click('tr[data-f="111111111"] td:first-child'); await w(1500);
const st2 = await p.evaluate(() => [...document.querySelectorAll('#flyin [role=tab]')].find((f) => f.getAttribute('aria-selected') === 'true')?.textContent);
ok('Klik andre steder på rækken: posten åbner som normalt', st2 === 'Bibliografisk post', st2);

// Filialskift og uden filial
await p.goto('https://cicero.systematic.com/katalog-status?filial=Mørkhøj'); await w(300);
v = await hover('111111111');
ok('Filial Mørkhøj er "her"', v.tekst === '2 materiale(r) hjemme | 5 materiale(r) i alt | Hjemme her | Voksen/Skønlitteratur: 1 | Andre filialer | Hovedbiblioteket · Voksen/Udlån/Skønlitteratur: 1', v.tekst);
await p.evaluate(() => sessionStorage.clear());
await p.goto('https://cicero.systematic.com/katalog-status?filial=ingen'); await w(300);
v = await hover('111111111');
ok('Uden filial i toppen: alle med filialnavn', v.tekst && v.tekst.includes('| Hjemme |') && v.tekst.includes('Hovedbiblioteket · Voksen/Udlån/Skønlitteratur: 1'), v.tekst);

// Slået fra
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await p.evaluate(() => chrome.storage.sync.set({ placeringer: false, statusKlik: false })); await w(100);
v = await hover('111111111');
ok('Placeringer slået fra: Ciceros egen tooltip', v.hvem === 'cicero' && v.tekst === '2 materiale(r) hjemme | 5 materiale(r) i alt', JSON.stringify(v));
await p.mouse.click(v.c.x, v.c.y); await w(1500);
const st3 = await p.evaluate(() => [...document.querySelectorAll('#flyin [role=tab]')].find((f) => f.getAttribute('aria-selected') === 'true')?.textContent);
ok('Klik slået fra: posten åbner på første fane', st3 === 'Bibliografisk post', st3);
await b.close();
console.log(fejl ? fejl + ' FEJL' : 'ALT OK');
