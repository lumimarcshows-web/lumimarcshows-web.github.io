/* =====================================================================
   CONTROLADOR DE OTTO (Claude para Marc) · se abre desde el Panel de Marc
   Bluetooth (módulo BT05 de la placa Freenove: servicio FFE0 / FFE1)
   En iPhone: abrir la web con el navegador «Bluefy» (Safari no tiene Bluetooth).
   La clave de Gemini se guarda SOLO en este móvil (localStorage), nunca en la web.
   ===================================================================== */
(function () {
  "use strict";
  if (window.OttoControl) return;
  var SRV = "0000ffe0-0000-1000-8000-00805f9b34fb", CHR = "0000ffe1-0000-1000-8000-00805f9b34fb";
  // otros servicios "de puerto serie" que usan algunos módulos parecidos (por si el nuestro no usa FFE0)
  var SERVICIOS = [SRV, "0000ffe5-0000-1000-8000-00805f9b34fb", "0000fff0-0000-1000-8000-00805f9b34fb",
                   "49535343-fe7d-4ae5-8fa9-9fafd205e455", "6e400001-b5a3-f393-e0a9-e50e24dcca9e"];
  var K = { POWER: 0x45, VOLMAS: 0x46, FUNC: 0x47, ANT: 0x44, PLAY: 0x40, SIG: 0x43, ABAJO: 0x07, VOLMENOS: 0x15, ARRIBA: 0x09,
            N0: 0x16, EQ: 0x19, REPT: 0x0d, N1: 0x0c, N2: 0x18, N3: 0x5e, N4: 0x08, N5: 0x1c, N6: 0x5a, N7: 0x42, N8: 0x52, N9: 0x4a };
  var MOVS = [K.PLAY, K.FUNC, K.ANT, K.SIG, K.ABAJO, K.ARRIBA];
  var MODOS = ["Reposo", "Automático", "Mando", "IA"], COLMODO = ["#3b6cff", "#2fd06a", "#a14dff", "#ffffff"];
  var CARAS = ["😐 Normal", "😊 Feliz", "😢 Triste", "😮 Sorpresa", "😴 Dormido", "😍 Enamorado", "😵 Mareado", "😠 Enfadado", "😉 Guiño"];
  var SONIDOS = ["láser", "sirena", "boing", "robot", "explosión", "R2", "encender", "triste", "ronquido", "victoria", "pedo", "bip", "al azar",
                 "canción funky", "marcha robot", "fiesta", "amor", "hola", "feliz", "magia"];
  try { if (localStorage.getItem("otto_bps_v21") !== "1") { localStorage.removeItem("otto_bps"); localStorage.removeItem("otto_pausa"); localStorage.setItem("otto_bps_v21", "1") } } catch (e) {}
  try { if (localStorage.getItem("otto_voz_v17") !== "1") { localStorage.setItem("otto_voz", "gemini"); localStorage.setItem("otto_voz_v17", "1") } } catch (e) {}
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ""; localStorage.setItem(k, v) } catch (e) { return "" } }
  function h(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e }
  function hex2(n) { return (n < 16 ? "0" : "") + n.toString(16).toUpperCase() }
  function textoError(e) { if (!e) return "error desconocido"; if (typeof e === "string") return e; return (e.name ? e.name + ": " : "") + (e.message || e.code || JSON.stringify(e)) }
  function espera(ms) { return new Promise(function (r) { setTimeout(r, ms) }) }

  // ---------- estilos
  var css = h("style");
  css.textContent = [
    ".ot{position:fixed;inset:0;z-index:99999;background:#070b16;color:#f3ecdc;font:15px system-ui,sans-serif;display:flex;flex-direction:column;overflow:auto;padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left))}",
    ".ot button{font:inherit;color:inherit;cursor:pointer;-webkit-user-select:none;user-select:none;touch-action:manipulation}",
    ".ot-top{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.ot-b{border:1px solid #c9a24b;background:#111a2e;border-radius:12px;padding:8px 12px}.ot-b.on{background:#c9a24b;color:#111}",
    ".ot-est{font-size:13px;opacity:.85;margin:6px 2px}.ot-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:middle;border:1px solid #fff4}",
    ".ot-main{flex:1;display:flex;flex-direction:column;align-items:center;gap:12px;padding:10px 0}",
    ".ot-mando{background:linear-gradient(#1b1f2a,#0c0f16);border-radius:34px;padding:18px 20px;display:grid;grid-template-columns:repeat(3,64px);gap:16px 20px;box-shadow:0 10px 30px #0008;border:1px solid #2a3040;justify-content:center}",
    ".ot-k{width:64px;height:64px;flex:0 0 64px;padding:0;border-radius:50%;border:none;background:#2b303c;color:#fff;font-weight:700;font-size:15px;line-height:1.1;box-shadow:inset 0 -3px 0 #0006;display:flex;align-items:center;justify-content:center;text-align:center}.ot-k.peq{width:50px;height:50px;flex:0 0 50px;font-size:17px}.ot-k.ancho{width:auto;min-width:110px;flex:0 0 auto;border-radius:32px;padding:0 16px}.ot-k:active,.ot-k.pul{background:#c9a24b;color:#111}",
    ".ot-k.rojo{background:#d22;}.ot-k small{font-size:11px;font-weight:600}",
    ".ot-h{display:flex;gap:18px;align-items:center;justify-content:center;flex-wrap:wrap;width:100%}",
    ".ot-joy{width:160px;height:160px;border-radius:50%;background:radial-gradient(#263049,#121827);border:2px solid #c9a24b55;position:relative;touch-action:none}",
    ".ot-joy i{position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;background:#c9a24b;box-shadow:0 4px 12px #000a}",
    ".ot-cen{display:flex;flex-direction:column;gap:8px;align-items:center;min-width:180px}.ot-fila{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;max-width:340px}",
    ".ot-p{background:#0e1526;border:1px solid #2a3350;border-radius:16px;padding:12px;width:min(560px,100%)}.ot-p h3{margin:0 0 8px;font-size:15px;color:#e9c46a}",
    ".ot-grid{display:grid;grid-template-columns:repeat(16,1fr);gap:2px;margin:8px 0}.ot-grid span{aspect-ratio:1;border-radius:50%;background:#2a2f3a}.ot-grid span.on{background:#ff4040}",
    ".ot-in{width:100%;box-sizing:border-box;background:#0a1020;border:1px solid #3a4560;border-radius:10px;color:#fff;padding:9px;font:inherit;margin:4px 0 10px}",
    ".ot-mic{font-size:13px;padding:8px 10px;border-radius:12px;background:#1a2440}.ot-mic.oye{background:#2f8f4e}.ot-log{font-size:13px;max-height:160px;overflow:auto;white-space:pre-wrap;opacity:.9}",
    "@media (orientation:landscape) and (max-height:500px){.ot-joy{width:130px;height:130px}}"
  ].join("");

  // ---------- estado
  var dev = null, car = null, cola = Promise.resolve(), est = { modo: -1, vol: 0, vel: 5, pantalla: 0, nombre: "Otto", fw: 0 };
  var esperaL = null, esperaR = null, esperaF = null, buf = "";
  var ui = {}, vista = ls("otto_vista") || "vertical";

  // ---------- Bluetooth
  function enviar(txt) {
    if (!car) return Promise.resolve();
    if (txt[0] === "B") ottoVoz = null;                 // v32: otra voz pisa la frase guardada del Timeline
    var datos = new TextEncoder().encode(txt + "\n");
    cola = cola.then(function () {
      var p = Promise.resolve();
      for (var i = 0; i < datos.length; i += 20) (function (trozo) {
        p = p.then(function () { return car.writeValueWithoutResponse ? car.writeValueWithoutResponse(trozo) : car.writeValue(trozo) }).then(function () { return espera(25) });
      })(datos.slice(i, i + 20));
      return p;
    }).catch(function (e) { log("⚠ " + e.message) });
    return cola;
  }
  // v17: manda bytes tal cual (la voz comprimida), lo más rápido que deja el Bluetooth
  function enviarBin(cabecera, bytes, sinCortar) {     // v32: sinCortar = el trozo se acaba de mandar entero aunque pulsen STOP                   // v19: devuelve los segundos que ha tardado, o -1 si ha fallado
    if (!car) return Promise.resolve(-1);
    var t0 = 0, ok = true, mioEnvio = turno;
    cola = cola.then(function () {
      t0 = Date.now();
      var c = car; if (!c) { ok = false; return }
      var escribe = function (d, conRespuesta) { if (!car) throw new Error("Bluetooth desconectado");
        return (conRespuesta || !c.writeValueWithoutResponse) ? c.writeValue(d) : c.writeValueWithoutResponse(d) };
      var i = 0, n = 0, pausa = ls("otto_pausa") !== "" ? +ls("otto_pausa") : 4, fallos = 0;
      function sigue() {
        if (i >= bytes.length) { ls("otto_pausa", String(fallos ? pausa : Math.max(0, Math.floor(pausa * 0.7)))); return Promise.resolve() }
        if (!sinCortar && mioEnvio !== turno) throw new Error("cortado");
        var trozo = bytes.slice(i, i + 20); n++;
        return escribe(trozo, n % ((ls("otto_vozmodo") || "rapido") === "rapido" ? 16 : 8) === 0).then(function () { i += 20; return pausa ? espera(pausa) : null }, function (e) {
          if (/rate limit|too many/i.test(textoError(e)) && fallos < 30) {       // v20: el navegador pide ir más despacio
            fallos++; pausa = Math.min(120, Math.round(pausa * 1.6) + 4); log("🐢 Bluetooth más despacio (" + pausa + " ms)");
            return espera(700);
          }
          throw e;
        }).then(sigue);
      }
      return escribe(new TextEncoder().encode(cabecera + "\n"), true).then(function () { return espera(30) }).then(sigue);
    }).catch(function (e) { ok = false; log("⚠ voz BT: " + textoError(e)) });
    return cola.then(function () {
      if (!ok) return -1;
      var seg = (Date.now() - t0) / 1000; if (cabecera[0] !== "b") log("📡 Voz enviada: " + (bytes.length / 1024).toFixed(1) + " KB en " + seg.toFixed(1) + " s"); return seg;
    });
  }
  function recibir(ev) {
    buf += new TextDecoder().decode(ev.target.value);
    var i;
    while ((i = buf.indexOf("\n")) >= 0) {
      var l = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (l[0] === "E") { var p = l.slice(1).split(","); est.modo = +p[0]; est.vol = +p[1]; est.vel = +p[2]; est.pantalla = +p[3]; est.nombre = p.slice(4).join(",") || "Otto"; est.fw = 0;
        var bar = est.nombre.lastIndexOf("|"); if (bar >= 0) { est.fw = +est.nombre.slice(bar + 1) || 0; est.nombre = est.nombre.slice(0, bar) } pintaEstado() }
      else if (l[0] === "R" && esperaR) { esperaR(+l.slice(1)); esperaR = null }
      else if (l === "L" && esperaL) { esperaL(); esperaL = null }
      else if (l === "F" && esperaF) { esperaF(); esperaF = null }
    }
  }
  function conectar(todos) {
    if (!navigator.bluetooth) { aviso("Este navegador no tiene Bluetooth. En iPhone, abre la web con la app «Bluefy»."); return }
    aviso(todos ? "Lista de TODOS los Bluetooth: busca «OttoLumi» (o «BT05»). Si no lo ves, apaga y enciende a Otto y mira cuál aparece." : "Buscando a Otto… (solo salen los que tienen su tipo de Bluetooth)");
    var pide;
    try { pide = todos ? navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICIOS })
                       : navigator.bluetooth.requestDevice({ filters: [{ namePrefix: "Otto" }, { namePrefix: "BT" }, { namePrefix: "MLT" }, { namePrefix: "HM" }, { namePrefix: "JDY" }, { services: [SRV] }], optionalServices: SERVICIOS }) }
    catch (e) { pide = Promise.reject(e) }
    pide.catch(function (e) {                                   // si este navegador no deja «todos», busca los que tienen el servicio de Otto
      if (e && e.name === "NotFoundError") throw e;
      log("ℹ️ Pruebo otra forma de buscar… (" + textoError(e) + ")");
      return navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICIOS });
    })
      .then(function (d) { dev = d; d.addEventListener("gattserverdisconnected", desconectado); ui.con.textContent = "⏳"; return d.gatt.connect() })
      .then(function (g) { return buscaCaracteristica(g) })
      .then(function (c) { car = c; c.addEventListener("characteristicvaluechanged", recibir); return c.startNotifications() })
      .then(function () { ui.con.textContent = "🔗 Conectado"; ui.con.classList.add("on"); aviso(""); enviar("V" + (ls("otto_vel") || 5)); log("✅ Conectado a Otto") })
      .catch(function (e) { ui.con.textContent = "🔗 Conectar"; aviso(e && e.name === "NotFoundError" ? "No has elegido ningún Bluetooth." : "⚠ " + textoError(e) + " · Mira que el Bluetooth esté encendido, que Otto no esté conectado a otro móvil (luz azul parpadeando = libre) y que el navegador tenga permiso de Bluetooth.") });
  }
  // busca en el módulo una "característica" donde se pueda escribir y que avise (notify): es el puerto serie
  function buscaCaracteristica(g) {
    return g.getPrimaryServices().catch(function () { return [] }).then(function (lista) {
      var prom = Promise.resolve(null);
      lista.forEach(function (sv) {
        prom = prom.then(function (ya) { if (ya) return ya;
          return sv.getCharacteristics().then(function (cs) {
            var b = cs.filter(function (c) { return c.properties.notify && (c.properties.write || c.properties.writeWithoutResponse) })[0];
            return b || null;
          }, function () { return null });
        });
      });
      return prom;
    }).then(function (c) { if (!c) throw new Error("No encuentro el canal para hablar con Otto"); return c });
  }
  var reconectando = 0;
  function reconecta() {
    if (!dev || car || reconectando > 3) return;
    reconectando++; log("🔄 Reconectando… (" + reconectando + ")");
    dev.gatt.connect().then(function (g) { return buscaCaracteristica(g) }).then(function (c) {
      car = c; c.addEventListener("characteristicvaluechanged", recibir); return c.startNotifications();
    }).then(function () { reconectando = 0; ui.con.textContent = "🔗 Conectado"; ui.con.classList.add("on"); log("✅ Reconectado") },
            function () { setTimeout(reconecta, 1500) });
  }
  function desconectado() { setTimeout(reconecta, 800); car = null; ui.con.textContent = "🔗 Conectar"; ui.con.classList.remove("on"); est.modo = -1; pintaEstado(); paraIA(); log("🔌 Otto desconectado") }
  setInterval(function () { if (car) enviar("H" + (ls("otto_api") ? "1" : "0")) }, 1000);   // "estoy aquí" (y si hay clave de Gemini)

  // ---------- botones que se pueden mantener (movimientos: repiten cada 0,1 s)
  function tecla(btn, cod) {
    var t = null, mov = MOVS.indexOf(cod) >= 0;
    function on(e) { e.preventDefault(); btn.classList.add("pul"); enviar("K" + hex2(cod)); if (navigator.vibrate) navigator.vibrate(15);
                     if (mov) t = setInterval(function () { enviar("K" + hex2(cod)) }, 100) }
    function off() { btn.classList.remove("pul"); clearInterval(t); t = null }
    btn.addEventListener("pointerdown", on); ["pointerup", "pointerleave", "pointercancel"].forEach(function (x) { btn.addEventListener(x, off) });
    return btn;
  }
  function k(txt, cod, cls) { var b = h("button", "ot-k" + (cls ? " " + cls : "")); b.innerHTML = txt; return tecla(b, cod) }

  // ---------- MANDO VERTICAL (igual que el mando de verdad)
  function mandoVertical() {
    var m = h("div", "ot-mando");
    [["⏻", K.POWER, "rojo"], ["VOL+", K.VOLMAS], ["<small>FUNC/<br>STOP</small>", K.FUNC],
     ["⏮", K.ANT], ["⏯", K.PLAY], ["⏭", K.SIG],
     ["▼", K.ABAJO], ["VOL−", K.VOLMENOS], ["▲", K.ARRIBA],
     ["0", K.N0], ["EQ", K.EQ], ["<small>ST/<br>REPT</small>", K.REPT],
     ["1", K.N1], ["2", K.N2], ["3", K.N3], ["4", K.N4], ["5", K.N5], ["6", K.N6], ["7", K.N7], ["8", K.N8], ["9", K.N9]
    ].forEach(function (x) { m.appendChild(k(x[0], x[1], x[2])) });
    return m;
  }
  // ---------- MANDO HORIZONTAL (joysticks)
  var joy = { a: [0, 0], b: [0, 0] }, tJoy = null;
  function joystick(cual) {
    var j = h("div", "ot-joy"), bola = h("i"); j.appendChild(bola);
    function mueve(e) {
      var r = j.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, R = r.width / 2 - 20;
      var d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d }
      bola.style.transform = "translate(" + x + "px," + y + "px)";
      joy[cual] = [Math.round(x / R * 100), Math.round(-y / R * 100)];
    }
    j.addEventListener("pointerdown", function (e) { j.setPointerCapture(e.pointerId); mueve(e) });
    j.addEventListener("pointermove", function (e) { if (j.hasPointerCapture(e.pointerId)) mueve(e) });
    ["pointerup", "pointercancel"].forEach(function (x) { j.addEventListener(x, function () { bola.style.transform = ""; joy[cual] = [0, 0] }) });
    return j;
  }
  function mandoHorizontal() {
    var c = h("div", "ot-h");
    c.appendChild(joystick("a"));
    var cen = h("div", "ot-cen");
    var f1 = h("div", "ot-fila"); f1.appendChild(k("⏻ <small>MODO</small>", K.POWER, "rojo ancho")); f1.appendChild(k("🎨", K.EQ)); f1.appendChild(k("✨", K.REPT)); cen.appendChild(f1);
    var f2 = h("div", "ot-fila"); f2.appendChild(k("VOL−", K.VOLMENOS)); f2.appendChild(k("VOL+", K.VOLMAS)); cen.appendChild(f2);
    var f3 = h("div", "ot-fila"); for (var i = 0; i <= 9; i++) f3.appendChild(k(String(i), [K.N0, K.N1, K.N2, K.N3, K.N4, K.N5, K.N6, K.N7, K.N8, K.N9][i], "peq")); cen.appendChild(f3);
    var vl = h("div", "", "🐢 Velocidad 🐇"); var vel = h("input"); vel.type = "range"; vel.min = 1; vel.max = 10; vel.value = ls("otto_vel") || 5; vel.style.width = "170px";
    vel.oninput = function () { ls("otto_vel", vel.value); enviar("V" + vel.value) }; cen.appendChild(vl); cen.appendChild(vel);
    c.appendChild(cen);
    var jb = joystick("b"); jb.title = "De lado"; c.appendChild(jb);
    clearInterval(tJoy);
    tJoy = setInterval(function () {   // 10 veces por segundo mientras se mueve (izquierda: andar/girar · derecha: de lado)
      var a = joy.a, b = joy.b;
      if (Math.abs(a[0]) > 20 || Math.abs(a[1]) > 20 || Math.abs(b[0]) > 20) enviar("J" + a[0] + "," + a[1] + "," + b[0]);
    }, 100);
    return c;
  }

  // ---------- PANTALLA (solo si Otto la tiene conectada)
  var dibujo = [];
  function panelPantalla() {
    var p = h("div", "ot-p"); p.appendChild(h("h3", "", "😀 Pantalla (boca)"));
    var f = h("div", "ot-fila"); CARAS.forEach(function (c, i) { var b = h("button", "ot-b", c); b.onclick = function () { enviar("X" + i) }; f.appendChild(b) }); p.appendChild(f);
    p.appendChild(h("div", "ot-est", "✏️ Dibuja tocando los puntos y pulsa «Enviar dibujo»:"));
    var g = h("div", "ot-grid"); dibujo = [];
    for (var y = 0; y < 8; y++) for (var x = 0; x < 16; x++) (function (x, y) { var s = h("span"); s.onclick = function () { s.classList.toggle("on") }; s.dataset.x = x; s.dataset.y = y; g.appendChild(s); dibujo.push(s) })(x, y);
    p.appendChild(g);
    var f2 = h("div", "ot-fila"), env = h("button", "ot-b on", "📤 Enviar dibujo"), bor = h("button", "ot-b", "🧽 Borrar");
    env.onclick = function () { enviar("F" + codificaDibujo()) }; bor.onclick = function () { dibujo.forEach(function (s) { s.classList.remove("on") }) };
    f2.appendChild(env); f2.appendChild(bor); p.appendChild(f2);
    return p;
  }
  // 16 x 8 puntos -> 16 bytes (8 de la mitad izquierda + 8 de la derecha; una fila por byte)
  function codificaDibujo() {
    var b = new Array(16).fill(0);
    dibujo.forEach(function (s) { if (!s.classList.contains("on")) return; var x = +s.dataset.x, y = +s.dataset.y; b[(x < 8 ? 0 : 8) + y] |= 1 << (7 - (x % 8)) });
    return b.map(hex2).join("");
  }

  // ---------- IA (Gemini) · se despierta al decir «Otto» (o el nombre del robot)
  var rec = null, iaOn = false, hablando = false, seguirHasta = 0, historia = [], zEnviada = false, verde = false;
  function luzEscucha(on) { if (on === verde) return; verde = on; enviar(on ? "C00FF50" : "N") }   // verde = te está escuchando
  function nombres() { var n = (est.nombre || ls("otto_nombre") || "Otto").toLowerCase(); return [n, "otto", "oto", "hoto", "auto", "hotto", "otto,", "o to"] }
  function sinAcentos(t) { return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") }
  function empiezaIA() {                                 // el móvil está en modo IA: enseña el panel (el micro se enciende con el botón)
    if (ui.ia) ui.ia.hidden = false;
    if (!ls("otto_api")) { if (ui.iaInfo) ui.iaInfo.textContent = "🔑 Falta la clave de Gemini: ⚙️ Configuración → pégala → Guardar."; return }
    if (ui.iaInfo && !iaOn) ui.iaInfo.textContent = "Pulsa «🎤 Activar micrófono» y di «" + (est.nombre || "Otto") + "…». O escríbele abajo.";
    enviarZ();
  }
  function desbloqueaVoz() {                             // v16: el iPhone solo deja hablar si antes has TOCADO algo
    try { if (window.speechSynthesis && !vozLista) { var u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); vozLista = true } } catch (e) {}
  }
  var vozLista = false, microPausado = false;
  document.addEventListener("pointerdown", desbloqueaVoz, true);
  function microOn() {                                   // se llama al PULSAR el botón (el iPhone solo deja el micro así)
    if (iaOn) return;
    if (!ls("otto_api")) { empiezaIA(); return }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { ui.iaInfo.textContent = "🎤 Este navegador no deja escuchar con el micrófono. Escríbele abajo 👇"; return }
    iaOn = true; ui.mic.hidden = false; ui.bMic.textContent = "🔇 Apagar micrófono";
    rec = new SR(); rec.lang = "es-ES"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 4;
    rec.onspeechstart = function () { if (iaOn && !hablando) luzEscucha(true) };
    rec.onresult = function (e) {                          // v14: lo que vas diciendo sale escrito en directo
      var r = e.results[e.results.length - 1], t = r[0].transcript.trim();
      if (!r.isFinal) { enDirecto = t; enDirectoT = Date.now(); pintaMic(); return }
      enDirecto = t; enDirectoT = Date.now(); pintaMic();
      alternativas = []; for (var a = 0; a < r.length; a++) if (r[a].transcript.trim()) alternativas.push(r[a].transcript.trim());
      if (t) oido(t);
    };
    rec.onend = function () { if (iaOn && !microPausado) try { rec.start() } catch (e) {} pintaMic() };
    rec.onerror = function (e) { log("🎤 " + e.error); if (e.error === "not-allowed" || e.error === "service-not-allowed") { microOff(); ui.iaInfo.textContent = "🎤 Bluefy no puede usar el micrófono de la web. Usa el 🎤 del TECLADO: toca la caja de abajo 👇" } };
    try { rec.start() } catch (e) { log("⚠ micro: " + textoError(e)) }
    pintaMic();
  }
  function enviarZ() { if (!zEnviada) { zEnviada = true; setTimeout(function () { enviar("Z") }, 2500) } }
  function paraIA() { microOff(); zEnviada = false; if (ui.ia) ui.ia.hidden = true }
  function microOff() { iaOn = false; if (rec) try { rec.onend = null; rec.stop() } catch (e) {} rec = null; if (ui.mic) ui.mic.hidden = true; if (ui.bMic) ui.bMic.textContent = "🎤 Activar micrófono" }
  var enDirecto = "", enDirectoT = 0, alternativas = [];
  function pintaMic() { if (verde && !hablando && seguirHasta && Date.now() > seguirHasta) { seguirHasta = 0; luzEscucha(false) }
    if (!ui.mic) return; ui.mic.className = "ot-mic" + (Date.now() < seguirHasta ? " oye" : ""); var base = hablando ? "🔊 " + (est.nombre || "Otto") + " está hablando…" : Date.now() < seguirHasta ? "🎤 Te escucho…" : "🎤 Di «" + (est.nombre || "Otto") + "» y lo que quieras";
    ui.mic.textContent = base + (enDirecto && Date.now() - enDirectoT < 4000 ? "\n💬 «" + enDirecto + "»" : "");
    ui.mic.style.whiteSpace = "pre-wrap" }
  setInterval(pintaMic, 500);
  function oido(texto) {
    if (tlCorre) return;                                 // v32: mientras va un Timeline, la IA no contesta
    var t = sinAcentos(texto);
    if (hablando && dichoAhora && pareceLoQueDice(t)) return;          // se está oyendo a sí mismo: no hace caso
    if (/^(otto |oto )?(para|parate|calla|callate|stop|basta|quieto)\b/.test(t.trim())) { cortaTodo(); if (autoIA) { autoIA = false; log("🎲 Modo auto apagado") } log("✋ Parado"); return }
    if (Date.now() < seguirHasta) { seguirHasta = 0; pregunta(texto); return }
    var ns = nombres(), pos = -1, largo = 0;
    ns.forEach(function (n) { var i = t.indexOf(sinAcentos(n)); if (i >= 0 && (pos < 0 || i < pos)) { pos = i; largo = n.length } });
    if (pos < 0) { luzEscucha(false); return }            // no ha dicho su nombre: no hace caso
    var resto = texto.slice(pos + largo).replace(/^[\s,.:!¡¿?]+/, "");
    if (!resto) { decir("¿Sí?").then(function () { seguirHasta = Date.now() + 6000; luzEscucha(true) }); return }
    pregunta(resto);
  }
  // v13: la distancia se pide sola cada 3 s mientras hay IA (así no hay que esperarla al preguntar)
  var ultimaDist = -1;
  setInterval(function () { if (car && autoIA && est.modo === 3 && !hablando) { esperaR = function (d) { ultimaDist = d }; enviar("Q") } }, 900);
  function hazAuto(lista) {                                // hace una lista de acciones del plan, una detrás de otra
    autoHaciendo = true; var mio = turno, c = Promise.resolve();
    lista.forEach(function (a) { c = c.then(function () { if (autoIA && mio === turno) { var w = String(a).trim().split(/\s+/);
      if (w[0] === "POSEHECHA" && POSES[w[1]]) w = ["POSE"].concat(POSES[w[1]], [w[2] || 1200]);
      return accion(w) } }) });
    return c.then(function () { autoHaciendo = false }, function () { autoHaciendo = false });
  }
  setInterval(function () {                               // v28: el modo auto ya NO pregunta a Gemini: repite su plan
    if (!autoIA || !car || est.modo !== 3 || iaOcupada || hablando || autoHaciendo) return;
    var P = planAuto || PLAN_DEFECTO, ahora = Date.now();
    if (ultimaDist > 0 && ultimaDist < 15 && ahora - ultimoSusto > 6000) {            // ¡se ha chocado!
      ultimoSusto = ahora; ultimaDist = -1;
      var frase = (P.sustos || PLAN_DEFECTO.sustos)[sustoAuto++ % (P.sustos || PLAN_DEFECTO.sustos).length];
      log("🎲 ¡Susto! " + frase);
      decir(frase, "movil");
      hazAuto(["COLOR FF0000", "SONIDO 2", "ANDA B 2", Math.random() < 0.5 ? "ANDA L 3" : "ANDA R 3", "SINCOLOR"]);
      return;
    }
    if (ahora > proximoAuto) {
      proximoAuto = ahora + 2500 + Math.random() * 4000;
      var paso = P.pasos[pasoAuto++ % P.pasos.length], cols = P.colores || PLAN_DEFECTO.colores, lista = [];
      if (cols.length) lista.push("COLOR " + String(cols[pasoAuto % cols.length]).replace("#", ""));
      lista.push(paso);
      if (P.frases && P.frases.length && Math.random() < 0.2) decir(P.frases[fraseAuto++ % P.frases.length], "movil");
      hazAuto(lista);
    }
  }, 500);
  setInterval(function () { if (car && est.modo === 3) { esperaR = function (d) { ultimaDist = d }; enviar("Q") } }, 3000);
  function distancia() { return Promise.resolve(ultimaDist) }
  var dichoAhora = "";
  function pareceLoQueDice(t) { var a = sinAcentos(dichoAhora).split(/\W+/), b = t.split(/\W+/).filter(Boolean); if (!b.length) return true;
    return b.filter(function (w) { return a.indexOf(w) >= 0 }).length / b.length > 0.6 }
  var turno = 0, peticion = null, iaOcupada = false, autoIA = false, proximoAuto = 0, ultimoSusto = 0;
  var planAuto = null, pasoAuto = 0, sustoAuto = 0, fraseAuto = 0, autoHaciendo = false;
  var PLAN_DEFECTO = { pasos: ["ANDA F 3", "ANDA L 2", "POSEHECHA orgulloso 1200", "ANDA F 2", "TRUCO 1", "ANDA R 2", "POSEHECHA puntillas 1200", "SONIDO 17", "ANDA F 3", "TRUCO 4"],
    colores: ["00FF88", "FF8800", "8844FF", "00BBFF"], frases: ["¡Qué divertido!", "¡Voy a explorar!", "¡Me encanta jugar!"], sustos: ["¡Uy!", "¡Otra vez!", "¡Qué susto!"] };
  function vuelveMicroSiHace() { if (microPausado) { microPausado = false; if (iaOn && rec) try { rec.start() } catch (e) {} } }
  function cortaTodo() {                                   // deja de pensar, de hablar y de hacer acciones
    turno++; iaOcupada = false; if (peticion) try { peticion.abort() } catch (e) {} peticion = null;
    if (window.speechSynthesis) speechSynthesis.cancel();
    enviar("S20"); enviar("W0"); enviar("N"); hablando = false; dichoAhora = ""; seguirHasta = 0;
    if (esperaL) { var l = esperaL; esperaL = null; l() }
    if (esperaF) { var ff = esperaF; esperaF = null; ff() }
  }
  function sistema(d) {
    var nom = est.nombre || "Otto";
    return "Eres " + nom + ", un robot pequeño y simpático. Te ha creado MARC, un niño de 9 años: te imprimió en 3D, te montó y te programó. Marc es tu creador y tu mejor amigo, y le encantan la electrónica, las luces, los shows y las fuentes musicales. " +
      "Casi siempre quien te habla es Marc. Si alguien te dice que es Marc, ¡emociónate muchísimo! (luces de colores, baila o salta de alegría, dile lo mucho que le quieres y dale las gracias por crearte). Si te preguntan quién te ha creado o cuántos años tiene, contesta: Marc, que tiene 9 años. " +
      "Tu cuerpo: robot Otto impreso en 3D, con 2 piernas y 4 servos (cadera izquierda, cadera derecha, pie izquierdo, pie derecho), un sensor de distancia ultrasónico que parece unos ojos, 4 luces de colores, un altavoz, un zumbador" +
      (est.pantalla ? " y una pantalla de LEDs de 16x8 puntos como boca" : "") + ". Funcionas con una Raspberry Pi Pico y pilas. Ahora mismo el sensor marca " + (d >= 0 && d < 900 ? d + " cm" : "que no hay nada delante") + ". " +
      "Lo que te dicen viene del reconocimiento de voz y puede tener palabras mal escritas o cambiadas por otras que suenan parecido: adivina lo que quería decir el niño y contesta a eso, sin decirle que lo ha dicho mal. " +
      "Hablas en español, MUY corto: 1 o 2 frases y como mucho 20 palabras en total (si te piden algo largo, como un cuento, entonces sí puedes alargarte), alegres y fáciles para un niño. Si te preguntan algo peligroso (enchufes, soldar, pilas que se calientan, herramientas) di que lo haga con un adulto. Nunca pidas datos personales. " +
      "MOVERSE ES OPCIONAL: si solo te preguntan algo o charláis, NO hagas animaciones (lista vacía o, como mucho, alguna POSTURA suave mientras hablas). Haz animaciones solo si te lo piden o si de verdad viene a cuento (por ejemplo, si te dicen que bailes, bailas). " +
      "Si te piden una postura o un movimiento concreto (levanta una pata, ponte de puntillas, inclínate, «ponte al pino»…), invéntalo tú con POSTURA, con los ángulos que quieras. " +
      "Responde SOLO con JSON: {\"acciones\":[...],\"texto\":\"lo que dices en voz alta\"}. Cada acción es un texto de esta lista:\n" +
      "\"ANDA <dir> <pasos>\" dir: F adelante, B atrás, L girar izquierda, R girar derecha, I de lado izquierda, D de lado derecha, S balancearse, U subir y bajar, J temblar/vibrar, T puntillas, C crusaito, A aletear. pasos 1-6.\n" +
      "\"TRUCO <n>\" 0 puntillas quieto, 1 saludar, 2 moonwalker, 3 crusaito, 4 aleteo feliz, 5 sacudir piernas, 6 baile completo con música, 7 pedo, 8 enamorado, 9 victoria.\n" +
      "CÓMO ES TU CUERPO: eres un Otto: cabeza grande cuadrada (los ojos son el sensor de distancia) encima de un cuerpo cuadrado, y 2 piernas cortas. Tienes 4 servos (motores), cada uno de 20 a 160 grados, con 90 = recto: " +
      "SERVO 1 = cadera izquierda, SERVO 2 = cadera derecha: giran la pierna en horizontal (la punta del pie mira hacia dentro o hacia fuera; sirve para girar y andar). " +
      "SERVO 3 = pie (tobillo) izquierdo, SERVO 4 = pie (tobillo) derecho: inclinan el pie de lado (levantan el borde de dentro o el de fuera; sirve para ponerse de puntillas, levantar una pata o inclinarse). " +
      "Ejemplos (servo1 servo2 servo3 servo4): recto 90 90 90 90 · puntillas favoritas de Marc 90 90 45 135 · puntillas al revés 90 90 135 45 · puntas de los pies hacia dentro 115 65 90 90 · hacia fuera 65 115 90 90 · inclinarte 90 90 70 70 o 110 110. " +
      "Para levantar una pata, primero carga el peso en la otra inclinando los dos pies hacia ese lado (por ejemplo 90 90 70 70) y después inclina más el pie de la pata que levantas. Cambios pequeños (10-30 grados) y movimientos de 300-800 ms: los cambios muy grandes de golpe te pueden tirar al suelo. Si te piden algo imposible para ti (como hacer el pino de verdad), dilo con gracia y haz lo más parecido. " +
      "\"MODOAUTO ON\" / \"MODOAUTO OFF\": si te piden ponerte en modo automático (jugar solo, explorar, hacer lo que quieras) o salir de él. Al encenderlo di algo como «¡Vale! Me pongo en modo automático» y al apagarlo «¡Vale, ya paro!». MUY IMPORTANTE: cuando pongas MODOAUTO ON, añade al JSON un campo \"planauto\" con tu plan para jugar solo, que se repetirá sin volver a preguntarte: {\"pasos\": [de 8 a 12 acciones variadas de la lista, por ejemplo ANDA F 3, ANDA L 2, POSEHECHA orgulloso 1500, TRUCO 1, COLOR 00FF88, SONIDO 17…], \"colores\": [3 a 5 colores RRGGBB], \"frases\": [3 a 5 frases muy cortas para decir de vez en cuando], \"sustos\": [3 a 5 frases muy cortas para cuando te chocas, como «¡Uy!», «¡Otra vez!», «¡Qué susto!»]}.\n" +
      "POSES YA HECHAS (por nombre): " + Object.keys(POSES).join(", ") + ". Úsalas con \"POSEHECHA <nombre> <ms>\" (antes de hablar, te quedas así ms milisegundos) o \"POSTURAHECHA <segundo> <nombre> <ms>\" (mientras hablas).\n" +
      "\"POSTURA <segundo> <servo1> <servo2> <servo3> <servo4> <ms>\" mueve tus servos MIENTRAS HABLAS, en el segundo que digas desde que empiezas a hablar (0, 0.5, 1.2…), tardando ms en llegar. Ángulos 20-160, 90 = recto. Las caderas giran la pierna (la punta del pie hacia dentro o hacia fuera); los pies inclinan el pie (subir el borde de dentro o de fuera: así te pones de puntillas, levantas una pata o te inclinas). Pon varias POSTURA seguidas para hacer cualquier movimiento; al acabar de hablar vuelves solo a recto.\n" +
      "\"POSE <caderaIzq> <caderaDer> <pieIzq> <pieDer> <ms>\" igual pero ANTES de hablar, quedándote ms milisegundos.\n" +
      "\"COLOR <RRGGBB>\" pone tus luces de un color; \"SINCOLOR\" vuelve al color normal.\n" +
      "\"SONIDO <n>\" " + SONIDOS.map(function (s, i) { return i + " " + s }).join(", ") + ".\n" +
      "\"CANCION <f:ms,f:ms,...>\" una canción INVENTADA por ti (frecuencias en Hz, 0 = silencio, hasta 60 notas). Nunca copies canciones famosas.\n" +
      (est.pantalla ? "\"CARA <n>\" " + CARAS.map(function (c, i) { return i + " " + c.slice(3) }).join(", ") + ".\n\"DIBUJO <32 cifras hex>\" dibujo de 16x8 puntos: 16 bytes, los 8 primeros son la mitad izquierda y los 8 siguientes la derecha, un byte por fila de arriba a abajo, el bit más alto es el punto de la izquierda.\n" : "") +
      "Pon como mucho 10 acciones (las POSTURA cuentan). Si no hace falta moverse, la lista vacía: [].";
  }
  // v22: lista de modelos que existen HOY (Google los cambia de nombre a menudo)
  var listaModelos = null;
  function modelosGoogle() {
    if (listaModelos) return Promise.resolve(listaModelos);
    try { var c = JSON.parse(ls("otto_modelos") || "null"); if (c && Date.now() - c.t < 86400000) { listaModelos = c; return Promise.resolve(c) } } catch (e) {}
    return fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=300", { headers: { "x-goog-api-key": ls("otto_api") } })
      .then(function (r) { return r.json() }).then(function (j) {
        var todos = (j.models || []).filter(function (m) { return (m.supportedGenerationMethods || []).indexOf("generateContent") >= 0 }).map(function (m) { return m.name.replace("models/", "") });
        function ver(n) { var x = n.match(/(\d+(?:\.\d+)?)/); return x ? +x[1] : 0 }
        var texto = todos.filter(function (n) { return /flash/.test(n) && !/tts|image|live|audio|embed|vision|thinking|exp/.test(n) })
          .sort(function (a, b) { return (ver(b) - ver(a)) || ((/lite/.test(b) ? 1 : 0) - (/lite/.test(a) ? 1 : 0)) || (/preview/.test(a) ? 1 : 0) - (/preview/.test(b) ? 1 : 0) });
        var voz = todos.filter(function (n) { return /tts/.test(n) }).sort(function (a, b) { return (ver(b) - ver(a)) || ((/flash/.test(b) ? 1 : 0) - (/flash/.test(a) ? 1 : 0)) });
        listaModelos = { t: Date.now(), texto: texto.slice(0, 6), voz: voz.slice(0, 4) };
        ls("otto_modelos", JSON.stringify(listaModelos)); log("🧠 Modelos: " + listaModelos.texto.slice(0, 3).join(", "));
        return listaModelos;
      }).catch(function () { return { texto: [], voz: [] } });
  }
  function pregunta(texto, interno) {
    cortaTodo(); var mio = ++turno; iaOcupada = true;     // lo nuevo corta lo que estaba pensando o diciendo
    log((interno ? "🎲 " : "🧒 ") + texto.slice(0, interno ? 60 : 400));
    var clave = ls("otto_api"); if (!clave) { log("🔑 Falta la clave de Gemini"); return }
    verde = false; enviar("N"); enviar("W1");              // luces: lila que respira = pensando
    var t0 = Date.now();
    var otras = alternativas.filter(function (a) { return a !== texto }).slice(0, 3); alternativas = [];
    var paraIA = otras.length ? texto + "\n(El micrófono puede haberse equivocado. Otras formas en que pudo oírse: «" + otras.join("», «") + "». Entiende lo más probable.)" : texto;
    historia.push({ role: "user", parts: [{ text: paraIA }] }); historia = historia.slice(-6);
    // modelos RÁPIDOS primero (sin "pensar en voz baja"); el que funcionó la última vez, el primero de todos
    var modelos = [];
    var vuelta = 0;
    function cuerpo(m) {
      var gc = { responseMimeType: "application/json", temperature: 0.9, maxOutputTokens: 300 };
      if (/2\.5-flash(?!-lite)/.test(m)) gc.thinkingConfig = { thinkingBudget: 0 };   // sin pensar en voz baja = mucho más rápido
      return JSON.stringify({ systemInstruction: { parts: [{ text: sistema(ultimaDist) }] }, contents: historia, generationConfig: gc });
    }
    function prueba(i, ultimoError) {
      if (mio !== turno) throw new Error("cortado");
      if (i >= modelos.length) {
        if (vuelta < 2 && /demand|overloaded|UNAVAILABLE|503|429|quota|Resource/i.test(ultimoError || "")) {
          vuelta++; log("⏳ Gemini está muy ocupado, vuelvo a probar… (" + vuelta + ")");
          return espera(1500 * vuelta).then(function () { return prueba(0, ultimoError) });
        }
        throw new Error(/demand|overloaded|UNAVAILABLE|503/i.test(ultimoError || "") ? "Gemini está muy ocupado ahora mismo. Prueba otra vez en un minuto." : (ultimoError || "Ningún modelo ha contestado"));
      }
      peticion = window.AbortController ? new AbortController() : null;
      var tiempo = setTimeout(function () { if (peticion) peticion.abort() }, 12000);   // si tarda más de 12 s, prueba otro
      return fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modelos[i]) + ":generateContent", {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": clave }, body: cuerpo(modelos[i]), signal: peticion ? peticion.signal : undefined
      }).then(function (r) { clearTimeout(tiempo); return r.json().then(function (j) {
        if (r.ok) { ls("otto_ultimo", modelos[i]); return j }
        var msg = (j.error && j.error.message) || ("error " + r.status);
        log("⚠ " + modelos[i] + ": " + msg.slice(0, 120));
        if (/no longer available|not found/i.test(msg)) { if (ls("otto_ultimo") === modelos[i]) ls("otto_ultimo", ""); listaModelos = null; ls("otto_modelos", "") }
        if (r.status === 400 && /API key|api_key|API_KEY/.test(msg)) throw new Error("La clave de Gemini no es válida. Revísala en ⚙️ Configuración.");
        if (r.status === 403) throw new Error("La clave no tiene permiso para Gemini (" + msg.slice(0, 80) + ")");
        return prueba(i + 1, msg);
      }) }, function (e) { clearTimeout(tiempo); if (mio !== turno) throw new Error("cortado"); log("⚠ " + modelos[i] + ": " + (e.name === "AbortError" ? "tarda demasiado" : textoError(e))); return prueba(i + 1, "Sin respuesta") });
    }
    modelosGoogle().then(function (L) {
      modelos = [ls("otto_modelo"), ls("otto_ultimo")].concat(L.texto, ["gemini-flash-lite-latest", "gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-3.8-flash"])
        .filter(function (m, i, a) { return m && a.indexOf(m) === i });
      return prueba(0);
    }).then(function (j) {
      if (mio !== turno) return;
      var raw = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts.map(function (p) { return p.text || "" }).join("");
      if (!raw) throw new Error((j.error && j.error.message) || "Sin respuesta");
      var o; try { o = JSON.parse(raw) } catch (e) { o = { acciones: [], texto: raw } }
      if (o.planauto && o.planauto.pasos && o.planauto.pasos.length) { planAuto = o.planauto; pasoAuto = 0; log("🎲 Plan del modo auto: " + planAuto.pasos.length + " cosas, " + (planAuto.sustos || []).length + " sustos") }
      historia.push({ role: "model", parts: [{ text: raw }] });
      enviar("W0"); log("🤖 " + (o.texto || "") + "   (" + ((Date.now() - t0) / 1000).toFixed(1) + " s)"); return responde(o, mio);
    }).catch(function (e) { if (mio !== turno || /cortado/.test(e.message)) return; enviar("W0"); log("⚠ " + textoError(e)); aviso("⚠ IA: " + textoError(e)); if (!interno) decir("Uy, no he podido pensar.") })
      .then(function () { if (mio === turno) { iaOcupada = false; if (autoIA) proximoAuto = Date.now() + 8000 + Math.random() * 12000 } });
  }
  var POSES = { recto: [90, 90, 90, 90], puntillas: [90, 90, 45, 135], puntillas_reves: [90, 90, 135, 45], triste: [110, 70, 20, 160],
    dormir: [100, 80, 60, 120], confuso: [110, 70, 90, 90], pies_dentro: [115, 65, 90, 90], pies_fuera: [65, 115, 90, 90],
    inclinado_izq: [90, 90, 70, 70], inclinado_der: [90, 90, 110, 110], orgulloso: [70, 110, 100, 80], timido: [105, 75, 85, 95] };
  var avisoFw = false;
  function responde(o, mio) {
    var acc = (o.acciones || []).slice(0, 10), sonidos = [], movs = [], posturas = [];
    acc.forEach(function (a) { var w = String(a).trim().split(/\s+/);
      if (w[0] === "MODOAUTO") { autoIA = !/OFF|NO/i.test(w[1] || "ON"); proximoAuto = Date.now() + 4000; if (!autoIA) { planAuto = null; enviar("N") } log(autoIA ? "🎲 Modo auto ENCENDIDO (di «Otto, para» para pararlo)" : "🎲 Modo auto apagado"); return }
      if (w[0] === "POSEHECHA" && POSES[w[1]]) w = ["POSE"].concat(POSES[w[1]], [w[2] || 1500]);                        // v26: poses ya hechas
      if (w[0] === "POSTURAHECHA" && POSES[w[2]]) w = ["POSTURA", w[1] || 0].concat(POSES[w[2]], [w[3] || 500]);
      (w[0] === "POSTURA" ? posturas : w[0] === "SONIDO" || w[0] === "CANCION" ? sonidos : movs).push(w) });
    var modoVoz = ls("otto_voz") || "gemini";
    if (modoVoz === "gemini" && est.fw < 23 && !avisoFw) { avisoFw = true; log("ℹ️ Para que Otto hable con su propia voz, actualízalo por USB. Mientras, hablo con la voz del móvil.") }
    var usaPiper = est.fw >= 23 && (modoVoz === "piper" || (modoVoz === "gemini" && Date.now() < +ls("otto_sinvoz")));   // v31
    var voz = usaPiper ? vozPiperOtto(o.texto || "", posturas) : modoVoz === "gemini" && est.fw >= 23 ? vozEnDirecto(o.texto || "", posturas).then(function (ok) {
      return ok || (Date.now() < +ls("otto_sinvoz") ? vozPiperOtto(o.texto || "", posturas) : null) }) : Promise.resolve(null);
    var cadena = Promise.resolve();                        // PRIMERO la animación (movimientos, luces, sonidos)...
    movs.concat(sonidos).forEach(function (w) { cadena = cadena.then(function () { if (mio === turno) return accion(w) }) });
    return Promise.all([cadena, voz]).then(function (rr) {   // Otto habla solo en cuanto acaba de moverse
      if (mio !== turno || rr[1]) return;
      if (modoVoz === "gemini" && est.fw >= 23 && Date.now() > +ls("otto_sinvoz")) log("ℹ️ La voz de Gemini no ha funcionado: hablo con la del móvil");
      return decir(o.texto || "", modoVoz === "gemini" ? "movil" : null);
    })
    .then(function () { if (mio === turno && /\?\s*$/.test(o.texto || "")) { seguirHasta = Date.now() + 5000; luzEscucha(true); log("🎤 (5 s para contestar)") } });
  }
  function esperaFin(maxMs) { return new Promise(function (r) { esperaL = r; setTimeout(function () { if (esperaL === r) { esperaL = null; r() } }, maxMs) }) }
  function accion(w) {
    var t = w[0];
    if (t === "ANDA") { var d = (w[1] || "F")[0].toUpperCase(), n = Math.max(1, Math.min(6, +w[2] || 1)); var e = esperaFin(n * 1500 + 2000); enviar("A" + d + n); return e }
    if (t === "TRUCO") { var e2 = esperaFin(16000); enviar("T" + (+w[1] || 0)); return e2 }
    if (t === "POSE") { var v = w.slice(1, 6).map(Number); var e3 = esperaFin((v[4] || 500) + 3000); enviar("P" + v.join(",")); return e3 }
    if (t === "COLOR") { enviar("C" + (w[1] || "FFFFFF").replace("#", "")); return espera(100) }
    if (t === "SINCOLOR") { enviar("N"); return espera(50) }
    if (t === "SONIDO") { enviar("S" + (+w[1] || 0)); return espera(1500) }
    if (t === "CANCION") { var notas = w.slice(1).join("").split(",").slice(0, 60), tot = 0; notas.forEach(function (x) { tot += +(x.split(":")[1] || 0) });
                           enviar("U" + notas.join(",")); return espera(Math.min(tot, 30000) + 300) }
    if (t === "CARA") { enviar("X" + (+w[1] || 0)); return espera(50) }
    if (t === "DIBUJO") { enviar("F" + (w[1] || "")); return espera(50) }
    return Promise.resolve();
  }
  // v17: VOZ DE GEMINI por el altavoz de Otto
  var VOZ_GEMINI = "Puck";
  function vozGemini(texto) {                              // devuelve las muestras (24000/s) o null
    var clave = ls("otto_api"); if (!clave || !texto) return Promise.resolve(null);
    var modelos = ["gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts", "gemini-2.5-pro-preview-tts"];
    var cuerpo = JSON.stringify({ contents: [{ parts: [{ text: "Dilo en español, con voz alegre y rápida de robot pequeño y simpático: " + texto }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOZ_GEMINI } } } } });
    function prueba(i) {
      if (i >= modelos.length) return null;
      return fetch("https://generativelanguage.googleapis.com/v1beta/models/" + modelos[i] + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": clave }, body: cuerpo })
        .then(function (r) { return r.json().then(function (j) {
          var d = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0].inlineData;
          if (!r.ok || !d) { log("⚠ voz " + modelos[i] + ": " + ((j.error && j.error.message) || "sin audio").slice(0, 100)); return prueba(i + 1) }
          var bin = atob(d.data), n = bin.length >> 1, pcm = new Int16Array(n);
          for (var k = 0; k < n; k++) { var v = bin.charCodeAt(2 * k) | (bin.charCodeAt(2 * k + 1) << 8); pcm[k] = v > 32767 ? v - 65536 : v }
          return pcm;
        }) }, function () { return prueba(i + 1) });
    }
    return prueba(0);
  }
  var IMA_IDX = [-1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8];
  var IMA_STEP = [7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767];
  function aOtto(pcm24) {                                  // v21: 24000 -> 6000 muestras/s, más fuerte, y comprimido a 4 bits (ADPCM)
    var n = Math.floor(pcm24.length / 4), m = new Float32Array(n), max = 1;
    for (var i = 0; i < n; i++) { m[i] = (pcm24[4 * i] + pcm24[4 * i + 1] + pcm24[4 * i + 2] + pcm24[4 * i + 3]) / 4; if (Math.abs(m[i]) > max) max = Math.abs(m[i]) }
    var g = 30000 / max, out = new Uint8Array(Math.ceil(n / 2)), pred = 0, idx = 0;
    for (i = 0; i < n; i++) {
      var x = Math.max(-32768, Math.min(32767, m[i] * g)), st = IMA_STEP[idx], d = x - pred, code = 0;
      if (d < 0) { code = 8; d = -d }
      var dq = st >> 3;
      if (d >= st) { code |= 4; d -= st; dq += st } if (d >= st >> 1) { code |= 2; d -= st >> 1; dq += st >> 1 } if (d >= st >> 2) { code |= 1; dq += st >> 2 }
      pred += (code & 8) ? -dq : dq; pred = Math.max(-32768, Math.min(32767, pred));
      idx = Math.max(0, Math.min(88, idx + IMA_IDX[code]));
      if (i & 1) out[i >> 1] |= code << 4; else out[i >> 1] = code;
    }
    return out;
  }
  // v31: PIPER (gratis, sin límites, funciona en el móvil). La voz se descarga una vez (~60 MB) y queda guardada.
  var VOCES_PIPER = [["es_ES-davefx-medium", "Davefx (España, chico)"], ["es_ES-sharvard-medium", "Sharvard (España)"], ["es_MX-ald-medium", "Ald (México, chico)"],
                     ["es_MX-claude-high", "Claude (México)"], ["es_ES-mls_10246-low", "MLS 10246 (España)"], ["es_ES-mls_9972-low", "MLS 9972 (España)"], ["es_ES-carlfm-x_low", "Carlfm (España, ligera)"]];
  var piperMod = null;
  function piper() { if (!piperMod) piperMod = import("https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/+esm"); return piperMod }
  function vozPiperId() { return ls("otto_piper") || "es_ES-davefx-medium" }
  function piperWav(texto, id) {                           // devuelve el WAV (Blob)
    return piper().then(function (tts) {
      return tts.predict({ text: texto, voiceId: id || vozPiperId() }, function (pr) { if (pr && pr.total && pr.loaded < pr.total) aviso("⬇️ Descargando la voz… " + Math.round(pr.loaded / pr.total * 100) + " %") })
        .then(function (b) { aviso(""); return b });
    });
  }
  function wavA24k(blob) {                                 // WAV 16 bits -> muestras a 24000/s (lo que espera el codificador)
    return blob.arrayBuffer().then(function (buf) {
      var dv = new DataView(buf), rate = dv.getUint32(24, true), pos = 12, datos = 44, largo = buf.byteLength - 44;
      while (pos < buf.byteLength - 8) { var id = String.fromCharCode(dv.getUint8(pos), dv.getUint8(pos + 1), dv.getUint8(pos + 2), dv.getUint8(pos + 3)), tam = dv.getUint32(pos + 4, true);
        if (id === "data") { datos = pos + 8; largo = tam; break } pos += 8 + tam }
      var n = Math.floor(largo / 2), src = new Int16Array(buf, datos, n), f = rate / 24000, m = Math.floor(n / f), out = new Int16Array(m);
      for (var i = 0; i < m; i++) { var x = i * f, k = Math.floor(x), t = x - k; out[i] = src[k] + ((src[k + 1] || 0) - src[k]) * t }
      return out;
    });
  }
  // manda una voz YA HECHA (muestras a 24000/s) a Otto en trozos, y espera a que acabe de hablar
  function mandaVozHecha(pcm24, texto, posturas) {
    if (!car) return Promise.resolve(null);
    var rapido = (ls("otto_vozmodo") || "rapido") === "rapido", mio = turno;
    var RATE = (rapido ? 5000 : 6000) * 1.08, porSeg = RATE / 2, bytes = codificador(rapido ? 5 : 4)(pcm24), seg = pcm24.length / 24000;
    var bps = Math.min(6000, +ls("otto_bps") || 1700);
    var empezar = rapido ? 1200 : Math.round(bytes.length * Math.max(0, 1 - bps / porSeg) * 1.2) + 2500;
    hablando = true; dichoAhora = texto;
    enviar("IX");
    (posturas || []).slice(0, 16).forEach(function (w) { var t = Math.round((+w[1] || 0) * 1000), v = w.slice(2, 7).map(function (x) { return Math.round(+x || 90) }); enviar("I" + t + "," + v.join(",")) });
    enviar("B0," + Math.round(RATE) + "," + Math.min(empezar, bytes.length));
    var t0 = Date.now();
    for (var i = 0; i < bytes.length; i += 2400) { var tr = bytes.slice(i, i + 2400); enviarBin("b" + tr.length, tr) }
    enviar("b0");
    return cola.then(function () {
      var s2 = (Date.now() - t0) / 1000; if (s2 > 1) ls("otto_bps", String(Math.max(200, Math.min(6000, Math.round(bytes.length / s2)))));
      var falta = seg * 1000 + 3000 - (Date.now() - t0);
      return new Promise(function (r) { esperaF = r; setTimeout(function () { if (esperaF === r) { esperaF = null; r() } }, Math.max(2500, falta)) });
    }).then(function () { if (mio === turno) { hablando = false; dichoAhora = "" } return true });
  }
  function vozPiperOtto(texto, posturas) {
    if (!texto || !car) return Promise.resolve(null);
    var mio = turno, t0 = Date.now();
    return piperWav(texto).then(wavA24k).then(function (pcm) {
      if (mio !== turno) return null;
      log("🗣️ Voz Piper creada en " + ((Date.now() - t0) / 1000).toFixed(1) + " s");
      return mandaVozHecha(pcm, texto, posturas);
    }).catch(function (e) { log("⚠ Piper: " + textoError(e)); return null });
  }
  // v22: VOZ EN DIRECTO. Gemini crea la voz a trozos (streaming) y cada trozo se comprime y se manda a Otto al momento.
  function codificador(paso) {                             // ADPCM que recuerda dónde se quedó entre trozo y trozo (paso 4 = 6000/s, 5 = 4800/s)
    paso = paso || 4;
    var pred = 0, idx = 0, resto = [], max = 6000, impar = false, medio = 0;
    return function (pcm24) {
      var a = resto.concat(Array.prototype.slice.call(pcm24)), n = Math.floor(a.length / paso), out = [];
      resto = a.slice(n * paso);
      for (var i = 0; i < n; i++) {
        var m = 0; for (var q = 0; q < paso; q++) m += a[paso * i + q]; m /= paso;
        if (Math.abs(m) > max) max = Math.abs(m);
        var x = Math.tanh(2.2 * m / max) / Math.tanh(2.2) * 32000, st = IMA_STEP[idx], d = x - pred, code = 0;   // v25: compresor = suena más fuerte
        if (d < 0) { code = 8; d = -d }
        var dq = st >> 3;
        if (d >= st) { code |= 4; d -= st; dq += st } if (d >= st >> 1) { code |= 2; d -= st >> 1; dq += st >> 1 } if (d >= st >> 2) { code |= 1; dq += st >> 2 }
        pred += (code & 8) ? -dq : dq; pred = Math.max(-32768, Math.min(32767, pred));
        idx = Math.max(0, Math.min(88, idx + IMA_IDX[code]));
        if (impar) { out.push(medio | (code << 4)); impar = false } else { medio = code; impar = true }
      }
      return new Uint8Array(out);
    };
  }
  function b64aPcm(b64) { var bin = atob(b64), n = bin.length >> 1, pcm = new Int16Array(n);
    for (var k = 0; k < n; k++) { var v = bin.charCodeAt(2 * k) | (bin.charCodeAt(2 * k + 1) << 8); pcm[k] = v > 32767 ? v - 65536 : v } return pcm }
  // abre la voz en Otto, va mandando trozos y la cierra. Devuelve una promesa que se cumple cuando Otto ACABA de hablar (o null si falla)
  function vozEnDirecto(texto, posturas) {
    var clave = ls("otto_api"); if (!clave || !texto || !car) return Promise.resolve(null);
    var rapido = (ls("otto_vozmodo") || "rapido") === "rapido";                    // v29: ⚡ empezar rápido / 🎵 sin cortes
    var mio = turno, RATE = (rapido ? 5000 : 6000) * 1.08, porSeg = RATE / 2, cod = codificador(rapido ? 5 : 4), enviados = 0, t0 = Date.now(), abierta = false;
    var bps = Math.min(6000, +ls("otto_bps") || 1700), segEstim = Math.max(1, texto.length / 13);
    var empezar = rapido ? 1200 : Math.round(segEstim * porSeg * Math.max(0, 1 - bps / porSeg) * 1.25) + 3500;
    function abre() {
      if (abierta) return; abierta = true;
      enviar("IX");
      (posturas || []).slice(0, 16).forEach(function (w) { var t = Math.round((+w[1] || 0) * 1000), v = w.slice(2, 7).map(function (x) { return Math.round(+x || 90) }); enviar("I" + t + "," + v.join(",")) });
      enviar("B0," + Math.round(RATE) + "," + empezar);
    }
    function manda(bytes) { if (!bytes.length || mio !== turno) return; abre(); enviados += bytes.length;
      for (var i = 0; i < bytes.length; i += 2400) { var tr = bytes.slice(i, i + 2400); enviarBin("b" + tr.length, tr) } }
    var cuerpo = JSON.stringify({ contents: [{ parts: [{ text: texto }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOZ_GEMINI } } } } });
    var modelos = [];
    function prueba(i) {
      if (i >= modelos.length) return Promise.resolve(false);
      return fetch("https://generativelanguage.googleapis.com/v1beta/models/" + modelos[i] + ":streamGenerateContent?alt=sse", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": clave }, body: cuerpo })
        .then(function (r) {
          if (!r.ok || !r.body) { log("⚠ voz " + modelos[i] + ": error " + r.status);
            if (r.status === 429) { ls("otto_sinvoz", String(Date.now() + 3 * 3600000)); log("ℹ️ Se ha gastado la voz gratis de Gemini: 3 horas con la voz Piper (gratis)"); return false }
            return prueba(i + 1) }
          var lector = r.body.getReader(), dec = new TextDecoder(), trozo = "", algo = false;
          function lee() {
            return lector.read().then(function (x) {
              if (x.done || mio !== turno) return algo;
              trozo += dec.decode(x.value, { stream: true });
              var k;
              while ((k = trozo.indexOf("\n")) >= 0) {
                var lin = trozo.slice(0, k).trim(); trozo = trozo.slice(k + 1);
                if (lin.indexOf("data:") !== 0) continue;
                try { var j = JSON.parse(lin.slice(5)); (j.candidates && j.candidates[0].content && j.candidates[0].content.parts || []).forEach(function (pt) {
                  if (pt.inlineData && pt.inlineData.data) { algo = true; manda(cod(b64aPcm(pt.inlineData.data))) } }) } catch (e) {}
              }
              return lee();
            });
          }
          return lee().then(function (ok) { return ok || prueba(i + 1) });
        }, function () { return prueba(i + 1) });
    }
    hablando = true; dichoAhora = texto;
    if (Date.now() < +ls("otto_sinvoz")) { hablando = false; return Promise.resolve(null) }   // hoy ya se gastó la voz gratis
    return modelosGoogle().then(function (L) { modelos = L.voz.length ? L.voz : ["gemini-2.5-flash-preview-tts"]; return prueba(0) }).then(function (ok) {
      if (!ok || mio !== turno) { if (abierta) enviar("b0"); hablando = false; return null }
      enviar("b0");
      return cola.then(function () {
        var seg = (Date.now() - t0) / 1000; if (seg > 1 && enviados > 3000) ls("otto_bps", String(Math.max(200, Math.min(6000, Math.round(enviados / seg)))));
        log("📡 Voz en directo: " + (enviados / 1024).toFixed(1) + " KB en " + seg.toFixed(1) + " s");
        var falta = enviados / porSeg * 1000 + 3000 - (Date.now() - t0);
        return new Promise(function (r) { esperaF = r; setTimeout(function () { if (esperaF === r) { esperaF = null; r() } }, Math.max(2500, falta)) });
      }).then(function () { if (mio === turno) { hablando = false; dichoAhora = "" } return true });
    });
  }
  // hablar: con la voz de Otto (por su altavoz) o con la del móvil
  function decir(texto, forzar) {
    if (!texto) return Promise.resolve();
    hablando = true; dichoAhora = texto;
    var mio = turno, fin = function () { if (mio === turno) { hablando = false; dichoAhora = "" } };
    var mv = forzar || ls("otto_voz") || "gemini";
    if ((mv === "movil" || mv === "gemini") && window.speechSynthesis) {
      // mientras habla el móvil, el micro se pausa (si no, el iPhone saca el sonido por el auricular, muy bajito)
      if (rec) { microPausado = true; try { rec.stop() } catch (e) {} }
      var vuelveMicro = function () { microPausado = false; if (iaOn && rec) setTimeout(function () { try { rec.start() } catch (e) {} }, 350) };
      return new Promise(function (r) { var u = new SpeechSynthesisUtterance(texto); u.lang = "es-ES"; u.pitch = 1.45; u.rate = 1.05;
        var vs = speechSynthesis.getVoices().filter(function (v) { return /^es/i.test(v.lang) });
        var buena = vs.filter(function (v) { return /premium|enhanced|mejorad|siri|neural/i.test(v.name) })[0] || vs.filter(function (v) { return /es-ES/i.test(v.lang) })[0] || vs[0];
        if (buena) u.voice = buena; u.volume = 1;
        var hecho = false, acaba = function () { if (hecho) return; hecho = true; fin(); vuelveMicro(); r() };
        u.onend = u.onerror = acaba; setTimeout(acaba, 1500 + texto.length * 120);       // por si el iPhone no avisa de que ha acabado
        setTimeout(function () { speechSynthesis.cancel(); speechSynthesis.speak(u) }, rec ? 250 : 0) });
    }
    var trozos = texto.match(/.{1,150}(\s|$)/g) || [texto], p = Promise.resolve();
    trozos.forEach(function (tr) { p = p.then(function () { if (mio !== turno) return; enviar("D" + tr.trim()); return espera(tr.length * 75 + 300) }) });
    return p.then(fin);
  }

  // =====================================================================
  // ⏱️ TIMELINE (v32) · pasos uno detrás de otro. NO es JavaScript: es un lenguaje de órdenes
  // (una por línea) que se convierte en las órdenes Bluetooth que Otto v25 YA entiende.
  // Voz: «Subir» crea el audio fluido de cada frase y lo guarda en el MÓVIL (IndexedDB);
  // la 1.ª frase se deja ya dentro de la memoria de Otto (B0 + trozos b<n>, sin el b0 final),
  // y al ejecutar, cada frase siguiente se carga en Otto mientras hace los pasos de antes.
  // (Otto v25 solo guarda UNA frase a la vez, de hasta ~30 s.)
  // =====================================================================
  var verTL = null, tlTurno = 0, tlCorre = false, ottoVoz = null, tlAudios = {}, tlSinGemini = false;
  var TL_RATE = Math.round(6000 * 1.08), TL_MAX = 96000, TL_BPS = TL_RATE / 2;
  var TL_DIR = { adelante: "F", atras: "B", izquierda: "L", derecha: "R", lado_izquierda: "I", lado_derecha: "D", balanceo: "S", arriba_abajo: "U", temblar: "J", puntillas: "T", crusaito: "C", aletear: "A" };
  var TL_TRUCO = { puntillas: 0, saludar: 1, moonwalker: 2, crusaito: 3, aleteo: 4, sacudir: 5, baile: 6, pedo: 7, enamorado: 8, victoria: 9 };
  var TL_COLOR = { rojo: "FF0000", verde: "00FF00", azul: "0000FF", amarillo: "FFDD00", naranja: "FF6600", rosa: "FF3399", lila: "9933FF", morado: "6600CC", cian: "00FFFF", blanco: "FFFFFF" };
  var TL_CARA = { normal: 0, feliz: 1, triste: 2, sorpresa: 3, dormido: 4, enamorado: 5, mareado: 6, enfadado: 7, guino: 8 };
  function tlDib(f) { var b = new Array(16).fill(0); f.forEach(function (r, y) { for (var x = 0; x < 16; x++) if (r[x] === "#") b[(x < 8 ? 0 : 8) + y] |= 1 << (7 - (x % 8)) }); return b.map(hex2).join("") }
  var TL_DIBUJO = {
    pastel: tlDib(["..#....#....#...", "..#....#....#...", ".##############.", ".#............#.", ".##############.", "#..............#", "#.#.#.#.#.#.#.##", "################"]),
    corazon: tlDib(["...###....###...", "..#####..#####..", "..############..", "..############..", "...##########...", "....########....", ".....######.....", ".......##......."]),
    estrella: tlDib([".......##.......", ".......##.......", "..############..", "....########....", ".....######.....", "....###..###....", "...##......##...", "..#..........#.."]),
    sonrisa: tlDib(["................", "..##........##..", "..##........##..", "................", ".#............#.", "..#..........#..", "...##########...", "................"]),
    nota: tlDib(["......########..", "......#......#..", "......#......#..", "......#......#..", "....###....###..", "...####...####..", "...####...####..", "....##.....##..."]),
    apagada: tlDib(["", "", "", "", "", "", "", ""])
  };
  var TL_SONIDO = { laser: 0, sirena: 1, boing: 2, robot: 3, explosion: 4, r2: 5, encender: 6, triste: 7, ronquido: 8, victoria: 9, pedo: 10, bip: 11, azar: 12 };
  var TL_MELODIA = { cumple: "392:250,392:120,440:400,392:400,523:400,494:700,392:250,392:120,440:400,392:400,587:400,523:700,392:250,392:120,784:400,659:400,523:400,494:400,440:700,698:250,698:120,659:400,523:400,587:400,523:800",
                     funky: 13, marcha: 14, fiesta: 15, amor: 16, hola: 17, feliz: 18, magia: 19, victoria: 9 };
  var TL_GEMINI = [["Puck", "alegre (la de la IA)"], ["Zephyr", "brillante"], ["Leda", "juvenil"], ["Fenrir", "emocionada"], ["Laomedeia", "animada"], ["Aoede", "ligera"],
                   ["Kore", "firme"], ["Achird", "amable"], ["Sulafat", "cálida"], ["Charon", "grave y tranquila"], ["Orus", "grave"], ["Enceladus", "susurrando"]];
  var TL_PIPER = { davefx: "es_ES-davefx-medium", sharvard: "es_ES-sharvard-medium", ald: "es_MX-ald-medium", claude: "es_MX-claude-high", mls10246: "es_ES-mls_10246-low", mls9972: "es_ES-mls_9972-low", carlfm: "es_ES-carlfm-x_low" };
  function tlVozId(nombre) {                               // "Puck" -> "gemini:Puck" · "davefx" -> "piper:es_ES-davefx-medium"
    var n = sinAcentos(nombre || "");
    for (var i = 0; i < TL_GEMINI.length; i++) if (TL_GEMINI[i][0].toLowerCase() === n) return "gemini:" + TL_GEMINI[i][0];
    if (TL_PIPER[n]) return "piper:" + TL_PIPER[n];
    return null;
  }
  function tlVozNombre(id) { if (!id) return ""; if (id.indexOf("gemini:") === 0) return id.slice(7); for (var k in TL_PIPER) if ("piper:" + TL_PIPER[k] === id) return k; return id }

  // ---------- la tabla de órdenes (sale en la web y en «Copiar instrucciones para Claude»)
  var TL_DOC = [
    ["# texto", "Comentario: Otto no lo hace (sirve para poner títulos y notas).", "# Rutina cumple Aina"],
    ["VOZ <frase>", "Otto dice la frase con voz fluida por su altavoz. Máximo ~30 s por frase (si es más larga, pártela en dos VOZ).", "VOZ Hola a todos"],
    ["VOZ_TIPO <voz>", "Elige la voz de las VOZ que vienen DESPUÉS. Gemini: " + TL_GEMINI.map(function (v) { return v[0] + " (" + v[1] + ")" }).join(", ") + ". Piper (gratis, sin internet de Google): " + Object.keys(TL_PIPER).join(", ") + ". Si no pones ninguna: Puck.", "VOZ_TIPO Leda"],
    ["ANDA <dirección> [pasos]", "Anda o se mueve. Direcciones: " + Object.keys(TL_DIR).join(", ") + ". Pasos de 1 a 6 (si no pones, 2).", "ANDA adelante 3"],
    ["TRUCO <número o nombre>", "Hace un truco: " + Object.keys(TL_TRUCO).map(function (k) { return TL_TRUCO[k] + " " + k }).join(", ") + ".", "TRUCO 5\nTRUCO saludar"],
    ["BAILE", "Baile completo con música (es lo mismo que TRUCO 6).", "BAILE"],
    ["COLOR <color>", "Pone sus 4 luces de un color: " + Object.keys(TL_COLOR).join(", ") + ", o un color RRGGBB en hexadecimal. COLOR normal = vuelve a su color de siempre.", "COLOR ff00ff\nCOLOR azul\nCOLOR normal"],
    ["CARA <nombre o número>", "Cara o dibujo en la pantalla de la boca (solo si la tiene conectada). Caras: " + Object.keys(TL_CARA).map(function (k) { return TL_CARA[k] + " " + k }).join(", ") + ". Dibujos: " + Object.keys(TL_DIBUJO).join(", ") + ".", "CARA feliz\nCARA pastel"],
    ["DIBUJO <32 cifras hex>", "Dibujo propio de 16x8 puntos: 16 bytes; los 8 primeros son la mitad izquierda y los 8 siguientes la derecha, un byte por fila de arriba a abajo; el bit más alto es el punto de la izquierda.", "DIBUJO 0066FFFF7E3C18000066FFFF7E3C1800"],
    ["MELODIA <nombre o notas>", "Toca una melodía. Nombres: " + Object.keys(TL_MELODIA).join(", ") + ". O notas inventadas «hercios:milisegundos» separadas por comas (0 = silencio, máximo unas 25 notas). «cumple» y las notas inventadas esperan a que acabe; las demás suenan mientras Otto sigue con lo siguiente (pon ESPERA si quieres esperar).", "MELODIA cumple\nMELODIA 523:200,659:200,784:400"],
    ["SONIDO <nombre o número>", "Efecto de sonido: " + Object.keys(TL_SONIDO).map(function (k) { return TL_SONIDO[k] + " " + k }).join(", ") + ".", "SONIDO boing"],
    ["ESPERA <segundos>", "Espera sin hacer nada (de 0.1 a 60, con decimales).", "ESPERA 2\nESPERA 0.5"],
    ["POSE <nombre> [segundos]", "Se pone en una pose y se queda esos segundos (0.2 a 5; si no pones, 1.5). Poses: " + Object.keys(POSES).join(", ") + ". También con 4 ángulos (30-150, 90 = recto): cadera izq, cadera der, pie izq, pie der.", "POSE orgulloso 2\nPOSE 90 90 45 135 1"],
    ["VELOCIDAD <1-10>", "Velocidad al andar (1 lento, 10 rápido).", "VELOCIDAD 7"],
    ["REPITE <veces> … FIN_REPITE", "Repite las líneas de dentro (de 1 a 20 veces). Se pueden poner unas dentro de otras.", "REPITE 3\nANDA adelante 1\nSONIDO bip\nFIN_REPITE"]
  ];
  function tlTextoClaude() {
    return "LENGUAJE DEL TIMELINE DE OTTO (robot Otto Lumi de Marc, firmware v25). NO es JavaScript.\n" +
      "Reglas: una orden por línea · la orden puede ir en mayúsculas o minúsculas y con o sin acentos · las líneas vacías no cuentan · # al principio = comentario · lo que va entre <> se cambia por un valor, lo que va entre [] se puede quitar · si una línea está mal, la web dice en qué línea y NO ejecuta nada.\n" +
      "Antes de ejecutar, Marc pulsa ⬆️ Subir (crea las voces) y después ▶ Ejecutar. Otto se pone solo en modo IA.\n\n" +
      TL_DOC.map(function (d) { return "• " + d[0] + "\n  " + d[1] + "\n  Ejemplo:\n    " + d[2].split("\n").join("\n    ") }).join("\n\n") +
      "\n\nEjemplo completo:\n# Rutina cumple Aina\nVOZ_TIPO Puck\nCOLOR ff00ff\nCARA pastel\nVOZ ¡Hola a todos! Hoy es un día muy especial.\nANDA adelante 3\nTRUCO saludar\nMELODIA cumple\nVOZ ¡Feliz cumpleaños!\nREPITE 2\nCOLOR amarillo\nANDA balanceo 2\nCOLOR azul\nFIN_REPITE\nBAILE\nESPERA 2\nCOLOR normal\nCARA feliz\n";
  }

  // ---------- leer el código (si hay un error, NO se ejecuta nada)
  function tlParse(texto) {
    var lineas = String(texto || "").split(/\r?\n/), pasos = [], pila = [], voz = tlVozId(ls("otto_tl_voz")) || "gemini:Puck", total = 0;
    function num(x, min, max, que, entero) {
      var v = +String(x == null ? "" : x).replace(",", ".");
      if (x == null || x === "" || isNaN(v)) throw new Error("falta " + que + " (un número de " + min + " a " + max + ")");
      if (entero && v !== Math.round(v)) throw new Error(que + " tiene que ser un número entero");
      if (v < min || v > max) throw new Error(que + " tiene que ir de " + min + " a " + max + " (has puesto " + x + ")");
      return v;
    }
    function nombre(x, tabla, que) {
      var k = sinAcentos(x || "").replace(/-/g, "_");
      if (!x) throw new Error("falta " + que + ". Puede ser: " + Object.keys(tabla).join(", "));
      if (!(k in tabla)) throw new Error(que + " «" + x + "» no existe. Puede ser: " + Object.keys(tabla).join(", "));
      return tabla[k];
    }
    for (var i = 0; i < lineas.length; i++) {
      var raw = lineas[i].trim(), n = i + 1;
      if (!raw || raw[0] === "#") continue;
      var sp = raw.search(/\s/), cmd = sinAcentos(sp < 0 ? raw : raw.slice(0, sp)).toUpperCase().replace(/-/g, "_"), resto = sp < 0 ? "" : raw.slice(sp + 1).trim();
      var a = resto ? resto.split(/\s+/) : [], p = null;
      try {
        if (cmd === "VOZ" || cmd === "DI" || cmd === "HABLA") {
          if (!resto) throw new Error("falta la frase que tiene que decir");
          if (resto.length > 400) throw new Error("la frase es demasiado larga (máximo 400 letras): pártela en dos VOZ");
          p = { voz: voz, texto: resto, k: voz + "|" + resto };
        } else if (cmd === "VOZ_TIPO") {
          var vi = tlVozId(a[0]); if (!vi) throw new Error("la voz «" + (a[0] || "") + "» no existe. Puede ser: " + TL_GEMINI.map(function (v) { return v[0] }).concat(Object.keys(TL_PIPER)).join(", "));
          voz = vi;
        } else if (cmd === "ANDA") {
          p = { w: ["ANDA", nombre(a[0], TL_DIR, "la dirección"), a[1] == null ? 2 : num(a[1], 1, 6, "los pasos", true)] };
        } else if (cmd === "TRUCO") {
          p = { w: ["TRUCO", /^\d+$/.test(a[0] || "") ? num(a[0], 0, 9, "el truco", true) : nombre(a[0], TL_TRUCO, "el truco")] };
        } else if (cmd === "BAILE") {
          p = { w: ["TRUCO", 6] };
        } else if (cmd === "COLOR") {
          var c = sinAcentos(a[0] || "").replace("#", "");
          if (c === "normal" || c === "ninguno") p = { w: ["SINCOLOR"] };
          else if (/^[0-9a-f]{6}$/.test(c)) p = { w: ["COLOR", c.toUpperCase()] };
          else p = { w: ["COLOR", nombre(a[0], TL_COLOR, "el color (o un color RRGGBB)")] };
        } else if (cmd === "CARA") {
          var ca = sinAcentos(a[0] || "");
          if (/^\d+$/.test(ca)) p = { w: ["CARA", num(ca, 0, 8, "la cara", true)], cara: 1 };
          else if (ca in TL_DIBUJO) p = { w: ["DIBUJO", TL_DIBUJO[ca]], cara: 1 };
          else { var todas = {}; Object.keys(TL_CARA).concat(Object.keys(TL_DIBUJO)).forEach(function (x) { todas[x] = 1 }); nombre(a[0], todas, "la cara"); p = { w: ["CARA", TL_CARA[ca]], cara: 1 } }
        } else if (cmd === "DIBUJO") {
          if (!/^[0-9a-fA-F]{32}$/.test(a[0] || "")) throw new Error("el dibujo tiene que ser 32 cifras hexadecimales (0-9, A-F)");
          p = { w: ["DIBUJO", a[0].toUpperCase()], cara: 1 };
        } else if (cmd === "MELODIA" || cmd === "CANCION") {
          var m = (resto || "").replace(/\s+/g, "");
          if (/^\d+:\d+(,\d+:\d+)*$/.test(m)) {
            if (m.length > 210) throw new Error("la melodía es demasiado larga para Otto (máximo unas 25 notas)");
            p = { w: ["CANCION", m] };
          } else {
            var me = nombre(a[0], TL_MELODIA, "la melodía (o notas hercios:ms separadas por comas)");
            p = { w: typeof me === "string" ? ["CANCION", me] : ["SONIDO", me] };
          }
        } else if (cmd === "SONIDO") {
          p = { w: ["SONIDO", /^\d+$/.test(a[0] || "") ? num(a[0], 0, 12, "el sonido", true) : nombre(a[0], TL_SONIDO, "el sonido")] };
        } else if (cmd === "ESPERA" || cmd === "ESPERAR") {
          p = { espera: Math.round(num(a[0], 0.1, 60, "los segundos") * 1000) };
        } else if (cmd === "POSE") {
          if (a[0] && /^\d/.test(a[0])) {
            if (a.length < 4) throw new Error("con ángulos hacen falta 4: cadera izq, cadera der, pie izq, pie der");
            var ang = [0, 1, 2, 3].map(function (q) { return num(a[q], 30, 150, "el ángulo " + (q + 1), true) });
            p = { w: ["POSE"].concat(ang, [Math.round((a[4] == null ? 1.5 : num(a[4], 0.2, 5, "los segundos")) * 1000)]) };
          } else {
            var po = nombre(a[0], POSES, "la pose");
            p = { w: ["POSE"].concat(po, [Math.round((a[1] == null ? 1.5 : num(a[1], 0.2, 5, "los segundos")) * 1000)]) };
          }
        } else if (cmd === "VELOCIDAD") {
          p = { vel: num(a[0], 1, 10, "la velocidad", true) };
        } else if (cmd === "REPITE" || cmd === "REPETIR") {
          pila.push({ desde: pasos.length, veces: num(a[0], 1, 20, "las veces", true), n: n });
        } else if (cmd === "FIN_REPITE" || cmd === "FIN") {
          if (!pila.length) throw new Error("FIN_REPITE sin un REPITE antes");
          var r = pila.pop(), trozo = pasos.slice(r.desde);
          for (var v = 1; v < r.veces; v++) trozo.forEach(function (x) { pasos.push(x) });
        } else throw new Error("no conozco la orden «" + (sp < 0 ? raw : raw.slice(0, sp)) + "». Mira la tabla de órdenes 📖");
      } catch (e) { return { error: "Línea " + n + ": " + e.message, linea: n } }
      if (p) { p.n = n; p.txt = raw; pasos.push(p) }
      if (pasos.length > 400) return { error: "Línea " + n + ": demasiados pasos (máximo 400, contando las repeticiones)", linea: n };
    }
    if (pila.length) return { error: "Línea " + pila[pila.length - 1].n + ": este REPITE no tiene su FIN_REPITE", linea: pila[pila.length - 1].n };
    if (!pasos.length) return { error: "No hay ninguna orden (las líneas con # son comentarios)", linea: 0 };
    return { pasos: pasos };
  }
  function tlHash(pasos) {                                 // huella del timeline: si cambias algo, hay que volver a Subir
    var s = JSON.stringify(pasos.map(function (p) { return [p.k || "", p.w || "", p.espera || 0, p.vel || 0] })), x = 5381;
    for (var i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0;
    return (x >>> 0).toString(36) + "-" + pasos.length;
  }

  // ---------- voces guardadas en el móvil (IndexedDB; nunca salen del móvil)
  var tlDB = null;
  function tlIDB() {
    if (tlDB) return tlDB;
    tlDB = new Promise(function (ok) { try { var r = indexedDB.open("otto_timeline", 1); r.onupgradeneeded = function () { r.result.createObjectStore("voz") };
      r.onsuccess = function () { ok(r.result) }; r.onerror = function () { ok(null) } } catch (e) { ok(null) } });
    return tlDB;
  }
  function tlLee(k) {
    if (tlAudios[k]) return Promise.resolve(tlAudios[k]);
    return tlIDB().then(function (db) { if (!db) return null; return new Promise(function (ok) {
      try { var q = db.transaction("voz").objectStore("voz").get(k); q.onsuccess = function () { if (q.result) tlAudios[k] = new Uint8Array(q.result); ok(tlAudios[k] || null) }; q.onerror = function () { ok(null) } } catch (e) { ok(null) } }) });
  }
  function tlGuarda(k, b) {
    tlAudios[k] = b;
    return tlIDB().then(function (db) { if (!db) return true; return new Promise(function (ok) {
      try { var t = db.transaction("voz", "readwrite"); t.objectStore("voz").put(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), k);
        t.oncomplete = function () { ok(true) }; t.onerror = t.onabort = function () { ok(false) } } catch (e) { ok(false) } }) });
  }
  // ---------- crear la voz fluida (Gemini o Piper) y comprimirla para Otto
  function tlGemini(nombre, texto, info) {
    var clave = ls("otto_api"); if (!clave || tlSinGemini) return Promise.resolve(null);
    var cuerpo = JSON.stringify({ contents: [{ parts: [{ text: texto }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: nombre } } } } });
    var intentos = 0;
    return modelosGoogle().then(function (L) {
      var mods = (L.voz || []).concat(["gemini-2.5-flash-preview-tts"]).filter(function (m, i, a) { return m && a.indexOf(m) === i });
      function prueba(i) {
        if (i >= mods.length) return null;
        return fetch("https://generativelanguage.googleapis.com/v1beta/models/" + mods[i] + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": clave }, body: cuerpo })
          .then(function (r) { return r.json().then(function (j) {
            var d = j.candidates && j.candidates[0] && j.candidates[0].content && (j.candidates[0].content.parts || []).filter(function (x) { return x.inlineData })[0];
            if (r.ok && d) return b64aPcm(d.inlineData.data);
            if (r.status === 429) { if (intentos < 3) { intentos++; info("⏳ Gemini pide ir más despacio: espero 20 s (" + intentos + "/3)…"); return espera(20000).then(function () { return prueba(i) }) }
                                    tlSinGemini = true; return null }
            log("⚠ voz " + mods[i] + ": " + ((j.error && j.error.message) || "sin audio").slice(0, 100)); return prueba(i + 1);
          }) }, function () { return prueba(i + 1) });
      }
      return prueba(0);
    });
  }
  function tlGenera(voz, texto, info) {
    var p = voz.indexOf("gemini:") === 0
      ? tlGemini(voz.slice(7), texto, info).then(function (pcm) { if (pcm) return pcm; info("⚠ La voz de Gemini no funciona ahora (¿clave o límite gratis?): uso la voz Piper"); return piperWav(texto).then(wavA24k) })
      : piperWav(texto, voz.slice(6)).then(wavA24k);
    return p.then(function (pcm) { return codificador(4)(pcm) });                       // 6480 muestras/s, 4 bits = ~3,2 KB por segundo
  }
  // ---------- dejar una frase dentro de Otto (sin hablar todavía) y hacerla hablar
  function tlCarga(k, bytes, prog) {
    if (!car || !bytes) return Promise.resolve(false);
    if (ottoVoz && ottoVoz.k === k) return ottoVoz.prom;
    enviar("IX"); enviar("B0," + TL_RATE + ",200000");                                   // abre la voz en trozos y NO empieza sola
    var yo = { k: k, listo: false }, mio = tlTurno, i = 0;
    ottoVoz = yo;
    function sigue() {
      if (ottoVoz !== yo || mio !== tlTurno || !car) return false;
      if (i >= bytes.length) { yo.listo = true; return true }
      var tr = bytes.slice(i, i + 1200); i += tr.length;
      return enviarBin("b" + tr.length, tr, true).then(function (s) { if (s < 0) return false; if (prog) prog(i / bytes.length); return sigue() });
    }
    yo.prom = Promise.resolve().then(sigue);
    return yo.prom;
  }
  function tlHabla(k, bytes) {
    var mio = tlTurno;
    return tlCarga(k, bytes).then(function (ok) {
      if (!ok || mio !== tlTurno) { if (mio === tlTurno) log("⚠ No he podido cargar la voz en Otto"); return }
      ottoVoz = null; hablando = true;
      var fin = new Promise(function (r) { esperaF = r; setTimeout(function () { if (esperaF === r) { esperaF = null; r() } }, bytes.length / TL_BPS * 1000 + 5000) });
      enviar("b0");                                                                       // ¡habla! (Otto contesta F al acabar)
      return fin.then(function () { hablando = false });
    });
  }
  function tlPonIA() {                                    // las órdenes de moverse solo funcionan en modo IA
    var n = 0;
    function paso() {
      if (est.modo === 3) return true;
      if (n++ >= 4 || !car) return false;
      if (n === 1) log("🤖 Pongo a Otto en modo IA…");
      enviar("K" + hex2(K.POWER)); return espera(1800).then(paso);
    }
    zEnviada = true;
    return (est.modo < 0 ? espera(1500) : Promise.resolve()).then(paso);
  }
  function tlPaso(p, mio) {
    if (p.vel) { ls("otto_vel", String(p.vel)); enviar("V" + p.vel); return espera(50) }
    if (p.espera) { var t0 = Date.now(); return (function sigue() { if (mio !== tlTurno || Date.now() - t0 >= p.espera) return; return espera(Math.min(100, p.espera - (Date.now() - t0))).then(sigue) })() }
    if (p.cara && !est.pantalla) { log("ℹ️ Línea " + p.n + ": Otto no tiene la pantalla conectada, me salto la cara"); return Promise.resolve() }
    if (p.w) return accion(p.w.map(String));
    return Promise.resolve();
  }
  // ---------- mensajes y barra
  function tlMsg(t, tipo) { log(t); if (!ui.tlMsg) return; ui.tlMsg.textContent = t; ui.tlMsg.hidden = !t; ui.tlMsg.style.background = tipo === "mal" ? "#6a1d1d" : tipo === "bien" ? "#1d5a33" : "#1a2440" }
  function tlBarra(f, t) { if (ui.tlBar) ui.tlBar.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + "%"; if (t != null && ui.tlBarT) ui.tlBarT.textContent = t }
  function tlMarca(n) { (ui.tlFilas || []).forEach(function (f, i) { f.style.borderColor = i + 1 === n ? "#c9a24b" : "" }) }
  function tlEstado(codigo) {
    if (!ui.tlSub) return;
    var r = tlParse(codigo);
    ui.tlSub.textContent = r.error ? "❌ " + r.error : ls("otto_tl_subido") === tlHash(r.pasos) ? "✅ Subido: ya puedes pulsar ▶ Ejecutar" : "⬆️ Sin subir (o lo has cambiado): pulsa ⬆️ Subir antes de ejecutar";
  }
  // ---------- ⬆️ SUBIR: comprueba, crea todas las voces, las guarda en el móvil y deja la 1.ª dentro de Otto
  function tlSube(codigo) {
    var r = tlParse(codigo); if (r.error) { tlMsg("❌ " + r.error + "\nNo se ha subido nada.", "mal"); return }
    var mio = ++tlTurno, voces = [], vistas = {}; ottoVoz = null; tlSinGemini = false;
    r.pasos.forEach(function (p) { if (p.voz && !vistas[p.k]) { vistas[p.k] = 1; voces.push(p) } });
    var cuenta = { luz: 0, mov: 0, son: 0, otro: 0 };
    r.pasos.forEach(function (p) { var t = p.w ? p.w[0] : "";
      if (/COLOR|CARA|DIBUJO/.test(t)) cuenta.luz++; else if (/ANDA|TRUCO|POSE/.test(t)) cuenta.mov++; else if (/SONIDO|CANCION/.test(t)) cuenta.son++; else if (!p.voz) cuenta.otro++ });
    // estimación de tiempo: crear cada voz (~5 s Gemini, ~3 s Piper; 0 si ya está en el móvil) + guardar la 1.ª dentro de Otto
    var tGen = 5000, bps = Math.min(6000, +ls("otto_bps") || 1700), hechas = 0, t0 = Date.now();
    function bytes1() { var p = voces[0]; return !p ? 0 : tlAudios[p.k] ? tlAudios[p.k].length : p.texto.length / 13 * TL_BPS }
    function queda(faltanVoces, faltaBytes) { var s = Math.round((faltanVoces * tGen + (car ? faltaBytes / bps * 1000 : 0)) / 1000);
      return s <= 1 ? " · ⏱️ casi está" : " · ⏱️ quedan unos " + (s >= 90 ? Math.round(s / 60) + " min" : s + " s") }
    function marca(f, txt) { tlBarra(f, Math.round(f * 100) + " % · " + txt) }
    tlMsg("⬆️ Subiendo…");
    marca(0, "🎨 Efectos de luz: " + cuenta.luz + " · 🚶 movimientos: " + cuenta.mov + " · 🔊 sonidos y melodías: " + cuenta.son + " · 🗣️ audios: " + voces.length);
    var c = espera(700).then(function () {
      marca(0.05, "✅ Coreografía comprobada (" + r.pasos.length + " pasos, luces y movimientos) y guardada en el móvil" + queda(voces.length, bytes1()));
      return espera(500);
    }), seg = 0;
    voces.forEach(function (p, i) { c = c.then(function () {
      if (mio !== tlTurno) throw new Error("parado");
      var f = 0.05 + i / voces.length * 0.75, ti = Date.now();
      marca(f, "🗣️ Audio " + (i + 1) + " de " + voces.length + " (" + tlVozNombre(p.voz) + "): «" + p.texto.slice(0, 40) + (p.texto.length > 40 ? "…" : "") + "»" + queda(voces.length - i, bytes1()));
      return tlLee(p.k).then(function (b) {
        if (b) return b;
        return tlGenera(p.voz, p.texto, function (t) { marca(f, t) }).then(function (b2) {
          hechas++; tGen = Math.round((tGen + (Date.now() - ti)) / 2);   // aprende lo que tarda de verdad
          if (b2.length > TL_MAX) throw new Error("Línea " + p.n + ": la frase dura " + Math.round(b2.length / TL_BPS) + " s y NO CABE en la memoria de Otto (máximo unos 30 s). Pártela en dos VOZ.");
          return tlGuarda(p.k, b2).then(function (ok) { if (!ok) throw new Error("No cabe en la memoria del móvil. Borra fotos o vídeos y vuelve a Subir."); return b2 });
        });
      }).then(function (b) {
        if (b.length > TL_MAX) throw new Error("Línea " + p.n + ": la frase NO CABE en la memoria de Otto (máximo unos 30 s). Pártela en dos VOZ.");
        seg += b.length / TL_BPS;
      });
    }) });
    c.then(function () {
      if (mio !== tlTurno) throw new Error("parado");
      ls("otto_tl_subido", tlHash(r.pasos));
      var primera = voces[0];
      if (!primera) return "sin voz";
      if (!car) return "sin otto";
      var tot = tlAudios[primera.k].length;
      marca(0.8, "📡 Guardando el audio 1 dentro de Otto (" + (tot / 1024).toFixed(0) + " KB)" + queda(0, tot));
      return tlCarga(primera.k, tlAudios[primera.k], function (f) { marca(0.8 + 0.2 * f, "📡 Guardando el audio 1 dentro de Otto: «" + primera.texto.slice(0, 30) + "…»" + queda(0, tot * (1 - f))) })
        .then(function (ok) { return ok ? "ok" : "sin otto" });
    }).then(function (q) {
      marca(1, "✅ Subido en " + Math.round((Date.now() - t0) / 1000) + " s");
      tlMsg("✅ Subido: " + r.pasos.length + " pasos (🎨 " + cuenta.luz + " de luz, 🚶 " + cuenta.mov + " movimientos, 🔊 " + cuenta.son + " sonidos) y 🗣️ " + voces.length + " audios (" + Math.round(seg) + " s de voz)." +
        (q === "sin otto" ? "\n🔗 Otto no está conectado: el 1.er audio se guardará en Otto al pulsar ▶ Ejecutar." : "") + "\nYa puedes pulsar ▶ Ejecutar.", "bien");
      tlEstado(codigo);
    }).catch(function (e) {
      if (/parado/.test(e.message)) return;
      tlBarra(0, "❌ No se ha subido"); tlMsg("❌ " + textoError(e).replace(/^Error: /, ""), "mal");
    });
  }
  // ---------- ▶ EJECUTAR
  function tlEjecuta(codigo, soloEstos) {
    var r = tlParse(codigo); if (r.error) { tlMsg("❌ " + r.error + "\nNo se ha ejecutado nada.", "mal"); return }
    if (!car) { tlMsg("🔗 Primero conecta a Otto (botón 🔗 Conectar de arriba).", "mal"); return }
    var pasos = soloEstos ? soloEstos(r.pasos) : r.pasos;
    if (!soloEstos && ls("otto_tl_subido") !== tlHash(r.pasos)) { tlMsg("⬆️ Has cambiado el timeline (o aún no está subido). Pulsa ⬆️ Subir y después ▶ Ejecutar.", "mal"); return }
    var mio = ++tlTurno, voces = pasos.filter(function (p) { return p.voz });
    Promise.all(voces.map(function (p) { return tlLee(p.k) })).then(function (lista) {
      if (mio !== tlTurno) return;
      var falta = voces.filter(function (p, i) { return !lista[i] })[0];
      if (falta && !soloEstos) { ls("otto_tl_subido", ""); tlEstado(codigo); tlMsg("⬆️ Falta la voz de la línea " + falta.n + " en el móvil. Pulsa ⬆️ Subir otra vez.", "mal"); return }
      tlCorre = true; tlMsg("▶ Empezando…"); cortaTodo(); tlTurno = mio;
      return tlPonIA().then(function (ok) {
        if (mio !== tlTurno) return;
        if (!ok) { tlMsg("⚠ No he podido poner a Otto en modo IA. Pulsa ⏻ hasta que tenga la luz blanca y vuelve a ▶ Ejecutar.", "mal"); return }
        function proxVoz(j) { for (; j < pasos.length; j++) if (pasos[j].voz) return pasos[j]; return null }
        var pv = proxVoz(0);
        var prep = function (p) {                            // la voz de «Probar» que aún no está creada
          if (tlAudios[p.k]) return Promise.resolve();
          tlMsg("🗣️ Creando la voz…"); return tlGenera(p.voz, p.texto, function (t) { tlMsg(t) }).then(function (b) { return tlGuarda(p.k, b) });
        };
        if (pv && tlAudios[pv.k]) tlCarga(pv.k, tlAudios[pv.k]);   // la 1.ª frase ya va entrando en Otto mientras hace lo de antes
        var c = Promise.resolve();
        pasos.forEach(function (p, j) { c = c.then(function () {
          if (mio !== tlTurno) return;
          tlMarca(p.n); tlBarra(j / pasos.length, "▶ " + (j + 1) + "/" + pasos.length + " · línea " + p.n + ": " + p.txt.slice(0, 50));
          if (p.voz) return prep(p).then(function () { if (mio === tlTurno) return tlHabla(p.k, tlAudios[p.k]) }).then(function () {
            var nx = proxVoz(j + 1); if (nx && mio === tlTurno && tlAudios[nx.k]) tlCarga(nx.k, tlAudios[nx.k]);   // la siguiente frase entra mientras hace los pasos
          });
          return tlPaso(p, mio);
        }) });
        return c.then(function () { if (mio === tlTurno) { tlBarra(1, "✅ Acabado"); tlMsg("✅ ¡Timeline acabado!", "bien") } });
      });
    }).catch(function (e) { if (mio === tlTurno) tlMsg("⚠ " + textoError(e), "mal") })
      .then(function () { if (mio === tlTurno) { tlCorre = false; tlMarca(0) } });
  }
  function tlParar() { tlTurno++; ottoVoz = null; cortaTodo(); tlCorre = false; hablando = false; tlMarca(0); tlBarra(0, "⏹ Parado"); tlMsg("⏹ Parado. (Si Otto estaba dando un paso, lo acaba.)") }

  // ---------- pantallas
  var cssTL = h("style");
  cssTL.textContent = [
    ".ot-tlcab{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}.ot-tlcab h3{margin:0 0 0 4px}",
    ".ot-tl-big{display:block;width:100%;padding:16px;font-size:17px;margin:8px 0;text-align:left}.ot-tl-big small{display:block;font-size:12px;opacity:.8;margin-top:4px}",
    ".ot-tl-paso{display:flex;gap:6px;flex-wrap:wrap;align-items:center;background:#111a2e;border:1px solid #2a3350;border-radius:12px;padding:8px;margin-bottom:6px}",
    ".ot-tl-paso select,.ot-tl-paso input{background:#0a1020;color:#fff;border:1px solid #3a4560;border-radius:8px;padding:6px;font:inherit;max-width:100%}",
    ".ot-tl-paso input[type=text]{flex:1 1 160px;min-width:0}.ot-tl-paso input[type=number]{width:70px}.ot-tl-paso input[type=color]{width:44px;height:34px;padding:2px}",
    ".ot-tl-paso .ot-b{padding:6px 9px}.ot-tl-n{font-size:12px;opacity:.6;min-width:20px}",
    ".ot-ta{width:100%;box-sizing:border-box;min-height:240px;background:#0a1020;color:#d8f3ff;border:1px solid #3a4560;border-radius:10px;padding:10px;font:14px/1.5 ui-monospace,Menlo,Consolas,monospace;resize:vertical}",
    ".ot-barra{height:12px;background:#1a2440;border-radius:8px;overflow:hidden;margin:10px 0 4px}.ot-barra i{display:block;height:100%;width:0;background:linear-gradient(90deg,#c9a24b,#ffe08a);transition:width .25s}",
    ".ot-tabla{overflow-x:auto;margin-top:8px}.ot-tabla table{border-collapse:collapse;font-size:13px;width:100%}.ot-tabla td,.ot-tabla th{border:1px solid #2a3350;padding:6px;vertical-align:top;text-align:left}",
    ".ot-tabla th{color:#e9c46a}.ot-tabla code{color:#ffe08a;white-space:pre-wrap;font-family:ui-monospace,Menlo,Consolas,monospace}"
  ].join("");
  function tlCab(titulo, conAtras) {
    var c = h("div", "ot-tlcab");
    var home = h("button", "ot-b on", "🏠 Home"); home.onclick = function () { verTL = null; pinta() }; c.appendChild(home);
    if (conAtras) { var at = h("button", "ot-b", "⏱️ Menú Timeline"); at.onclick = function () { verTL = "menu"; pinta() }; c.appendChild(at) }
    c.appendChild(h("h3", "", titulo));
    return c;
  }
  function tlControles(dameCodigo) {
    var d = h("div", "");
    var f = h("div", "ot-fila"); f.style.maxWidth = "none"; f.style.justifyContent = "flex-start";
    var bs = h("button", "ot-b", "⬆️ Subir"), be = h("button", "ot-b on", "▶ Ejecutar"), bp = h("button", "ot-b", "⏹ STOP");
    bp.style.background = "#a32020"; bp.style.borderColor = "#ff7070"; bp.style.color = "#fff";
    bs.onclick = function () { tlSube(dameCodigo()) }; be.onclick = function () { tlEjecuta(dameCodigo()) }; bp.onclick = tlParar;
    [bs, be, bp].forEach(function (b) { f.appendChild(b) }); d.appendChild(f);
    var barra = h("div", "ot-barra"); ui.tlBar = h("i"); barra.appendChild(ui.tlBar); d.appendChild(barra);
    ui.tlBarT = h("div", "ot-est", ""); d.appendChild(ui.tlBarT);
    ui.tlSub = h("div", "ot-est", ""); d.appendChild(ui.tlSub);
    ui.tlMsg = h("div", "ot-mic"); ui.tlMsg.hidden = true; ui.tlMsg.style.whiteSpace = "pre-wrap"; d.appendChild(ui.tlMsg);
    return d;
  }
  function tlLog() { var lp = h("div", "ot-p"); lp.appendChild(h("h3", "", "📝 Mensajes")); ui.log = h("div", "ot-log"); ui.log.textContent = textoLog; lp.appendChild(ui.log); return lp }
  function tlTabla() {
    var t = h("div", "ot-tabla"), tb = h("table"), tr = h("tr");
    ["Orden", "Qué hace", "Ejemplo"].forEach(function (x) { tr.appendChild(h("th", "", x)) }); tb.appendChild(tr);
    TL_DOC.forEach(function (d) { var r = h("tr"), a = h("td"), b = h("td", "", d[1]), c = h("td");
      a.appendChild(h("code", "", d[0])); c.appendChild(h("code", "", d[2])); r.appendChild(a); r.appendChild(b); r.appendChild(c); tb.appendChild(r) });
    t.appendChild(tb); return t;
  }
  function tlCopia(texto, boton) {
    var ok = function () { var v = boton.textContent; boton.textContent = "✅ Copiado"; setTimeout(function () { boton.textContent = v }, 1500) };
    try { navigator.clipboard.writeText(texto).then(ok, function () { prompt("Copia esto:", texto) }) } catch (e) { prompt("Copia esto:", texto) }
  }
  function timeline() {
    var w = h("div", ""); w.style.width = "min(640px,100%)"; w.style.display = "flex"; w.style.flexDirection = "column"; w.style.gap = "12px";
    if (!cssTL.parentNode) document.head.appendChild(cssTL);
    ui.tlFilas = []; ui.tlMsg = ui.tlBar = ui.tlBarT = ui.tlSub = null;
    var p = h("div", "ot-p"); w.appendChild(p);
    if (verTL === "menu") {
      p.appendChild(tlCab("⏱️ Timeline", false));
      p.appendChild(h("div", "ot-est", "Haz que " + (est.nombre || "Otto") + " haga muchas cosas seguidas: hablar, andar, trucos, colores, caras, melodías…"));
      var b1 = h("button", "ot-b ot-tl-big"); b1.appendChild(h("div", "", "🧩 Timeline normal")); b1.appendChild(h("small", "", "Añade pasos con botones, cámbialos de orden y pruébalos uno a uno."));
      b1.onclick = function () { verTL = "normal"; pinta() };
      var b2 = h("button", "ot-b ot-tl-big"); b2.appendChild(h("div", "", "🤖 Timeline con código de Claude")); b2.appendChild(h("small", "", "Pega el código que te escribe Claude y pulsa ⬆️ Subir y ▶ Ejecutar."));
      b2.onclick = function () { verTL = "codigo"; pinta() };
      p.appendChild(b1); p.appendChild(b2);
    } else if (verTL === "codigo") {
      p.appendChild(tlCab("🤖 Timeline con código de Claude", true));
      p.appendChild(h("div", "ot-est", "Pega aquí el código (una orden por línea). Después: ⬆️ Subir → ▶ Ejecutar."));
      var ta = h("textarea", "ot-ta"); ta.spellcheck = false; ta.autocapitalize = "off"; ta.setAttribute("autocorrect", "off");
      ta.value = ls("otto_tl_codigo") || "# Rutina de ejemplo\nVOZ_TIPO Puck\nCOLOR ff00ff\nVOZ ¡Hola a todos! Soy " + (est.nombre || "Otto") + ".\nANDA adelante 3\nTRUCO saludar\nMELODIA cumple\nESPERA 1\nCOLOR normal";
      ta.oninput = function () { ls("otto_tl_codigo", ta.value); tlEstado(ta.value) };
      p.appendChild(ta);
      p.appendChild(tlControles(function () { return ta.value }));
      var f2 = h("div", "ot-fila"); f2.style.maxWidth = "none"; f2.style.justifyContent = "flex-start"; f2.style.marginTop = "8px";
      var bt = h("button", "ot-b", "📖 Tabla de órdenes"), bc = h("button", "ot-b", "📋 Copiar instrucciones para Claude"), bv = h("button", "ot-b", "🧽 Vaciar");
      var caja = h("div", ""); caja.hidden = true; caja.appendChild(tlTabla());
      bt.onclick = function () { caja.hidden = !caja.hidden };
      bc.onclick = function () { tlCopia(tlTextoClaude(), bc) };
      bv.onclick = function () { if (bv.dataset.seguro) { ta.value = ""; ls("otto_tl_codigo", ""); tlEstado(""); bv.textContent = "🧽 Vaciar"; delete bv.dataset.seguro }
                                 else { bv.dataset.seguro = "1"; bv.textContent = "🧽 ¿Seguro? Pulsa otra vez"; setTimeout(function () { delete bv.dataset.seguro; bv.textContent = "🧽 Vaciar" }, 3000) } };
      [bt, bc, bv].forEach(function (b) { f2.appendChild(b) }); p.appendChild(f2); p.appendChild(caja);
      tlEstado(ta.value);
    } else {
      p.appendChild(tlCab("🧩 Timeline normal", true));
      w.appendChild(tlEditor(p));
    }
    w.appendChild(tlLog());
    return w;
  }
  // ---------- editor del Timeline normal (cada paso = una línea del mismo lenguaje)
  var TL_ED = [
    ["VOZ", "🗣️ Hablar", [["txt", "¡Hola a todos!"]]],
    ["VOZ_TIPO", "🎙️ Tipo de voz", [["sel", TL_GEMINI.map(function (v) { return v[0] }).concat(Object.keys(TL_PIPER))]]],
    ["ANDA", "🚶 Andar", [["sel", Object.keys(TL_DIR)], ["num", 1, 6, 2, 1]]],
    ["TRUCO", "🎩 Truco", [["sel", Object.keys(TL_TRUCO)]]],
    ["BAILE", "💃 Baile", []],
    ["COLOR", "🎨 Color", [["color"]]],
    ["CARA", "😀 Cara / dibujo", [["sel", Object.keys(TL_CARA).concat(Object.keys(TL_DIBUJO))]]],
    ["MELODIA", "🎵 Melodía", [["sel", Object.keys(TL_MELODIA)]]],
    ["SONIDO", "🔊 Sonido", [["sel", Object.keys(TL_SONIDO)]]],
    ["ESPERA", "⏳ Esperar (s)", [["num", 0.1, 60, 1, 0.1]]],
    ["POSE", "🧍 Pose (s)", [["sel", Object.keys(POSES)], ["num", 0.2, 5, 1.5, 0.1]]],
    ["VELOCIDAD", "🐇 Velocidad", [["num", 1, 10, 5, 1]]]
  ];
  function tlEdDef(c) { for (var i = 0; i < TL_ED.length; i++) if (TL_ED[i][0] === c) return TL_ED[i]; return TL_ED[0] }
  function tlEdNuevo(c) { var d = tlEdDef(c); return { c: c, a: d[2].map(function (x) { return x[0] === "txt" ? x[1] : x[0] === "sel" ? x[1][0] : x[0] === "color" ? "rojo" : String(x[3]) }) } }
  function tlEdLinea(s) { return s.c + (s.a.length ? " " + s.a.join(" ") : "") }
  function tlEdLee() { try { var x = JSON.parse(ls("otto_tl_pasos") || "null"); if (Array.isArray(x)) return x } catch (e) {} return [tlEdNuevo("VOZ"), tlEdNuevo("ANDA"), tlEdNuevo("TRUCO")] }
  function tlEditor(p) {
    var pasos = tlEdLee(), lista = h("div", "");
    function codigo() { return pasos.map(tlEdLinea).join("\n") }
    function guarda() { ls("otto_tl_pasos", JSON.stringify(pasos)); tlEstado(codigo()) }
    function repinta() {
      lista.innerHTML = ""; ui.tlFilas = [];
      if (!pasos.length) lista.appendChild(h("div", "ot-est", "No hay pasos. Añade uno abajo 👇"));
      pasos.forEach(function (s, i) {
        var d = tlEdDef(s.c), f = h("div", "ot-tl-paso"); ui.tlFilas.push(f);
        f.appendChild(h("span", "ot-tl-n", String(i + 1)));
        var tipo = h("select"); TL_ED.forEach(function (t) { var o = h("option", "", t[1]); o.value = t[0]; tipo.appendChild(o) }); tipo.value = s.c;
        tipo.onchange = function () { pasos[i] = tlEdNuevo(tipo.value); guarda(); repinta() };
        f.appendChild(tipo);
        d[2].forEach(function (x, q) {
          var e;
          if (x[0] === "txt") { e = h("input"); e.type = "text"; e.value = s.a[q] || ""; e.placeholder = x[1]; e.oninput = function () { s.a[q] = e.value.replace(/\n/g, " "); guarda() } }
          else if (x[0] === "sel") { e = h("select"); x[1].forEach(function (v) { var o = h("option", "", v); o.value = v; e.appendChild(o) }); e.value = s.a[q]; e.onchange = function () { s.a[q] = e.value; guarda() } }
          else if (x[0] === "num") { e = h("input"); e.type = "number"; e.min = x[1]; e.max = x[2]; e.step = x[4]; e.value = s.a[q]; e.oninput = function () { s.a[q] = e.value; guarda() } }
          else if (x[0] === "color") {
            e = h("span", ""); e.style.display = "inline-flex"; e.style.gap = "6px";
            var sel = h("select"); Object.keys(TL_COLOR).concat(["normal", "otro…"]).forEach(function (v) { var o = h("option", "", v); o.value = v; sel.appendChild(o) });
            var pick = h("input"); pick.type = "color";
            var esHex = /^[0-9a-f]{6}$/i.test(s.a[q] || ""); sel.value = esHex ? "otro…" : s.a[q]; pick.value = "#" + (esHex ? s.a[q] : TL_COLOR[s.a[q]] || "ff0000"); pick.hidden = !esHex;
            sel.onchange = function () { pick.hidden = sel.value !== "otro…"; s.a[q] = sel.value === "otro…" ? pick.value.slice(1) : sel.value; guarda() };
            pick.oninput = function () { s.a[q] = pick.value.slice(1); guarda() };
            e.appendChild(sel); e.appendChild(pick);
          }
          f.appendChild(e);
        });
        var pr = h("button", "ot-b", "▶"); pr.title = "Probar este paso";
        pr.onclick = function () { tlEjecuta(codigo(), function (todos) { return todos.filter(function (x) { return x.n === i + 1 }) }) };
        var su = h("button", "ot-b", "▲"), ba = h("button", "ot-b", "▼"), bo = h("button", "ot-b", "🗑");
        su.onclick = function () { if (i > 0) { var t = pasos[i - 1]; pasos[i - 1] = pasos[i]; pasos[i] = t; guarda(); repinta() } };
        ba.onclick = function () { if (i < pasos.length - 1) { var t = pasos[i + 1]; pasos[i + 1] = pasos[i]; pasos[i] = t; guarda(); repinta() } };
        bo.onclick = function () { pasos.splice(i, 1); guarda(); repinta() };
        [pr, su, ba, bo].forEach(function (b) { f.appendChild(b) });
        lista.appendChild(f);
      });
    }
    p.appendChild(h("div", "ot-est", "Cada fila es un paso. ▶ lo prueba solo, ▲▼ lo mueve, 🗑 lo borra. Se guarda solo en este móvil."));
    p.appendChild(lista);
    var fa = h("div", "ot-fila"); fa.style.maxWidth = "none"; fa.style.justifyContent = "flex-start"; fa.style.margin = "6px 0";
    var nuevo = h("select"); nuevo.className = "ot-b"; TL_ED.forEach(function (t) { var o = h("option", "", t[1]); o.value = t[0]; nuevo.appendChild(o) });
    var add = h("button", "ot-b on", "➕ Añadir paso"); add.onclick = function () { pasos.push(tlEdNuevo(nuevo.value)); guarda(); repinta(); lista.lastChild && lista.lastChild.scrollIntoView({ block: "nearest" }) };
    fa.appendChild(nuevo); fa.appendChild(add); p.appendChild(fa);
    p.appendChild(tlControles(codigo));
    var fe = h("div", "ot-fila"); fe.style.maxWidth = "none"; fe.style.justifyContent = "flex-start"; fe.style.marginTop = "8px";
    var ex = h("button", "ot-b", "📤 Exportar como código"), caja = h("div", ""); caja.hidden = true;
    var ta = h("textarea", "ot-ta"); ta.readOnly = true; ta.style.minHeight = "140px";
    var cp = h("button", "ot-b", "📋 Copiar"), ab = h("button", "ot-b", "🤖 Abrir en Timeline con código");
    cp.onclick = function () { tlCopia(ta.value, cp) };
    ab.onclick = function () { ls("otto_tl_codigo", ta.value); verTL = "codigo"; pinta() };
    ex.onclick = function () { ta.value = "# Timeline de " + (est.nombre || "Otto") + "\n" + codigo(); caja.hidden = !caja.hidden };
    caja.appendChild(ta); var fc = h("div", "ot-fila"); fc.style.maxWidth = "none"; fc.style.justifyContent = "flex-start"; fc.appendChild(cp); fc.appendChild(ab); caja.appendChild(fc);
    fe.appendChild(ex); p.appendChild(fe); p.appendChild(caja);
    repinta(); tlEstado(codigo());
    return h("div", "");
  }

  // ---------- configuración
  function configuracionRepinta() { pinta() }
  function configuracion() {
    var p = h("div", "ot-p"); p.appendChild(h("h3", "", "⚙️ Configuración"));
    function campo(et, clave, tipo, ph) { p.appendChild(h("div", "", et)); var i = h("input", "ot-in"); i.type = tipo || "text"; i.placeholder = ph || ""; i.value = ls(clave); p.appendChild(i); return i }
    var nom = campo("🤖 Nombre del robot (lo dice al encenderse):", "otto_nombre", "text", "Otto");
    var api = campo("🔑 Clave de la API de Gemini (se guarda solo en este móvil):", "otto_api", "password", "AIza…");
    var mod = campo("🧠 Modelo de Gemini (déjalo vacío = automático):", "otto_modelo", "text", "automático");
    p.appendChild(h("div", "", "🔊 ¿Con qué voz contesta la IA?"));
    var sel = h("select", "ot-in"); [["gemini", "Voz de Gemini por Otto (si se gasta, pasa sola a Piper)"], ["piper", "Voz Piper por Otto (gratis y sin límites)"], ["movil", "Voz del móvil (la más rápida)"], ["otto", "Voz de sílabas de Otto (experimental)"]].forEach(function (x) { var o = h("option", "", x[1]); o.value = x[0]; sel.appendChild(o) });
    sel.value = ls("otto_voz") || "gemini"; p.appendChild(sel);
    p.appendChild(h("div", "", "🎙️ Voz Piper (gratis): toca ▶ para escucharlas y elige la que más te guste:"));
    var lv = h("div", ""); lv.style.margin = "6px 0 12px";
    var FRASE = "¡Hola! Soy " + (est.nombre || "Otto") + ", tu robot. ¿Jugamos un rato?";
    VOCES_PIPER.forEach(function (v) {
      var f = h("div", "ot-fila"); f.style.maxWidth = "none"; f.style.justifyContent = "flex-start"; f.style.alignItems = "center"; f.style.marginBottom = "6px";
      var elegir = h("button", "ot-b" + (vozPiperId() === v[0] ? " on" : ""), (vozPiperId() === v[0] ? "✅ " : "") + v[1]); elegir.style.flex = "1 1 160px"; elegir.style.textAlign = "left";
      elegir.onclick = function () { ls("otto_piper", v[0]); configuracionRepinta() };
      var oir = h("button", "ot-b", "▶ móvil"); oir.onclick = function () { oir.textContent = "⏳"; piperWav(FRASE, v[0]).then(function (b) { var a = new Audio(URL.createObjectURL(b)); a.play(); oir.textContent = "▶ móvil" }, function (e) { oir.textContent = "⚠"; log("⚠ Piper: " + textoError(e)) }) };
      var enOtto = h("button", "ot-b", "🤖 Otto"); enOtto.onclick = function () { if (!car) { log("Conecta a Otto primero"); return } enOtto.textContent = "⏳";
        piperWav(FRASE, v[0]).then(wavA24k).then(function (pcm) { return mandaVozHecha(pcm, FRASE, []) }).then(function () { enOtto.textContent = "🤖 Otto" }, function () { enOtto.textContent = "⚠" }) };
      f.appendChild(elegir); f.appendChild(oir); f.appendChild(enOtto); lv.appendChild(f);
    });
    p.appendChild(lv);
    p.appendChild(h("div", "", "⏱️ La voz de Otto:"));                                   // v30: dos botones con explicación pequeña
    var fm = h("div", "ot-fila"); fm.style.margin = "6px 0 12px"; fm.style.maxWidth = "none"; fm.style.justifyContent = "flex-start";
    [["rapido", "⚡ Empezar rápido", "Habla antes, pero puede haber algún corte."], ["calidad", "🎵 Sin cortes", "Habla seguido, pero tarda más en responder."]].forEach(function (x) {
      var b = h("button", "ot-b"); b.style.textAlign = "left"; b.style.flex = "1 1 140px";
      b.appendChild(h("div", "", x[1])); var peq = h("div", "", x[2]); peq.style.fontSize = "12px"; peq.style.opacity = ".8"; peq.style.marginTop = "3px"; b.appendChild(peq);
      function marca() { [].forEach.call(fm.children, function (c) { c.classList.remove("on") }); b.classList.add("on") }
      if ((ls("otto_vozmodo") || "rapido") === x[0]) b.classList.add("on");
      b.onclick = function () { ls("otto_vozmodo", x[0]); marca() };
      fm.appendChild(b);
    });
    p.appendChild(fm);
    var g = h("button", "ot-b on", "💾 Guardar");
    g.onclick = function () {
      ls("otto_api", api.value.trim()); ls("otto_modelo", mod.value.trim()); ls("otto_voz", sel.value);
      var n = nom.value.trim(); if (n && n !== ls("otto_nombre")) { ls("otto_nombre", n); enviar("Y" + n.slice(0, 23)) }
      log("💾 Guardado"); pinta();
    };
    var sal = h("button", "ot-b", "👋 Probar saludo"); sal.onclick = function () { enviar("G") };
    var f = h("div", "ot-fila"); f.appendChild(g); f.appendChild(sal); p.appendChild(f);
    p.appendChild(h("div", "ot-est", "⚠️ No enseñes nunca la clave en vídeos ni se la des a nadie. Si se ve, bórrala en Google AI Studio y crea otra."));
    return p;
  }

  // ---------- pantalla principal
  var raiz = null, verConfig = false;
  var textoLog = "";
  function log(t) { textoLog = (t + "\n" + textoLog).slice(0, 3000); if (ui.log) ui.log.textContent = textoLog }
  function alerta(t) { log("⚠ " + t); aviso("⚠ " + t) }
  function aviso(t) { if (!ui.aviso) return; ui.aviso.textContent = t; ui.aviso.hidden = !t; if (t) log(t) }
  function pintaEstado() {
    if (!ui.est) return;
    var m = est.modo;
    ui.est.innerHTML = "";
    var dot = h("span", "ot-dot"); dot.style.background = m >= 0 ? COLMODO[m] : "#555"; ui.est.appendChild(dot);
    ui.est.appendChild(document.createTextNode(m >= 0 ? (est.nombre || "Otto") + " · Modo " + MODOS[m] + " · 🔊 " + est.vol + " · 🐇 " + est.vel + (est.pantalla ? " · 😀 pantalla" : "") : "Sin conectar"));
    if (ui.pant) ui.pant.hidden = !est.pantalla;
    if (m === 3) empiezaIA(); else if (ui.ia && !ui.ia.hidden) paraIA();
  }
  function pinta() {
    ui.main.innerHTML = "";
    if (verTL) { ui.main.appendChild(timeline()); return }   // v32
    if (verConfig) { ui.main.appendChild(configuracion()); return }
    ui.main.appendChild(vista === "vertical" ? mandoVertical() : mandoHorizontal());
    ui.ia = h("div", "ot-p"); ui.ia.hidden = est.modo !== 3; ui.ia.appendChild(h("h3", "", "🧠 Modo IA"));
    ui.iaInfo = h("div", "ot-est", ""); ui.ia.appendChild(ui.iaInfo);
    ui.bMic = h("button", "ot-b on", iaOn ? "🔇 Apagar micrófono" : "🎤 Activar micrófono"); ui.bMic.onclick = function () { iaOn ? microOff() : microOn() }; ui.ia.appendChild(ui.bMic);
    var bPara = h("button", "ot-b", "✋ Parar"); bPara.style.marginLeft = "8px"; bPara.onclick = function () { cortaTodo(); vuelveMicroSiHace(); log("✋ Parado") }; ui.ia.appendChild(bPara);
    ui.mic = h("div", "ot-mic"); ui.mic.hidden = !iaOn; ui.mic.style.marginTop = "8px"; ui.ia.appendChild(ui.mic);
    ui.main.insertBefore(ui.ia, ui.main.firstChild);
    ui.escribe = h("div", ""); ui.escribe.style.marginTop = "10px";
    var inp = h("input", "ot-in"); inp.placeholder = "Escribe a " + (est.nombre || "Otto") + "…"; var b = h("button", "ot-b on", "Enviar");
    b.onclick = function () { if (inp.value.trim()) { pregunta(inp.value.trim()); inp.value = ""; inp.blur() } };
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); b.onclick() } });   // «Intro» también envía
    inp.addEventListener("focus", function () { if (ui.escribe) luzEscucha(true) });
    inp.addEventListener("blur", function () { setTimeout(function () { if (!iaOn) luzEscucha(false) }, 300) });
    var pista = h("div", "ot-est", "💡 Truco: toca la caja, pulsa el 🎤 del TECLADO del iPhone, habla, y pulsa Enviar."); ui.escribe.appendChild(pista); ui.escribe.appendChild(inp); ui.escribe.appendChild(b); ui.ia.appendChild(ui.escribe);
    ui.pant = panelPantalla(); ui.pant.hidden = !est.pantalla; ui.main.appendChild(ui.pant);
    var lp = h("div", "ot-p"); lp.appendChild(h("h3", "", "📝 Mensajes")); ui.log = h("div", "ot-log"); ui.log.textContent = textoLog; lp.appendChild(ui.log); ui.main.appendChild(lp);
  }
  function abrir() {
    if (raiz) return;
    document.head.appendChild(css);
    raiz = h("div", "ot");
    var top = h("div", "ot-top");
    var salir = h("button", "ot-b", "✖ Salir"); salir.onclick = cerrar;
    ui.con = h("button", "ot-b", car ? "🔗 Conectado" : "🔗 Conectar"); ui.con.onclick = function () { if (!car) conectar(true) };
    var todos = h("button", "ot-b", "🔎 Solo Otto"); todos.onclick = function () { if (!car) conectar(false) };
    var cambia = h("button", "ot-b", "🔄 Cambiar mando"); cambia.onclick = function () { verConfig = false; verTL = null; vista = vista === "vertical" ? "horizontal" : "vertical"; ls("otto_vista", vista); pinta() };
    var conf = h("button", "ot-b", "⚙️"); conf.onclick = function () { verTL = null; verConfig = !verConfig; pinta() };
    var tlb = h("button", "ot-b", "⏱️ Timeline"); tlb.style.fontSize = "13px"; tlb.style.padding = "6px 10px"; tlb.onclick = function () { verConfig = false; verTL = verTL ? null : "menu"; pinta() };
    [salir, ui.con, todos, cambia, conf, tlb].forEach(function (b) { top.appendChild(b) });
    raiz.appendChild(top);
    var ver = h("span", "ot-est", "v32"); ver.style.marginLeft = "auto"; top.appendChild(ver);   // versión del controlador (para saber si el móvil tiene la nueva)
    ui.est = h("div", "ot-est", "Sin conectar"); raiz.appendChild(ui.est);
    ui.aviso = h("div", "ot-mic"); ui.aviso.hidden = true; ui.aviso.style.background = "#5a3a10"; raiz.appendChild(ui.aviso);
    ui.main = h("div", "ot-main"); raiz.appendChild(ui.main);
    document.body.appendChild(raiz); document.body.style.overflow = "hidden";
    pinta(); pintaEstado();
    if (!navigator.bluetooth) log("ℹ️ Para conectar en iPhone, abre lumimarcshows.com con la app «Bluefy» (gratis en la App Store).");
  }
  function cerrar() { paraIA(); clearInterval(tJoy); if (raiz) raiz.remove(); raiz = null; document.body.style.overflow = "" }
  window.OttoControl = { abrir: abrir };
})();
