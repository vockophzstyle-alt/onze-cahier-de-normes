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
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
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
        showToast(label + " copié : " + b.dataset.copy, sw ? getComputedStyle(sw).backgroundColor : "#F2501E");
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
    var x0 = Math.round(wrapLeft + pad * 0.32), x1 = x0 + Math.round(Math.max(10, pad * 0.22));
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
    thread.setAttribute("width", x1 + 20);
    thread.style.width = (x1 + 20) + "px";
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
      c.setAttribute("cx", s[0]); c.setAttribute("cy", s[1]); c.setAttribute("r", 6);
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
  var M = null;
  if (track) {
    var svg = track.querySelector(".mapanim__svg");
    M = {
      svg: svg,
      map: svg.querySelector(".ma-map"),
      glow: svg.querySelector(".ma-glow"),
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
    [M.route, M.glow, M.l1, M.l2].forEach(function (p) { p.style.strokeDasharray = "1 1"; p.style.strokeDashoffset = 1; });
    // échantillons : tracé réel (coordonnées de la carte) et axe simplifié (coordonnées du symbole)
    var N = 180;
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
    M.center = sample(svg.querySelector(".ma-center").getAttribute("d"));
    // position de chaque arrêt le long du tracé (0 à 1)
    M.stopAt = M.stops.map(function (g) {
      var c = g.querySelector("circle"), cx = +c.getAttribute("cx"), cy = +c.getAttribute("cy"), best = 0, bd = 1e9;
      M.real.forEach(function (pt, i) { var dd = (pt[0] - cx) * (pt[0] - cx) + (pt[1] - cy) * (pt[1] - cy); if (dd < bd) { bd = dd; best = i; } });
      return best / N;
    });
  }
  function layoutMap() {
    if (!M) return;
    var W = M.svg.clientWidth, H = M.svg.clientHeight;
    var wide = W / H >= 1.05;
    var vb = wide ? [-90, 40, 1213, 640] : [60, 60, 720, 640];
    M.svg.setAttribute("viewBox", vb.join(" "));
    M.svg.setAttribute("preserveAspectRatio", wide ? "xMidYMid slice" : "xMidYMid meet");
    var k = wide ? Math.max(W / vb[2], H / vb[3]) : Math.min(W / vb[2], H / vb[3]);
    var visW = W / k, visH = H / k;
    var x0 = vb[0] + (vb[2] - visW) / 2, y0 = vb[1] + (vb[3] - visH) / 2;
    var ui = (wide ? 40 : W < 640 ? 150 : 170) / k;
    var cx = x0 + visW / 2, cy = y0 + (visH - ui) / 2 + 10 / k;
    var s = Math.min(visW * (wide ? 0.34 : 0.5), (visH - ui) * 0.6) / 173;
    var s2 = Math.min(visW * (wide ? 0.6 : 0.84) / 703.35, (visH - ui) * 0.36 / 171);
    M.T1 = { s: s, x: cx - 86.5 * s, y: cy - 85.5 * s };
    M.T2 = { s: s2, x: cx - 351.7 * s2, y: cy - 85.5 * s2 };
    M.k = k;
    var fs = Math.max(15, 13 / k);
    M.stops.forEach(function (g) {
      var t = g.querySelector("text"); t.style.fontSize = fs + "px"; t.style.strokeWidth = (fs / 3) + "px";
      var c = g.querySelector("circle"); c.setAttribute("r", Math.max(9, 6 / k));
    });
    M.route.setAttribute("stroke-width", Math.max(6, 4 / k));
    M.glow.setAttribute("stroke-width", Math.max(18, 14 / k));
    M.centerMapped = M.center.map(function (pt) { return [M.T1.x + pt[0] * s, M.T1.y + pt[1] * s]; });
  }
  function setMap(p) {
    if (!M || !M.T1) return;
    // 1. la route 11 s'illumine sur la carte
    var draw = seg(p, 0.05, 0.24);
    M.route.style.strokeDashoffset = 1 - draw;
    M.glow.style.strokeDashoffset = 1 - draw;
    // 2. la carte s'efface : il reste le tracé réel et ses arrêts
    var fade = seg(p, 0.25, 0.34);
    M.map.style.opacity = 1 - fade;
    M.glow.style.opacity = 0.35 * (1 - fade);
    var morphStart = 0.42, mt = seg(p, morphStart, 0.56);
    var stopsOut = seg(p, morphStart - 0.02, morphStart + 0.05);
    M.stops.forEach(function (g, i) {
      var on = clamp((draw - M.stopAt[i]) / 0.06 + (draw >= 1 ? 1 : 0), 0, 1);
      g.style.opacity = on * (1 - stopsOut);
    });
    // 3. le tracé se simplifie : une droite, un seul virage
    if (p >= morphStart) {
      M.route.style.opacity = 0;
      var d = "", w = lerp(Math.max(6, 4 / M.k), 12 * M.T1.s, mt);
      for (var i = 0; i < M.real.length; i++) {
        var a = M.real[i], b = M.centerMapped[i];
        d += (i ? "L" : "M") + lerp(a[0], b[0], mt).toFixed(1) + " " + lerp(a[1], b[1], mt).toFixed(1);
      }
      M.morph.setAttribute("d", d);
      M.morph.setAttribute("stroke-width", w);
      M.morph.style.opacity = 1 - seg(p, 0.66, 0.74);
    } else {
      M.route.style.opacity = 1;
      M.morph.setAttribute("d", "");
    }
    // 4. il se double en deux voies : le symbole
    var d1 = seg(p, 0.6, 0.73), d2 = seg(p, 0.64, 0.77);
    M.l1.style.strokeDashoffset = 1 - d1; M.l1.style.visibility = d1 > 0.001 ? "visible" : "hidden";
    M.l2.style.strokeDashoffset = 1 - d2; M.l2.style.visibility = d2 > 0.001 ? "visible" : "hidden";
    // 5. le mot-symbole glisse à sa place
    var q = seg(p, 0.82, 0.93);
    var T = { s: lerp(M.T1.s, M.T2.s, q), x: lerp(M.T1.x, M.T2.x, q), y: lerp(M.T1.y, M.T2.y, q) };
    M.logo.setAttribute("transform", "translate(" + T.x.toFixed(2) + " " + T.y.toFixed(2) + ") scale(" + T.s.toFixed(4) + ")");
    M.word.style.opacity = seg(p, 0.85, 0.95);
    M.word.setAttribute("transform", "translate(" + ((1 - q) * 90).toFixed(1) + " 0)");
    // légende et progression
    var step = p < 0.25 ? 0 : p < 0.42 ? 1 : p < 0.6 ? 2 : p < 0.8 ? 3 : 4;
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

  /* ---------- Boucle ---------- */
  var ticking = false;
  function frame() {
    ticking = false;
    updateStops();
    updateThread();
    if (M) setMap(reduce ? 1 : mapProgress());
    updatePar();
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  function relayout() { buildThread(); layoutMap(); frame(); }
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
