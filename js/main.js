/* Onze · Cahier de normes : animations au défilement (JS natif, sans dépendance) */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var NS = "http://www.w3.org/2000/svg";
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var seg = function (p, a, b) { return ease(clamp((p - a) / (b - a), 0, 1)); };

  /* ---------- Apparitions ---------- */
  var revealEls = document.querySelectorAll(".rv, [data-prop]");
  if (reduce || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    // dès que 10 % du bloc est visible (ou une bonne tranche d'un très grand bloc)
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && (e.intersectionRatio >= 0.1 || e.intersectionRect.height >= window.innerHeight * 0.2)) {
          e.target.classList.add("is-in"); io.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: [0, 0.02, 0.05, 0.1, 0.2] });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Copier un code couleur ---------- */
  var toast = document.querySelector(".toast"), toastT;
  function showToast(txt, color) {
    toast.innerHTML = "";
    var i = document.createElement("i");
    i.style.background = color;
    toast.appendChild(i);
    toast.appendChild(document.createTextNode(txt));
    toast.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(function () { toast.classList.remove("is-on"); }, 1800);
  }
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (res) {
      var ta = document.createElement("textarea");
      ta.value = t; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); } catch (e) { /* rien */ }
      document.body.removeChild(ta); res();
    });
  }
  document.querySelectorAll(".copy").forEach(function (b) {
    var label = b.querySelector("span").textContent;
    b.setAttribute("aria-label", "Copier le code " + label + " " + b.dataset.copy);
    b.addEventListener("click", function () {
      var sw = b.closest(".sw");
      copyText(b.dataset.copy).then(function () {
        b.classList.add("is-done");
        setTimeout(function () { b.classList.remove("is-done"); }, 1400);
        showToast(label + " copié\u00A0: " + b.dataset.copy, sw ? getComputedStyle(sw).backgroundColor : "#F2501E");
      }).catch(function () {});
    });
  });

  /* ---------- Barre d'arrêts ---------- */
  var chapters = Array.prototype.slice.call(document.querySelectorAll("main > section[data-ch]"));
  var dots = Array.prototype.slice.call(document.querySelectorAll(".stops a"));
  var fill = document.querySelector(".stops__fill");
  var stopsBox = document.querySelector(".stops");
  function updateStops() {
    var y = window.scrollY + window.innerHeight * 0.35;
    var idx = -1, frac = 0;
    for (var i = 0; i < chapters.length; i++) {
      var top = chapters[i].offsetTop, h = chapters[i].offsetHeight;
      if (y >= top) { idx = i; frac = clamp((y - top) / h, 0, 1); }
    }
    dots.forEach(function (d, k) {
      d.classList.toggle("is-past", k < idx);
      d.classList.toggle("is-on", k === idx);
      if (k === idx) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current");
    });
    if (dots.length > 1) {
      var first = dots[0].offsetLeft + dots[0].offsetWidth / 2;
      var last = dots[dots.length - 1].offsetLeft + dots[dots.length - 1].offsetWidth / 2;
      var pos = idx < 0 ? 0 : (idx + (idx < dots.length - 1 ? frac : 0)) / (dots.length - 1);
      fill.style.left = first + "px";
      fill.style.width = Math.max(0, (last - first) * clamp(pos, 0, 1)) + "px";
    }
  }

  /* ---------- Fil conducteur : la route orange qui traverse la page ---------- */
  var thread = document.querySelector(".thread");
  var tGhost = thread.querySelector(".ghost"), tFill = thread.querySelector(".fill"), tStops = thread.querySelector(".thread__stops");
  var tLen = 0, tTable = [], tCircles = [];
  function buildThread() {
    thread.style.height = "0px";
    thread.setAttribute("height", 0);
    var docH = document.documentElement.scrollHeight;
    var cs = getComputedStyle(document.documentElement);
    var pad = parseFloat(getComputedStyle(document.querySelector(".wrap")).paddingLeft) || 44;
    var vw = window.innerWidth;
    var wrapLeft = Math.max(0, (vw - document.querySelector(".wrap").offsetWidth) / 2);
    var mob = vw <= 600;
    var x0 = Math.round(wrapLeft + pad * (mob ? 0.22 : 0.32)), x1 = x0 + (mob ? 8 : Math.round(Math.max(10, pad * 0.22)));
    var cr = mob ? 5 : 6;
    var r = (x1 - x0) / 2;
    var openers = document.querySelectorAll("[data-stop]");
    var start = document.querySelector(".hero").offsetHeight * 0.55;
    var d = "M" + x0 + "," + start, x = x0;
    var stopsY = [];
    openers.forEach(function (o) {
      var top = o.getBoundingClientRect().top + window.scrollY;
      var nx = x === x0 ? x1 : x0, dir = nx > x ? 1 : -1;
      d += "V" + (top - 2 * r) +
        "A" + r + "," + r + " 0 0 " + (dir > 0 ? 0 : 1) + " " + (x + dir * r) + "," + (top - r) +
        "A" + r + "," + r + " 0 0 " + (dir > 0 ? 1 : 0) + " " + nx + "," + top;
      x = nx;
      stopsY.push([nx, top + o.offsetHeight * 0.5]);
    });
    d += "V" + (docH - 40);
    thread.setAttribute("height", docH);
    thread.style.height = docH + "px";
    thread.setAttribute("width", x1 + cr + 2);
    thread.style.width = (x1 + cr + 2) + "px";
    tGhost.setAttribute("d", d);
    tFill.setAttribute("d", d);
    tLen = tFill.getTotalLength();
    tFill.style.strokeDasharray = tLen + " " + tLen;
    tTable = [];
    for (var i = 0; i <= 400; i++) {
      var l = tLen * i / 400;
      tTable.push([l, tFill.getPointAtLength(l).y]);
    }
    tStops.innerHTML = "";
    tCircles = stopsY.map(function (s) {
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", s[0]); c.setAttribute("cy", s[1]); c.setAttribute("r", cr);
      tStops.appendChild(c);
      return { el: c, y: s[1] };
    });
    void cs;
  }
  function lenAtY(y) {
    if (!tTable.length) return 0;
    if (y <= tTable[0][1]) return 0;
    for (var i = 1; i < tTable.length; i++) {
      if (tTable[i][1] >= y) {
        var a = tTable[i - 1], b = tTable[i];
        var t = b[1] === a[1] ? 1 : (y - a[1]) / (b[1] - a[1]);
        return lerp(a[0], b[0], t);
      }
    }
    return tLen;
  }
  function updateThread() {
    var y = reduce ? 1e9 : window.scrollY + window.innerHeight * 0.62;
    tFill.style.strokeDashoffset = tLen - lenAtY(y);
    tCircles.forEach(function (c) { c.el.classList.toggle("is-on", c.y <= y); });
  }

  /* ---------- 02 · La carte devient le logo ---------- */
  var track = document.getElementById("mapanim");
  var M = null, VBW = 1504, VBH = 806;
  if (track) {
    var svg = track.querySelector(".mapanim__svg");
    M = {
      svg: svg,
      map: svg.querySelector(".ma-map"),
      route: svg.querySelector(".ma-route"),
      morph: svg.querySelector(".ma-morph"),
      stops: Array.prototype.slice.call(svg.querySelectorAll(".mapanim__stop")),
      logo: svg.querySelector(".ma-logo"),
      l1: svg.querySelector(".ma-l1"),
      l2: svg.querySelector(".ma-l2"),
      word: svg.querySelector(".ma-word"),
      caps: Array.prototype.slice.call(track.querySelectorAll(".mapanim__cap p")),
      ticks: Array.prototype.slice.call(track.querySelectorAll(".mapanim__ticks span")),
      num: track.querySelector(".mapanim__n"),
      prog: track.querySelector(".mapanim__prog i"),
      step: -1
    };
    [M.route, M.l1, M.l2].forEach(function (p) { p.style.strokeDasharray = "1 1"; p.style.strokeDashoffset = 1; });
    // échantillons : tracé réel (North Bay vers Hearst) et axe du symbole (repris à l'envers pour suivre le même sens)
    var N = 200;
    function sample(d) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("stroke", "none");
      svg.appendChild(p);
      var L = p.getTotalLength(), pts = [];
      for (var i = 0; i <= N; i++) { var q = p.getPointAtLength(L * i / N); pts.push([q.x, q.y]); }
      svg.removeChild(p);
      return pts;
    }
    M.real = sample(M.route.getAttribute("d"));
    M.center = sample(svg.querySelector(".ma-center").getAttribute("d")).reverse();
    M.stopAt = M.stops.map(function (g) {
      var c = g.querySelector("circle"), cx = +c.getAttribute("cx"), cy = +c.getAttribute("cy"), best = 0, bd = 1e9;
      M.real.forEach(function (pt, i) { var dd = (pt[0] - cx) * (pt[0] - cx) + (pt[1] - cy) * (pt[1] - cy); if (dd < bd) { bd = dd; best = i; } });
      return best / N;
    });
  }
  function layoutMap() {
    if (!M) return;
    var W = M.svg.clientWidth, H = M.svg.clientHeight;
    if (!W || !H) return;
    var k = Math.min(W / VBW, H / VBH);            // carte entière (contain)
    var visW = W / k, visH = H / k;                 // zone visible en unités de la carte
    var cx = VBW / 2, cy = VBH / 2;
    var s = Math.min(visW * 0.42, visH * 0.5, 520) / 173;
    var s2 = Math.min(visW * 0.78 / 703.35, visH * 0.3 / 171, 1100 / 703.35);
    M.T1 = { s: s, x: cx - 86.5 * s, y: cy - 85.5 * s };
    M.T2 = { s: s2, x: cx - 351.7 * s2, y: cy - 85.5 * s2 };
    M.k = k;
    var px = W <= 600 ? 13 : 15, fs = px / k, r = Math.max(9, (W <= 600 ? 4 : 6) / k), gap = (W <= 600 ? 8 : 12) / k;
    M.stops.forEach(function (g) {
      var t = g.querySelector("text"), c = g.querySelector("circle");
      var cx = +c.getAttribute("cx"), cy = +c.getAttribute("cy"), side = (W <= 600 && g.dataset.sideM) || g.dataset.side;
      c.setAttribute("r", r);
      t.style.fontSize = fs + "px";
      t.style.strokeWidth = (3.5 / k) + "px";
      if (side === "right") { t.setAttribute("x", cx + r + gap); t.setAttribute("y", cy + fs * 0.36); t.setAttribute("text-anchor", "start"); }
      else if (side === "left") { t.setAttribute("x", cx - r - gap); t.setAttribute("y", cy + fs * 0.36); t.setAttribute("text-anchor", "end"); }
      else if (side === "above-left") { t.setAttribute("x", cx - r * 0.6); t.setAttribute("y", cy - r - gap); t.setAttribute("text-anchor", "end"); }
      else if (side === "above-right") { t.setAttribute("x", cx + r * 0.6); t.setAttribute("y", cy - r - gap); t.setAttribute("text-anchor", "start"); }
      else { t.setAttribute("x", cx - r * 0.5); t.setAttribute("y", cy + r + gap + fs * 0.74); t.setAttribute("text-anchor", "end"); }
    });
    M.rw = 8;
    M.route.style.strokeWidth = M.rw;
    M.centerMapped = M.center.map(function (pt) { return [M.T1.x + pt[0] * s, M.T1.y + pt[1] * s]; });
  }
  function mix(a, b, t) {
    return "rgb(" + a.map(function (v, i) { return Math.round(lerp(v, b[i], t)); }).join(",") + ")";
  }
  function setMap(p) {
    if (!M || !M.T1) return;
    // 2. la route 11 se dessine, de North Bay à Hearst ; les villes s'allument au passage
    var draw = seg(p, 0.12, 0.38);
    M.route.style.strokeDashoffset = 1 - draw;
    // 3. la carte s'efface, il reste le tracé et ses arrêts
    var fade = seg(p, 0.40, 0.52);
    M.map.style.opacity = 1 - fade;
    var morphStart = 0.56, mt = seg(p, morphStart, 0.70);
    var out = seg(p, 0.54, 0.6);
    M.stops.forEach(function (g, i) {
      var on = clamp((draw - M.stopAt[i]) / 0.05, 0, 1);
      if (draw >= 0.999) on = 1;
      g.style.opacity = on * (1 - out);
      // sur la carte : texte Nuit, contour Neige ; carte effacée : texte blanc, contour Nuit
      var t = g.querySelector("text");
      t.style.fill = mix([16, 20, 38], [255, 255, 255], fade);
      t.style.stroke = mix([244, 243, 238], [16, 20, 38], fade);
      t.style.opacity = fade; // sur la carte, les noms de Google suffisent
    });
    // 4. le tracé se simplifie : une droite, un seul virage arrondi
    if (p >= morphStart) {
      M.route.style.opacity = 0;
      var d = "";
      for (var i = 0; i < M.real.length; i++) {
        var a = M.real[i], b = M.centerMapped[i];
        d += (i ? "L" : "M") + lerp(a[0], b[0], mt).toFixed(1) + " " + lerp(a[1], b[1], mt).toFixed(1);
      }
      M.morph.setAttribute("d", d);
      M.morph.style.strokeWidth = lerp(M.rw, 20 * M.T1.s, mt);
      M.morph.style.opacity = 1 - seg(p, 0.78, 0.84);
    } else {
      M.route.style.opacity = 1;
      M.morph.setAttribute("d", "");
    }
    // 5. il se double en deux voies : le symbole
    var d1 = seg(p, 0.72, 0.82), d2 = seg(p, 0.75, 0.85);
    M.l1.style.strokeDashoffset = 1 - d1; M.l1.style.visibility = d1 > 0.001 ? "visible" : "hidden";
    M.l2.style.strokeDashoffset = 1 - d2; M.l2.style.visibility = d2 > 0.001 ? "visible" : "hidden";
    // 6. « onze » glisse à sa place
    var q = seg(p, 0.86, 0.97);
    var T = { s: lerp(M.T1.s, M.T2.s, q), x: lerp(M.T1.x, M.T2.x, q), y: lerp(M.T1.y, M.T2.y, q) };
    M.logo.setAttribute("transform", "translate(" + T.x.toFixed(2) + " " + T.y.toFixed(2) + ") scale(" + T.s.toFixed(4) + ")");
    M.word.style.opacity = seg(p, 0.88, 0.98);
    M.word.setAttribute("transform", "translate(" + ((1 - q) * 90).toFixed(1) + " 0)");
    // légende et progression
    var step = p < 0.12 ? 0 : p < 0.40 ? 1 : p < 0.54 ? 2 : p < 0.71 ? 3 : p < 0.86 ? 4 : 5;
    if (step !== M.step) {
      M.step = step;
      M.caps.forEach(function (c, i) { c.classList.toggle("is-on", i === step); });
      M.ticks.forEach(function (c, i) { c.classList.toggle("is-on", i <= step); });
      M.num.textContent = "0" + (step + 1);
    }
    M.prog.style.transform = "scaleX(" + p.toFixed(4) + ")";
  }
  function mapProgress() {
    var r = track.getBoundingClientRect();
    return clamp(-r.top / (r.height - window.innerHeight), 0, 1);
  }

  /* ---------- Parallaxe douce ---------- */
  var pars = Array.prototype.slice.call(document.querySelectorAll(".par > img"));
  function updatePar() {
    if (reduce) return;
    var vh = window.innerHeight;
    pars.forEach(function (img) {
      var r = img.parentNode.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      var k = (r.top + r.height / 2 - vh / 2) / vh;
      img.style.transform = "translateY(" + (clamp(k, -1, 1) * -28).toFixed(1) + "px) scale(1.1)";
    });
  }

  /* ---------- Zoom doux des mockups : 1,06 à 1 pendant l'entrée ---------- */
  var zooms = Array.prototype.slice.call(document.querySelectorAll(".zoom > img"));
  function updateZoom() {
    var vh = window.innerHeight;
    zooms.forEach(function (img) {
      if (reduce) { img.style.setProperty("--z", 1); return; }
      var r = img.parentNode.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      var t = clamp((vh - r.top) / (vh * 0.9), 0, 1);
      img.style.setProperty("--z", (1.06 - 0.06 * ease(t)).toFixed(4));
    });
  }

  /* ---------- Textes des schémas : jamais sous 12 px à l'écran ---------- */
  function minText() {
    document.querySelectorAll(".constr svg, .zone__fig svg").forEach(function (svg) {
      var m = svg.getScreenCTM(); if (!m) return;
      var sc = Math.sqrt(m.a * m.a + m.b * m.b); if (!sc) return;
      svg.querySelectorAll("text").forEach(function (t) {
        if (!t.dataset.fs) { t.style.fontSize = ""; t.dataset.fs = parseFloat(getComputedStyle(t).fontSize); }
        t.style.fontSize = Math.max(+t.dataset.fs, 12.2 / sc) + "px";
      });
    });
  }

  /* ---------- Boucle ---------- */
  var ticking = false;
  function frame() {
    ticking = false;
    updateStops();
    updateThread();
    if (M) setMap(reduce ? 1 : mapProgress());
    updatePar();
    updateZoom();
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  function setVw() { document.documentElement.style.setProperty("--vw", document.documentElement.clientWidth + "px"); }
  function relayout() { setVw(); minText(); buildThread(); layoutMap(); frame(); }
  setVw();
  window.addEventListener("scroll", onScroll, { passive: true });
  var rT;
  window.addEventListener("resize", function () { clearTimeout(rT); rT = setTimeout(relayout, 120); });
  if ("ResizeObserver" in window) {
    var lastH = 0;
    new ResizeObserver(function () {
      var h = document.documentElement.scrollHeight;
      if (Math.abs(h - lastH) > 2) { lastH = h; clearTimeout(rT); rT = setTimeout(relayout, 120); }
    }).observe(document.body);
  }
  relayout();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  window.addEventListener("load", relayout);
})();

