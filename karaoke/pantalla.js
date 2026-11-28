// 📺 Pantalla Karaoke: letra sincronizada, efectos, QR siempre visible y guía cada 10 s
(function () {
  "use strict";
  var K = window.LK, $ = K.$;
  var S = { actual: null, siguiente: null, rep: null, letra: null, nivel: 0, qr: { esquina: "br", mida: 24 }, efectos: "auto", flashes: true };
  var ultimoCanal = 0, letraDe = "", letraPropia = null;

  // ---------- 1. datos: del control (mismo ordenador, instantáneo) o de Firestore (otros aparatos) ----------
  if (K.canal) K.canal.onmessage = function (e) {
    var m = e.data; if (!m || m.tipo !== "lumi-karaoke") return;
    ultimoCanal = Date.now();
    S.actual = m.actual; S.siguiente = m.siguiente; S.rep = m.rep; S.nivel = m.nivel || 0;
    if (m.letra !== undefined && m.letra !== null) S.letra = m.letra; else if (!m.actual) S.letra = null;
    S.qr = m.qr || S.qr; S.efectos = m.efectos || S.efectos; S.flashes = m.flashes !== false;
    pinta();
  };
  K.ESTADO.onSnapshot(function (s) {
    var d = s.data() || {};
    if (d.qr) S.qr = d.qr; if (d.efectos) S.efectos = d.efectos; if (d.flashes != null) S.flashes = d.flashes;
    if (Date.now() - ultimoCanal > 3000) {      // no hay control en este ordenador: usamos Firestore
      S.actual = d.actual || null; S.siguiente = d.siguiente || null; S.rep = d.rep || null;
      if (S.actual && S.actual.cancion && letraDe !== S.actual.cancion.id) {
        letraDe = S.actual.cancion.id; letraPropia = undefined;
        var id = letraDe;
        K.letra(S.actual.cancion.titulo, S.actual.cancion.artista, S.actual.cancion.dur).then(function (l) { if (letraDe === id) letraPropia = l || [] });
      }
      S.letra = S.actual ? letraPropia : null;
    }
    pinta();
  }, function () {});
  var cola = [];
  K.COLA.onSnapshot(function (s) { cola = K.ordenar(s.docs); pinta() }, function () {});

  // ---------- 2. QR (siempre encima de todo) ----------
  var qc = $("qr"); LumiQR.dibuja(qc.getContext("2d"), 0, 0, qc.width, K.URL_KARAOKE);
  function colocaQR() {
    var c = $("qrCaja"), m = Math.max(14, Math.min(40, +S.qr.mida || 24)), lado = m / 100 * innerHeight;
    c.style.width = lado + "px"; c.querySelector("div").style.fontSize = Math.max(12, lado * 0.075) + "px";
    c.querySelector("small").style.fontSize = Math.max(10, lado * 0.055) + "px";
    var e = S.qr.esquina || "br", mg = "2.5vh";
    c.style.top = e[0] === "t" ? mg : "auto"; c.style.bottom = e[0] === "b" ? mg : "auto";
    c.style.left = e[1] === "l" ? mg : "auto"; c.style.right = e[1] === "r" ? mg : "auto";
    // la guía va al otro lado, abajo
    var g = $("guia"); g.style.bottom = "2.5vh"; g.style.top = "auto";
    if (e[1] === "r") { g.style.left = "2.5vh"; g.style.right = "auto" } else { g.style.right = "2.5vh"; g.style.left = "auto" }
  }

  // ---------- 3. pintar quién canta y la letra ----------
  var offset = 0; try { offset = +localStorage.lkOffset || 0 } catch (e) {}
  function pinta() {
    colocaQR();
    var a = S.actual;
    $("escena").hidden = !a; $("esperando").hidden = !!a;
    if (!a) {
      var t = cola.filter(function (x) { return x.estado === "espera" }).slice(0, 5).map(function (x, i) { return (i + 1) + ". " + K.escapa(x.nombre) + " · " + K.escapa(x.cancion ? x.cancion.titulo : "") });
      $("colaTv").innerHTML = t.length ? "<b>📋 A la llista:</b><br>" + t.join("<br>") : "";
      return;
    }
    $("portada").src = (a.cancion && a.cancion.portada) || "";
    $("quien").textContent = (a.estado === "toca" ? "🔔 " : "🎤 ") + a.nombre;
    $("tema").textContent = a.cancion ? a.cancion.titulo + " · " + a.cancion.artista : "";
    $("abajo").textContent = S.siguiente ? "⏭ Següent / Siguiente: " + S.siguiente.nombre : "";
    if (a.estado === "toca") $("letra").innerHTML = '<div class="l act">🔔 ' + K.escapa(a.nombre) + ', et toca!</div><div class="l sig">Prem «COMENÇAR A CANTAR» al mòbil</div>';
  }
  var ultimaLinea = -2;
  function pintaLetra() {
    var a = S.actual; if (!a || a.estado === "toca") { ultimaLinea = -2; return }
    var L = S.letra, cont = $("letra");
    if (L === undefined || L === null) { if (ultimaLinea !== -3) { cont.innerHTML = '<div class="l sig">🎵 …</div>'; ultimaLinea = -3 } return }
    if (!L.length) { if (ultimaLinea !== -4) { cont.innerHTML = '<div class="l act">🎤 Sense lletra, canta de memòria!</div><div class="l sig">¡Sin letra, canta de memoria!</div>'; ultimaLinea = -4 } return }
    var t = K.posicion(S.rep) / 1000 + offset, i = -1;
    for (var k = 0; k < L.length; k++) { if (L[k].t <= t) i = k; else break }
    if (i === ultimaLinea) return; ultimaLinea = i;
    function lin(n, cls) { var x = L[n]; return x ? '<div class="l ' + cls + '">' + (K.escapa(x.x) || "♪") + "</div>" : '<div class="l ' + cls + '">&nbsp;</div>' }
    cont.innerHTML = (i < 0 ? '<div class="l pre">🎵</div><div class="l act">♪ ♪ ♪</div>' : lin(i - 1, "pre") + lin(i, "act")) + lin(i + 1, "sig") + lin(i + 2, "sig2");
  }
  // ← → para adelantar/atrasar la letra si va desfasada
  addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { offset += e.key === "ArrowRight" ? 0.25 : -0.25; try { localStorage.lkOffset = offset } catch (x) {} ultimaLinea = -9; aviso("Lletra " + (offset >= 0 ? "+" : "") + offset.toFixed(2) + " s") }
    if (e.key.toLowerCase() === "f") pantallaCompleta();
  });
  function aviso(t) { var a = $("ayuda"); a.firstElementChild.textContent = t; a.style.opacity = 1; clearTimeout(aviso.t); aviso.t = setTimeout(function () { a.firstElementChild.textContent = "🖱️ Clic = pantalla completa"; ocultaAyuda() }, 1500) }

  // ---------- 4. pantalla completa y ayuda ----------
  function pantallaCompleta() { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(function () {}) }
  document.addEventListener("click", function (e) { if (e.target.id !== "oirPc") pantallaCompleta() });
  var ratonT = null;
  function ocultaAyuda() { clearTimeout(ratonT); ratonT = setTimeout(function () { $("ayuda").style.opacity = 0; document.body.style.cursor = "none" }, 4000) }
  addEventListener("mousemove", function () { $("ayuda").style.opacity = 1; document.body.style.cursor = "default"; ocultaAyuda() });
  ocultaAyuda();

  // ---------- 5. escuchar el ordenador (opcional): efectos al ritmo ----------
  var ac = null, an = null, fbuf = null;
  $("oirPc").onclick = function (e) {
    e.stopPropagation();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { aviso("⚠️ Este navegador no puede"); return }
    navigator.mediaDevices.getDisplayMedia({ video: true, audio: true, systemAudio: "include" }).then(function (st) {
      st.getVideoTracks().forEach(function (t) { t.stop() });
      if (!st.getAudioTracks().length) { aviso("⚠️ Marca «Compartir audio del sistema»"); return }
      ac = new (window.AudioContext || window.webkitAudioContext)(); an = ac.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.6;
      ac.createMediaStreamSource(st).connect(an); fbuf = new Uint8Array(an.frequencyBinCount);
      $("oirPc").textContent = "🔊 Escuchando el ordenador ✅";
    }).catch(function () { aviso("Cancelado") });
  };

  // ---------- 6. efectos (canvas) ----------
  var cv = $("fx"), g = cv.getContext("2d"), W = 0, H = 0;
  function tam() { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; colocaQR() }
  addEventListener("resize", tam); tam();
  var golpe = 0, energia = 0, media = 0, ultGolpe = 0, hue = 290, modoAuto = "neon", cambioAuto = Date.now();
  var MODOS = ["neon", "arcoiris", "estrellas", "fuego", "olas"];
  var estrellas = []; for (var i = 0; i < 160; i++) estrellas.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() });
  var chispas = [];
  function bucle(ts) {
    requestAnimationFrame(bucle);
    var now = ts / 1000;
    // energía: del ordenador (si se escucha) o de la voz del micro
    var e = 0, graves = 0;
    if (an) { an.getByteFrequencyData(fbuf); for (var k = 0; k < 12; k++) graves += fbuf[k]; graves /= 12 * 255; for (k = 0; k < fbuf.length; k++) e += fbuf[k]; e /= fbuf.length * 255 }
    else { e = S.nivel; graves = S.nivel }
    energia += (e - energia) * 0.2; media += (graves - media) * 0.03;
    if (graves > media * 1.35 + 0.04 && Date.now() - ultGolpe > 260) { golpe = 1; ultGolpe = Date.now(); hue = (hue + 37) % 360 }
    golpe *= 0.9;
    var modo = S.efectos === "auto" ? modoAuto : S.efectos;
    if (S.efectos === "auto" && Date.now() - cambioAuto > 20000) { cambioAuto = Date.now(); modoAuto = MODOS[(MODOS.indexOf(modoAuto) + 1) % MODOS.length] }
    var calma = modo === "calma";
    var c1 = "hsl(" + hue + ",100%,60%)", c2 = "hsl(" + ((hue + 120) % 360) + ",100%,55%)";
    document.documentElement.style.setProperty("--c1", c1); document.documentElement.style.setProperty("--c2", c2);
    $("marco").style.opacity = calma ? 0.35 : 0.5 + golpe * 0.5;
    $("flash").style.opacity = S.flashes && !calma ? Math.max(0, golpe - 0.55) * 0.35 : 0;
    // fondo
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "rgba(0,0,0," + (modo === "estrellas" ? 0.35 : 0.22) + ")"; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";
    var cx = W / 2, cy = H / 2, R = Math.min(W, H);
    if (modo === "neon" || calma) {
      for (var n = 0; n < 6; n++) {
        var r = R * (0.15 + n * 0.12 + 0.05 * Math.sin(now * 0.7 + n)) * (1 + (calma ? 0 : golpe * 0.15));
        g.strokeStyle = "hsla(" + ((hue + n * 30) % 360) + ",100%,60%," + (calma ? 0.12 : 0.18 + energia * 0.5) + ")"; g.lineWidth = R * 0.008;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
      }
    } else if (modo === "arcoiris") {
      var nb = 14;
      for (n = 0; n < nb; n++) {
        var x = (n + 0.5) / nb * W, h = H * (0.15 + 0.6 * energia * (0.6 + 0.4 * Math.sin(now * 3 + n)));
        g.fillStyle = "hsla(" + ((n * 26 + now * 40) % 360) + ",100%,55%," + (0.25 + golpe * 0.4) + ")";
        g.fillRect(x - W / nb * 0.35, H - h, W / nb * 0.7, h);
      }
    } else if (modo === "estrellas") {
      var v = 0.004 + energia * 0.03 + golpe * 0.02;
      estrellas.forEach(function (s) {
        s.z -= v; if (s.z <= 0.02) { s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; s.z = 1 }
        var k2 = 0.5 / s.z, px = cx + s.x * W * k2 * 0.5, py = cy + s.y * H * k2 * 0.5;
        g.fillStyle = "hsla(" + hue + ",80%," + (60 + 40 * (1 - s.z)) + "%," + (1 - s.z) + ")";
        g.beginPath(); g.arc(px, py, (1 - s.z) * R * 0.006, 0, 7); g.fill();
      });
    } else if (modo === "fuego") {
      if (Math.random() < 0.6 + energia) for (n = 0; n < 4 + golpe * 20; n++) chispas.push({ x: Math.random() * W, y: H + 10, vy: -(2 + Math.random() * 6) * (1 + energia * 3) * devicePixelRatio, vx: (Math.random() - 0.5) * 2, l: 1 });
      chispas.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.l -= 0.012; g.fillStyle = "hsla(" + (20 + 30 * p.l) + ",100%," + (40 + 30 * p.l) + "%," + p.l + ")"; g.beginPath(); g.arc(p.x, p.y, R * 0.006 * p.l + 1, 0, 7); g.fill() });
      chispas = chispas.filter(function (p) { return p.l > 0 && p.y > -20 });
    } else if (modo === "olas") {
      for (n = 0; n < 5; n++) {
        g.strokeStyle = "hsla(" + ((hue + n * 40) % 360) + ",100%,60%,.45)"; g.lineWidth = R * 0.006; g.beginPath();
        for (var xx = 0; xx <= W; xx += W / 80) { var yy = cy + Math.sin(xx / W * Math.PI * (2 + n) + now * (1 + n * 0.3)) * H * (0.06 + 0.22 * energia) + (n - 2) * H * 0.07; xx ? g.lineTo(xx, yy) : g.moveTo(xx, yy) }
        g.stroke();
      }
    }
    pintaLetra();
  }
  requestAnimationFrame(bucle);

  // ---------- 7. guía pequeñita cada 10 segundos (móvil con mano) ----------
  var PASOS = [
    { p: "qr", t: "1️⃣ Obre la càmera i apunta al QR.<br><span style='opacity:.75'>Abre la cámara y apunta al QR.</span>" },
    { p: "nom", t: "2️⃣ Escriu el teu nom i prem <b>🔔 Estic llest</b>.<br><span style='opacity:.75'>Ej.: «Anna» → 🔔</span>" },
    { p: "canco", t: "3️⃣ Busca la cançó i prem <b>✅ ACCEPTAR</b>.<br><span style='opacity:.75'>Ej.: «Despacito» → ✅</span>" },
    { p: "toca", t: "4️⃣ Quan et toqui, el mòbil sona i parla: prem <b>🎤 COMENÇAR A CANTAR</b>." },
    { p: "mic", t: "5️⃣ 🍎 iPhone / Android: toca <b>«Permetre»</b> el micròfon.<br><span style='opacity:.75'>Si no surt: «aA» → Configuració del lloc web → Micròfon.</span>" }
  ];
  function movil(paso, toque) {
    var pant = {
      qr: '<rect x="28" y="38" width="44" height="44" fill="#fff"/><g fill="#000"><rect x="31" y="41" width="12" height="12"/><rect x="57" y="41" width="12" height="12"/><rect x="31" y="67" width="12" height="12"/><rect x="48" y="50" width="6" height="6"/><rect x="58" y="62" width="9" height="9"/></g><rect x="24" y="34" width="52" height="52" fill="none" stroke="#21e6ff" stroke-width="2" stroke-dasharray="6 4"/>',
      nom: '<text x="50" y="40" fill="#fff" font-size="8" text-anchor="middle" font-weight="bold">Com et dius?</text><rect x="20" y="48" width="60" height="14" rx="4" fill="#081024" stroke="#21e6ff"/><text x="25" y="58" fill="#fff" font-size="8">Anna</text><rect x="20" y="70" width="60" height="16" rx="5" fill="#ff3fd8"/><text x="50" y="81" fill="#fff" font-size="8" text-anchor="middle" font-weight="bold">🔔 Estic llest!</text>',
      canco: '<rect x="20" y="34" width="60" height="12" rx="4" fill="#081024" stroke="#21e6ff"/><text x="24" y="43" fill="#fff" font-size="7">Despacito</text><rect x="20" y="50" width="60" height="16" rx="4" fill="#3a1650" stroke="#ff3fd8"/><rect x="23" y="53" width="10" height="10" fill="#ffc84a"/><text x="36" y="61" fill="#fff" font-size="6.5">Despacito</text><rect x="20" y="72" width="60" height="14" rx="5" fill="#3fe08a"/><text x="50" y="82" fill="#071022" font-size="7.5" text-anchor="middle" font-weight="bold">✅ ACCEPTAR</text>',
      toca: '<text x="50" y="46" font-size="16" text-anchor="middle">🎤</text><text x="50" y="58" fill="#fff" font-size="7" text-anchor="middle" font-weight="bold">Anna, et toca!</text><rect x="16" y="66" width="68" height="18" rx="5" fill="#ff3fd8"/><text x="50" y="78" fill="#fff" font-size="6.5" text-anchor="middle" font-weight="bold">🎤 COMENÇAR</text><text x="80" y="36" font-size="9">🔊</text>',
      mic: '<rect x="14" y="44" width="72" height="40" rx="6" fill="#e9ecf5"/><text x="50" y="56" fill="#000" font-size="6" text-anchor="middle">«lumimarcshows.com»</text><text x="50" y="64" fill="#000" font-size="6" text-anchor="middle">vol usar el micròfon</text><line x1="14" y1="70" x2="86" y2="70" stroke="#aaa"/><text x="32" y="79" fill="#0a64ff" font-size="6.5" text-anchor="middle">No permetre</text><text x="68" y="79" fill="#0a64ff" font-size="6.5" text-anchor="middle" font-weight="bold">Permetre</text>'
    };
    var dedo = { qr: [50, 110], nom: [50, 78], canco: [50, 79], toca: [50, 76], mic: [68, 77] }[paso];
    var dy = toque ? 0 : 10;
    return '<svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="10" y="10" width="80" height="120" rx="12" fill="#11182e" stroke="#9fb0d8" stroke-width="2"/><rect x="14" y="22" width="72" height="98" rx="4" fill="#060b16"/>' +
      '<rect x="40" y="14" width="20" height="3" rx="1.5" fill="#9fb0d8"/>' + pant[paso] +
      '<g transform="translate(' + dedo[0] + ',' + (dedo[1] + dy) + ')" style="transition:transform .3s"><path d="M-4 0 q0-6 4-6 q4 0 4 6 v14 q8-2 12 4 q4 8-2 18 h-22 q-6-10-4-20 q2-4 8-4z" fill="#f4c7a1" stroke="#9a6a4a" stroke-width="1"/>' +
      (toque ? '<circle cx="0" cy="-4" r="6" fill="none" stroke="#21e6ff" stroke-width="1.5"/>' : "") + "</g></svg>";
  }
  var pasoN = 0;
  function guia() {
    var p = PASOS[pasoN % PASOS.length]; pasoN++;
    $("guiaTxt").innerHTML = p.t; $("guiaDib").innerHTML = movil(p.p, false); $("guia").classList.add("on");
    setTimeout(function () { $("guiaDib").innerHTML = movil(p.p, true) }, 1200);
    setTimeout(function () { $("guiaDib").innerHTML = movil(p.p, false) }, 1700);
    setTimeout(function () { $("guiaDib").innerHTML = movil(p.p, true) }, 2600);
    setTimeout(function () { $("guia").classList.remove("on") }, 7000);
  }
  setTimeout(guia, 3000); setInterval(guia, 10000);
})();
