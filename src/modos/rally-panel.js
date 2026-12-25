// Rally en el menú: los tramos a la izquierda y el camino en el mapa que presta menu.js, como Viajes (viajes-panel.js).
import L from "leaflet";
import { clockOf } from "./rally.js";
import { el } from "../interfaz/ui.js";

const km = (s) => ((s.end - s.start) / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 }) + " km";
/** api: { rally() → Rally o null, auto() → la clave de las marcas, correr(id), marcar(tramo) }. */
export function panelRally({ rally, auto, correr, marcar }) {
  const box = document.getElementById("tramos");
  let map = null,
    capa = null,
    elegido = null;
  const puntos = (s) => {
    const l = [];
    for (let i = 0; i < s.lat.length; i += 6) l.push([s.lat[i], s.lon[i]]);
    l.push([s.lat.at(-1), s.lon.at(-1)]);
    return l;
  };
  function dibujar(anima) {
    capa?.remove();
    capa = L.layerGroup().addTo(map);
    const todos = rally()?.stages || [],
      ver = elegido ? [elegido] : todos,
      caja = L.latLngBounds([]);
    for (const s of ver) {
      const p = puntos(s);
      p.forEach((q) => caja.extend(q));
      L.polyline(p, { color: "#0c0d0e", weight: 9, opacity: 0.7, interactive: false }).addTo(capa);
      const linea = L.polyline(p, { color: elegido ? "#d5fa48" : "#f4f3ee", weight: 4, interactive: !elegido }).addTo(capa);
      if (!elegido) linea.bindTooltip(el("span", "", s.name), { sticky: true }).on("click", (e) => (L.DomEvent.stop(e), abrir(s)));
      else for (const [k, t] of [[0, "L"], [p.length - 1, "M"]]) L.marker(p[k], { icon: L.divIcon({ className: "paradaPin" + (k ? "" : " esta"), iconSize: [24, 24], html: t }), keyboard: false }).bindTooltip(k ? "Llegada" : "Largada").addTo(capa);
    }
    if (caja.isValid()) {
      const ancho = map.getSize().x > 760;
      map[anima ? "flyToBounds" : "fitBounds"](caja, { paddingTopLeft: ancho ? [box.offsetWidth + 60, 70] : [24, 70], paddingBottomRight: ancho ? [60, 70] : [24, box.offsetHeight + 24], duration: 0.8, maxZoom: 14 });
    }
  }
  function lista() {
    const l = rally()?.stages || [],
      ul = el("div", "lista");
    for (const s of l) {
      const mejor = rally().bestOf(s.id, auto()),
        b = el("button", "", el("span", "", s.name, el("small", "", s.zone)), el("small", "", mejor ? clockOf(mejor.t) : km(s)));
      b.type = "button";
      b.onclick = () => abrir(s);
      ul.append(b);
    }
    box.replaceChildren(el("header", "", el("h1", "", "Rally")), l.length ? el("div", "cuerpo", ul) : el("p", "texto", "No se pudieron cargar los tramos."));
  }
  function ficha() {
    const s = elegido,
      sube = s.heights.at(-1) - s.heights[0],
      mejor = rally().bestOf(s.id, auto()),
      go = el("button", "boton principal", "Correr"),
      far = el("button", "boton", "Marcar ruta a la largada");
    go.id = "tramoGo";
    go.type = far.type = "button";
    go.onclick = () => correr(s.id);
    far.onclick = () => marcar(s);
    box.replaceChildren(
      el("header", "", el("h1", "", "Rally")),
      el("h2", "", s.name),
      el("p", "datos", `${km(s)} · ${sube < 0 ? "baja" : "sube"} ${Math.abs(Math.round(sube / 10) * 10)} m · ${s.zone}`),
      el("p", "texto", s.note),
      el("div", "cuerpo"),
      el("div", "pie", el("p", "", mejor ? "Tu mejor tiempo con este auto: " + clockOf(mejor.t) + (mejor.trazo ? ". Corré contra tu fantasma" : "") : "Todavía no lo corriste con este auto"), go, far),
    );
    go.focus({ preventScroll: true });
  }
  function abrir(s, anima = true) {
    const de = elegido;
    elegido = s;
    s ? ficha() : lista();
    dibujar(anima);
    if (!s && de) [...box.querySelectorAll(".lista button")][rally().stages.indexOf(de)]?.focus();
  }
  return {
    ver(m) {
      map = m;
      abrir(null, false);
    },
    atras: () => !!elegido && (abrir(null), true),
    tapar() {
      capa?.remove();
      capa = elegido = null;
    },
  };
}
