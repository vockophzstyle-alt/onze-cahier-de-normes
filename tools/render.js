// Rendus de la papeterie (avec les polices du site) et des écrans de l'application à incruster dans les photos.
// Usage : servir le dossier sur http://localhost:8000 puis « node tools/render.js ».
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const tmp = path.join(root, 'tools/tmp');
fs.mkdirSync(tmp, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const fontLink = '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Outfit:wght@500;600&display=swap" rel="stylesheet">';
  const jobs = [
    ['onze-carte-recto.svg', 'carte-recto.png', 252, 144, 4],
    ['onze-carte-verso.svg', 'carte-verso.png', 252, 144, 4],
    ['onze-entete-lettre.svg', 'entete.png', 612, 792, 2],
    ['onze-enveloppe.svg', 'enveloppe.png', 684, 297, 2],
    ['onze-affiche-balise.svg', 'affiche-balise.png', 792, 1224, 1],
    ['onze-affiche-nuit.svg', 'affiche-nuit.png', 792, 1224, 1],
    ['onze-affiche-une-teinte.svg', 'affiche-une-teinte.png', 792, 1224, 1],
    ['onze-vignette-pare-brise.svg', 'vignette.png', 216, 216, 4],
  ];
  for (const [src, out, w, h, s] of jobs) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s });
    const svg = fs.readFileSync(path.join(root, 'assets/papeterie', src), 'utf8').replace(/<\?xml[^>]*>/, '');
    await p.setContent(`<html><head>${fontLink}<style>html,body{margin:0;background:transparent}svg{display:block;width:${w}px;height:${h}px}</style></head><body>${svg}</body></html>`);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(tmp, out), omitBackground: true });
    await p.close();
  }
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 3 });
  await p.goto('http://localhost:8000/');
  await p.evaluate(() => document.fonts.ready);
  const screens = await p.$$('.phones .screen');
  for (let i = 0; i < screens.length; i++) {
    await screens[i].scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
    await screens[i].screenshot({ path: path.join(tmp, `screen${i}.png`) });
  }
  await b.close();
})();
