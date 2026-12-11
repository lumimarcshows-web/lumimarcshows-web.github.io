// 🔦 Show de Linternas Lumimarc · cosas comunes (móvil y control)
(function () {
  "use strict";
  var cfg = {
    apiKey: "AIzaSyBBz-A2LmBdAB7rJsnkmiB_dcxR7c1FJeI",
    authDomain: "lumimarcshows-a978c.firebaseapp.com",
    projectId: "lumimarcshows-a978c",
    storageBucket: "lumimarcshows-a978c.firebasestorage.app",
    messagingSenderId: "188689194543",
    appId: "1:188689194543:web:d55a2358a56d8d8288b0da"
  };
  var db = null, FV = null;
  if (window.firebase) {                  // el simulador funciona sin Firebase
    firebase.initializeApp(cfg);
    try { if (firebase.appCheck) firebase.appCheck().activate(new firebase.appCheck.ReCaptchaEnterpriseProvider("6Lce2iwuAAAAAGUD1GYzKwGaD5behbfCEmWKFEO9"), true) } catch (e) {}
    db = firebase.firestore(); FV = firebase.firestore.FieldValue;
  }

  var L = window.LL = {
    db: db, FV: FV,
    URL: "https://lumimarcshows.com/linternas",
    ESTADO: db && db.collection("linternas_estado").doc("actual"),
    MOVILES: db && db.collection("linternas_movil"),
    VEL_MAX: 3,            // como mucho 3 destellos por segundo (seguro para la vista)
    desfase: 0,            // reloj del servidor - reloj de este aparato (ms)
    ahora: function () { return Date.now() + L.desfase },

    // sincronizar el reloj con el servidor: escribe la hora del servidor y la lee
    sincroniza: function (ref, extra) {
      var mejor = null;
      function una() {
        var t0 = Date.now(), datos = Object.assign({ ping: FV.serverTimestamp() }, extra || {});
        return ref.set(datos, { merge: true }).then(function () {
          var t1 = Date.now();
          return ref.get({ source: "server" }).then(function (s) {
            var p = s.get("ping"); if (!p) return;
            var rtt = t1 - t0, off = p.toMillis() - (t0 + t1) / 2;
            if (!mejor || rtt < mejor.rtt) mejor = { rtt: rtt, off: off };
          });
        });
      }
      return una().then(una).then(una).then(function () { if (mejor) L.desfase = mejor.off; return mejor });
    },

    // ======== los efectos: cuánto brilla un móvil (0..1) ========
    // c = orden {ef, vel, en, id}; m = {x, y, i (número), n (cuántos), id}; t = hora del servidor (ms)
    nivel: function (c, m, t) {
      if (!c || !c.ef) return 0;
      var s = (t - (c.en || 0)) / 1000; if (s < 0) return c.antes ? L.nivel(c.antes, m, t) : 0;
      var v = Math.min(L.VEL_MAX, Math.max(0.2, c.vel || 1));
      var x = m.x == null ? 0.5 : m.x, y = m.y == null ? 0.5 : m.y;
      if (c.dur && s > c.dur) return 0;          // cada orden puede durar un tiempo y luego se apaga
      function fr(a) { return a - Math.floor(a) }
      function azar(a, b) { var h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h) }
      switch (c.ef) {
        case "off": return 0;
        case "on": return 1;
        case "parpadeo": return fr(s * v) < 0.5 ? 1 : 0;
        case "latido": return fr(s * v) < 0.22 ? 1 : 0;
        case "ola_x": return fr(s * v * 0.6 - x) < 0.28 ? 1 : 0;
        case "ola_xr": return fr(s * v * 0.6 - (1 - x)) < 0.28 ? 1 : 0;
        case "ola_y": return fr(s * v * 0.6 - y) < 0.28 ? 1 : 0;
        case "radar": var a = Math.atan2(y - 0.5, x - 0.5) / (2 * Math.PI) + 0.5; return fr(s * v * 0.5 - a) < 0.2 ? 1 : 0;
        case "centro": var d = Math.hypot(x - 0.5, y - 0.5) * 1.6; return fr(s * v * 0.6 - d) < 0.25 ? 1 : 0;
        case "chispas": return azar(m.i + 1, Math.floor(s * v)) < 0.3 ? 1 : 0;
        case "uno": return m.n ? (Math.floor(s * v) % m.n === m.i ? 1 : 0) : 0;
        case "mitades": return ((Math.floor(s * v) % 2 === 0) === (x < 0.5)) ? 1 : 0;
        case "subir": return (1 - y) <= Math.min(1, s * v * 0.35) ? 1 : 0;
        case "boom": return s < 1.2 ? 1 : 0;
        case "una": return m.id === c.id ? 1 : 0;
        case "flash": return 1;                                   // un golpe (dura c.dur)
        case "punto":                                             // campanita: se encienden los móviles cerca de (cx, cy)
          var r = Math.max(0.18, 0.6 / Math.sqrt(Math.max(1, m.n || 1)));
          return Math.hypot((x - (c.cx == null ? 0.5 : c.cx)) * 1.6, y - (c.cy == null ? 0.5 : c.cy)) < r ? 1 : 0;
        default: return 0;
      }
    },
    EFECTOS: [
      ["on", "💡 Todos encendidos", "1"], ["off", "⚫ Todos apagados", "0"],
      ["parpadeo", "✨ Parpadeo", "2"], ["latido", "💓 Latido", "3"],
      ["ola_x", "🌊 Ola ➡️", "4"], ["ola_xr", "🌊 Ola ⬅️", "5"], ["ola_y", "⬇️ Cascada", "6"],
      ["radar", "📡 Radar", "7"], ["centro", "🎯 Desde el centro", "8"], ["chispas", "🎆 Chispas", "9"],
      ["uno", "👉 Uno a uno", "q"], ["mitades", "↔️ Mitades", "w"], ["subir", "⬆️ Subir", "e"], ["boom", "💥 BOOM", "r"]
    ],
    // show grabado que tocan los móviles solos: programa = {cues:[{t, ef, ...}], inicio (hora servidor ms), duracion}
    cueEn: function (pr, t) {
      if (!pr || !pr.cues || !pr.cues.length) return null;
      var s = (t - pr.inicio) / 1000; if (s < 0 || s > (pr.duracion || 1e9)) return null;
      var a = 0, b = pr.cues.length - 1; if (pr.cues[0].t > s) return null;
      while (a < b) { var mid = (a + b + 1) >> 1; if (pr.cues[mid].t <= s) a = mid; else b = mid - 1 }
      return Object.assign({}, pr.cues[a], { en: pr.inicio + pr.cues[a].t * 1000 });
    },
    activo: function (pr, t) { return !!(pr && pr.cues && t >= pr.inicio && t <= pr.inicio + (pr.duracion || 0) * 1000) },
    COLORES: ["#ffffff", "#ff2a2a", "#ff8a00", "#ffe100", "#2aff5a", "#00e5ff", "#2a5bff", "#b02aff", "#ff2ad4"]
  };
})();
