// El menú: la pausa (Esc) y sus pantallas: mapa con buscador, viajes, rally, garaje, taller, ajustes, controles y créditos. El juego queda
// detenido; en LIVE se sigue viendo atrás. Los controles y el cursor son de ui.js.
import L from "leaflet";
import { GARAGE, OWN } from "../vehiculos/car.js";
import { specFor } from "../fisica/physics.js";
import { PARTS, SLIDERS, PRESETS, STOCK, tuneOf, setTune, ownSpec } from "../taller/tune.js";
import { orthoTile } from "../mapa/orthotile.js";
import { AUTODROMOS } from "../modos/autodromo-pista.js";
import { HITOS } from "../hitos/hitos.js";
import { pace } from "../graficos/prepare.js";
import { Cursor, conSonido, deslizador, el, ficha, grupos, muestras, selector, sonar, vestir } from "./ui.js";

const $ = (id) => document.getElementById(id);
const Ortho = L.TileLayer.extend({
  // Cuadros de 512: el WMS del IGN arma cada imagen a pedido y así son la cuarta parte.
  getTileUrl: ({ x, y, z }) => orthoTile(z - 1, x, y, 512) || L.Util.emptyImageUrl,
  createTile(donde, listo) {
    const caja = document.createElement("canvas"),
      foto = new Image();
    caja.width = caja.height = 1;
    foto.crossOrigin = "anonymous";
    foto.onload = () => (sinBlanco(foto, caja), listo(null, caja));
    foto.onerror = () => listo(new Error("ortofoto"), caja);
    foto.src = this.getTileUrl(donde);
    return caja;
  },
});
/** Donde no hubo vuelo el IGN manda blanco (sobre el río, un rectángulo entero): se hace transparente y se ve el satélite de abajo. */
function sinBlanco(foto, caja) {
  const g = caja.getContext("2d", { willReadFrequently: true });
  // Primero en chico: casi ningún cuadro tiene.
  const n = (caja.width = caja.height = 32);
  g.drawImage(foto, 0, 0, n, n);
  const blanco = (d, i) => d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232; // el JPEG no lo deja en 255
  let cuantos = 0;
  for (let i = 0, d = g.getImageData(0, 0, n, n).data; i < d.length; i += 4) cuantos += blanco(d, i);
  caja.width = foto.width;
  caja.height = foto.height;
  g.drawImage(foto, 0, 0);
  if (cuantos < 20) return;
  const f = g.getImageData(0, 0, caja.width, caja.height);
  for (let i = 0; i < f.data.length; i += 4) if (blanco(f.data, i)) f.data[i + 3] = 0;
  g.putImageData(f, 0, 0);
}
// La rueda acerca de a poco y sin escalones: Leaflet junta los giros 40 ms y hace una animación de 0,25 s por vez, y
// girando seguido eran tirones. Acá cada giro corre la meta y cada cuadro se acerca un tramo (como flyTo por dentro).
function smoothWheel(map) {
  const box = map.getContainer();
  let goal = null,
    spot,
    at,
    last;
  const step = (now) => {
    if (goal === null) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let z = map.getZoom() + (goal - map.getZoom()) * (1 - Math.exp(-dt * 13));
    const done = Math.abs(goal - z) < 0.006;
    if (done) z = goal;
    // El punto bajo el puntero queda quieto.
    map._move(map.unproject(map.project(at, z).subtract(spot), z), z, { flyTo: true });
    if (done) {
      goal = null;
      map._moveEnd(true);
    } else requestAnimationFrame(step);
  };
  const stop = () => {
    if (goal === null) return;
    goal = null;
    map._moveEnd(true);
  };
  box.addEventListener("mousedown", stop, true);
  box.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const by = L.DomEvent.getWheelDelta(e) / 120,
        from = goal ?? map.getZoom();
      if (goal === null) {
        map._stop();
        map._moveStart(true, false);
        last = performance.now();
        requestAnimationFrame(step);
      }
      goal = map._limitZoom(from + Math.max(-1.5, Math.min(1.5, by)));
      const mouse = map.mouseEventToContainerPoint(e);
      spot = mouse.subtract(map.getSize().divideBy(2));
      at = map.containerPointToLatLng(mouse);
    },
    { passive: false },
  );
  return stop;
}
// Las pantallas que se ven sobre el mapa.
const SOBRE_MAPA = { viajes: "mapa", rally: "mapa" };
// Las que dejan ver el juego atrás, en pausa.
const LIVE = ["pausa", "garaje", "taller", "ajustes"];
const PROVINCES = [
  ["Buenos Aires", "Ciudad de Buenos Aires"], ["Palermo", "Ciudad de Buenos Aires"], ["La Plata", "Buenos Aires"], ["Mar del Plata", "Buenos Aires"], ["Escobar", "Buenos Aires"],
  ["Rosario", "Santa Fe"], ["Córdoba", "Córdoba"], ["Altas Cumbres", "Córdoba"], ["Bajada de las Altas Cumbres", "Córdoba"], ["Mendoza", "Mendoza"], ["Tucumán", "Tucumán"], ["Salta", "Salta"],
  ["Purmamarca", "Jujuy"], ["Tilcara", "Jujuy"], ["Posadas", "Misiones"], ["Bariloche", "Río Negro"], ["Villa La Angostura", "Neuquén"], ["El Chaltén", "Santa Cruz"], ["Ushuaia", "Tierra del Fuego"],
  ...AUTODROMOS.map((a) => [a.corto, a.provincia]),
  ...HITOS.filter((h) => h.menu !== false).map((h) => [h.nombre, h.provincia]),
];
export const provinceOf = (name) => PROVINCES.find(([n]) => n === name)?.[1] || "";
// [qué hace, teclado, joystick]
const CONTROLES = {
  Manejo: [
    ["Acelerar", "W", "RT"], ["Frenar y marcha atrás", "S", "LT"], ["Doblar", "A D", "Stick"], ["Freno de mano", "Espacio", "A"], ["Bocina", "Q", "B"],
    ["Volver a la calle o enderezar", "R", "X"], ["Entrar al taller, largar, pedir auxilio", "E", "↑"], ["Acelerar en vacío para una picada", "Espacio W", "A RT"], ["Manejo normal o de derrape", "T", ""],
  ],
  Cámara: [["Cambiar cámara", "C", "Y"], ["Mirar atrás", "X", ""], ["Vista aérea", "F", ""], ["Modo foto", "P", ""], ["Ocultar el tablero", "H", ""]],
  Juego: [
    ["Pausa", "Esc", "Start"], ["Mapa", "M", "Back"], ["Ajustes", "O", ""], ["Siguiente auto", "G", ""], ["Cambiar el clima", "L", ""], ["Cambiar la hora", "N", ""],
    ["Fotos reales de la calle", "V", ""], ["Poner una foto en una fachada", "B", ""],
  ],
};
export const COLORES = [
  [0xffae06, "Amarillo"], [0xb3272d, "Rojo"], [0xe9ebec, "Blanco"], [0xb4babd, "Plata"], [0x2b2f36, "Negro"], [0x1f3a63, "Azul oscuro"], [0x2f6f9f, "Azul"], [0x2d5b3f, "Verde"], [0x6d1f2b, "Bordó"], [0xc9b68a, "Champagne"],
];
// Qué tecla hace qué en cada pantalla: [teclado, joystick, texto].
const VOLVER = ["Esc", "B", "Volver"],
  AYUDA = {
    pausa: [["↑ ↓", "↑ ↓", "Elegir"], ["Enter", "A", "Entrar"], ["Esc", "B", "Seguir"]],
    mapa: [["", "RT LT", "Acercar y alejar"], ["", "X", "Elegir el centro"], VOLVER],
    viajes: [["↑ ↓", "↑ ↓", "Elegir"], ["Enter", "A", "Entrar"], VOLVER],
    rally: [["↑ ↓", "↑ ↓", "Elegir"], ["Enter", "A", "Entrar"], VOLVER],
    garaje: [["Mouse", "Stick der.", "Girar"], ["Enter", "A", "Elegir"], VOLVER],
    taller: [["Mouse", "Stick der.", "Girar"], ["← →", "← →", "Cambiar"], VOLVER],
    ajustes: [["← →", "← →", "Cambiar"], VOLVER],
    controles: [VOLVER],
    creditos: [VOLVER],
  };

