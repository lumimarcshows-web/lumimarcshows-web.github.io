// Karaoke Lumimarc · cosas comunes de las 3 páginas (móvil, control y pantalla)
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
  var RC_APPCHECK = "6Lce2iwuAAAAAGUD1GYzKwGaD5behbfCEmWKFEO9";
  firebase.initializeApp(cfg);
  try { if (firebase.appCheck) firebase.appCheck().activate(new firebase.appCheck.ReCaptchaEnterpriseProvider(RC_APPCHECK), true) } catch (e) {}
  var db = firebase.firestore();

  var K = window.LK = {
    db: db,
    URL_KARAOKE: "https://lumimarcshows.com/karaoke",
    COLA: db.collection("karaoke_cola"),        // la lista de quién canta
    BUSCA: db.collection("karaoke_busca"),      // el móvil pide una búsqueda; el ordenador de Marc la hace en Spotify
    SENAL: db.collection("karaoke_senal"),      // «llamada» del micro (WebRTC): oferta del móvil, respuesta del ordenador
    ESTADO: db.collection("karaoke_estado").doc("actual"),   // quién canta, QR, efectos, posición de la canción...
    ICE: { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }] },
    ahora: function () { return Date.now() },
    el: function (t, cls, txt) { var e = document.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e },
    $: function (id) { return document.getElementById(id) },
    // espera a que el WebRTC junte sus «caminos» (ICE) para mandarlo todo de una vez
    esperaIce: function (pc, ms) {
      return new Promise(function (ok) {
        if (pc.iceGatheringState === "complete") return ok();
        var t = setTimeout(ok, ms || 2500);
        pc.addEventListener("icegatheringstatechange", function () { if (pc.iceGatheringState === "complete") { clearTimeout(t); ok() } });
      });
    },
    // texto de la cola: los que esperan, ordenados
    ordenar: function (docs) {
      return docs.map(function (d) { var x = d.data(); x.id = d.id; return x })
        .filter(function (x) { return x.estado !== "hecho" })
        .sort(function (a, b) { return (a.orden || 0) - (b.orden || 0) });
    },
    // letra sincronizada de LRCLIB (gratis). Devuelve [{t: segundos, x: "texto"}] o null
    letra: function (titulo, artista, durMs) {
      function lrc(txt) {
        if (!txt) return null; var out = [];
        txt.split(/\r?\n/).forEach(function (l) {
          var m, re = /\[(\d+):(\d+(?:\.\d+)?)\]/g, tiempos = [], ultimo = 0;
          while ((m = re.exec(l))) { tiempos.push(+m[1] * 60 + +m[2]); ultimo = re.lastIndex }
          var x = l.slice(ultimo).trim();
          tiempos.forEach(function (t) { out.push({ t: t, x: x }) });
        });
        out.sort(function (a, b) { return a.t - b.t });
        return out.length ? out : null;
      }
      var limpio = String(titulo || "").replace(/\s*[-(\[].*?(remaster|version|versión|live|edit|mix|feat|ft\.).*$/i, "").trim() || titulo;
      var q = "track_name=" + encodeURIComponent(limpio) + "&artist_name=" + encodeURIComponent(artista || "");
      var dur = durMs ? "&duration=" + Math.round(durMs / 1000) : "";
      return fetch("https://lrclib.net/api/get?" + q + dur).then(function (r) { return r.ok ? r.json() : null }).catch(function () { return null })
        .then(function (j) {
          if (j && j.syncedLyrics) return lrc(j.syncedLyrics);
          return fetch("https://lrclib.net/api/search?" + q).then(function (r) { return r.ok ? r.json() : [] }).catch(function () { return [] })
            .then(function (lista) {
              lista = (lista || []).filter(function (x) { return x.syncedLyrics });
              if (durMs) lista.sort(function (a, b) { return Math.abs(a.duration - durMs / 1000) - Math.abs(b.duration - durMs / 1000) });
              return lista.length ? lrc(lista[0].syncedLyrics) : null;
            });
        });
    },
    // posición de la canción ahora mismo (en ms) a partir del último dato que mandó el ordenador
    posicion: function (rep) {
      if (!rep) return 0;
      var base = rep.pos || 0;
      if (!rep.sonando) return base;
      return base + (Date.now() - (rep.en || Date.now()));
    },
    escapa: function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] }) }
  };
  // canal entre ventanas del MISMO ordenador (control → pantallas). Las pantallas de otros aparatos usan Firestore.
  try { K.canal = new BroadcastChannel("lumi-karaoke") } catch (e) { K.canal = null }
})();
