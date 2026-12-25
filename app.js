"use strict";

const CARPETA_VIDEOS = "assets/videos/";
const reducirMovimiento = matchMedia("(prefers-reduced-motion: reduce)");

const ICONOS = {
  reproducir: "M7 4.5v15l12-7.5z",
  pausar: "M7 5h3.6v14H7zM13.4 5H17v14h-3.6z",
  reiniciar: "M12 5V1.8L7 6l5 4.2V7a5.5 5.5 0 1 1-5.5 5.5h-2A7.5 7.5 0 1 0 12 5z",
  flecha: "M4 11h12.2l-4.6-4.6L13 5l7 7-7 7-1.4-1.4 4.6-4.6H4z",
};

function crear(etiqueta, atributos = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(atributos)) {
    if (valor !== undefined && valor !== null) el.setAttribute(clave, valor);
  }
  // El signo % no se separa de su número al cambiar de línea.
  el.append(...hijos.filter((h) => h !== null && h !== undefined)
    .map((h) => (typeof h === "string" ? h.replace(/(\d) %/g, "$1\u00a0%") : h)));
  return el;
}

function icono(nombre, clase) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  if (clase) svg.setAttribute("class", clase);
  const trazo = document.createElementNS(ns, "path");
  trazo.setAttribute("d", ICONOS[nombre]);
  trazo.setAttribute("fill", "currentColor");
  svg.append(trazo);
  return svg;
}

const segundos = (t) => t.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* ---------- Comparación: varios videos, un solo control ---------- */

class Comparacion {
  constructor(datos, conTitulo) {
    this.datos = datos;
    this.tiempo = 0;
    this.activa = false; // la persona o la página pidió reproducir
    this.pausadaPorPersona = false;
    this.cargada = false;
    this.el = this.construir(conTitulo);
  }

  construir(conTitulo) {
    const { titulo, frase, glosas = [], pie, paneles = [] } = this.datos;
    const lista = Array.isArray(glosas) ? glosas : String(glosas).split(/\s+/).filter(Boolean);
    const unico = paneles.length === 1;

    this.paneles = paneles.map((p) => this.construirPanel(p));

    const entrada = crear("div", { class: "comparacion__entrada" });
    if (conTitulo && titulo) entrada.append(crear("h3", {}, titulo));
    if (frase) {
      if (unico) entrada.append(crear("p", { class: "etiqueta" }, "Frase en español"));
      entrada.append(crear("p", { class: "comparacion__frase", lang: this.datos.idioma }, frase));
    }
    if (lista.length) {
      entrada.append(crear("div", { class: "glosas-bloque" },
        unico ? crear("p", { class: "etiqueta" }, "Glosas") : null,
        crear("ul", { class: "glosas", "aria-label": "Glosas" }, ...lista.map((g) => crear("li", {}, g)))));
    }

    const rejilla = crear("div", { class: "paneles", style: `--n:${paneles.length}` }, ...this.paneles.map((p) => p.el));
    const conEntrada = entrada.childElementCount > 0;
    const cuerpo = crear("div", { class: "comparacion__cuerpo" },
      conEntrada ? entrada : null,
      unico && conEntrada ? icono("flecha", "flecha") : null,
      rejilla);

    const nombre = titulo || this.datos.paneles[0].etiqueta || "comparación";
    this.boton = crear("button", { type: "button", class: "reproducir" });
    this.boton.addEventListener("click", () => this.alternar());
    const reiniciar = crear("button", { type: "button", "aria-label": `Reiniciar: ${nombre}`, title: "Reiniciar" }, icono("reiniciar"));
    reiniciar.addEventListener("click", () => { this.cargar(); this.irA(0); this.reproducir(); });

    this.barra = crear("input", { type: "range", min: 0, max: 1, step: "any", value: 0, "aria-label": `Tiempo: ${nombre}` });
    this.barra.addEventListener("input", () => { this.cargar(); this.irA(Number(this.barra.value)); });
    this.barra.addEventListener("keydown", (e) => {
      const paso = { ArrowRight: 0.25, ArrowUp: 0.25, ArrowLeft: -0.25, ArrowDown: -0.25 }[e.key];
      if (!paso) return;
      e.preventDefault();
      this.irA(this.tiempo + paso);
    });
    this.reloj = crear("span", { class: "control__tiempo" });
    this.control = crear("div", { class: "control" }, this.boton, this.barra, this.reloj, reiniciar);
    this.nombre = nombre;
    this.pintar();

    return crear("div", { class: "comparacion" + (unico && conEntrada ? " comparacion--salida" : "") },
      cuerpo, this.control, pie ? crear("p", { class: "comparacion__pie" }, pie) : null);
  }