/** Consulta al servicio Georef del Estado: "calle altura, ciudad" o el nombre de una localidad. */
export async function findPlaces(text, signal) {
  const base = "https://apis.datos.gob.ar/georef/api/v2.0/",
    [first, ...rest] = text.split(",").map((s) => s.trim()),
    get = (path, params) =>
      fetch(base + path + "?" + new URLSearchParams(params), { signal })
        .then((r) => (r.ok ? r.json() : {}))
        .catch((e) => {
          if (e.name === "AbortError") throw e;
          return {};
        });
  const jobs = [];
  if (/\d/.test(first) && /[a-z]{3}/i.test(first)) {
    const city = rest[0] || "";
    const caba = !city || /^(caba|capital|ciudad de buenos aires|buenos aires)/i.test(city);
    jobs.push(
      get("direcciones", { direccion: first, max: 12, ...(caba ? { provincia: "02" } : { localidad_censal: city }) }).then((d) =>
        (d.direcciones || []).filter((x) => x.ubicacion?.lat).sort((a, b) => a.calle.nombre.length - b.calle.nombre.length).map((x) => ({ name: title(x.calle.nombre) + " " + x.altura.valor, sub: [x.localidad_censal?.nombre, x.provincia.nombre].filter(Boolean).join(", "), ll: [x.ubicacion.lat, x.ubicacion.lon] })),
      ),
    );
  }
  jobs.push(
    get("localidades", { nombre: first, max: 8, ...(rest[0] ? { provincia: rest[0] } : {}) }).then((d) => (d.localidades || []).map((x) => ({ name: x.nombre, sub: x.departamento?.nombre && x.departamento.nombre !== x.nombre ? x.departamento.nombre + ", " + x.provincia.nombre : x.provincia.nombre, ll: [x.centroide.lat, x.centroide.lon] }))),
  );
  const seen = new Set();
  return (await Promise.all(jobs)).flat().filter((r) => !seen.has(r.name + r.sub) && seen.add(r.name + r.sub)).slice(0, 9);
}
const title = (s) => s.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
const km = (d) => (d < 950 ? Math.round(d / 10) * 10 + " m" : (d / 1000).toLocaleString("es-AR", { maximumFractionDigits: d < 20000 ? 1 : 0 }) + " km");
export { km };