/* Animation carte → logo, reprise exacte du portfolio (imedboulila.vercel.app) */
(function(){
  var t=document.querySelector(".onze-track"); if(!t) return;
  var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));} function lerp(a,b,x){return a+(b-a)*x;} function ease(x){return x*x*(3-2*x);}
  var o={panel:t.querySelector(".onze-anim"),map:t.querySelector(".onze-anim__map"),route:t.querySelector(".onze-anim__route"),path:t.querySelector(".onze-anim__route .neon"),
    s1:t.querySelector('[data-step="1"]'),s2:t.querySelector('[data-step="2"]'),s3:t.querySelector('[data-step="3"]'),logo:t.querySelector(".onze-anim__logo"),steps:t.querySelectorAll(".onze-steps li")};
  function band(p,a,b,c,d){if(p<=a||p>=d)return 0;if(p<b)return ease((p-a)/(b-a));if(p<=c)return 1;return 1-ease((p-c)/(d-c));}
  function set(p){
    var draw=ease(clamp((p-0.03)/0.22,0,1)); o.path.style.strokeDashoffset=1-draw;
    var fade=ease(clamp((p-0.28)/0.08,0,1)); o.map.style.opacity=1-fade; o.route.style.opacity=1-fade;
    var o1=band(p,0.34,0.40,0.48,0.54),o2=band(p,0.50,0.56,0.62,0.68),o3=band(p,0.64,0.70,0.76,0.82);
    var o4=ease(clamp((p-0.78)/0.08,0,1)),bg=ease(clamp((p-0.86)/0.08,0,1));
    [[o.s1,o1],[o.s2,o2],[o.s3,o3]].forEach(function(s){s[0].style.opacity=s[1];s[0].style.transform="translate(-50%, -50%) scale("+lerp(0.94,1,s[1])+")";});
    o.logo.style.opacity=o4; o.logo.style.transform="translate(-50%, -50%) scale("+lerp(0.92,1.12,o4*0.4+bg*0.6)+")";
    o.logo.style.filter=bg>0?"drop-shadow(0 0 "+(14*bg)+"px rgba(242,80,30,"+(0.9*bg)+")) drop-shadow(0 0 "+(36*bg)+"px rgba(242,80,30,"+(0.5*bg)+"))":"none";
    o.panel.style.backgroundColor="rgba(244,243,238,"+(1-bg)+")";
    o.panel.style.boxShadow=bg>0?"0 30px 80px rgba(0,0,0,"+(0.45*(1-bg))+")":"";
    var step=p<0.49?0:(p<0.63?1:2); o.steps.forEach(function(li,k){li.classList.toggle("is-on",k===step);});
  }
  function prog(){var r=t.getBoundingClientRect();return clamp(-r.top/(r.height-innerHeight),0,1);}
  if(reduce){set(1);return;}
  var tick=false; function up(){tick=false;set(prog());}
  addEventListener("scroll",function(){if(!tick){tick=true;requestAnimationFrame(up);}},{passive:true}); addEventListener("resize",up); up();
})();