  construirPanel({ etiqueta, archivo }) {
    const video = crear("video", { muted: "", playsinline: "", preload: "none", tabindex: -1, "aria-label": etiqueta });
    video.muted = true;
    const marco = crear("div", { class: "panel__marco" }, video);
    const panel = { video, marco, archivo, falla: false, el: crear("div", { class: "panel" }, crear("p", { class: "etiqueta" }, etiqueta), marco) };

    video.addEventListener("loadedmetadata", () => {
      if (!this.el.style.getPropertyValue("--proporcion")) {
        this.el.style.setProperty("--proporcion", `${video.videoWidth} / ${video.videoHeight}`);
      }
      this.pintar();
    });
    video.addEventListener("error", () => {
      panel.falla = true;
      video.remove();
      marco.append(crear("p", { class: "panel__aviso" }, `No se encontró el video ${archivo || ""}`.trim()));
      if (!this.sanos.length) this.control.hidden = true;
    });
    return panel;
  }

  get sanos() { return this.paneles.filter((p) => !p.falla); }
  get duracion() { return Math.max(0, ...this.sanos.map((p) => p.video.duration || 0)); }

  /* Se llama al acercarse a la pantalla. */
  cargar() {
    if (this.cargada) return;
    this.cargada = true;
    for (const { video, archivo } of this.paneles) {
      const ruta = CARPETA_VIDEOS + encodeURIComponent(archivo || "");
      video.poster = ruta.replace(/\.[^.]+$/, ".webp");
      video.preload = "auto";
      video.src = ruta;
    }
  }

  alternar() {
    if (this.activa) {
      this.pausadaPorPersona = true;
      this.pausar();
    } else {
      this.pausadaPorPersona = false;
      this.reproducir();
    }
  }

  reproducir() {
    this.cargar();
    if (this.duracion && this.tiempo >= this.duracion - 0.05) this.irA(0);
    this.activa = true;
    this.pintar();
    cancelAnimationFrame(this.cuadro);
    this.cuadro = requestAnimationFrame(() => this.avanzar());
  }

  pausar() {
    this.activa = false;
    cancelAnimationFrame(this.cuadro);
    for (const { video } of this.sanos) video.pause();
    if (this.cargada) this.irA(this.tiempo); // todos en el mismo instante
    this.pintar();
  }

  irA(t) {
    this.tiempo = Math.min(Math.max(t, 0), this.duracion);
    for (const { video } of this.sanos) {
      if (video.duration) video.currentTime = Math.min(this.tiempo, video.duration - 0.03);
    }
    this.pintar();
  }

  /* El video más largo marca el tiempo. Los demás lo siguen: si se alejan poco,
     ajustan su velocidad; si se alejan mucho, saltan. Si uno está cargando, todos esperan. */
  avanzar() {
    if (!this.activa) return;
    const sanos = this.sanos.map((p) => p.video);
    const guia = sanos.reduce((a, b) => ((b.duration || 0) > (a?.duration || 0) ? b : a), null);
    const termino = (v) => v.ended || v.currentTime >= v.duration - 0.05;

    if (guia && sanos.every((v) => v.duration)) {
      const listo = (v) => !v.seeking && (v.readyState >= 3 || termino(v));
      const todosListos = sanos.every(listo);
      if (!guia.seeking) this.tiempo = guia.currentTime;

      if (termino(guia) && !guia.seeking) {
        this.terminada = true;
        this.tiempo = this.duracion;
        this.pausar();
        return;
      }
      for (const v of sanos) {
        if (!todosListos) { v.pause(); continue; }
        if (v !== guia) {
          const desfase = v.currentTime - Math.min(this.tiempo, v.duration - 0.03);
          if (Math.abs(desfase) > 0.3) { v.currentTime -= desfase; continue; }
          v.playbackRate = Math.abs(desfase) > 0.03 ? 1 - Math.sign(desfase) * 0.1 : 1;
        }
        if (v.paused && !termino(v)) v.play().catch(() => {});
      }
    }
    this.pintar();
    this.cuadro = requestAnimationFrame(() => this.avanzar());
  }

  /* Reproducción automática: una vez, solo si está a la vista y se permite el movimiento. */
  alVer(visible) {
    if (visible && !this.activa && !this.terminada && !this.pausadaPorPersona && !reducirMovimiento.matches) this.reproducir();
    if (!visible && this.activa) this.pausar();
  }

