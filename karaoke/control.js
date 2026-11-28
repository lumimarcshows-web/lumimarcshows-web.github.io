// 🎛️ Control Karaoke (solo Marc): cola, Spotify, micros por WebRTC, QR, efectos y enlace con las pantallas
(function () {
  "use strict";
  var K = window.LK, $ = K.$, db = K.db, FV = firebase.firestore.FieldValue;
  var auth = firebase.auth();
  var REDIR = location.origin + "/karaoke/control.html";
  $("redir").textContent = REDIR;

  // ================= 1. ¿es Marc? =================
  auth.onAuthStateChanged(function (u) {
    if (!u) { $("sinPermiso").hidden = false; $("todo").hidden = true; return }
    db.collection("admins").doc(u.uid).get().then(function (s) {
      if (!s.exists) throw new Error("no admin");
      $("sinPermiso").hidden = true; $("todo").hidden = false; $("cabBotones").hidden = false; arrancar();
    }).catch(function () { $("sinPermiso").hidden = false; $("todo").hidden = true });
  });

  var arrancado = false;
  function arrancar() {
    if (arrancado) return; arrancado = true;
    escucharEstado(); escucharCola(); escucharBusquedas(); escucharSenales(); prepararQR(); spotifyInicio();
    setInterval(enviarAPantallas, 250);
  }

  // ================= 2. estado general (Firestore karaoke_estado/actual) =================
  var EST = { abierto: false, qr: { esquina: "br", mida: 24 }, efectos: "auto", flashes: true };
  function guardaEstado(cambios) { return K.ESTADO.set(cambios, { merge: true }).catch(function (e) { console.warn("estado", e) }) }
  function escucharEstado() {
    K.ESTADO.onSnapshot(function (s) {
      var d = s.data() || {};
      EST.abierto = d.abierto === true;
      if (d.qr) EST.qr = d.qr; if (d.efectos) EST.efectos = d.efectos; if (d.flashes != null) EST.flashes = d.flashes;
      $("chipAbierto").textContent = EST.abierto ? "abierto" : "cerrado"; $("chipAbierto").className = "chip " + (EST.abierto ? "on" : "off");
      $("abrir").textContent = EST.abierto ? "🔴 Cerrar karaoke" : "🟢 Abrir karaoke";
      $("qrEsquina").value = EST.qr.esquina; $("qrMida").value = EST.qr.mida; $("qrMidaV").textContent = EST.qr.mida + "%";
      $("efectos").value = EST.efectos; $("flashes").checked = EST.flashes;
    });
  }
  $("abrir").onclick = function () { guardaEstado({ abierto: !EST.abierto }) };
  $("efectos").onchange = function () { guardaEstado({ efectos: $("efectos").value }) };
  $("flashes").onchange = function () { guardaEstado({ flashes: $("flashes").checked }) };
  $("qrEsquina").onchange = function () { guardaEstado({ qr: { esquina: $("qrEsquina").value, mida: +$("qrMida").value } }) };
  $("qrMida").oninput = function () { $("qrMidaV").textContent = $("qrMida").value + "%" };
  $("qrMida").onchange = function () { guardaEstado({ qr: { esquina: $("qrEsquina").value, mida: +$("qrMida").value } }) };
  var nPant = 0;
  $("pantalla").onclick = function () { nPant++; window.open("/karaoke/pantalla.html", "lk_pantalla_" + nPant, "popup=yes,width=1280,height=720") };

  // ================= 3. la cola =================
  var cola = [], todos = [];
  function escucharCola() {
    K.COLA.onSnapshot(function (s) { todos = s.docs; cola = K.ordenar(s.docs); pintaCola(); actualizarActual() });
  }
  function actual() { return cola.filter(function (x) { return x.estado === "toca" || x.estado === "cantando" })[0] || null }
  function esperando() { return cola.filter(function (x) { return x.estado === "espera" }) }
  function pintaCola() {
    var ul = $("cola"); ul.innerHTML = "";
    $("nCola").textContent = "(" + esperando().length + " esperando)";
    if (!cola.length) { ul.appendChild(K.el("li", "", "La lista está vacía. Enseña el QR para que la gente se apunte.")); return }
    cola.forEach(function (x, i) {
      var li = K.el("li", x.estado !== "espera" ? "canta" : "");
      li.appendChild(K.el("span", "num", x.estado === "cantando" ? "🎤" : x.estado === "toca" ? "🔔" : String(i + 1)));
      if (x.cancion && x.cancion.portada) { var im = K.el("img"); im.src = x.cancion.portada; im.alt = ""; li.appendChild(im) }
      var q = K.el("div", "q"); q.appendChild(K.el("b", "", x.nombre));
      q.appendChild(document.createTextNode(" · " + (x.cancion ? x.cancion.titulo + " — " + x.cancion.artista : "")));
      if (x.estado !== "espera") q.appendChild(K.el("span", "estado-l", x.estado === "toca" ? "avisado" : "cantando"));
      li.appendChild(q);
      var acc = K.el("div", "acc");
      function b(txt, tit, fn) { var bt = K.el("button", "", txt); bt.title = tit; bt.onclick = fn; acc.appendChild(bt) }
      b("⬆", "Subir", function () { mover(i, -1) });
      b("⬇", "Bajar", function () { mover(i, 1) });
      if (x.estado === "espera") b("🔔", "Avisar ahora a esta persona", function () { avisar(x) });
      b("⏭", "Saltar (pasa a la siguiente)", function () { terminar(x, true) });
      b("🔁", "Repetir (se apunta otra vez al final)", function () { repetir(x) });
      b("🗑", "Eliminar de la lista", function () { eliminar(x) });
      li.appendChild(acc); ul.appendChild(li);
    });
  }
  function mover(i, d) {
    var j = i + d; if (j < 0 || j >= cola.length) return;
    var a = cola[i], c = cola[j], batch = db.batch();
    batch.update(K.COLA.doc(a.id), { orden: c.orden }); batch.update(K.COLA.doc(c.id), { orden: a.orden });
    batch.commit().catch(function (e) { console.warn(e) });
  }
  function avisar(x) {
    var a = actual(); var batch = db.batch();
    if (a && a.id !== x.id) batch.update(K.COLA.doc(a.id), { estado: "hecho" });
    batch.update(K.COLA.doc(x.id), { estado: "toca", avisado: Date.now() });
    if (a && a.id !== x.id) cerrarMicro(a.id);
    return batch.commit();
  }
  function terminar(x, yAvisar) {
    cerrarMicro(x.id);
    return K.COLA.doc(x.id).update({ estado: "hecho" }).then(function () {
      K.SENAL.doc(x.id).delete().catch(function () {});
      if (yAvisar) { var sig = esperando().filter(function (y) { return y.id !== x.id })[0]; if (sig) return avisar(sig) }
    }).catch(function (e) { console.warn(e) });
  }
  function repetir(x) {
    K.COLA.add({ nombre: x.nombre, cancion: x.cancion, orden: Date.now(), estado: "espera", creado: FV.serverTimestamp() });
  }
  function eliminar(x) {
    cerrarMicro(x.id); K.COLA.doc(x.id).delete(); K.SENAL.doc(x.id).delete().catch(function () {});
  }
  $("siguiente").onclick = function () {
    var a = actual(), sig = esperando()[0];
    spotifyPausa();
    if (a) return terminar(a, true);
    if (sig) avisar(sig);
  };
  $("ponerCancion").onclick = function () { var a = actual(); if (a) ponerCancionDe(a, true) };
  $("playPausa").onclick = function () { if (rep.sonando) spotifyPausa(); else spotifyApi("PUT", "/me/player/play" + (dispId ? "?device_id=" + dispId : "")) };

  // 🧹 vaciar: hay que pulsar 2 veces (para no borrar sin querer)
  var vaciarArmado = 0;
  $("vaciar").onclick = function () {
    if (Date.now() - vaciarArmado > 5000) { vaciarArmado = Date.now(); $("vaciarMsg").textContent = "⚠️ ¿Seguro? Pulsa otra vez en 5 s para borrar toda la lista."; return }
    vaciarArmado = 0; $("vaciarMsg").textContent = "🧹 Borrando…";
    Object.keys(conexiones).forEach(cerrarMicro);
    spotifyPausa();
    Promise.all([K.COLA, K.BUSCA, K.SENAL].map(function (c) {
      return c.get().then(function (s) { var p = []; s.docs.forEach(function (d) { p.push(d.ref.delete()) }); return Promise.all(p) });
    })).then(function () {
      return guardaEstado({ abierto: false, actual: null, siguiente: null, rep: null });
    }).then(function () { $("vaciarMsg").textContent = "✅ Karaoke vacío y cerrado. ¡Buena fiesta!" })
      .catch(function (e) { $("vaciarMsg").textContent = "⚠️ " + e.message });
  };

  // quién canta ahora → estado público (pantallas) y canción
  var ultimoActual = null, letra = null, letraDe = "";
  function actualizarActual() {
    var a = actual(), sig = esperando()[0] || null;
    var cont = $("actual"); cont.innerHTML = "";
    if (!a) cont.appendChild(K.el("div", "mut", "Nadie cantando. Pulsa «⏭ Siguiente» para avisar al primero de la lista."));
    else {
      var im = K.el("img"); im.src = (a.cancion && a.cancion.portada) || ""; im.alt = ""; cont.appendChild(im);
      var t = K.el("div"); t.appendChild(K.el("h2", "", (a.estado === "cantando" ? "🎤 " : "🔔 ") + a.nombre));
      t.appendChild(K.el("div", "", a.cancion.titulo + " — " + a.cancion.artista));
      t.appendChild(K.el("div", "mut", a.estado === "toca" ? "Avisado en su móvil. Esperando a que pulse «COMENZAR A CANTAR»…" : conexiones[a.id] ? "Micro conectado ✅" : "Cantando (sin micro del móvil)"));
      cont.appendChild(t);
    }
    var clave = JSON.stringify([a && a.id, a && a.estado, sig && sig.id]);
    if (clave !== ultimoActual) {
      ultimoActual = clave;
      guardaEstado({ actual: a ? { id: a.id, nombre: a.nombre, cancion: a.cancion, estado: a.estado } : null, siguiente: sig ? { nombre: sig.nombre } : null });
    }
    if (a && a.cancion && letraDe !== a.cancion.id) {
      letraDe = a.cancion.id; letra = null;
      K.letra(a.cancion.titulo, a.cancion.artista, a.cancion.dur).then(function (l) { if (letraDe === a.cancion.id) letra = l || [] });
    }
    if (!a) { letraDe = ""; letra = null }
  }

  // ================= 4. búsquedas de los móviles → Spotify =================
  var hechas = {};
  function escucharBusquedas() {
    K.BUSCA.orderBy("creado", "desc").limit(30).onSnapshot(function (s) {
      s.docs.forEach(function (d) {
        var x = d.data();
        if (x.resultados || hechas[d.id]) return;
        var edad = x.creado && x.creado.toMillis ? Date.now() - x.creado.toMillis() : 0;
        if (edad > 120000) { d.ref.delete().catch(function () {}); return }
        hechas[d.id] = 1; buscar(d.ref, x.q);
      });
    });
    setInterval(function () {   // limpieza: búsquedas viejas fuera
      K.BUSCA.where("creado", "<", new Date(Date.now() - 10 * 60e3)).get().then(function (s) { s.docs.forEach(function (d) { d.ref.delete() }) }).catch(function () {});
    }, 5 * 60e3);
  }
  function buscar(ref, q) {
    if (!tok.access) return ref.update({ resultados: [], error: "sin_spotify" });
    spotifyApi("GET", "/search?type=track&limit=10&q=" + encodeURIComponent(q)).then(function (j) {
      var res = ((j && j.tracks && j.tracks.items) || []).map(function (t) {
        var imgs = (t.album && t.album.images) || [], p = imgs.filter(function (i) { return i.width && i.width <= 320 })[0] || imgs[imgs.length - 1] || {};
        return { id: t.id, titulo: t.name, artista: t.artists.map(function (a) { return a.name }).join(", "), portada: p.url || "", dur: t.duration_ms || 0 };
      });
      return ref.update({ resultados: res });
    }).catch(function (e) { console.warn("busca", e); ref.update({ resultados: [], error: "fallo" }).catch(function () {}) });
  }

  // ================= 5. micros: WebRTC (señal por Firestore) + Web Audio con limitador =================
  var ac = null, general = null, conexiones = {}, mudoTodo = false;
  function audio() {
    if (ac) return ac;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    general = ac.createGain(); general.gain.value = +$("volGeneral").value / 100;
    var grave = ac.createBiquadFilter(); grave.type = "highpass"; grave.frequency.value = 110;            // quita retumbes y golpes
    var pito = ac.createBiquadFilter(); pito.type = "peaking"; pito.frequency.value = 2800; pito.Q.value = 1.2; pito.gain.value = -4;  // suaviza donde suele pitar
    var lim = ac.createDynamicsCompressor();                                                          // limitador (nunca se pasa de fuerte)
    lim.threshold.value = -14; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.15;
    general.connect(grave).connect(pito).connect(lim).connect(ac.destination);
    return ac;
  }
  document.addEventListener("click", function () { if (ac) ac.resume() }, true);
  $("volGeneral").oninput = function () { $("volGeneralV").textContent = $("volGeneral").value + "%"; if (general) general.gain.value = mudoTodo ? 0 : +$("volGeneral").value / 100 };
  $("silenciarTodo").onclick = function () {
    mudoTodo = !mudoTodo; if (general) general.gain.value = mudoTodo ? 0 : +$("volGeneral").value / 100;
    $("silenciarTodo").textContent = mudoTodo ? "🔊 Activar micros" : "🔇 Silenciar todos";
  };

  function escucharSenales() {
    K.SENAL.onSnapshot(function (s) {
      s.docChanges().forEach(function (ch) {
        var d = ch.doc.data(), id = ch.doc.id;
        if (ch.type === "removed") { cerrarMicro(id); return }
        if (d.fin) { if (conexiones[id]) acabo(id); return }
        if (d.oferta && !d.respuesta) {
          if (conexiones[id] && conexiones[id].oferta === d.oferta) return;   // ya estamos contestando esta
          if (conexiones[id]) cerrarMicro(id);                               // el móvil lo vuelve a intentar
          contestar(id, d);
        }
      });
    });
  }
  function contestar(id, d) {
    var quien = cola.filter(function (x) { return x.id === id })[0];
    if (!quien) return;   // no está en la lista: no se conecta
    audio(); ac.resume();
    var pc = new RTCPeerConnection(K.ICE), c = { pc: pc, nombre: d.nombre || quien.nombre, gain: ac.createGain(), mudo: false, nivel: 0 };
    conexiones[id] = c; c.gain.gain.value = 1; c.oferta = d.oferta;
    pc.ontrack = function (ev) {
      var st = ev.streams[0] || new MediaStream([ev.track]);
      c.tag = new Audio(); c.tag.muted = true; c.tag.srcObject = st; c.tag.play().catch(function () {});   // Chrome necesita esto para dar el sonido a Web Audio
      var src = ac.createMediaStreamSource(st); c.an = ac.createAnalyser(); c.an.fftSize = 512;
      src.connect(c.gain); c.gain.connect(general); src.connect(c.an);
      pintaMicros();
    };
    pc.onconnectionstatechange = function () {
      if (pc.connectionState === "connected") {
        var q = cola.filter(function (x) { return x.id === id })[0];
        if (q && q.estado !== "cantando") K.COLA.doc(id).update({ estado: "cantando" });
        if (q) ponerCancionDe(q, false);
        pintaMicros(); actualizarActual();
      }
      if (pc.connectionState === "failed" || pc.connectionState === "closed") { cerrarMicro(id) }
    };
    pc.setRemoteDescription({ type: "offer", sdp: d.oferta })
      .then(function () { return pc.createAnswer() })
      .then(function (a) { return pc.setLocalDescription(a) })
      .then(function () { return K.esperaIce(pc, 2500) })
      .then(function () { return K.SENAL.doc(id).update({ respuesta: pc.localDescription.sdp }) })
      .catch(function (e) { console.warn("micro", e); cerrarMicro(id) });
  }
  function acabo(id) {   // el cantante pulsó «He acabado»
    cerrarMicro(id);
    var q = cola.filter(function (x) { return x.id === id })[0];
    if (q && $("autoSig").checked) { spotifyPausa(); terminar(q, true) }
  }
  function cerrarMicro(id) {
    var c = conexiones[id]; if (!c) return;
    try { c.pc.close() } catch (e) {} try { c.gain.disconnect() } catch (e) {}
    if (c.tag) { c.tag.srcObject = null }
    delete conexiones[id]; pintaMicros();
  }
  function pintaMicros() {
    var cont = $("micros"); cont.innerHTML = "";
    var ids = Object.keys(conexiones);
    if (!ids.length) { cont.appendChild(K.el("div", "mut", "Todavía no hay ningún micro conectado.")); return }
    ids.forEach(function (id) {
      var c = conexiones[id], d = K.el("div", "mic");
      var s = K.el("div", "slider"); s.appendChild(K.el("label", "", "🎤 " + c.nombre));
      var r = K.el("input"); r.type = "range"; r.min = 0; r.max = 200; r.value = Math.round(c.gain.gain.value * 100);
      r.oninput = function () { if (!c.mudo) c.gain.gain.value = r.value / 100 }; s.appendChild(r);
      var m = K.el("button", "btn vidrio pq", c.mudo ? "🔊" : "🔇"); m.onclick = function () { c.mudo = !c.mudo; c.gain.gain.value = c.mudo ? 0 : r.value / 100; m.textContent = c.mudo ? "🔊" : "🔇" };
      s.appendChild(m);
      var x = K.el("button", "btn vidrio pq", "✕"); x.title = "Colgar este micro"; x.onclick = function () { cerrarMicro(id); K.SENAL.doc(id).delete().catch(function () {}) }; s.appendChild(x);
      d.appendChild(s);
      var med = K.el("div", "medidor"), i = K.el("i"); med.appendChild(i); d.appendChild(med); c.barra = i;
      cont.appendChild(d);
    });
  }
  // nivel de voz (para la barra y para los efectos de la pantalla)
  var buf = new Uint8Array(512), nivelVoz = 0;
  setInterval(function () {
    var max = 0;
    Object.keys(conexiones).forEach(function (id) {
      var c = conexiones[id]; if (!c.an) return;
      c.an.getByteTimeDomainData(buf); var m = 0; for (var i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i] - 128));
      c.nivel = c.mudo ? 0 : m / 128; if (c.barra) c.barra.style.width = Math.min(100, c.nivel * 110) + "%";
      max = Math.max(max, c.nivel);
    });
    nivelVoz = max;
  }, 60);

  // ================= 6. Spotify (PKCE: sin claves secretas) =================
  var tok = {}, dispId = "", rep = { pos: 0, en: Date.now(), sonando: false, id: "" };
  try { tok = JSON.parse(localStorage.lkSpoti || "{}") } catch (e) {}
  try { $("clientId").value = localStorage.lkSpotiId || "" } catch (e) {}
  try { dispId = localStorage.lkSpotiDisp || "" } catch (e) {}
  function guardaTok() { try { localStorage.lkSpoti = JSON.stringify(tok) } catch (e) {} }
  function b64url(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") }
  $("conectar").onclick = function () {
    var id = $("clientId").value.trim(); if (!/^[0-9a-zA-Z]{20,64}$/.test(id)) { $("clientId").focus(); return }
    try { localStorage.lkSpotiId = id } catch (e) {}
    var a = new Uint8Array(48); crypto.getRandomValues(a); var ver = b64url(a);
    var est = b64url(crypto.getRandomValues(new Uint8Array(12)));
    sessionStorage.lkVer = ver; sessionStorage.lkEst = est;
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(ver)).then(function (h) {
      var p = new URLSearchParams({ response_type: "code", client_id: id, redirect_uri: REDIR, code_challenge_method: "S256", code_challenge: b64url(h), state: est,
        scope: "user-read-playback-state user-modify-playback-state user-read-currently-playing" });
      location.href = "https://accounts.spotify.com/authorize?" + p.toString();
    });
  };
  $("desconectar").onclick = function () { tok = {}; guardaTok(); pintaSpoti() };
  function spotifyInicio() {
    var p = new URLSearchParams(location.search);
    if (p.get("code") && p.get("state") === sessionStorage.lkEst) {
      var cuerpo = new URLSearchParams({ grant_type: "authorization_code", code: p.get("code"), redirect_uri: REDIR, client_id: localStorage.lkSpotiId, code_verifier: sessionStorage.lkVer });
      history.replaceState(null, "", location.pathname);
      fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: cuerpo })
        .then(function (r) { return r.json() }).then(function (j) {
          if (!j.access_token) throw new Error(j.error_description || j.error || "sin token");
          tok = { access: j.access_token, refresh: j.refresh_token, caduca: Date.now() + (j.expires_in - 60) * 1000 }; guardaTok(); pintaSpoti(); dispositivos();
        }).catch(function (e) { $("spotiInfo").textContent = "⚠️ " + e.message; pintaSpoti() });
    } else if (p.get("error")) { history.replaceState(null, "", location.pathname); alertaSpoti("⚠️ Spotify dijo: " + p.get("error")) }
    pintaSpoti(); if (tok.access) dispositivos();
    setInterval(leerReproduccion, 1000);
  }
  function alertaSpoti(t) { $("spotiInfo").textContent = t }
  function pintaSpoti() {
    var ok = !!tok.access; $("spotiSin").hidden = ok; $("spotiCon").hidden = !ok;
    $("chipSpoti").textContent = ok ? "conectado" : "sin conectar"; $("chipSpoti").className = "chip " + (ok ? "on" : "off");
  }
  var refrescando = null;
  function refrescar() {
    if (refrescando) return refrescando;
    refrescando = fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: tok.refresh, client_id: localStorage.lkSpotiId }) })
      .then(function (r) { return r.json() }).then(function (j) {
        refrescando = null;
        if (!j.access_token) { tok = {}; guardaTok(); pintaSpoti(); throw new Error("Vuelve a conectar Spotify") }
        tok.access = j.access_token; if (j.refresh_token) tok.refresh = j.refresh_token; tok.caduca = Date.now() + (j.expires_in - 60) * 1000; guardaTok();
      }, function (e) { refrescando = null; throw e });
    return refrescando;
  }
  function spotifyApi(metodo, ruta, cuerpo, otraVez) {
    if (!tok.access) return Promise.reject(new Error("Spotify sin conectar"));
    var antes = Date.now() > (tok.caduca || 0) ? refrescar() : Promise.resolve();
    return antes.then(function () {
      return fetch("https://api.spotify.com/v1" + ruta, { method: metodo, headers: { Authorization: "Bearer " + tok.access, "Content-Type": "application/json" }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    }).then(function (r) {
      if (r.status === 401 && !otraVez) return refrescar().then(function () { return spotifyApi(metodo, ruta, cuerpo, true) });
      if (r.status === 204 || r.status === 202) return null;
      return r.text().then(function (t) { var j = t ? JSON.parse(t) : null; if (!r.ok) { var e = new Error((j && j.error && j.error.message) || ("Error " + r.status)); e.status = r.status; throw e } return j });
    });
  }
  function dispositivos() {
    spotifyApi("GET", "/me/player/devices").then(function (j) {
      var s = $("disp"); s.innerHTML = ""; var lista = (j && j.devices) || [];
      if (!lista.length) { var o = K.el("option", "", "⚠️ Abre Spotify en este ordenador y pulsa 🔄"); o.value = ""; s.appendChild(o); return }
      lista.forEach(function (d) { var o = K.el("option", "", (d.type === "Computer" ? "💻 " : d.type === "Smartphone" ? "📱 " : "🔈 ") + d.name + (d.is_active ? " (activo)" : "")); o.value = d.id; s.appendChild(o) });
      if (!lista.some(function (d) { return d.id === dispId })) dispId = (lista.filter(function (d) { return d.is_active })[0] || lista.filter(function (d) { return d.type === "Computer" })[0] || lista[0]).id;
      s.value = dispId; try { localStorage.lkSpotiDisp = dispId } catch (e) {}
      var d = lista.filter(function (x) { return x.id === dispId })[0]; if (d && d.volume_percent != null) { $("volSpoti").value = d.volume_percent; $("volSpotiV").textContent = d.volume_percent + "%" }
    }).catch(function (e) { alertaSpoti("⚠️ " + e.message) });
  }
  $("recargarDisp").onclick = dispositivos;
  $("disp").onchange = function () { dispId = $("disp").value; try { localStorage.lkSpotiDisp = dispId } catch (e) {} if (dispId) spotifyApi("PUT", "/me/player", { device_ids: [dispId], play: false }).catch(function () {}) };
  $("volSpoti").oninput = function () { $("volSpotiV").textContent = $("volSpoti").value + "%" };
  $("volSpoti").onchange = function () { spotifyApi("PUT", "/me/player/volume?volume_percent=" + $("volSpoti").value + (dispId ? "&device_id=" + dispId : "")).catch(function (e) { alertaSpoti("⚠️ " + e.message) }) };

  var cancionPuesta = "";   // id del turno al que ya le pusimos la canción
  function ponerCancionDe(q, forzar) {
    if (!q || !q.cancion) return;
    if (!forzar && cancionPuesta === q.id) return;
    cancionPuesta = q.id;
    if (!tok.access) { alertaSpoti("⚠️ Conecta Spotify para que la canción suene sola."); return }
    spotifyApi("PUT", "/me/player/play" + (dispId ? "?device_id=" + dispId : ""), { uris: ["spotify:track:" + q.cancion.id], position_ms: 0 })
      .then(function () { alertaSpoti("▶ Sonando: " + q.cancion.titulo); rep = { pos: 0, en: Date.now(), sonando: true, id: q.cancion.id }; publicarRep(true) })
      .catch(function (e) { alertaSpoti(e.status === 404 ? "⚠️ No encuentro Spotify abierto. Ábrelo en el ordenador, pon cualquier canción un segundo y pulsa 🔄." : "⚠️ " + e.message); cancionPuesta = "" });
  }
  function spotifyPausa() { if (tok.access) spotifyApi("PUT", "/me/player/pause" + (dispId ? "?device_id=" + dispId : "")).catch(function () {}) }

  // posición de la canción: se lee cada segundo; a Firestore solo cuando cambia algo (para no gastar)
  var ultimoPublicado = null, leyendo = false, antesPos = 0;
  function leerReproduccion() {
    if (!tok.access || leyendo) return; leyendo = true;
    spotifyApi("GET", "/me/player").then(function (j) {
      leyendo = false;
      if (!j || !j.item) { rep = { pos: 0, en: Date.now(), sonando: false, id: "" }; publicarRep(); return }
      var nuevo = { pos: j.progress_ms || 0, en: Date.now(), sonando: !!j.is_playing, id: j.item.id, dur: j.item.duration_ms };
      // ¿se ha acabado la canción del que canta?
      var a = actual();
      if (a && a.estado === "cantando" && a.cancion && rep.id === a.cancion.id && $("autoSig").checked) {
        var fin = (nuevo.id !== a.cancion.id && antesPos > (a.cancion.dur || 1e9) - 6000) || (nuevo.id === a.cancion.id && !nuevo.sonando && nuevo.pos === 0 && antesPos > 20000);
        if (fin) { spotifyPausa(); terminar(a, true); }
      }
      antesPos = nuevo.id === (a && a.cancion && a.cancion.id) ? nuevo.pos : antesPos;
      rep = nuevo; publicarRep();
      $("spotiInfo").textContent = (nuevo.sonando ? "▶ " : "⏸ ") + j.item.name + " · " + Math.floor(nuevo.pos / 60000) + ":" + String(Math.floor(nuevo.pos / 1000) % 60).padStart(2, "0");
    }).catch(function (e) { leyendo = false; if (e.status !== 429) alertaSpoti("⚠️ " + e.message) });
  }
  function publicarRep(forzar) {
    var u = ultimoPublicado, previsto = u ? K.posicion(u) : 0;
    var cambia = forzar || !u || u.sonando !== rep.sonando || u.id !== rep.id || Math.abs(previsto - rep.pos) > 1200;
    if (!cambia) return;
    ultimoPublicado = { pos: rep.pos, en: rep.en, sonando: rep.sonando, id: rep.id };
    guardaEstado({ rep: ultimoPublicado });
  }

  // ================= 7. QR =================
  function prepararQR() {
    var c = $("qr"); LumiQR.dibuja(c.getContext("2d"), 0, 0, c.width, K.URL_KARAOKE);
    var g = $("qrG"); LumiQR.dibuja(g.getContext("2d"), 0, 0, g.width, K.URL_KARAOKE);
    $("qrImg").src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(LumiQR.svg(K.URL_KARAOKE));
  }
  $("qrGrandeB").onclick = function () { $("qrGrande").hidden = false; try { $("qrGrande").requestFullscreen() } catch (e) {} };
  $("qrGrande").onclick = function () { $("qrGrande").hidden = true; if (document.fullscreenElement) document.exitFullscreen().catch(function () {}) };
  $("qrPrint").onclick = function () { window.print() };

  // ================= 8. mandar todo a las pantallas (mismo ordenador) y al Láser Show =================
  var ultimoLaser = 0;
  function enviarAPantallas() {
    var a = actual(), sig = esperando()[0];
    var msg = { tipo: "lumi-karaoke", actual: a ? { nombre: a.nombre, cancion: a.cancion, estado: a.estado } : null, siguiente: sig ? { nombre: sig.nombre } : null,
      rep: rep, letra: letra, nivel: nivelVoz, qr: EST.qr, efectos: EST.efectos, flashes: EST.flashes, url: K.URL_KARAOKE, enviado: Date.now() };
    if (K.canal) try { K.canal.postMessage(msg) } catch (e) {}
    if (window.opener && !window.opener.closed) {
      try { window.opener.postMessage(msg, "*"); ultimoLaser = Date.now() } catch (e) {}
    }
    $("laserEstado").textContent = window.opener && !window.opener.closed ? "conectado ✅" : "no conectado";
  }
})();
