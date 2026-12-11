// Tema claro u oscuro, y comprobación de que los sitios publicados responden.
(function () {
  "use strict";
  var raiz = document.documentElement;

  // ---- Tema ----
  function temaActual() {
    var t = raiz.getAttribute("data-theme");
    if (t === "light" || t === "dark") return t;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  var boton = document.getElementById("tema");
  function rotular() {
    if (!boton) return;
    boton.setAttribute("aria-label", temaActual() === "dark" ? "Pasar al tema claro" : "Pasar al tema oscuro");
  }
  if (boton) {
    rotular();
    boton.addEventListener("click", function () {
      var nuevo = temaActual() === "dark" ? "light" : "dark";
      raiz.setAttribute("data-theme", nuevo);
      try { localStorage.setItem("tema", nuevo === "light" ? "claro" : "oscuro"); } catch (e) {}
      rotular();
    });
  }

  // ---- Tablero: ¿responden los sitios? ----
  // Una consulta "no-cors" no deja leer la respuesta, pero sí saber si el sitio contestó.
  var filas = Array.prototype.slice.call(document.querySelectorAll(".servicio[data-url], .chip[data-url]"));
  var nota = document.getElementById("tablero-estado");
  if (!filas.length || !nota || typeof fetch !== "function") {
    if (nota) nota.textContent = "Sitios publicados en Netlify";
    return;
  }

  function comprobar(fila) {
    var url = fila.getAttribute("data-url");
    var control = typeof AbortController === "function" ? new AbortController() : null;
    var reloj = setTimeout(function () { if (control) control.abort(); }, 8000);
    return fetch(url, { mode: "no-cors", cache: "no-store", signal: control ? control.signal : undefined })
      .then(function () { return true; }, function () { return false; })
      .then(function (ok) {
        clearTimeout(reloj);
        if (ok) {
          var led = fila.querySelector(".led");
          var estado = fila.querySelector(".servicio-estado");
          if (led) led.setAttribute("data-estado", "ok");
          if (estado) estado.textContent = fila.getAttribute("data-ok") || "En línea";
        }
        return ok;
      });
  }

  Promise.all(filas.map(comprobar)).then(function (resultados) {
    var ok = resultados.filter(Boolean).length;
    var total = resultados.length;
    var hora = new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
    if (ok === 0) { nota.textContent = "Sitios publicados en Netlify"; return; }
    nota.textContent = ok === total
      ? "Comprobado a las " + hora + ": los " + total + " sitios responden"
      : "Comprobado a las " + hora + ": " + ok + " de " + total + " sitios respondieron";
  });
})();

// Visor de sitios: muestra un sitio por vez y en grande, con flechas, lista, teclado y deslizar.
// En Unalome alterna entre la toma del dron y la portada.
(function () {
  "use strict";
  var visor = document.querySelector("[data-visor]");
  if (!visor) return;
  var slides = Array.prototype.slice.call(visor.querySelectorAll(".visor-slide"));
  if (slides.length < 2) return;
  var quieto = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var controles = visor.querySelector(".visor-controles");
  var lista = visor.querySelector(".visor-lista");
  var actual = visor.querySelector("[data-actual]");
  var total = visor.querySelector("[data-total]");
  var indice = 0;

  // Lista con el nombre de cada sitio
  var botones = slides.map(function (s, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = s.getAttribute("data-nombre") || ("Sitio " + (i + 1));
    b.addEventListener("click", function () { mostrar(i); });
    lista.appendChild(b);
    return b;
  });
  if (total) total.textContent = slides.length;
  controles.hidden = false;
  lista.hidden = false;

  function precargar(i) {
    var s = slides[(i + slides.length) % slides.length];
    s.querySelectorAll("img").forEach(function (img) { img.loading = "eager"; });
  }

  function mostrar(i, direccion) {
    i = (i + slides.length) % slides.length;
    var dir = direccion || (i >= indice ? 1 : -1);
    slides.forEach(function (s, k) {
      var activo = k === i;
      s.classList.toggle("activo", activo);
      s.setAttribute("aria-hidden", activo ? "false" : "true");
      if (activo) s.style.setProperty("--desde", (dir * 24) + "px");
    });
    botones.forEach(function (b, k) { b.setAttribute("aria-current", k === i ? "true" : "false"); });
    if (actual) actual.textContent = i + 1;
    indice = i;
    precargar(i + 1);
    precargar(i - 1);
  }

  visor.querySelectorAll("[data-ir]").forEach(function (b) {
    b.addEventListener("click", function () {
      var paso = parseInt(b.getAttribute("data-ir"), 10);
      mostrar(indice + paso, paso);
    });
  });

  // Teclado: flechas izquierda y derecha cuando el foco está dentro del visor
  visor.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { mostrar(indice + 1, 1); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { mostrar(indice - 1, -1); e.preventDefault(); }
  });

  // Deslizar con el dedo en el celular
  var x0 = null, y0 = null;
  var pista = visor.querySelector(".visor-pista");
  pista.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  pista.addEventListener("touchend", function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) mostrar(indice + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    x0 = y0 = null;
  }, { passive: true });

  // Un link a #sitio-unalome abre directamente ese sitio
  function desdeDireccion() {
    if (!location.hash) return false;
    for (var k = 0; k < slides.length; k++) {
      if ("#" + slides[k].id === location.hash) { mostrar(k); return true; }
    }
    return false;
  }
  addEventListener("hashchange", desdeDireccion);
  if (!desdeDireccion()) mostrar(0);

  // Unalome: toma del dron y portada
  slides.forEach(function (s) {
    var fotos = s.querySelector("[data-vistas]");
    if (!fotos) return;
    var vistas = Array.prototype.slice.call(fotos.querySelectorAll(".vista"));
    var elegir = Array.prototype.slice.call(s.querySelectorAll("[data-ver]"));
    var v = 0, reloj = null;
    function ver(k) {
      v = (k + vistas.length) % vistas.length;
      var nombre = vistas[v].getAttribute("data-vista");
      vistas.forEach(function (img, n) { img.classList.toggle("activa", n === v); });
      elegir.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-ver") === nombre ? "true" : "false"); });
    }
    elegir.forEach(function (b) {
      b.addEventListener("click", function () {
        if (reloj) { clearInterval(reloj); reloj = null; }
        for (var n = 0; n < vistas.length; n++) if (vistas[n].getAttribute("data-vista") === b.getAttribute("data-ver")) ver(n);
      });
    });
    if (!quieto) {
      vistas.forEach(function (img) { img.loading = "eager"; });
      reloj = setInterval(function () { if (s.classList.contains("activo") && !document.hidden) ver(v + 1); }, 5000);
    }
  });
})();
