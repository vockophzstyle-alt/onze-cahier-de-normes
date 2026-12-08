// Vérification : erreurs console, débordement horizontal, images manquantes, captures de haut en bas,
// animation carte → logo à 0, 25, 50, 75 et 100 %. Usage : node tools/qa.js [url] [dossier]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:8000/';
const out = process.argv[3] || 'tools/tmp/qa';
require('fs').mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[1440, 900], [1024, 768], [768, 1024], [390, 844]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const errs = [];
    p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('requestfailed', r => errs.push('requestfailed: ' + r.url()));
    await p.goto(url, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    let i = 0;
    const shots = w === 1440 || w === 390;
    for (let y = 0; y < H; y += Math.round(h * 0.9)) {
      await p.evaluate(y => window.scrollTo(0, y), y);
      await p.waitForTimeout(450);
      if (shots) await p.screenshot({ path: `${out}/${w}-${String(i).padStart(3, '0')}.jpg`, quality: 60 });
      i++;
    }
    const info = await p.evaluate(() => {
      const de = document.documentElement;
      const over = [];
      document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > de.clientWidth + 1 || r.left < -1) && !el.closest('.thread, .opener__trame, .hero__trame, svg, .par, .mapanim__svg')) over.push(el.className + ' ' + Math.round(r.left) + '→' + Math.round(r.right));
      });
      const broken = [...document.images].filter(im => im.complete && im.naturalWidth === 0).map(im => im.src);
      const fonts = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight);
      return { scrollW: de.scrollWidth, clientW: de.clientWidth, over: over.slice(0, 15), broken, fonts: [...new Set(fonts)] };
    });
    console.log(w, JSON.stringify(info), errs.slice(0, 10));
    if (shots) {
      // animation carte → logo
      const t = await p.evaluate(() => { const el = document.getElementById('mapanim'); return { top: el.offsetTop, h: el.offsetHeight }; });
      for (const f of [0, .25, .5, .75, 1]) {
        await p.evaluate(y => window.scrollTo(0, y), Math.round(t.top + f * (t.h - h)));
        await p.waitForTimeout(500);
        await p.screenshot({ path: `${out}/${w}-anim-${f * 100}.jpg`, quality: 70 });
      }
    }
    await p.close();
  }
  await b.close();
})();
