// IMS-placering under Placering på fanen Materialer: hyldetekst i listen, IMS-placering og status ved musen
import puppeteer from 'puppeteer'; import chromium from '@sparticuz/chromium'; import fs from 'fs';
const U = new URL('../udvidelse/', import.meta.url).pathname, T = new URL('./', import.meta.url).pathname;
const side = fs.readFileSync(U + 'cicero-side.js', 'utf8');
const src = ['qrcodegen.js', 'felles.js', 'qr.js', 'forsider.js', 'kopier.js', 'genveje.js', 'cpr.js', 'beholdning.js', 'status.js', 'ims.js']
  .map((f) => fs.readFileSync(U + f, 'utf8')).join('\n;\n').replace("mode: 'closed'", "mode: 'open'");
const stub = `window.__S={};window.__lyt=[];window.chrome={storage:{sync:{get:(d,cb)=>cb({...d,...window.__S}),set:(o)=>{const ch={};for(const k in o){ch[k]={newValue:o[k]};window.__S[k]=o[k];}window.__lyt.forEach(f=>f(ch,'sync'));}},onChanged:{addListener:(f)=>window.__lyt.push(f)}}};`;
const jwt = 'x.' + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600 })).toString('base64url') + '.y';

const M = (id, nr, placement, state = 'AVAILABLE', loanerName = null) => ({ materialId: { id, version: 1 }, materialNumber: nr, placement, materialState: state, materialGroupName: '1', note: null, loanerName, dueDate: null });
const LISTER = {
  '222222222': [M(101, '5402289998', 'Hovedbiblioteket/Voksen/Udlån/Krimi'), M(102, '5402290015', 'Hovedbiblioteket/Magasin'),
    M(103, '5403152082', 'Mørkhøj Bibliotek/Voksen/Udlån/Krimi'), M(104, '5404813465', 'BIBLIOTEK+/Voksen/Udlån/Krimi', 'LENDOUT', 'Test Testesen')],
  '111111111': Array.from({ length: 40 }, (_, i) => M(1000 + i, String(5500000000 + i), 'Hovedbiblioteket/Magasin')),
};
const L = (aktiv, hylde, sted, status) => ({ materialLogisticsInformation: { materialLogisticsIntegrationEnabled: aktiv, placementText: hylde, locationNames: sted, statusText: status, statusCode: 'X' } });
const INFO = {
  101: L(true, 'VO krimi/spænd Jeo - Ka', 'Hovedbiblioteket/1. Sal/Voksen/Krimi & spænding', 'På plads'),
  102: L(true, 'Lager på HB /Lager - spørg personalet/093', 'Lager på HB /Lager - spørg personalet/093', 'På lokalitet'),
  103: L(false, null, null, null),
};
let info = [], samtidige = 0, maks = 0;
const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), headless: 'shell', args: chromium.args });
const p = await b.newPage(); await p.setViewport({ width: 1200, height: 700 });
await p.evaluateOnNewDocument(`window.__billet = ${JSON.stringify(jwt)}; window.__materialTabel = true; window.__udenGlid = true; window.__toTabeller = ${process.env.TO ? 'true' : 'false'};
  window.__matEvents = []; addEventListener('nh-materialer', (e) => window.__matEvents.push(e.detail));` + side);
