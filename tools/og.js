// Génère assets/og-onze.png (1200×630) : logo sur fond Nuit, trame en bas
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
 await p.goto('http://localhost:8000/'); await p.evaluate(() => document.fonts.ready);
 await p.evaluate(() => { const sprite = document.querySelector('svg[style*="display:none"], svg.sprite, body > svg'); const s = sprite.outerHTML;
   document.body.innerHTML = s + `<div id="og" class="tm-nuitb" style="position:fixed;inset:0;z-index:99999;background:#101426;display:flex;flex-direction:column">
   <div style="flex:1;display:flex;align-items:center;padding-left:96px"><svg viewBox="0 0 703.35 171" style="width:600px;height:146px;--w:#FFFFFF"><use href="#lh"/></svg></div>
   <div style="height:190px"><svg style="width:100%;height:100%;display:block"><use href="#bande"/></svg></div></div>`; window.scrollTo(0,0); });
 await p.waitForTimeout(300); await p.screenshot({ path: 'assets/og-onze.png' }); await b.close(); })();
