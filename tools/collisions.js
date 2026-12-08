// Collisions texte / forme. Usage : node tools/collisions.js [url]
// 1) Texte HTML contre svg, img, trame, logo du même bloc : marge 24 px (16 px sous 600 px).
// 2) Texte SVG contre les tracés du même dessin (points échantillonnés) : marge 6 px.
// 3) Noms de villes de la carte contre la route orange, à p ≈ 0,39 : marge 4 px.
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:8000/';
const EXCL = '.scene, .sheet, .specimen, .bar, .toast, .sr, .dl__ic, .phone, .mapanim, .thread, .hero__trame, [aria-hidden="true"] text';
async function run(p, w) {
  return p.evaluate(({ EXCL, w }) => {
    const M = w < 600 ? 16 : 24, hits = [];
    const vis = r => r.width > 0 && r.height > 0;
    const near = (a, b, m) => a.left - m < b.right && a.right + m > b.left && a.top - m < b.bottom && a.bottom + m > b.top;
    const label = el => (el.getAttribute('class') || el.tagName).split(' ')[0];
    const blockOf = el => el.closest('figure, .block > .wrap > *, .opener, .hero, header, footer') || document.body;
    // 1) HTML
    const shapes = [...document.querySelectorAll('svg, img, .opener__trame, .trame, .stage-logo')]
      .filter(s => !s.parentElement.closest('svg') && !s.closest(EXCL)).map(s => ({ s, r: (s.parentElement.closest('.zoom, .bleed__ph, .back, .ph') || s).getBoundingClientRect() }))
      .filter(o => vis(o.r) && (o.r.width >= 48 || o.r.height >= 48));
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = tw.nextNode());) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement; if (el.closest('svg') || el.closest(EXCL)) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) {
        if (!vis(r)) continue;
        for (const { s, r: sr } of shapes) {
          if (s.contains(el)) { if (s.tagName !== 'svg' || near(r, sr, 0)) hits.push(`texte sur forme : «${n.textContent.trim().slice(0, 30)}» dans ${label(s)}`); continue; }
          if (blockOf(s) !== blockOf(el) && !(s.closest('figure') && s.closest('figure') === el.closest('figure'))) continue;
          if (near(r, sr, M) ) {
            const gap = Math.max(sr.left - r.right, r.left - sr.right, sr.top - r.bottom, r.top - sr.bottom);
            hits.push(`${Math.round(gap)} px : «${n.textContent.trim().slice(0, 30)}» (${label(el)}) ↔ ${label(s)}`);
          }
        }
      }
    }
    // 2) SVG internes (schémas)
    document.querySelectorAll('svg').forEach(svg => {
      if (svg.closest(EXCL) || svg.closest('[hidden]')) return;
      const texts = [...svg.querySelectorAll('text')].filter(t => vis(t.getBoundingClientRect())); if (!texts.length) return;
      const pts = [];
      svg.querySelectorAll('path, line, polyline, circle, rect:not(.marge)').forEach(g => {
        if (g.closest('defs, symbol, mask, clipPath')) return;
        const cs = getComputedStyle(g); if (cs.display === 'none' || +cs.opacity === 0) return;
        if (g.tagName === 'rect' && cs.stroke === 'none') return; // aplat de fond (zone), pas une forme
        const m = g.getScreenCTM(); if (!m || !g.getTotalLength) return;
        const L = g.getTotalLength(); const k = Math.max(8, Math.min(400, L / 2));
        for (let i = 0; i <= k; i++) { const q = g.getPointAtLength(L * i / k); pts.push({ x: m.a * q.x + m.c * q.y + m.e, y: m.b * q.x + m.d * q.y + m.f, g }); }
      });
      texts.forEach(t => { const r = t.getBoundingClientRect();
        // une forme fermée qui contient tout le texte l’encadre : c’est son cadre, pas une collision (2 px exigés)
        const inside = g => { if (!/^(rect|circle)$/.test(g.tagName)) return false; const b = g.getBoundingClientRect(); return b.left <= r.left - 2 && b.right >= r.right + 2 && b.top <= r.top - 2 && b.bottom >= r.bottom + 2; };
        const boxes = pts.filter(q => inside(q.g)).map(q => q.g.getBoundingClientRect());
        const onFrame = q => boxes.some(b => (Math.abs(q.x - b.left) < 1.5 || Math.abs(q.x - b.right) < 1.5 || Math.abs(q.y - b.top) < 1.5 || Math.abs(q.y - b.bottom) < 1.5));
        const bad = pts.find(q => !inside(q.g) && !onFrame(q) && q.x > r.left - 6 && q.x < r.right + 6 && q.y > r.top - 6 && q.y < r.bottom + 6);
        if (bad) hits.push(`svg : «${t.textContent.trim().slice(0, 30)}» ↔ ${bad.g.tagName}.${bad.g.getAttribute("class") || ""} [${Math.round(bad.x - r.left)},${Math.round(bad.y - r.top)} / ${Math.round(r.width)}×${Math.round(r.height)}] ${(bad.g.getAttribute("d") || bad.g.getAttribute("x") || "").slice(0, 30)}`); });
    });
    return [...new Set(hits)];
  }, { EXCL, w });
}
async function mapCheck(p, h) {
  const t = await p.evaluate(() => { const el = document.getElementById('mapanim'); return { top: el.offsetTop, h: el.offsetHeight }; });
  await p.evaluate(y => window.scrollTo(0, y), Math.round(t.top + .39 * (t.h - h))); await p.waitForTimeout(600);
  return p.evaluate(() => { const route = document.querySelector('.ma-route'), m = route.getScreenCTM(), L = route.getTotalLength(), out = [];
    const sw = parseFloat(getComputedStyle(route).strokeWidth) * Math.hypot(m.a, m.b) / 2;
    const pts = []; for (let i = 0; i <= 600; i++) { const q = route.getPointAtLength(L * i / 600); pts.push({ x: m.a * q.x + m.c * q.y + m.e, y: m.b * q.x + m.d * q.y + m.f }); }
    document.querySelectorAll('.mapanim__svg text').forEach(t => { const r = t.getBoundingClientRect(); if (!r.width) return; const g = 4 + sw;
      if (pts.some(q => q.x > r.left - g && q.x < r.right + g && q.y > r.top - g && q.y < r.bottom + g)) out.push('carte : «' + t.textContent + '» touche la route'); });
    return out; });
}
module.exports = { run, mapCheck };
if (require.main === module) (async () => {
  const b = await chromium.launch(); let total = 0;
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto(url, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
    await p.addStyleTag({ content: '.rv{opacity:1!important;transform:none!important;transition:none!important}' });
    await p.waitForTimeout(300);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    const all = new Set();
    for (let y = 0; y < H; y += h) { await p.evaluate(y => window.scrollTo(0, y), y); await p.waitForTimeout(80); (await run(p, w)).forEach(x => all.add(x)); }
    (await mapCheck(p, h)).forEach(x => all.add(x));
    console.log(`${w} : ${all.size} collision(s)`); all.forEach(x => console.log('  ' + x)); total += all.size; await p.close();
  }
  await b.close(); process.exitCode = total ? 1 : 0;
})();
