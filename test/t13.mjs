// Reservationer pr. titel: Ciceros reservationssøgning samlet pr. faust, med res. pr. eksemplar
import puppeteer from 'puppeteer'; import chromium from '@sparticuz/chromium'; import fs from 'fs';
const U = new URL('../udvidelse/', import.meta.url).pathname, T = new URL('./', import.meta.url).pathname;
const side = fs.readFileSync(U + 'cicero-side.js', 'utf8');
const src = ['qrcodegen.js', 'felles.js', 'genveje.js', 'reservationer.js'].map((f) => fs.readFileSync(U + f, 'utf8')).join('\n;\n').replace("mode: 'closed'", "mode: 'open'");
const stub = `window.__S={};window.__lyt=[];window.chrome={storage:{sync:{get:(d,cb)=>cb({...d,...window.__S}),set:(o)=>{const ch={};for(const k in o){ch[k]={newValue:o[k]};window.__S[k]=o[k];}window.__lyt.forEach(f=>f(ch,'sync'));}},onChanged:{addListener:(f)=>window.__lyt.push(f)}}};`;
const R = (faust, titel, forfatter, res, eks, hjemme, i) => ({ versionedId: { id: 1000 + i }, author: { value: forfatter }, title: { value: titel }, recordId: { value: faust },
  state: 'ACTIVE', numberOfReservationsOfRecord: res, numberOfAvailableMaterials: hjemme, numberOfMaterialsInHolding: eks, patronNumber: 'PATRON-' + i, pickupNumber: String(i) });
const liste = [];
for (let i = 0; i < 10; i++) liste.push(R('111', 'Det skal fandme være en god dag', 'Østergaard, Flemming', 10, 2, 0, liste.length));
for (let i = 0; i < 12; i++) liste.push(R('222', 'Du er hjemme nu', 'Petterson, Per', 12, 15, 1, liste.length));
for (let i = 0; i < 11; i++) liste.push(R('333', 'Ny bog uden eksemplarer', 'Forfatter, A.', 11, 0, 0, liste.length));
const SVAR = JSON.stringify({ reservationSearchInfos: liste, paginationResultId: null, totalCount: liste.length, nextOffset: 10000 });
const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), headless: 'shell', args: chromium.args });
const p = await b.newPage(); await p.setViewport({ width: 1300, height: 800 });
await p.evaluateOnNewDocument(`window.__events = []; addEventListener('nh-reservationer', (e) => window.__events.push(e.detail));` + side);
await p.evaluateOnNewDocument(stub + `window.__kopi = null; try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__kopi = t; } } }); } catch (e) {}
  document.addEventListener('DOMContentLoaded', () => { ${src}\n });`);
await p.setRequestInterception(true);
p.on('request', (r) => {
  const u = new URL(r.url());
  if (/\/reservationsearch\/search$/.test(u.pathname)) return r.respond({ status: 200, contentType: 'application/json', body: SVAR });
  if (u.pathname.startsWith('/FBS/')) return r.respond({ status: 200, contentType: 'application/json', body: '{}' });
  r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(T + 'spa.html') });
});
p.on('pageerror', (e) => console.log('SIDEFEJL', e.message));
const w = (ms) => new Promise((r) => setTimeout(r, ms));
let fejl = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FEJL ') + n + (i ? '  — ' + i : '')); if (!c) fejl++; };
const rod = 'const h = [...document.documentElement.children].find((e) => e.shadowRoot); const R = h.shadowRoot;';
const I = (kode) => p.evaluate('(() => { ' + rod + ' ' + kode + ' })()');
const knap = () => I(`const k = R.querySelector('.nh-res-knap'); return k.style.display === 'block' ? k.textContent : null;`);
const tabel = () => I(`return [...R.querySelectorAll('.nh-res-panel tbody tr')].map((tr) => [...tr.cells].map((c) => c.textContent));`);
const info = () => I(`return R.querySelector('.nh-res-panel .info').textContent;`);
const sog = () => p.evaluate(() => new Promise((ok) => { const x = new XMLHttpRequest();
  x.open('GET', '/FBS/rest/cloud/DK-715900/reservationsearch/search?reservationStates=ACTIVE&minNumberOfReservations=10'); x.setRequestHeader('Authorization', 'Bearer x.e30.y'); x.onload = ok; x.send(); }));

