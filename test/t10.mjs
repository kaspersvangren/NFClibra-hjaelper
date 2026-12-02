// Placeringer i Ciceros status-tooltip: egen filial først, andre filialer, 0 hjemme uændret, filialskift, uden top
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
    return r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ bibliographicRecordCirculationInfo: {
      numberOfMaterials: pl.reduce((a, x) => a + x.numberOfMaterials, 0), loanedMaterials: pl.reduce((a, x) => a + x.loanedMaterials, 0), placementInfos: pl } }) });
  }
  if (u.pathname.startsWith('/FBS/')) return r.respond({ status: 200, contentType: 'application/json', body: '{}' });
  r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(T + 'spa.html') });
});
p.on('pageerror', (e) => console.log('SIDEFEJL', e.message));
const w = (ms) => new Promise((r) => setTimeout(r, ms));
let fejl = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FEJL ') + n + (i ? '  — ' + i : '')); if (!c) fejl++; };
const tip = () => p.evaluate(() => { const s = document.querySelector('.mdc-tooltip__surface'); return s ? s.innerText.replace(/\n+/g, ' | ') : null; });
async function hover(f) {
  await p.mouse.move(5, 5); await w(150);
  const pt = await p.evaluate((f) => { const tr = [...document.querySelectorAll('tbody tr')].find((t) => t.cells[1].textContent === f); const r = tr.cells[2].getBoundingClientRect(); return [r.x + 10, r.y + r.height / 2]; }, f);
  await p.mouse.move(pt[0], pt[1], { steps: 3 }); await w(900);
  return tip();
}
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
let t = await hover('111111111');
ok('A: hjemme her og andre steder', t === '2 materiale(r) hjemme | 5 materiale(r) i alt | Hjemme her | Voksen/Udlån/Skønlitteratur: 1 | Andre filialer | Mørkhøj · Voksen/Skønlitteratur: 1', t);
await p.screenshot({ path: T + 'status-a.png', clip: { x: 0, y: 110, width: 480, height: 210 } });
t = await hover('222222222');
ok('B: intet hjemme her', t === '1 materiale(r) hjemme | 4 materiale(r) i alt | Hjemme her | Ingen | Andre filialer | Bibliografen Bagsværd · Børn/Billedbøger: 1', t);
const før = opslag.length;
t = await hover('333333333');
ok('C: 0 hjemme – uændret og intet opslag', t === '0 materiale(r) hjemme | 3 materiale(r) i alt' && opslag.length === før, t);
const før2 = opslag.length; t = await hover('111111111');
ok('Samme post igen: gemte tal, intet nyt opslag', opslag.length === før2 && t.includes('Hjemme her'), t);

// Smalt og lavt vindue: tooltip'en skal blive inden for kanterne og ikke dække rækken
await p.setViewport({ width: 380, height: 290 });
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await hover('111111111');
const g = await p.evaluate(() => { const s = document.querySelector('.mdc-tooltip__surface').getBoundingClientRect();
  const row = [...document.querySelectorAll('tbody tr')].find((t) => t.cells[1].textContent === '111111111').getBoundingClientRect();
  return { l: s.left, r: s.right, t: s.top, b: s.bottom, rt: row.top, rb: row.bottom, vw: innerWidth, vh: innerHeight }; });
ok('Smalt/lavt vindue: inden for kanterne og dækker ikke rækken', g.l >= 7.5 && g.r <= g.vw - 7.5 && g.t >= 7.5 && g.b <= g.vh - 7.5 && (g.b <= g.rt || g.t >= g.rb), JSON.stringify(g));
await p.screenshot({ path: T + 'status-smal.png' });
await p.setViewport({ width: 230, height: 500 });
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await hover('111111111');
const g2 = await p.evaluate(() => { const s = document.querySelector('.mdc-tooltip__surface').getBoundingClientRect(); return { l: s.left, r: s.right, vw: innerWidth }; });
ok('Vindue smallere end tooltip: linjerne brydes, intet skæres af', g2.l >= 7.5 && g2.r <= g2.vw - 7.5, JSON.stringify(g2));
await p.setViewport({ width: 1200, height: 700 });

await p.goto('https://cicero.systematic.com/katalog-status?filial=Mørkhøj'); await w(300);
t = await hover('111111111');
ok('Filial skiftet til Mørkhøj: Mørkhøj er "her"', t === '2 materiale(r) hjemme | 5 materiale(r) i alt | Hjemme her | Voksen/Skønlitteratur: 1 | Andre filialer | Hovedbiblioteket · Voksen/Udlån/Skønlitteratur: 1', t);

await p.evaluate(() => sessionStorage.clear());
await p.goto('https://cicero.systematic.com/katalog-status?filial=ingen'); await w(300);
await p.evaluate(() => sessionStorage.clear());
t = await hover('111111111');
ok('Uden filial i toppen: alle placeringer med filialnavn', t && t.includes('Hjemme |') && t.includes('Hovedbiblioteket · Voksen/Udlån/Skønlitteratur: 1') && t.includes('Mørkhøj · Voksen/Skønlitteratur: 1'), t);

await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await p.evaluate(() => chrome.storage.sync.set({ placeringer: false })); await w(100);
t = await hover('111111111');
ok('Slået fra: Ciceros tooltip uændret', t === '2 materiale(r) hjemme | 5 materiale(r) i alt', t);
await b.close();
console.log(fejl ? fejl + ' FEJL' : 'ALT OK');