await p.evaluateOnNewDocument(stub + `document.addEventListener('DOMContentLoaded', () => { ${src}\n });`);
await p.setRequestInterception(true);
p.on('request', (r) => {
  const u = new URL(r.url());
  if (u.pathname.endsWith('bibliographicRecordDetails')) return r.respond({ status: 200, contentType: 'application/json', body: '{}' });
  if (u.pathname.endsWith('fetchMaterialOnRecord')) {
    const f = JSON.parse(r.postData()).bibliographicRecordId.value;
    return setTimeout(() => r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(LISTER[f] || []) }), 100);
  }
  const mi = u.pathname.match(/^\/FBS\/rest\/cloud\/DK-715900\/material\/materialInfo\/(\d+)$/);
  if (mi) {
    info.push({ id: +mi[1], metode: r.method(), auth: r.headers().authorization });
    samtidige++; maks = Math.max(maks, samtidige);
    const id = +mi[1];
    const svar = INFO[id] || (id >= 1000 ? L(true, 'Hylde ' + (id - 1000), 'Magasin', 'På plads') : null);
    return setTimeout(() => { samtidige--; svar ? r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(svar) }) : r.respond({ status: 500, body: '' }); }, 200);
  }
  if (/\/material\/materialinfo\//i.test(u.pathname)) return r.respond({ status: 404, body: '' });   // forkert stavet adresse: som Cicero
  if (u.pathname.startsWith('/FBS/')) return r.respond({ status: 200, contentType: 'application/json', body: '{}' });
  r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: fs.readFileSync(T + 'spa.html') });
});
p.on('pageerror', (e) => console.log('SIDEFEJL', e.message));
const w = (ms) => new Promise((r) => setTimeout(r, ms));
console.log(process.env.TO ? '— Overskrifter og rækker i hver sin tabel (som Cicero) —' : '— Én tabel —');
let fejl = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FEJL ') + n + (i ? '  — ' + i : '')); if (!c) fejl++; };

async function aabn(f) {
  await p.evaluate((f) => document.querySelector(`tr[data-f="${f}"]`).cells[0].click(), f);
  await p.waitForFunction(() => [...document.querySelectorAll('#flyin [role=tab]')].some((t) => t.textContent === 'Materialer'));
  await w(200);
  await p.evaluate(() => [...document.querySelectorAll('#flyin [role=tab]')].find((t) => t.textContent === 'Materialer').click());
}
const linjer = () => p.evaluate(() => [...document.querySelectorAll('table.mat tbody tr')].map((tr) => {
  const l = tr.querySelector('[data-nh-ims]');
  return { nr: tr.cells[0].textContent, i: l ? [...tr.cells].indexOf(l.closest('td')) : -1, tekst: l ? [...l.children].map((c) => c.textContent).join(' ') : null };
}));
const tip = () => p.evaluate(() => {
  const h = [...document.documentElement.children].find((e) => e.shadowRoot);
  const t = h && h.shadowRoot.querySelector('.nh-ims-tip');
  return t && t.style.display === 'block' ? t.innerText.replace(/\n+/g, ' | ') : null;
});
async function hover(nr) {
  await p.mouse.move(5, 5); await w(100);
  const c = await p.evaluate((nr) => { const tr = [...document.querySelectorAll('table.mat tbody tr')].find((t) => t.cells[0].textContent === nr);
    const r = tr.querySelector('[data-nh-ims] span:last-child').getBoundingClientRect(); return { x: r.left + 10, y: r.top + r.height / 2 }; }, nr);
  await p.mouse.move(c.x, c.y, { steps: 2 }); await w(150);
  return tip();
}