await p.goto('https://cicero.systematic.com/reservations/reservation-search'); await w(400);
ok('Ingen knap før en søgning', (await knap()) === null);
await sog(); await w(700);
ok('Knappen viser antal titler', (await knap()) === 'Vis pr. titel (3 titler)', await knap());
const ev = await p.evaluate(() => window.__events.join(''));
ok('Kun titel, forfatter, faust og tal sendes videre – ingen lånernumre', !ev.includes('PATRON') && !ev.includes('pickup') && ev.includes('"faust":"111"'));
await I(`R.querySelector('.nh-res-knap').click();`); await w(200);
let t = await tabel();
ok('Én række pr. titel, sorteret efter res. pr. eks. (ingen eks. øverst)', t.length === 3 && t[0][2] === '333' && t[1][2] === '111' && t[2][2] === '222', JSON.stringify(t.map((r) => r[2])));
ok('Tallene: res., eks., hjemme og res./eks. med komma', JSON.stringify(t[1].slice(3)) === '["10","2","0","5,0"]' && JSON.stringify(t[2].slice(3)) === '["12","15","1","0,8"]' && t[0][6] === 'ingen eks.', JSON.stringify(t));
ok('Overblik: titler og reservationer', (await info()) === '3 titler · 33 reservationer', await info());
await I(`const i = R.querySelector('.nh-res-panel .min'); i.value = '1'; i.dispatchEvent(new Event('input'));`); await w(100);
t = await tabel();
ok('Filter: mindst 1 res. pr. eks.', t.length === 2 && !t.some((r) => r[2] === '222') && (await info()).endsWith('2 vist'), await info());
await I(`const i = R.querySelector('.nh-res-panel .min'); i.value = ''; i.dispatchEvent(new Event('input'));`); await w(100);
await I(`R.querySelectorAll('.nh-res-panel th')[0].click();`); await w(100);
t = await tabel();
ok('Klik på Titel sorterer alfabetisk', t.map((r) => r[2]).join() === '111,222,333', t.map((r) => r[0]).join(' | '));
await I(`R.querySelector('.nh-res-panel .kop').click();`); await w(200);
const kopi = await p.evaluate(() => window.__kopi);
ok('Kopiér: tabulatorer til Excel, med overskrift og komma', kopi && kopi.split('\r\n')[0] === 'Titel\tForfatter\tFaust\tRes.\tEks.\tHjemme\tRes./eks.' && kopi.includes('\t111\t10\t2\t0\t5,0') && kopi.split('\r\n').length === 4, JSON.stringify(kopi));
await p.keyboard.press('Escape'); await w(100);
ok('Escape lukker panelet', await I(`return R.querySelector('.nh-res-panel').style.display === 'none';`));
// Klik på titel → katalogsøgning på faust
await I(`R.querySelector('.nh-res-knap').click();`); await w(150);
await I(`[...R.querySelectorAll('.nh-res-panel td.titel a')].find((a) => a.textContent.startsWith('Du er hjemme')).click();`); await w(1500);
const kat = await p.evaluate(() => ({ sti: location.pathname, cql: (document.querySelector('input') || {}).value, log: (window.log || []).slice(-3) }));
ok('Klik på titel åbner katalogsøgningen på faust', kat.sti === '/catalogue/records' && /222/.test(JSON.stringify(kat)), JSON.stringify(kat));
ok('Knappen er væk på andre sider', (await knap()) === null);
// Tilbage og ny søgning: knappen igen; slået fra: væk
await p.goto('https://cicero.systematic.com/reservations/reservation-search'); await w(400); await sog(); await w(700);
ok('Ny søgning: knappen igen', !!(await knap()));
await p.evaluate(() => window.chrome.storage.sync.set({ resPrTitel: false })); await w(700);
ok('Slået fra: ingen knap', (await knap()) === null);
console.log(fejl ? fejl + ' FEJL' : 'ALT OK');
await b.close(); process.exit(fejl ? 1 : 0);
