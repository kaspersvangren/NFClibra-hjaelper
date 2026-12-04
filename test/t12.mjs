// Køresedler: ejer og materialenummer skrives på køresedlen, før Cicero sender den til Cicero Print
import puppeteer from 'puppeteer'; import chromium from '@sparticuz/chromium'; import fs from 'fs';
const U = new URL('../udvidelse/', import.meta.url).pathname;
const side = fs.readFileSync(U + 'cicero-side.js', 'utf8');
const src = ['qrcodegen.js', 'felles.js', 'koreseddel.js'].map((f) => fs.readFileSync(U + f, 'utf8')).join('\n;\n').replace("mode: 'closed'", "mode: 'open'");
const stub = `window.__S={};window.__lyt=[];window.chrome={storage:{sync:{get:(d,cb)=>cb({...d,...window.__S}),set:(o)=>{const ch={};for(const k in o){ch[k]={newValue:o[k]};window.__S[k]=o[k];}window.__lyt.forEach(f=>f(ch,'sync'));}},onChanged:{addListener:(f)=>window.__lyt.push(f)}}};`;
// Ciceros rigtige køreseddel (fra optagelsen), forkortet
const SEDDEL = '<html><head><style>.footer{font-size:18px}</style></head>\r\n<body>\r\n<span class="header">\r\n <span class="routeplan-title">\r\n Køreseddel\r\n </span>\r\n <br>\r\n <span class="route-information">\r\n Rute: 16\r\n </span>\r\n</span>\r\n<span class="receiving-agency">\r\nBallerup Bibliotekerne\r\n</span>\r\n<br>\r\n<span class="footer">\r\n04-12-2026\r\n</span>\r\n\r\n</body>\r\n\r\n</html>';
const ILL = {
  24166905: { illId: 24166905, materialNumber: '5402839483', orderedFromBranch: 'Hovedbiblioteket', orderedFromBranchId: 'DK-715700', materialVersionedId: { id: 289134800, version: 30 }, illLoanerName: 'Test Testesen', returnToAgencyId: 'DK-717500' },
  2: { illId: 2, materialNumber: '1111111111', orderedFromBranch: 'Det Kgl. Bibliotek', orderedFromBranchId: 'DK-820010', materialVersionedId: { id: 2002 } },
  3: { illId: 3, materialNumber: '2222222222', orderedFromBranch: 'Gammel filial', orderedFromBranchId: 'DK-723700', materialVersionedId: { id: 3003 } },
};
let tilPrint = [];
const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), headless: 'shell', args: chromium.args });
const p = await b.newPage();
await p.evaluateOnNewDocument(side);
await p.evaluateOnNewDocument(stub + `document.addEventListener('DOMContentLoaded', () => { ${src}\n });`);
await p.setRequestInterception(true);
p.on('request', (r) => {
  const u = new URL(r.url());
  const ill = u.pathname.match(/\/ill\/(\d+)$/);
  if (ill) return r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(ILL[ill[1]] || {}) });
  if (/\/ill\/print\/routePlan\/\d+$/.test(u.pathname)) return r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify([SEDDEL]) });
  if (u.hostname === '127.0.0.1') { if (r.method() !== 'POST') return r.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' } }); tilPrint.push(JSON.parse(r.postData())); return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"status":"OK"}' }); }
  r.respond({ status: 200, contentType: 'text/html', body: '<html><body>Cicero</body></html>' });
});
p.on('pageerror', (e) => console.log('SIDEFEJL', e.message));
let fejl = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FEJL ') + n + (i ? '  — ' + i : '')); if (!c) fejl++; };
const w = (ms) => new Promise((r) => setTimeout(r, ms));
// Som Cicero: hent fjernlånet, hent køresedlen (Angular læser xhr.response med responseType "text"), send til Cicero Print
const print = (illId, mid, type = 'text') => p.evaluate(async (illId, mid, type) => {
  const hent = (url, rt) => new Promise((ok) => { const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = rt; x.setRequestHeader('Authorization', 'Bearer x.e30.y'); x.addEventListener('load', () => ok(x)); x.send(); });
  if (illId) await hent('/FBS/rest/cloud/DK-715900/ill/' + illId, 'text');
  const x = await hent('/FBS/rest/cloud/DK-715900/ill/print/routePlan/' + mid + '?loginBranch=DK-715900', type);
  const liste = type === 'json' ? x.response : JSON.parse('response' in x ? x.response : x.responseText);
  await new Promise((ok) => { const y = new XMLHttpRequest(); y.open('POST', 'http://127.0.0.1:3456/print'); y.onloadend = ok; y.send(JSON.stringify({ type: 'STANDARD', content: liste[0], options: { orientation: 'PORTRAIT' } })); });
  return liste[0];
}, illId, mid, type);
await p.goto('https://cicero.systematic.com/reservations/ill-search'); await w(500);

let s = await print(24166905, 289134800);
const txt = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
ok('Ejer (kommune ud fra nummeret) og materialenr. på sedlen', /Ejer: Gentofte \(DK-715700\) Materialenr\.: 5402839483/.test(txt(s)), txt(s));
ok('Fast i nederste højre hjørne; resten af sedlen uændret', /class="nh-ejer" style="position:fixed;right:12mm;bottom:12mm/.test(s) && s.replace(/<div class="nh-ejer"[\s\S]*?<\/div>/, '') === SEDDEL);
ok('Det er den ændrede seddel, der sendes til Cicero Print', tilPrint.length === 1 && /Ejer: Gentofte \(DK-715700\)/.test(txt(tilPrint[0].content)), txt(tilPrint[0] ? tilPrint[0].content : ''));
ok('Intet om låneren på sedlen', !s.includes('Testesen'));
ok('Ikke modtageren (videresendelse) men ejeren', !/Ejer:[^<]*Rødovre/.test(txt(s)));
s = await print(null, 289134800, 'json');
ok('Også når Cicero læser svaret som JSON', /Ejer: Gentofte/.test(txt(s)) && (s.match(/nh-ejer/g) || []).length === 1);
s = await print(2, 2002);
ok('Ikke et folkebibliotek: navnet fra fjernlånet', /Ejer: Det Kgl\. Bibliotek \(DK-820010\) Materialenr\.: 1111111111/.test(txt(s)), txt(s));
s = await print(3, 3003);
ok('Gammelt kommunenummer: navnet fra fjernlånet', /Ejer: Gammel filial \(DK-723700\)/.test(txt(s)), txt(s));
s = await print(null, 999999);
ok('Ukendt fjernlån: sedlen er uændret', s === SEDDEL);
await p.evaluate(() => window.chrome.storage.sync.set({ koreseddel: false })); await w(200);
s = await print(24166905, 289134800);
ok('Slået fra: sedlen er uændret', s === SEDDEL);
console.log(fejl ? fejl + ' FEJL' : 'ALT OK');
await b.close(); process.exit(fejl ? 1 : 0);