/** 0-100 y máxima aproximados de la ficha (par, cambios, masa y aire). */
export function figures(C) {
  const at = (rpm) => {
    const t = C.torque;
    for (let i = 1; i < t.length; i++) if (rpm <= t[i][0]) return t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * (rpm - t[i - 1][0])) / (t[i][0] - t[i - 1][0]);
    return t.at(-1)[1];
  };
  const force = (v) => Math.max(...C.gears.map((g) => {
    const rpm = (v / C.r) * g * C.final * (30 / Math.PI);
    return rpm > C.cut ? 0 : (at(Math.max(rpm, C.torque[0][0])) * g * C.final * C.eff) / C.r;
  }));
  let v = 0, t = 0, t100 = null;
  while (t < 90) {
    const share = C.front === 1 ? 0.55 : C.front === 0 ? 0.55 : 1,
      a = (Math.min(force(v), C.mu * C.m * 9.81 * share) - 0.6 * C.cda * v * v - C.crr * C.m * 9.81) / (C.m * 1.08);
    if (a < 0.01) break;
    v += a * 0.05;
    t += 0.05;
    if (t100 === null && v >= 27.78) t100 = t;
  }
  const power = Math.max(...C.torque.map(([n, q]) => (q * n) / 7023.5));
  return {
    power: Math.round(power), top: Math.round(v * 3.6), t100, mass: Math.round(C.m),
    // Metros de 100 a 0 y aceleración lateral, en asfalto seco.
    stop: 27.78 ** 2 / (2 * 9.81 * Math.min(C.brake, C.mu * 0.95)), grip: C.mu * 0.88,
  };
}

/**
 * api: { spots, extra, dialog, here() → {lat, lon, h, name} | null, travel(lat, lon, name, opts), mark(lat, lon, name) | mark(null), goal() → destino
 *        marcado, choose(modelo, color), stations: Promise, pausa() → lo que muestra la pausa, girar(rad) la cámara, sonido, onTab(tab), onClose() }
 */