await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
await p.evaluate(() => { window.__S.statusKlik = false; });
await aabn('222222222'); await w(1200);
let l = await linjer();
const ved = (nr) => l.find((x) => x.nr === nr);
ok('Hyldetekst under Placering', ved('5402289998').tekst === 'IMS VO krimi/spænd Jeo - Ka' && ved('5402289998').i === 1, JSON.stringify(ved('5402289998')));
ok('Lager: hyldenummeret står i linjen', ved('5402290015').tekst === 'IMS Lager på HB /Lager - spørg personalet/093', JSON.stringify(ved('5402290015')));
ok('Ikke i IMS: ingen linje', ved('5403152082').tekst === null);
ok('Opslag fejler: ingen linje', ved('5404813465').tekst === null);
ok('Ét GET-opslag pr. materiale med Ciceros billet', info.length === 4 && info.every((x) => x.metode === 'GET' && x.auth === 'Bearer ' + jwt) && new Set(info.map((x) => x.id)).size === 4, JSON.stringify(info.map((x) => x.id)));
ok('Højst 3 opslag ad gangen', maks <= 3 && maks >= 2, 'maks ' + maks);
const ev = await p.evaluate(() => window.__matEvents.join(''));
ok('Kun materialenummer og id sendes videre – ingen lånernavne', ev.includes('5404813465') && !ev.includes('Testesen') && !ev.includes('Krimi'), ev);
ok('Musen: IMS-placering og status', (await hover('5402289998')) === 'IMS-placering: Hovedbiblioteket/1. Sal/Voksen/Krimi & spænding | Status: På plads');
ok('Musen, lager (samme tekst): kun status', (await hover('5402290015')) === 'Status: På lokalitet');
await p.mouse.move(5, 5); await w(150);
ok('Musen væk: væk', (await tip()) === null);
// Ctrl+C på linjen tager kun hyldeteksten (ikke pilen)
const kop = await p.evaluate(() => { const s = document.querySelector('[data-nh-ims] span:last-child'); return s.textContent; });
ok('Hyldeteksten står i sit eget element (til Ctrl+C)', kop === 'VO krimi/spænd Jeo - Ka');
const m = await p.evaluate(() => { const b = document.querySelector('[data-nh-ims] span:first-child'), t = b.nextElementSibling, rb = b.getBoundingClientRect(), rt = t.getBoundingClientRect(); return { tekst: b.textContent, bred: Math.round(rb.width), midt: Math.round(Math.abs((rb.top + rb.bottom) / 2 - (rt.top + Math.min(rt.height, 18) / 2))), kant: getComputedStyle(b).borderTopStyle }; });
ok('IMS-mærkat: boks ud for teksten', m.tekst === 'IMS' && m.kant === 'solid' && m.bred > 15 && m.midt <= 3, JSON.stringify(m));
// Fanen tegnes forfra: linjerne kommer igen fra hukommelsen, uden nye opslag
info = [];
await p.evaluate(() => [...document.querySelectorAll('#flyin [role=tab]')][0].click()); await w(200);
await p.evaluate(() => [...document.querySelectorAll('#flyin [role=tab]')].find((t) => t.textContent === 'Materialer').click()); await w(800);
l = await linjer();
ok('Fanen igen: linjerne er der, ingen nye opslag', ved('5402289998').tekst === 'IMS VO krimi/spænd Jeo - Ka' && info.length === 0, 'opslag ' + info.length);
// Slået fra
await p.evaluate(() => window.chrome.storage.sync.set({ ims: false })); await w(400);
ok('Slået fra: linjerne forsvinder', (await linjer()).every((x) => x.tekst === null));
await p.evaluate(() => window.chrome.storage.sync.set({ ims: true })); await w(400);
ok('Slået til igen: tilbage', (await linjer()).filter((x) => x.tekst).length === 2);
// Lang liste: kun synlige rækker slås op, resten når der rulles
await p.goto('https://cicero.systematic.com/katalog-status'); await w(300);
info = [];
await aabn('111111111'); await w(2500);
const foer = info.length;
await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await w(2500);
const ialt = info.length;
ok('Lang liste: kun synlige rækker slås op', foer > 5 && foer < 40, foer + ' af 40');
ok('Rul ned: resten slås op', ialt > foer && ialt <= 40, ialt + ' af 40');
// Andre tabeller med Placering (katalogets egen materialeliste uden kendte id'er): intet
await p.goto('https://cicero.systematic.com/catalogue/materials'); await w(800);
ok('Andre sider: ingen linjer', (await p.evaluate(() => document.querySelectorAll('[data-nh-ims]').length)) === 0);
console.log(fejl ? fejl + ' FEJL' : 'ALT OK');
await b.close();
process.exit(fejl ? 1 : 0);