  pintar() {
    const estado = this.activa ? "pausar" : "reproducir";
    if (this.boton.dataset.estado !== estado) {
      this.boton.dataset.estado = estado;
      this.boton.replaceChildren(icono(estado));
      this.boton.setAttribute("aria-label", `${this.activa ? "Pausar" : "Reproducir"}: ${this.nombre}`);
    }
    const total = this.duracion;
    this.barra.max = total || 1;
    this.barra.value = this.tiempo;
    this.barra.setAttribute("aria-valuetext", `${segundos(this.tiempo)} de ${segundos(total)} segundos`);
    this.reloj.textContent = total ? `${segundos(this.tiempo)} / ${segundos(total)} s` : "";
  }
}

/* ---------- Videos por sección, con pestañas si hay varios ---------- */

function montarGrupo(destino, datos) {
  const varias = datos.length > 1;
  const comparaciones = datos.map((d) => new Comparacion(d, !varias && destino.dataset.videos !== "video"));

  if (varias) {
    const base = destino.dataset.videos;
    const botones = datos.map((d, i) => crear("button", {
      type: "button", role: "tab", id: `pestana-${base}-${i}`, "aria-controls": `ejemplo-${base}-${i}`,
    }, d.titulo || `Ejemplo ${i + 1}`));
    const hojas = comparaciones.map((c, i) => crear("div", {
      role: "tabpanel", id: `ejemplo-${base}-${i}`, "aria-labelledby": `pestana-${base}-${i}`,
    }, c.el));

    const elegir = (n) => botones.forEach((b, i) => {
      b.setAttribute("aria-selected", i === n);
      b.tabIndex = i === n ? 0 : -1;
      hojas[i].hidden = i !== n;
      if (i !== n && comparaciones[i].activa) comparaciones[i].pausar();
    });
    botones.forEach((b, i) => {
      b.addEventListener("click", () => elegir(i));
      b.addEventListener("keydown", (e) => {
        const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: botones.length - 1 }[e.key];
        if (n === undefined) return;
        e.preventDefault();
        const nuevo = (n + botones.length) % botones.length;
        elegir(nuevo);
        botones[nuevo].focus();
      });
    });
    destino.append(crear("div", { class: "pestanas", role: "tablist", "aria-label": "Ejemplos" }, ...botones), ...hojas);
    elegir(0);
  } else {
    destino.append(comparaciones[0].el);
  }

  const porElemento = new Map(comparaciones.map((c) => [c.el, c]));
  const cerca = new IntersectionObserver((entradas) => {
    for (const e of entradas) if (e.isIntersecting) { porElemento.get(e.target).cargar(); cerca.unobserve(e.target); }
  }, { rootMargin: "500px 0px" });
  const aLaVista = new IntersectionObserver((entradas) => {
    for (const e of entradas) porElemento.get(e.target).alVer(e.isIntersecting);
  }, { rootMargin: "-25% 0px -25% 0px" });
  for (const c of comparaciones) { cerca.observe(c.el); aLaVista.observe(c.el); }
}

async function leer(ruta) {
  const respuesta = await fetch(ruta);
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  return respuesta.text();
}

function avisar(destino, ruta, error) {
  console.error(`${ruta}:`, error);
  destino.append(crear("p", { class: "aviso-datos" }, `No se pudo leer ${ruta}. Revisa que el archivo exista y que su formato esté bien.`));
}

/* La sección "video" y su enlace del menú solo existen si hay un video principal. */
function mostrarVideoPrincipal() {
  document.getElementById("video").hidden = false;
  document.querySelector('.menu a[href="#video"]').parentElement.hidden = false;
}

async function montarVideos() {
  const ruta = "data/videos.json";
  const destinos = new Map([...document.querySelectorAll("[data-videos]")].map((d) => [d.dataset.videos, d]));
  let lista;
  try {
    lista = JSON.parse(await leer(ruta)).comparaciones;
    if (!Array.isArray(lista)) throw new Error('falta la lista "comparaciones"');
  } catch (error) {
    mostrarVideoPrincipal();
    avisar(destinos.get("video"), ruta, error);
    return;
  }
  for (const c of lista) if (!destinos.has(c.seccion)) console.warn(`${ruta}: la sección "${c.seccion}" de "${c.id}" no existe.`);
  for (const [seccion, destino] of destinos) {
    const datos = lista.filter((c) => c.seccion === seccion && c.paneles?.length);
    if (!datos.length) continue;
    if (seccion === "video") mostrarVideoPrincipal();
    montarGrupo(destino, datos);
  }
}

/* ---------- Cifras desde CSV ---------- */