export function makeMenu(api) {
  const { dialog } = api;
  let shops, map, pin, me, line, tab = "pausa", name = null, sub = "", asking, base, directo = true, corrido = 0;
  const places = [...Object.entries(api.spots).map(([n, ll]) => [n, ...ll]), ...api.extra].filter(([n]) => provinceOf(n)),
    panel = (t = tab) => dialog.querySelector(`[data-pane="${SOBRE_MAPA[t] || t}"]`);
  conSonido(() => api.sonido);

  // ---------- Ir y volver ----------
  const cursor = new Cursor(() => panel(), {
    atras: volver,
    cerrar: () => dialog.close(),
    extra({ toca, ejes: [, , x = 0, y = 0], gatillo }, dt) {
      const v = (a) => (Math.abs(a) > 0.18 ? a : 0);
      if (panel().dataset.pane === "mapa" && map) {
        if (v(x) || v(y)) map.panBy([v(x) * 900 * dt, v(y) * 900 * dt], { animate: false });
        if (Math.abs(gatillo) > 0.08) map.setZoom(map.getZoom() + gatillo * dt * 2.4, { animate: false });
        if (toca(2) && tab === "mapa") {
          const c = map.getCenter();
          select(c.lat, c.lng);
          cursor.primero($("go"));
          sonar("elige");
        }
      } else if (v(x)) api.girar(v(x) * dt * 2.2);
    },
  });
  function volver() {
    // En un viaje o un tramo elegido, primero a la lista.
    if ((tab === "viajes" && api.viajes.atras()) || (tab === "rally" && api.tramos.atras())) return;
    if (tab === "pausa" || directo || !api.here()) dialog.close();
    else show("pausa");
  }
  function show(next) {
    const de = tab;
    tab = next;
    if (next === "pausa") directo = false;
    for (const s of dialog.querySelectorAll("[data-pane]")) s.hidden = s !== panel();
    dialog.classList.toggle("viajando", tab === "viajes");
    dialog.classList.toggle("corriendo", tab === "rally");
    dialog.classList.toggle("live", LIVE.includes(tab) && !!api.here());
    // Con el juego tapado, lo que se esté cargando deja lugar al mapa.
    pace.calm = !dialog.classList.contains("live");
    if (panel().dataset.pane === "mapa") openMap();
    api.viajes.tapar();
    api.tramos.tapar();
    if (tab === "viajes") api.viajes.ver(map);
    if (tab === "rally") api.tramos.ver(map);
    api.onTab(tab);
    if (tab === "pausa") pausa();
    if (tab === "garaje") garage();
    if (tab === "taller") shop();
    vestir(panel());
    for (const f of panel().querySelectorAll(".fila")) f.pintar?.();
    $("ayuda").replaceChildren(
      ...AYUDA[tab].map(([t, m, que]) => {
        const s = el("span", !t ? "solo-mando" : !m ? "solo-teclado" : "");
        for (const [teclas, cual] of [[t, "solo-teclado"], [m, "solo-mando"]]) for (const k of teclas.split(/ (?!der)/).filter(Boolean)) s.append(el("kbd", cual, k));
        s.append(que);
        return s;
      }),
    );
    medir();
    // De vuelta en la pausa, el cursor queda en la pantalla de la que se vino.
    cursor.primero(tab === "pausa" ? $("pausaMenu").querySelector(`[data-tab="${de}"]`) : tab === "mapa" ? $("go") : SOBRE_MAPA[tab] ? $("viajeGo") || $(tab === "rally" ? "tramos" : "viajes").querySelector(".lista button") : panel().querySelector(".cuerpo [aria-pressed=true]"));
  }
  /** Cuánto corre la imagen lo que tapan los paneles, en píxeles: la columna menos la ficha de la derecha. */
  function medir() {
    if (tab === "pausa" || !LIVE.includes(tab)) return (corrido = 0);
    const lado = panel().querySelector(".lado");
    corrido = panel().querySelector(".columna").offsetWidth - (lado?.offsetWidth ? lado.offsetWidth + 40 : 0);
    if (innerWidth < 600) corrido = 0;
  }
  addEventListener("resize", () => dialog.open && medir());
  function open(at = "pausa") {
    // Recién abierta, la pausa arranca en "Seguir manejando": Escape y Enter vuelve al juego.
    if (!dialog.open) (tab = "pausa"), dialog.showModal();
    document.body.classList.add("menu");
    directo = at !== "pausa";
    entro = null;
    cursor.empezar();
    show(at);
  }
  dialog.addEventListener("close", () => {
    document.body.classList.remove("menu");
    cursor.parar();
    pace.calm = false;
    api.onClose();
  });
  // Esc lo maneja el cursor; si igual llega (Android, o Chrome al insistir), hace lo mismo.
  dialog.addEventListener("cancel", (e) => (e.preventDefault(), volver()));
  // Arrastrar el fondo gira la cámara alrededor del auto.
  for (const t of ["garaje", "taller"]) {
    const s = panel(t);
    s.onpointerdown = (e) => {
      if (e.target !== s) return;
      s.setPointerCapture(e.pointerId);
      s.onpointermove = (m) => api.girar((-m.movementX * Math.PI * 2) / innerWidth);
    };
    s.onlostpointercapture = () => (s.onpointermove = null);
  }

  // ---------- Pausa ----------
  function pausa() {
    const { lugar, detalle, valores, acciones } = api.pausa(),
      fila = (texto, hace, valor = "", cls = "") => {
        const b = el("button", cls, el("span", "", texto), valor ? el("small", "", valor) : null);
        b.type = "button";
        b.onclick = hace;
        return b;
      },
      ir = (t, texto, cls) => {
        const b = fila(texto, () => show(t), valores[t], cls);
        b.dataset.tab = t;
        return b;
      };
    $("pausaDonde").replaceChildren(lugar, el("small", "", detalle));
    $("pausaMenu").replaceChildren(
      fila("Seguir manejando", () => dialog.close()),
      ...acciones.map(([texto, hace]) => fila(texto, () => (dialog.close(), hace()), "", "menor")),
      el("div", "sep"),
      ir("mapa", "Mapa"),
      ir("viajes", "Viajes"),
      ir("rally", "Rally"),
      ir("garaje", "Garaje"),
      ir("taller", "Taller"),
      el("div", "sep"),
      ir("ajustes", "Ajustes"),
      ir("controles", "Controles", "menor"),
      ir("creditos", "Créditos", "menor"),
    );
  }

  // ---------- Mapa ----------
  function select(lat, lon, title, detail = "") {
    name = title || null;
    sub = detail;
    $("point").setCustomValidity("");
    $("point").value = lat.toFixed(6) + ", " + lon.toFixed(6);
    pin?.setLatLng([lat, lon]);
    describe(lat, lon);
    // Si se queda ahí, se van bajando las fotos del lugar para el viaje.
    clearTimeout(warming);
    warming = setTimeout(() => dialog.open && tab === "mapa" && api.warm(lat, lon), 700);
  }
  let warming;
  function describe(lat, lon) {
    const at = api.here(),
      goal = api.goal(),
      far = at && map ? map.distance([at.lat, at.lon], [lat, lon]) : 0,
      aca = at && far <= 60;
    $("cardName").textContent = name || "Punto en el mapa";
    $("cardSub").textContent = [sub, aca ? "Estás acá" : far ? "a " + km(far) + " en línea recta" : ""].filter(Boolean).join(" · ");
    const marked = goal && Math.abs(goal.lat - lat) < 1e-6 && Math.abs(goal.lon - lon) < 1e-6;
    $("mark").textContent = marked ? "Quitar ruta" : "Marcar ruta";
    $("mark").hidden = !at || (aca && !marked);
    $("mark").onclick = () => {
      if (marked) api.mark(null);
      else api.mark(lat, lon, name || "Destino");
      drawGoal();
      describe(lat, lon);
      if (!marked) dialog.close();
    };
  }
  function drawGoal() {
    line?.remove();
    const g = api.goal(),
      at = api.here();
    if (g && at && map) line = L.polyline([[at.lat, at.lon], [g.lat, g.lon]], { color: "#d5fa48", weight: 4, dashArray: "2 9", interactive: false }).addTo(map);
  }
  function setLayer(id) {
    base?.remove();
    const ign = "https://wms.ign.gob.ar/geoserver/gwc/service/tms/1.0.0/";
    const credit = '© <a href="https://www.ign.gob.ar/">Instituto Geográfico Nacional</a>';
    base = L.layerGroup(
      id === "calles"
        ? [L.tileLayer(ign + "argenmap_oscuro@EPSG%3A3857@png/{z}/{x}/{-y}.png", { attribution: credit, maxNativeZoom: 17, maxZoom: 18, keepBuffer: 4 })]
        : [
            // El país que viene con el juego, de fondo: mientras baja lo demás no queda negro.
            L.tileLayer("/mapa/{z}-{x}-{y}.jpg", { minNativeZoom: 5, maxNativeZoom: 5, maxZoom: 18, bounds: [[-60.9, -101], [-11.5, -34]] }),
            L.tileLayer("https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg", { attribution: '<a href="https://s2maps.eu">Sentinel-2 cloudless by EOX</a> (Copernicus 2020)', maxNativeZoom: 14, maxZoom: 18, keepBuffer: 4 }),
            new Ortho("", { minZoom: 14, maxZoom: 18, tileSize: 512, keepBuffer: 2, attribution: credit }),
            L.tileLayer(ign + "mapabase_hibrido@EPSG%3A3857@png/{z}/{x}/{-y}.png", { attribution: credit, maxNativeZoom: 17, maxZoom: 18 }),
          ],
    ).addTo(map);
    for (const b of $("layers").children) b.setAttribute("aria-pressed", b.dataset.layer === id);
    try {
      localStorage.setItem("mapa", id);
    } catch {}
  }
  function openMap() {
    const at = api.here(),
      ll = at ? [at.lat, at.lon] : [-38.4, -63.6];
    if (!map) {
      map = globalThis.__map = L.map("map", { minZoom: 4, maxZoom: 18, zoomControl: false, zoomSnap: 0, zoomDelta: 1, scrollWheelZoom: false, maxBounds: [[-62, -92], [-15, -36]] });
      L.control.zoom({ position: "topright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(map);
      const halt = smoothWheel(map);
      dialog.addEventListener("close", halt);
      map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
      map.setView(ll, 14);
      let kept = "satelite";
      try {
        kept = localStorage.getItem("mapa") || kept;
      } catch {}
      setLayer(kept);
      for (const b of $("layers").children) b.onclick = () => setLayer(b.dataset.layer);
      pin = L.marker(ll, { icon: L.divIcon({ className: "", html: '<i class="pin"></i>', iconSize: [20, 20], iconAnchor: [0, 20] }), keyboard: false, interactive: false }).addTo(map);
      me = L.marker(ll, { icon: L.divIcon({ className: "me", iconSize: [30, 30], html: '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M12 3 19 20 12 16.500 5 20z"/></svg>' }), keyboard: false, zIndexOffset: 500 }).addTo(map);
      map.on("click", (e) => tab === "mapa" && select(e.latlng.lat, e.latlng.lng));
      map.on("dblclick", (e) => tab === "mapa" && go(e.latlng.lat, e.latlng.lng, null));
      map.doubleClickZoom.disable();
      api.stations.then((rows) => {
        const layer = L.layerGroup();
        for (const site of rows) {
          const label = [site.brand, site.street].filter(Boolean).join(" · "),
            tag = document.createElement("span");
          tag.textContent = label;
          L.circleMarker(site.ll, { radius: 6, color: "#0c0d0e", weight: 2, fillColor: "#ffb43a", fillOpacity: 1, bubblingMouseEvents: false })
            .bindTooltip(tag)
            .on("click", () => select(...site.ll, label, "Estación de servicio"))
            .addTo(layer);
        }
        const sync = () => (map.getZoom() >= 12 ? layer.addTo(map) : layer.remove());
        map.on("zoomend", sync);
        sync();
      });
    }
    map.invalidateSize();
    if (at) {
      me.setLatLng(ll);
      me.getElement().firstChild.style.transform = `rotate(${(at.h * 180) / Math.PI}deg)`;
      map.setView(ll, Math.max(13, Math.min(16, map.getZoom())), { animate: false });
    }
    me.setOpacity(at ? 1 : 0);
    drawGoal();
    // Los talleres de lo que está cargado alrededor (se reparten solos: no hay lista de todo el país).
    shops?.remove();
    shops = L.layerGroup(
      api.workshops().map((s) =>
        L.marker([s.lat, s.lon], { icon: L.divIcon({ className: "shopPin", iconSize: [22, 22], html: "T" }), keyboard: false })
          .bindTooltip(el("span", "", s.nombre || "Taller"))
          .on("click", () => select(s.lat, s.lon, s.nombre || "Taller", s.nombre ? "Taller mecánico" : "")),
      ),
    ).addTo(map);
    select(...ll, at?.name);
  }
  function show_(lat, lon, title, detail) {
    select(lat, lon, title, detail);
    map.flyTo([lat, lon], Math.max(15, map.getZoom()), { duration: 1.3 });
  }
  function go(lat, lon, title, photos = false) {
    const c = map.getCenter();
    map.stop();
    api.travel(lat, lon, title, { photos, from: { lat: c.lat, lon: c.lng, zoom: map.getZoom() } });
  }
  for (const [n, lat, lon] of places) {
    const b = document.createElement("button");
    b.append(n, el("small", "", provinceOf(n)));
    b.onclick = () => show_(lat, lon, n, provinceOf(n));
    $("spots").append(b);
  }
  $("lucky").onclick = () => {
    const rest = places.filter(([n]) => n !== api.here()?.name),
      [n, lat, lon] = rest[Math.floor(Math.random() * rest.length)];
    go(lat, lon, n);
  };
  $("point").oninput = () => {
    name = null;
    $("point").setCustomValidity("");
  };
  $("go").onclick = $("photoGo").onclick = (e) => {
    const a = $("point").value.split(",").map(Number);
    if (a.length !== 2 || !(a[0] >= -61 && a[0] <= -20 && a[1] >= -76 && a[1] <= -50)) {
      $("point").setCustomValidity("Tiene que ser un punto de la Argentina: -34.60, -58.38");
      $("point").reportValidity();
      return;
    }
    go(...a, name, e.currentTarget.id === "photoGo");
  };
  // Buscador.
  let wait;
  async function find() {
    const text = $("query").value.trim();
    asking?.abort();
    $("results").hidden = text.length < 3;
    $("spots").hidden = $("lucky").hidden = text.length >= 3;
    $("results").parentElement.scrollTop = 0;
    if (text.length < 3) return [];
    const mine = (asking = new AbortController());
    try {
      const rows = await findPlaces(text, mine.signal);
      if (mine.signal.aborted) return [];
      $("results").replaceChildren(
        ...(rows.length
          ? rows.map((r) => {
              const b = document.createElement("button");
              b.type = "button";
              b.append(r.name, Object.assign(document.createElement("small"), { textContent: r.sub }));
              b.onclick = () => show_(...r.ll, r.name, r.sub);
              return b;
            })
          : [Object.assign(document.createElement("p"), { textContent: "Sin resultados. Agregá la ciudad: San Martín 500, Salta." })]),
      );
      return rows;
    } catch {
      return [];
    }
  }
  $("query").oninput = () => {
    clearTimeout(wait);
    wait = setTimeout(find, 350);
  };
  $("search").onsubmit = async (e) => {
    e.preventDefault();
    clearTimeout(wait);
    const [r] = await find();
    if (r) show_(...r.ll, r.name, r.sub);
  };

  // ---------- Garaje ----------
  // La cuenta simula el 0 a 100: se guarda.
  const cuentas = new Map(),
    cuenta = (C) => {
      if (!cuentas.has(C)) cuentas.set(C, figures(C));
      return cuentas.get(C);
    },
    n1 = (v, d = 1) => v.toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d }),
    nombre = (m) => GARAGE.find(([q]) => q === m)?.[2] || "",
    /** Las filas de la ficha de `f` contra `o` (figures). */
    filas = (f, o) => [
      { nombre: "Potencia", valor: f.power, antes: o.power, texto: (v) => n1(v, 0) + " CV", barra: (v) => v / 290 },
      { nombre: "Velocidad máxima", valor: f.top, antes: o.top, texto: (v) => n1(v, 0) + " km/h", barra: (v) => v / 260 },
      { nombre: "De 0 a 100", valor: f.t100, antes: o.t100, mejor: "menos", texto: (v) => (v ? n1(v) + " s" : "no llega"), barra: (v) => 4 / (v || 99) },
      { nombre: "De 100 a 0", valor: f.stop, antes: o.stop, mejor: "menos", texto: (v) => n1(v, 0) + " m", barra: (v) => 27 / v },
      { nombre: "Agarre en curva", valor: f.grip, antes: o.grip, texto: (v) => n1(v, 2) + " g", barra: (v) => v / 1.3 },
      { nombre: "Peso", valor: f.mass, antes: o.mass, mejor: "menos", texto: (v) => n1(v, 0) + " kg", barra: (v) => 750 / v },
    ],
    traccion = (C) => ({ nombre: "Tracción", valor: C.front === 1 ? "Delantera" : C.front === 0 ? (C.doble ? "Trasera, 4x4 en tierra" : "Trasera") : "4x4" });
  for (const [model, color, label] of GARAGE) {
    const b = el("button", "", label, el("small", "", cuenta(specFor(model)).power + " CV"));
    b.type = "button";
    b.dataset.car = model;
    b.onclick = () => api.choose(model, color).then(garage);
    b.onfocus = () => comparar(model);
    $("cars").append(b);
  }
  /** La ficha del que se está mirando, contra el que se maneja. */
  function comparar(model = OWN.model) {
    const C = ownSpec(model),
      mio = model === OWN.model;
    $("specsCar").textContent = nombre(model);
    $("specsVs").textContent = mio ? "El que estás manejando" : "Al lado de tu " + nombre(OWN.model);
    ficha($("specs"), [...filas(cuenta(C), cuenta(ownSpec(OWN.model))), traccion(C), { nombre: "ABS", valor: C.abs ? "Sí" : "No" }]);
  }
  const css = (c) => "#" + c.toString(16).padStart(6, "0"),
    paleta = (listo, otro) =>
      muestras({
        colores: COLORES.map(([c, n]) => [c, css(c), n]),
        valor: () => OWN.color,
        cambia: (c) => api.choose(OWN.model, c).then(listo),
        otro: otro && ((c) => api.choose(OWN.model, c).then(listo)),
      });
  const colores = paleta(garage);
  $("colors").append(colores);
  function garage() {
    for (const b of $("cars").children) b.setAttribute("aria-pressed", b.dataset.car === OWN.model);
    colores.pintar();
    comparar(document.activeElement?.dataset?.car);
  }
  grupos(panel("garaje"), () => comparar());

  // ---------- Taller ----------
  // Qué se tocó, para la cámara y los gestos del taller (garage.js): un armado entero o una pieza.
  const change = (c) => {
      setTune(OWN.model, c);
      shop();
      const k = Object.keys(c);
      api.cambio?.(k.length > 1 ? "armado" : k[0]);
    },
    puesta = () => tuneOf(OWN.model),
    filasTaller = [];
  let miraT,
    entro = null; // la ficha con la que se abrió: contra eso se compara
  // Pasar el mouse por la lista no tiene que marear a la cámara.
  const mirar = (k) => () => {
    clearTimeout(miraT);
    miraT = setTimeout(() => dialog.open && tab === "taller" && api.mirar?.(k), 160);
  };
  /**
   * Agrega una fila (selector, deslizador, muestras o un nodo con pintar()) al grupo del taller que se pida; si no existe, lo crea al final.
   * Así suma opciones el resto: menu.taller.agregar("Estética", selector({...})).
   */
  function agregar(grupo, fila) {
    let g = $("shop").querySelector(`[data-grupo="${grupo}"]`);
    if (!g) {
      g = el("div");
      g.dataset.grupo = grupo;
      $("shop").append(g);
    }
    g.append(fila);
    filasTaller.push(fila);
    if (listo) grupos(panel("taller"));
    return fila;
  }
  let listo = false;
  for (const [n, t] of Object.entries(PRESETS)) {
    const b = el("button", "", n);
    b.type = "button";
    b.onclick = () => change(t);
    b.onfocus = mirar("armado");
    $("presets").append(b);
  }
  for (const [k, { label, levels, grupo = "Mecánica", nota }] of Object.entries(PARTS))
    agregar(grupo, selector({ label, nota, opciones: levels.map((l, i) => [i, l]), valor: () => puesta()[k], cambia: (v) => change({ [k]: +v }), mirar: mirar(k) })).dataset.part = k;
  for (const [k, { label, range, text, ends, grupo = "Chasis" }] of Object.entries(SLIDERS))
    agregar(
      grupo,
      deslizador({
        label, min: range[0], max: range[1], paso: range[2], extremos: ends, valor: () => puesta()[k], cambia: (v) => change({ [k]: v }), mirar: mirar(k),
        texto: text || ((v) => (v ? (v > 0 ? "+" : "−") + Math.round(Math.abs(v) * 10) : "0")),
      }),
    ).dataset.slider = k;
  agregar("Pintura", paleta(shop, true));
  grupos(panel("taller"));
  listo = true;
  function shop() {
    const { inside, near } = api.workshop(),
      t = puesta();
    // Cada taller tiene su nombre; si no lo trae, "Taller".
    $("shopName").textContent = (inside && near?.nombre) || "Taller";
    $("shop").disabled = !inside;
    $("shopFar").hidden = inside;
    $("shopWhere").textContent = near
      ? near.nombre
        ? `El auto se toca en un taller. El más cercano es ${near.nombre}, a ${km(near.d)}.`
        : `El auto se toca en un taller. El más cercano está a ${km(near.d)}.`
      : "El auto se toca en un taller y por acá no hay. Manejá un poco: en el mapa aparecen con una T.";
    $("shopGo").hidden = $("shopMark").hidden = !near;
    $("shopGo").onclick = () => api.travel(near.lat, near.lon, near.nombre || "Taller", {});
    $("shopMark").onclick = () => {
      api.mark(near.lat, near.lon, near.nombre || "Taller");
      dialog.close();
    };
    for (const b of $("presets").children) {
      const p = PRESETS[b.textContent];
      b.setAttribute("aria-pressed", Object.keys(STOCK).every((k) => p[k] === t[k]));
    }
    for (const f of filasTaller) f.pintar?.();
    const C = ownSpec(OWN.model),
      f = cuenta(C);
    if (entro?.model !== OWN.model) entro = { model: OWN.model, f };
    $("shopCar").textContent = nombre(OWN.model);
    $("shopVs").textContent = inside && f !== entro.f ? "Contra cómo entró" : "";
    ficha($("shopSpecs"), [...filas(f, entro.f), traccion(C)]);
  }

  // ---------- Ajustes ----------
  const modo = $("mode").firstElementChild;
  $("setMode").append(
    selector({ label: "Tipo de manejo", opciones: [["Normal", "Normal"], ["Derrape", "Derrape"]], valor: () => modo.textContent, cambia: () => $("mode").click() }),
  );
  $("setSonido").append(
    selector({ label: "Sonido", opciones: [[false, "No"], [true, "Sí"]], valor: () => !!api.sonido?.on, cambia: () => $("audio").click() }),
    deslizador({ label: "Volumen", min: 0, max: 100, paso: 5, valor: () => Math.round(100 * (api.sonido?.nivel ?? 1)), cambia: (v) => api.volumen(v / 100), texto: (v) => v + " %" }),
  );
  grupos(panel("ajustes"));

  // ---------- Controles ----------
  const teclas = (t) => el("span", "", ...t.split(" ").filter(Boolean).map((k) => el("kbd", "", k)));
  $("binds").append(
    ...Object.entries(CONTROLES).map(([g, l]) =>
      el("div", "", el("h2", "", g), el("div", "atajo cabeza", el("span"), el("span", "", "Teclado"), el("span", "", "Joystick")), ...l.map(([que, t, m]) => el("div", "atajo", el("div", "", que), teclas(t), teclas(m)))),
    ),
  );
  return {
    open,
    show,
    taller: { agregar, pintar: shop },
    get tab() {
      return tab;
    },
    get live() {
      return dialog.open && dialog.classList.contains("live");
    },
    /** Lo que hay que correr la imagen por los paneles (main.js, garage.corrido). */
    get corrido() {
      return corrido;
    },
  };
}
