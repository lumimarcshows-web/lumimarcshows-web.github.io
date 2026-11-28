// Generador de códigos QR propio de Lumimarc (sin webs externas).
// Modo byte, versiones 1-10, corrección de errores Q (aguanta un 25 % del QR tapado o sucio).
// Uso: LumiQR.matriz("https://...") -> [[true/false...]...]   ·   LumiQR.dibuja(ctx, x, y, lado, texto)
(function (raiz) {
  "use strict";
  // tablas de la norma QR para el nivel Q (índice = versión)
  var ECC_BLOQUE = [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24];
  var N_BLOQUES = [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8];
  var NIVEL_Q = 3;   // bits de formato: L=1, M=0, Q=3, H=2

  function modulosDatos(v) {
    var r = (16 * v + 128) * v + 64;
    if (v >= 2) { var na = Math.floor(v / 7) + 2; r -= (25 * na - 10) * na - 55; if (v >= 7) r -= 36 }
    return r;
  }
  function posAlineacion(v, lado) {
    if (v === 1) return [];
    var na = Math.floor(v / 7) + 2, paso = Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2, r = [6];
    for (var p = lado - 7; r.length < na; p -= paso) r.splice(1, 0, p);
    return r;
  }
  function mulGF(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x }
    return z & 255;
  }
  function divisorRS(g) {
    var r = []; for (var i = 0; i < g - 1; i++) r.push(0); r.push(1);
    var raiz = 1;
    for (i = 0; i < g; i++) {
      for (var j = 0; j < r.length; j++) { r[j] = mulGF(r[j], raiz); if (j + 1 < r.length) r[j] ^= r[j + 1] }
      raiz = mulGF(raiz, 2);
    }
    return r;
  }
  function restoRS(datos, div) {
    var r = div.map(function () { return 0 });
    datos.forEach(function (b) {
      var f = b ^ r.shift(); r.push(0);
      for (var i = 0; i < r.length; i++) r[i] ^= mulGF(div[i], f);
    });
    return r;
  }
  function utf8(t) { return Array.prototype.slice.call(unescape(encodeURIComponent(t))).map(function (c) { return c.charCodeAt(0) }) }

  function matriz(texto) {
    var bytes = utf8(texto), v;
    for (v = 1; v <= 10; v++) {
      var cap = Math.floor(modulosDatos(v) / 8) - ECC_BLOQUE[v] * N_BLOQUES[v];
      if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= cap * 8) break;
    }
    if (v > 10) throw new Error("Texto demasiado largo para el QR");
    var lado = v * 4 + 17, M = [], F = [];
    for (var y = 0; y < lado; y++) { M.push([]); F.push([]); for (var x = 0; x < lado; x++) { M[y].push(false); F[y].push(false) } }
    function pon(x, y, n) { M[y][x] = n; F[y][x] = true }
    // --- dibujos fijos: líneas de tiempo, los 3 cuadrados grandes, alineación, formato, versión
    for (var i = 0; i < lado; i++) { pon(6, i, i % 2 === 0); pon(i, 6, i % 2 === 0) }
    [[3, 3], [lado - 4, 3], [3, lado - 4]].forEach(function (c) { var dx, dy;
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = c[0] + dx, yy = c[1] + dy;
        if (xx >= 0 && xx < lado && yy >= 0 && yy < lado) pon(xx, yy, d !== 2 && d !== 4);
      }
    });
    var al = posAlineacion(v, lado), na = al.length, dx, dy;
    for (i = 0; i < na; i++) for (var j = 0; j < na; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
      for (dy = -2; dy <= 2; dy++) for (dx = -2; dx <= 2; dx++) pon(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    function formato(mask) {
      var d = NIVEL_Q << 3 | mask, r = d;
      for (var k = 0; k < 10; k++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var b = (d << 10 | r) ^ 0x5412;
      function bit(k) { return ((b >>> k) & 1) !== 0 }
      for (k = 0; k <= 5; k++) pon(8, k, bit(k));
      pon(8, 7, bit(6)); pon(8, 8, bit(7)); pon(7, 8, bit(8));
      for (k = 9; k < 15; k++) pon(14 - k, 8, bit(k));
      for (k = 0; k < 8; k++) pon(lado - 1 - k, 8, bit(k));
      for (k = 8; k < 15; k++) pon(8, lado - 15 + k, bit(k));
      pon(8, lado - 8, true);
    }
    formato(0);
    if (v >= 7) {
      var r = v; for (i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      var vb = v << 12 | r;
      for (i = 0; i < 18; i++) { var bt = ((vb >>> i) & 1) !== 0, a = lado - 11 + i % 3, b2 = Math.floor(i / 3); pon(a, b2, bt); pon(b2, a, bt) }
    }
    // --- los datos
    var bits = [];
    function mete(val, n) { for (var k = n - 1; k >= 0; k--) bits.push((val >>> k) & 1) }
    mete(4, 4); mete(bytes.length, v < 10 ? 8 : 16); bytes.forEach(function (b) { mete(b, 8) });
    var total = Math.floor(modulosDatos(v) / 8), nb = N_BLOQUES[v], eb = ECC_BLOQUE[v], capBits = (total - eb * nb) * 8;
    mete(0, Math.min(4, capBits - bits.length)); mete(0, (8 - bits.length % 8) % 8);
    for (var pad = 0xEC; bits.length < capBits; pad ^= 0xEC ^ 0x11) mete(pad, 8);
    var datos = []; for (i = 0; i < bits.length; i += 8) { var by = 0; for (j = 0; j < 8; j++) by = by << 1 | bits[i + j]; datos.push(by) }
    // --- corrección de errores por bloques e intercalado
    var cortos = nb - total % nb, largoCorto = Math.floor(total / nb), bloques = [], div = divisorRS(eb), k2 = 0;
    for (i = 0; i < nb; i++) {
      var dat = datos.slice(k2, k2 + largoCorto - eb + (i < cortos ? 0 : 1)); k2 += dat.length;
      var ecc = restoRS(dat, div); if (i < cortos) dat.push(0); bloques.push(dat.concat(ecc));
    }
    var cw = [];
    for (i = 0; i < bloques[0].length; i++) for (j = 0; j < bloques.length; j++)
      if (i !== largoCorto - eb || j >= cortos) cw.push(bloques[j][i]);
    // --- colocar en zigzag
    var n = 0;
    for (var der = lado - 1; der >= 1; der -= 2) {
      if (der === 6) der = 5;
      for (var vert = 0; vert < lado; vert++) for (j = 0; j < 2; j++) {
        x = der - j; var sube = ((der + 1) & 2) === 0; y = sube ? lado - 1 - vert : vert;
        if (!F[y][x] && n < cw.length * 8) { M[y][x] = ((cw[n >>> 3] >>> (7 - (n & 7))) & 1) !== 0; n++ }
      }
    }
    // --- máscara: probamos las 8 y nos quedamos con la que se lee mejor
    function invierte(m) {
      for (var yy = 0; yy < lado; yy++) for (var xx = 0; xx < lado; xx++) {
        if (F[yy][xx]) continue; var c;
        switch (m) {
          case 0: c = (xx + yy) % 2 === 0; break; case 1: c = yy % 2 === 0; break; case 2: c = xx % 3 === 0; break;
          case 3: c = (xx + yy) % 3 === 0; break; case 4: c = (Math.floor(xx / 3) + Math.floor(yy / 2)) % 2 === 0; break;
          case 5: c = xx * yy % 2 + xx * yy % 3 === 0; break; case 6: c = (xx * yy % 2 + xx * yy % 3) % 2 === 0; break;
          default: c = ((xx + yy) % 2 + xx * yy % 3) % 2 === 0;
        }
        if (c) M[yy][xx] = !M[yy][xx];
      }
    }
    function castigo() {
      var p = 0, oscuros = 0, yy, xx;
      for (yy = 0; yy < lado; yy++) {
        var runF = 1, runC = 1;
        for (xx = 0; xx < lado; xx++) {
          if (M[yy][xx]) oscuros++;
          if (xx > 0) { if (M[yy][xx] === M[yy][xx - 1]) { runF++; if (runF === 5) p += 3; else if (runF > 5) p++ } else runF = 1 }
          if (xx > 0) { if (M[xx][yy] === M[xx - 1][yy]) { runC++; if (runC === 5) p += 3; else if (runC > 5) p++ } else runC = 1 }
          if (xx > 0 && yy > 0 && M[yy][xx] === M[yy][xx - 1] && M[yy][xx] === M[yy - 1][xx] && M[yy][xx] === M[yy - 1][xx - 1]) p += 3;
        }
      }
      return p + Math.floor(Math.abs(oscuros * 20 - lado * lado * 10) / (lado * lado)) * 10;
    }
    var mejor = 0, menos = Infinity;
    for (var m = 0; m < 8; m++) { invierte(m); formato(m); var c = castigo(); if (c < menos) { menos = c; mejor = m } invierte(m) }
    invierte(mejor); formato(mejor);
    return M;
  }

  // dibuja el QR en un canvas (con su margen blanco)
  function dibuja(ctx, x, y, lado, texto) {
    var M = matriz(texto), n = M.length, total = n + 8, t = lado / total;
    ctx.fillStyle = "#fff"; ctx.fillRect(x, y, lado, lado);
    ctx.fillStyle = "#000";
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++)
      if (M[i][j]) ctx.fillRect(Math.floor(x + (j + 4) * t), Math.floor(y + (i + 4) * t), Math.ceil(t), Math.ceil(t));
  }
  // SVG (para imprimir nítido)
  function svg(texto) {
    var M = matriz(texto), n = M.length, d = "";
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (M[i][j]) d += "M" + (j + 4) + " " + (i + 4) + "h1v1h-1z";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + 8) + " " + (n + 8) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  var api = { matriz: matriz, dibuja: dibuja, svg: svg };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.LumiQR = api;
})(this);