/* Acepta comas o punto y coma como separador, y comillas. */
function leerCSV(texto) {
  texto = texto.replace(/^\uFEFF/, "");
  const primera = texto.split(/\r?\n/, 1)[0];
  const separador = primera.split(";").length > primera.split(",").length ? ";" : ",";
  const filas = [];
  let fila = [], celda = "", comillas = false;
  const cerrarFila = () => {
    fila.push(celda.trim());
    if (fila.some(Boolean)) filas.push(fila);
    fila = []; celda = "";
  };
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { celda += '"'; i++; }
      else if (c === '"') comillas = false;
      else celda += c;
    } else if (c === '"') comillas = true;
    else if (c === separador) { fila.push(celda.trim()); celda = ""; }
    else if (c === "\n") cerrarFila();
    else if (c !== "\r") celda += c;
  }
  cerrarFila();
  return { columnas: filas[0], filas: filas.slice(1) };
}

const esNumero = (v) => /^-?\d+([.,]\d+)?$/.test(v ?? "");
const aNumero = (v) => Number(v.replace(",", "."));

/* 3.573 -> 3,573 y 6447 -> 6.447: conserva los decimales del archivo. */
function mostrarNumero(v) {
  const [entero, decimal] = v.split(/[.,]/);
  const miles = entero.replace(/\B(?=(\d{3})+$)/g, ".");
  return decimal === undefined ? miles : `${miles},${decimal}`;
}

function mejorValor(filas, columna, sentido) {
  const valores = filas.map((f) => f[columna]).filter(esNumero).map(aNumero);
  return sentido === "mayor" ? Math.max(...valores) : Math.min(...valores);
}

const textoSentido = (s) => (s === "mayor" ? "↑ Mayor es mejor." : "↓ Menor es mejor.");

function construirTabla({ columnas, filas }, { titulo, mejor, sentido, grupos, total, texto }) {
  const nGrupos = Number(grupos || 0);
  const clave = (f) => f.slice(0, nGrupos).join("|");
  const numerica = columnas.map((_, c) => filas.every((f) => esNumero(f[c])));

  const leyenda = crear("caption", {}, titulo);
  if (mejor || sentido) {
    const negrita = mejor ? (nGrupos ? ` En negrita, el mejor valor de cada grupo.` : " En negrita, el mejor valor de cada columna.") : "";
    leyenda.append(crear("span", { class: "sentido" }, textoSentido(mejor || sentido) + negrita));
  }

  const cuerpo = crear("tbody");
  filas.forEach((f, i) => {
    const previa = filas[i - 1];
    const corte = nGrupos && previa && f[0] !== previa[0];
    const tr = crear("tr", { class: [corte && "corte", total !== undefined && i === filas.length - 1 && "total"].filter(Boolean).join(" ") || null });
    f.forEach((v, c) => {
      const repetida = previa && c < nGrupos && f.slice(0, c + 1).join("|") === previa.slice(0, c + 1).join("|");
      if (c === 0) {
        tr.append(crear("th", { scope: "row" }, repetida ? crear("span", { class: "oculto" }, v) : v));
        return;
      }
      if (!esNumero(v)) {
        tr.append(crear("td", {}, repetida ? crear("span", { class: "oculto" }, v) : v));
        return;
      }
      const grupo = filas.filter((g) => clave(g) === clave(f));
      const gana = mejor && aNumero(v) === mejorValor(grupo, c, mejor);
      tr.append(crear("td", { class: "num" }, gana ? crear("strong", {}, mostrarNumero(v)) : mostrarNumero(v)));
    });
    cuerpo.append(tr);
  });

  const cabeza = crear("tr", {}, ...columnas.map((c, i) => crear("th", { scope: "col", class: numerica[i] ? "num" : null }, c)));
  return crear("div", { class: "tabla" + (texto !== undefined ? " tabla--texto" : ""), tabindex: 0, role: "region", "aria-label": titulo },
    crear("table", {}, leyenda, crear("thead", {}, cabeza), cuerpo));
}

