(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); };
  var norm = function (s) { return (s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase(); };
  function readJSON(id) { try { return JSON.parse($(id).textContent); } catch (e) { return null; } }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  /* theme: system by default, remembered per viewer */
  var tb = $("theme-btn"), root = document.documentElement;
  function isDark() { var t = root.dataset.theme; return t ? t === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches; }
  function label() { if (tb) tb.textContent = isDark() ? "House lights" : "Lights down"; }
  if (tb) { label(); tb.addEventListener("click", function () { var n = isDark() ? "light" : "dark"; root.dataset.theme = n; store("truck-theme", n); label(); }); }

  /* reading progress */
  var pr = $("progress");
  if (pr) window.addEventListener("scroll", function () {
    var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
    pr.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + "%";
  }, { passive: true });

  /* footnotes: hover or focus shows the source title */
  all("sup.fn a").forEach(function (a) {
    var li = $("src-" + a.dataset.n); if (li) a.title = li.textContent.trim();
  });

  /* chip groups + search filter helper */
  function filter(input, chipsSel, items, attrS, attrK) {
    var q = $(input), k = "", chips = all(chipsSel);
    function go() {
      var t = norm(q ? q.value.trim() : ""), n = 0;
      items.forEach(function (el) {
        var m = (!t || norm(el.dataset[attrS] || el.textContent).indexOf(t) > -1) && (!k || el.dataset[attrK] === k);
        el.classList.toggle("hide", !m); if (m) n++;
      });
      return n;
    }
    chips.forEach(function (b) { b.addEventListener("click", function () { k = b.dataset[attrK]; chips.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); after(go()); }); });
    var cnt = null, after = function (n) { if (cnt) cnt.textContent = n + " of " + items.length; };
    if (q) q.addEventListener("input", function () { after(go()); });
    return function (c) { cnt = c; after(go()); };
  }
  [["tu", "#tunes"], ["ma", "#makers"], ["ca", "#calls"], ["ru", "#rules"]].forEach(function (t) {
    var rows = all("#" + t[0] + "-list tr");
    if (rows.length) filter(t[0] + "-q", t[1] + " .chips button", rows, "s", "k")($(t[0] + "-cnt"));
  });
  var gl = all("#gl-list li");
  if (gl.length) filter("gl-q", "#glossary .chips button", gl, "s", "x")(null);
  var tl = all("#tl-list li");
  if (tl.length) filter(null, "#timeline .chips button", tl, "s", "era")(null);

  /* the street: a truck 150 meters of road, you at the curb in the middle. Level, pan and pitch follow the truck. */
  var tk = $("tk");
  if (tk) {
    var cv = $("tk-cv"), g = cv.getContext("2d"), W = 960, H = 600, pos = $("tk-pos"), txt = $("tk-txt"), go = $("tk-go"), rule = $("tk-rule"), tbs = [].slice.call(tk.querySelectorAll(".tk-t"));
    var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var SPEED = 11.2, SIDE = 8, C = 343, x = -22, v = 0, playing = false, driving = false, tune = 0, quiet = false, lastT = 0, lastMove = -1e9, raf = 0, drag = false, said = "", hush = false;
    /* [midi note, steps]; 0 is a rest. Three old tunes long out of copyright and one written for this page. */
    var TUNES = [
      {s: .17, n: [[79,1],[88,1],[86,1],[84,1],[81,2],[79,2],[81,1],[84,1],[86,1],[88,1],[91,2],[88,2],[86,1],[88,1],[86,1],[84,1],[81,2],[84,2],[86,2],[79,2],[84,4]]},
      {s: .155, n: [[74,1],[75,1],[76,1],[84,2],[76,1],[84,2],[76,1],[84,5],[0,1],[84,1],[86,1],[87,1],[88,1],[84,1],[86,1],[88,2],[83,1],[86,2],[84,5],[0,1]]},
      {s: .235, n: [[81,1],[84,2],[86,1],[88,1.5],[89,.5],[88,1],[86,2],[83,1],[79,1.5],[81,.5],[83,1],[84,2],[81,1],[81,1.5],[80,.5],[81,1],[83,2],[80,1],[76,2],[81,1],[84,2],[86,1],[88,1.5],[89,.5],[88,1],[86,2],[83,1],[79,1.5],[81,.5],[83,1],[84,1.5],[83,.5],[81,1],[80,1.5],[78,.5],[80,1],[81,3],[0,2]]},
      {s: .165, n: [[72,2],[72,1],[74,2],[74,1],[76,1],[79,1],[76,1],[72,2],[67,1],[72,2],[72,1],[74,2],[74,1],[76,3],[72,2],[67,1],[72,2],[72,1],[74,2],[74,1],[76,1],[79,1],[76,1],[72,3],[81,3],[74,2],[77,1],[76,3],[72,3]]}
    ];
    var ac = null, bus, pan, tone, bend, timer = 0, at = 0, idx = 0;
    function audio() {
      if (ac) { if (ac.state === "suspended") ac.resume(); return; }
      ac = new (window.AudioContext || window.webkitAudioContext)();
      var hp = ac.createBiquadFilter(), pk = ac.createBiquadFilter(), sh = ac.createWaveShaper(), k = new Float32Array(257), i, lim = ac.createDynamicsCompressor();
      for (i = 0; i < 257; i++) k[i] = Math.tanh((i - 128) / 128 * 2.2);
      sh.curve = k; hp.type = "highpass"; hp.frequency.value = 480; pk.type = "peaking"; pk.frequency.value = 1900; pk.gain.value = 8; pk.Q.value = 1.1;
      tone = ac.createBiquadFilter(); tone.type = "lowpass"; tone.frequency.value = 3000; bus = ac.createGain(); bus.gain.value = 0;
      pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); bend = ac.createConstantSource(); bend.offset.value = 0; bend.start();
      sh.connect(hp); hp.connect(pk); pk.connect(tone); tone.connect(bus); bus.connect(pan); pan.connect(lim); lim.connect(ac.destination); audio.in = sh;
    }
    function note(m, t) {
      var f = 440 * Math.pow(2, (m - 69) / 12);
      [[1, .3, .75], [2, .07, .4], [4.02, .1, .16], [9.1, .03, .05]].forEach(function (p) {
        var o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = f * p[0]; bend.connect(o.detune);
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(p[1], t + .003); e.gain.exponentialRampToValueAtTime(.0005, t + p[2]);
        o.connect(e); e.connect(audio.in); o.start(t); o.stop(t + p[2] + .02); o.addEventListener("ended", function () { try { bend.disconnect(o.detune); } catch (x) {} });
      });
    }
    function feed() { var T = TUNES[tune]; while (at < ac.currentTime + .18) { var n = T.n[idx]; if (n[0] && at > ac.currentTime - .02) note(n[0], at); at += n[1] * T.s; idx = (idx + 1) % T.n.length; } }
    function start() { try { audio(); } catch (e) { return; } if (!playing) { playing = true; at = ac.currentTime + .06; idx = 0; feed(); timer = setInterval(feed, 60); } label(); kick(); }
    function stop() { playing = driving = false; clearInterval(timer); if (ac) bus.gain.setTargetAtTime(0, ac.currentTime, .05); v = 0; label(); kick(); }
    function label() { go.textContent = playing ? "Stop" : "Drive by"; }
    function mix() {
      if (!ac) return; var d = Math.hypot(x, SIDE), t = ac.currentTime, vr = v * x / d, live = playing && !hush;
      bus.gain.setTargetAtTime(live ? .85 / (1 + Math.pow(d / 14, 1.35)) : 0, t, .07); tone.frequency.setTargetAtTime(900 + 6500 / (1 + d / 16), t, .08);
      bend.offset.setTargetAtTime(1200 * Math.log(C / (C + vr)) / Math.LN2, t, .05); if (pan.pan) pan.pan.setTargetAtTime(Math.max(-.9, Math.min(.9, x / 32)), t, .06);
    }
    function dark() { var t = document.documentElement.dataset.theme; return t ? t === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches; }
    function rr(px, py, w, h, r, f) { g.beginPath(); if (g.roundRect) g.roundRect(px, py, w, h, r); else g.rect(px, py, w, h); g.fillStyle = f; g.fill(); }
    function truck(cx, by, k, t, lit) {
      g.save(); g.translate(cx, by); g.scale(k, k); var bob = v && !calm ? Math.sin(t / 60) * .8 : 0; g.translate(0, bob);
      g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse(0, 4 - bob, 128, 9, 0, 0, 7); g.fill();
      rr(-118, -132, 172, 112, [14, 8, 4, 6], "#fffaf0");
      g.beginPath(); g.moveTo(50, -112); g.lineTo(84, -112); g.quadraticCurveTo(98, -110, 104, -86); g.lineTo(112, -62); g.quadraticCurveTo(122, -56, 122, -42); g.lineTo(122, -20); g.lineTo(50, -20); g.closePath(); g.fillStyle = "#fffaf0"; g.fill();
      g.beginPath(); g.moveTo(66, -100); g.lineTo(84, -100); g.quadraticCurveTo(92, -98, 98, -66); g.lineTo(66, -66); g.closePath(); g.fillStyle = lit ? "#ffe6a3" : "#9fd3d6"; g.fill();
      g.fillStyle = "#d61f49"; g.fillRect(-118, -48, 240, 14); g.fillStyle = "#38b79a"; g.fillRect(-118, -32, 240, 5);
      rr(-84, -104, 74, 42, 4, lit ? "#ffe6a3" : "#3b1a2a"); if (lit) { g.fillStyle = "#5b2b3c"; g.beginPath(); g.arc(-42, -82, 9, 0, 7); g.fill(); g.fillRect(-55, -73, 26, 12); g.fillStyle = "#fffaf0"; g.fillRect(-51, -97, 18, 8); } else { g.fillStyle = "#e8b48c"; g.beginPath(); g.arc(-42, -82, 9, 0, 7); g.fill(); g.fillStyle = "#fffaf0"; g.fillRect(-55, -73, 26, 12); g.fillRect(-51, -97, 18, 8); }
      for (var i = 0; i < 6; i++) { g.fillStyle = i % 2 ? "#fff6e6" : "#d61f49"; g.fillRect(-92 + i * 15, -118, 15, 14); g.beginPath(); g.arc(-84.5 + i * 15, -104, 7.5, 0, Math.PI); g.fill(); }
      rr(-90, -62, 86, 5, 2, "#c9b79c");
      [["#ff8fa3", 6], ["#8be6cd", 22], ["#ffd76a", 38]].forEach(function (p) { rr(p[1], -104, 11, 24, [6, 6, 2, 2], p[0]); g.fillStyle = "#c99a62"; g.fillRect(p[1] + 4, -80, 3, 9); });
      g.fillStyle = "#e2a04a"; g.beginPath(); g.moveTo(-78, -176); g.lineTo(-46, -176); g.lineTo(-62, -132); g.closePath(); g.fill(); g.strokeStyle = "#a96a22"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-74, -170); g.lineTo(-55, -152); g.moveTo(-50, -170); g.lineTo(-69, -152); g.stroke();
      g.fillStyle = "#fff6e6"; g.beginPath(); g.arc(-62, -186, 20, 0, 7); g.fill(); g.fillStyle = "#ffb3c0"; g.beginPath(); g.arc(-62, -200, 14, 0, 7); g.fill(); g.fillStyle = "#d61f49"; g.beginPath(); g.arc(-62, -216, 5, 0, 7); g.fill();
      g.fillStyle = "#8d949c"; g.fillRect(16, -140, 6, 9); g.beginPath(); g.moveTo(8, -152); g.lineTo(26, -150); g.lineTo(44, -160); g.lineTo(44, -132); g.lineTo(26, -142); g.lineTo(8, -140); g.closePath(); g.fill();
      if (playing && !hush) { g.strokeStyle = lit ? "#ffd76a" : "#b8153a"; g.lineWidth = 3; g.lineCap = "round"; for (i = 0; i < 3; i++) { g.globalAlpha = calm ? .7 : Math.max(0, 1 - ((t / 700 + i / 3) % 1)); var r = 12 + (calm ? i * 11 : ((t / 700 + i / 3) % 1) * 36); g.beginPath(); g.arc(44, -146, r, -.6, .6); g.stroke(); } g.globalAlpha = 1; }
      g.fillStyle = lit ? "#fff0b0" : "#ffd76a"; g.beginPath(); g.arc(117, -52, 5, 0, 7); g.fill();
      [-74, 78].forEach(function (wx) { g.fillStyle = "#241018"; g.beginPath(); g.arc(wx, -18, 21, 0, 7); g.fill(); g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(wx, -18, 11, 0, 7); g.fill(); g.save(); g.translate(wx, -18); g.rotate(x * 1.6); g.fillStyle = "#d61f49"; for (var q = 0; q < 4; q++) { g.rotate(Math.PI / 2); g.fillRect(3, -2, 7, 4); } g.restore(); });
      g.restore();
    }
    var HS = [[0, 210, 0], [128, 250, 1], [262, 196, 2], [392, 262, 0], [530, 222, 1], [668, 246, 2], [806, 204, 0], [930, 240, 1]];
    function draw(t) {
      var n = dark(), sky = g.createLinearGradient(0, 0, 0, 420), i;
      if (n) { sky.addColorStop(0, "#1d1440"); sky.addColorStop(.6, "#6a2b63"); sky.addColorStop(1, "#f08a6b"); } else { sky.addColorStop(0, "#8fd4d6"); sky.addColorStop(1, "#fff0c9"); }
      g.fillStyle = sky; g.fillRect(0, 0, W, 440); g.fillStyle = n ? "#ffd9a0" : "#fff8dc"; g.beginPath(); g.arc(760, n ? 300 : 96, n ? 54 : 40, 0, 7); g.fill();
      HS.forEach(function (h, q) {
        var c = n ? ["#2a1838", "#331b40", "#241433"][h[2]] : ["#d98a72", "#e6b48a", "#b87a78"][h[2]], top = 430 - h[1]; g.fillStyle = c; g.fillRect(h[0], top, 126, h[1]); g.fillStyle = n ? "#1c1029" : "#7b3b45"; g.fillRect(h[0] - 3, top, 132, 10);
        for (var r = 0; r < 3; r++) for (var k = 0; k < 3; k++) { if (430 - (top + 26 + r * 58) < 74) continue; g.fillStyle = n ? ((q * 7 + r * 3 + k * 5) % 4 ? "#ffcf7a" : "#1a0f27") : "#fff4dc"; g.fillRect(h[0] + 16 + k * 36, top + 26 + r * 58, 22, 32); }
        g.fillStyle = n ? "#150b20" : "#6c3038"; g.fillRect(h[0] + 50, 380, 26, 50); g.fillRect(h[0] + 42, 424, 42, 7);
      });
      g.fillStyle = n ? "#4a3a5c" : "#d9ccb6"; g.fillRect(0, 430, W, 26); g.fillStyle = n ? "#33264a" : "#b9aa94"; g.fillRect(0, 454, W, 6); g.fillStyle = n ? "#231a36" : "#6f6a72"; g.fillRect(0, 460, W, 90); g.fillStyle = n ? "#d9b75a" : "#ffe08a"; for (i = 0; i < 9; i++) g.fillRect(24 + i * 112, 516, 56, 5);
      truck(480 + x * 9.2, 500, 1.18, t, n);
      g.fillStyle = n ? "#4a3a5c" : "#d9ccb6"; g.fillRect(0, 550, W, 50); g.fillStyle = n ? "#33264a" : "#b9aa94"; g.fillRect(0, 550, W, 6);
      /* you, holding a dollar */
      g.save(); g.translate(480, 582); g.fillStyle = n ? "#fdf0dd" : "#2b1420"; g.beginPath(); g.arc(0, -70, 12, 0, 7); g.fill(); rr(-11, -56, 22, 32, 7, n ? "#8be6cd" : "#0f6a66"); g.fillStyle = n ? "#fdf0dd" : "#2b1420"; g.fillRect(-9, -25, 7, 23); g.fillRect(2, -25, 7, 23); g.save(); g.translate(9, -50); g.rotate(-.9); g.fillRect(0, -3, 26, 6); g.fillStyle = "#5fae6b"; g.fillRect(24, -8, 18, 11); g.restore(); g.restore();
    }
    function say() {
      var d = Math.abs(x), w = d < 5 ? "Right in front of you" : Math.round(d) + " meters " + (x < 0 ? "to your left" : "to your right"), k = v && d > 5 ? (v * x < 0 ? ", coming" : ", going") : "", m;
      if (!playing) m = d < 5 ? "Right in front of you. Have your money ready." : w + ".";
      else if (hush) m = "Parked. Music off.";
      else { var c = Math.round(1200 * Math.log(C / (C + v * x / Math.hypot(x, SIDE))) / Math.LN2); m = w + k + ". " + (Math.abs(c) < 3 ? "In tune." : Math.abs(c) + " cents " + (c > 0 ? "sharp." : "flat.")); }
      if (m !== said) { said = m; txt.textContent = m; }
    }
    function step(t) {
      raf = 0; var dt = Math.min(.05, (t - lastT) / 1000 || 0); lastT = t;
      if (driving) { v = SPEED; x += v * dt; if (x >= 75) { x = 75; stop(); } pos.value = Math.round(x); lastMove = t; }
      else if (t - lastMove > 140) v = 0;
      hush = quiet && playing && !driving && t - lastMove > 500; mix(); say(); draw(t); if (playing || v) kick();
    }
    function kick() { if (!raf && !document.hidden) raf = requestAnimationFrame(step); }
    function place(nx) { nx = Math.max(-75, Math.min(75, nx)); var t = performance.now(), dt = Math.max(.016, Math.min(.25, (t - lastMove) / 1000)); driving = false; v = Math.max(-16, Math.min(16, (nx - x) / dt)); x = nx; lastMove = t; pos.value = Math.round(x); if (!playing) start(); kick(); }
    pos.addEventListener("input", function () { place(+pos.value); });
    cv.addEventListener("pointerdown", function (e) { drag = [e.clientX, x]; try { cv.setPointerCapture(e.pointerId); } catch (z) {} });
    cv.addEventListener("pointermove", function (e) { if (drag) { var r = cv.getBoundingClientRect(), dx = (e.clientX - drag[0]) / r.width * W / 9.2; if (Math.abs(dx) > .6) place(drag[1] + dx); } });
    ["pointerup", "pointercancel"].forEach(function (n) { cv.addEventListener(n, function () { drag = false; }); });
    go.addEventListener("click", function () { if (playing) { stop(); return; } x = -75; driving = true; lastT = performance.now(); start(); });
    rule.addEventListener("click", function () { quiet = !quiet; rule.setAttribute("aria-pressed", quiet ? "true" : "false"); kick(); });
    tbs.forEach(function (b) { b.addEventListener("click", function () { tune = +b.getAttribute("data-t"); tbs.forEach(function (y) { y.setAttribute("aria-pressed", y === b ? "true" : "false"); }); if (playing) { idx = 0; at = Math.max(at, ac.currentTime + .05); } }); });
    document.addEventListener("visibilitychange", function () { if (document.hidden && playing) stop(); kick(); });
    if (tb) tb.addEventListener("click", function () { setTimeout(kick, 0); });
    kick();
  }
  /* quiz */
  var qd = readJSON("quiz-data"), qz = $("quiz");
  if (qd && qz) {
    var score = 0, done = 0;
    qd.forEach(function (q, i) {
      var d = document.createElement("div"); d.className = "q";
      d.innerHTML = "<p><b>" + (i + 1) + ".</b> " + q.q.replace(/</g, "&lt;") + "</p>";
      q.options.forEach(function (o, j) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = o;
        b.addEventListener("click", function () {
          if (d.dataset.done) return; d.dataset.done = 1; done++;
          if (j === q.answer) { score++; b.classList.add("right"); } else { b.classList.add("wrong"); d.querySelectorAll("button")[q.answer].classList.add("right"); }
          var w = document.createElement("p"); w.className = "why";
          w.innerHTML = q.why.replace(/</g, "&lt;") + (q.section ? ' <a href="/' + q.section + '/">Read more</a>' : "") + (done === qd.length ? " <b>Score: " + score + " of " + qd.length + ".</b>" : "");
          d.appendChild(w);
        });
        d.appendChild(b);
      });
      qz.appendChild(d);
    });
  }
})();
