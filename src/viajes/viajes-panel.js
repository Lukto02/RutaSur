// La solapa Viajes del menú: la lista a la izquierda y el trazado sobre el mismo mapa (menu.js lo presta). Los recorridos y por dónde
// va cada uno, en viajes.js. Y el cartel de cada parada mientras se maneja.
import L from "leaflet";
import { VIAJES } from "./viajes.js";

const $ = (id) => document.getElementById(id);
const tag = (name, cls, text) => Object.assign(document.createElement(name), { className: cls || "", textContent: text ?? "" });
export const horas = (h) => {
  const m = Math.max(5, Math.round((h * 60) / 5) * 5),
    a = Math.floor(m / 60);
  return a ? `${a} h${m % 60 ? " " + (m % 60) + " min" : ""}` : `${m} min`;
};
const km = (m) => Math.round(m / 1000).toLocaleString("es-AR") + " km";

/**
 * api: { viajes (Viajes), empezar(id, n), seguir(), pausar(), dejar(), cerrar() }. Devuelve { ver(map), tapar() }: la solapa Viajes se
 * abrió o se fue a otra.
 */
export function panelViajes({ viajes, empezar, seguir, pausar, dejar }) {
  const box = $("viajes");
  let map = null,
    capa = null,
    elegido = null,
    parada = 0,
    todos = null;
  const cargar = () => (todos ??= Promise.all(VIAJES.map((v) => viajes.trazado(v.id).then((T) => [v, T]))).catch((e) => ((todos = null), Promise.reject(e))));
  // El panel tapa parte del mapa: lo que se muestra se acomoda en lo que queda libre.
  const encuadrar = (b, anima = true) => {
    const ancho = map.getSize().x > 760;
    map[anima ? "flyToBounds" : "fitBounds"](b, { paddingTopLeft: ancho ? [box.offsetWidth + 60, 50] : [24, 70], paddingBottomRight: ancho ? [60, 60] : [24, box.offsetHeight + 24], duration: 0.9 });
  };
  function dibujar() {
    capa?.remove();
    capa = L.layerGroup().addTo(map);
    return cargar().then((l) => {
      for (const [v, T] of l) {
        const este = v.id === elegido;
        if (elegido && !este) continue;
        if (este) L.polyline(T.pts, { color: "#0c0d0e", weight: 9, opacity: 0.65, interactive: false }).addTo(capa);
        const linea = L.polyline(T.pts, { color: este ? "#d5fa48" : "#f4f3ee", weight: 4, interactive: !este }).addTo(capa);
        if (!este) linea.bindTooltip(v.nombre, { sticky: true }).on("click", (e) => (L.DomEvent.stop(e), abrir(v.id)));
        else
          v.paradas.forEach((s, i) => {
            const p = T.en(T.paradas[i]);
            L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "paradaPin" + (i === parada ? " esta" : ""), iconSize: [24, 24], html: i + 1 }), keyboard: false, zIndexOffset: i === parada ? 200 : 100 })
              .bindTooltip(s.nombre)
              .on("click", () => elegir(i, true))
              .addTo(capa);
          });
      }
    });
  }
  function enCurso() {
    const e = viajes.estado;
    if (!e) return null;
    const v = viajes.ficha,
      card = tag("div", "curso"),
      row = tag("div", "acciones"),
      si = tag("button", "boton principal", e.activo ? "Pausar" : "Seguir donde quedé"),
      no = tag("button", "boton", "Dejar");
    si.onclick = e.activo ? () => (pausar(), pintar()) : seguir;
    no.onclick = () => (dejar(), pintar());
    row.append(si, no);
    card.append(tag("small", "", e.activo ? "En viaje" : "En pausa"), tag("b", "", v.nombre), row);
    viajes.trazado(e.id).then((T) => (card.firstChild.textContent += ` · faltan ${km(T.largo - e.k)}`), () => {});
    return card;
  }
  function titulo() {
    const h = tag("header");
    h.append(tag("h1", "", "Viajes"));
    return h;
  }
  function lista() {
    const partes = [titulo()];
    const c = enCurso();
    if (c) partes.push(c);
    const ul = tag("div", "lista");
    for (const v of VIAJES) {
      const b = tag("button"),
        d = tag("span", "", v.nombre),
        s = tag("small", "", v.zona);
      d.append(tag("small", "", `${v.ruta} · ${v.zona}`));
      s.textContent = "";
      viajes.trazado(v.id).then((T) => (s.textContent = km(T.largo)), () => {});
      b.append(d, s);
      b.onclick = () => abrir(v.id);
      ul.append(b);
    }
    const cuerpo = tag("div", "cuerpo");
    cuerpo.append(ul);
    partes.push(cuerpo);
    box.replaceChildren(...partes);
  }
  function ficha() {
    const v = VIAJES.find((q) => q.id === elegido),
      datos = tag("p", "datos", `${v.ruta} · ${v.zona}`),
      ol = tag("ol", "lista"),
      cuerpo = tag("div", "cuerpo"),
      go = tag("button", "boton principal"),
      row = tag("div", "pie");
    v.paradas.forEach((s, i) => {
      const li = tag("li"),
        b = tag("button"),
        t = tag("span", "", s.nombre),
        k = tag("small");
      b.dataset.n = i + 1;
      t.append(tag("small", "", s.texto));
      b.append(t, k);
      b.onclick = () => elegir(i, true);
      viajes.trazado(v.id).then((T) => (k.textContent = "km " + Math.round(T.paradas[i] / 1000)), () => {});
      li.append(b);
      ol.append(li);
    });
    go.id = "viajeGo";
    go.onclick = () => empezar(v.id, parada);
    row.append(go);
    const c = viajes.id === v.id ? enCurso() : null;
    cuerpo.append(ol);
    box.replaceChildren(titulo(), tag("h2", "", v.nombre), datos, tag("p", "texto", v.texto), ...(c ? [c] : []), cuerpo, row);
    viajes.trazado(v.id).then((T) => (datos.textContent += ` · ${km(T.largo)} · ${horas(T.horas)}${T.ripio > 0.03 ? ` · ${Math.round(T.ripio * 100)} % de ripio` : ""}`), () => (datos.textContent += " · No se pudo cargar el recorrido"));
    marcar();
  }
  function marcar() {
    const v = VIAJES.find((q) => q.id === elegido);
    box.querySelectorAll("ol button").forEach((b, i) => b.setAttribute("aria-pressed", i === parada));
    // En la última no queda viaje.
    const n = Math.min(parada, v.paradas.length - 2);
    $("viajeGo").textContent = n ? "Arrancar desde " + v.paradas[n].nombre : "Arrancar el viaje";
  }
  function elegir(i, mostrar) {
    parada = i;
    marcar();
    dibujar();
    if (mostrar) viajes.trazado(elegido).then((T) => { const p = T.en(T.paradas[i]), d = 0.035; encuadrar([[p.lat - d, p.lon - d], [p.lat + d, p.lon + d]]); });
  }
  function abrir(id, anima = true) {
    const de = elegido;
    elegido = id;
    parada = 0;
    pintar(anima);
    // El cursor: en el botón de arrancar o, de vuelta en la lista, en el que se estaba mirando.
    (id ? $("viajeGo") : box.querySelectorAll(".lista button")[Math.max(0, VIAJES.findIndex((v) => v.id === de))])?.focus({ preventScroll: true });
  }
  function pintar(anima = true) {
    elegido ? ficha() : lista();
    dibujar().then(
      () => elegido && viajes.trazado(elegido).then((T) => encuadrar(L.latLngBounds(T.pts), anima)),
      () => {},
    );
    if (!elegido) encuadrar([[-22, -73], [-55, -53.5]], anima);
  }
  return {
    ver(m) {
      map = m;
      abrir(viajes.id, false);
    },
    /** Del viaje a la lista. Devuelve si había de dónde volver. */
    atras: () => !!elegido && (abrir(null), true),
    tapar() {
      capa?.remove();
      capa = null;
    },
  };
}

let hasta = 0;
/** El cartel de una parada, unos segundos según lo que haya para leer. */
export function cartelParada(v, n, fin) {
  const s = v.paradas[n],
    d = $("parada");
  d.replaceChildren(tag("small", "", fin ? v.nombre : `Parada ${n + 1} de ${v.paradas.length}`), tag("b", "", s.nombre), tag("p", "", s.texto));
  d.hidden = false;
  clearTimeout(hasta);
  hasta = setTimeout(() => (d.hidden = true), 5000 + 65 * s.texto.length);
}