/* Primera columna: modelos. Cada columna siguiente: una métrica. Una sola escala, desde cero. */
function construirBarras({ columnas, filas }, { titulo, mejor, destacar }) {
  const maximo = Math.max(...filas.flatMap((f) => f.slice(1).filter(esNumero).map(aNumero)));
  const paso = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 50].find((p) => maximo / p <= 5) || maximo;
  const tope = Math.ceil(maximo / paso) * paso;
  const marcas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso);
  const pct = (v) => `${(v / tope) * 100}%`;

  const metricas = columnas.slice(1).map((metrica, m) => {
    const ganador = mejorValor(filas, m + 1, mejor);
    const barras = filas.filter((f) => esNumero(f[m + 1])).map((f) => {
      const v = f[m + 1];
      const gana = aNumero(v) === ganador;
      return crear("li", { class: f[0] === destacar ? "barra barra--destacada" : "barra" },
        crear("span", { class: "barra__nombre" }, f[0]),
        crear("span", { class: "barra__pista" }, crear("span", { class: "barra__relleno", style: `width:${pct(aNumero(v))}` })),
        crear(gana ? "strong" : "span", { class: "barra__valor" }, mostrarNumero(v)));
    });
    const eje = crear("div", { class: "eje", "aria-hidden": "true" }, crear("span", { class: "eje__marcas" },
      ...marcas.map((t) => crear("span", { style: `left:${pct(t)}` }, t.toLocaleString("es-CL")))));
    return crear("div", { class: "metrica" }, crear("h4", {}, metrica), crear("ul", {}, ...barras), eje);
  });

  return crear("figure", { class: "barras" },
    crear("figcaption", {}, titulo, crear("span", { class: "sentido" }, `${textoSentido(mejor)} En negrita, el mejor valor de cada métrica.`)),
    crear("div", { class: "barras__rejilla" }, ...metricas));
}

async function montarCifras() {
  const montar = async (destino, ruta, construir) => {
    try {
      const datos = leerCSV(await leer(ruta));
      for (const f of datos.filas) if (f.length !== datos.columnas.length) throw new Error(`fila con ${f.length} celdas en vez de ${datos.columnas.length}: ${f.join(" | ")}`);
      destino.append(construir(datos, destino.dataset));
    } catch (error) {
      avisar(destino, ruta, error);
    }
  };
  await Promise.all([
    ...[...document.querySelectorAll("[data-tabla]")].map((d) => montar(d, d.dataset.tabla, construirTabla)),
    ...[...document.querySelectorAll("[data-barras]")].map((d) => montar(d, d.dataset.barras, construirBarras)),
  ]);
}

/* ---------- Bitácora ---------- */

async function montarBitacora() {
  const destino = document.querySelector("[data-bitacora]");
  const ruta = destino.dataset.bitacora;
  const partes = [["que_se_hizo", "Qué se hizo"], ["por_que", "Por qué"], ["que_resulto", "Qué resultó"], ["que_sigue", "Qué sigue"]];
  try {
    const avances = [...JSON.parse(await leer(ruta)).avances].sort((a, b) => b.fecha.localeCompare(a.fecha));
    const fecha = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    avances.forEach((a, i) => {
      const detalle = crear("dl", { class: "ficha" });
      for (const [campo, nombre] of partes) {
        const v = a[campo];
        if (!v || !v.length) continue;
        detalle.append(crear("dt", {}, nombre), crear("dd", {}, Array.isArray(v) ? crear("ul", {}, ...v.map((x) => crear("li", {}, x))) : v));
      }
      const bloque = crear("details", i === 0 ? { open: "" } : {},
        crear("summary", {}, crear("h3", {}, a.titulo), a.resumen ? crear("span", { class: "avance__resumen" }, a.resumen) : null), detalle);
      destino.append(crear("article", { class: "avance" }, crear("time", { datetime: a.fecha }, fecha.format(new Date(`${a.fecha}T00:00:00Z`))), bloque));
    });
  } catch (error) {
    destino.replaceChildren();
    avisar(destino, ruta, error);
  }
}

/* ---------- Menú: sección actual ---------- */

function marcarSeccionActual() {
  const lista = document.querySelector(".menu ul");
  const enlaces = new Map([...lista.querySelectorAll("a")].map((a) => [a.hash.slice(1), a]));
  let actual;
  const revisar = () => {
    const secciones = [...document.querySelectorAll("main > section[id]:not([hidden])")];
    const linea = innerHeight * 0.35;
    const alFinal = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    const nueva = alFinal && scrollY > 0 ? secciones.at(-1) : secciones.filter((s) => s.getBoundingClientRect().top <= linea).at(-1) ?? secciones[0];
    if (nueva === actual) return;
    actual = nueva;
    for (const [id, a] of enlaces) {
      if (id === nueva?.id) {
        a.setAttribute("aria-current", "true");
        lista.scrollTo({ left: a.offsetLeft - (lista.clientWidth - a.offsetWidth) / 2 });
      } else a.removeAttribute("aria-current");
    }
  };
  let pendiente = false;
  const pedir = () => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => { pendiente = false; revisar(); });
  };
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", pedir);
  revisar();
}

marcarSeccionActual();
Promise.all([montarVideos(), montarCifras(), montarBitacora()]).then(() => {
  // El contenido recién cargado mueve la página: se vuelve al enlace con que se abrió.
  if (location.hash.length > 1) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  dispatchEvent(new Event("scroll"));
});
