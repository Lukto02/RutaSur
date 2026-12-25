// Las opciones de tuneo estético en la pantalla del taller, con los componentes de ui.js y `menu.taller.agregar` (menu.js). Lo que se puede elegir
// está en estetica.js; acá sólo se muestra. garage.tunear guarda el cambio y hace su animación.
import { el, selector, deslizador, muestras } from "../interfaz/ui.js";
import { COLORES, esteticaDe, JUEGOS, MEDIDAS, MUESTRAS, numero, OPCIONES, patente } from "./estetica.js";
import { OWN } from "../vehiculos/car.js";
import { PLATA } from "./llantas.js";

const GRUPOS = [
  ["Pintura", ["acabado", "tonos", "color2", "vinilo", "colorVinilo", "numero", "patente"]],
  ["Ruedas", ["llanta", "rodado", "colorLlanta", "colorFreno", "caida", "trocha"]],
  ["Carrocería", ["labio", "faldon", "difusor", "ala", "toma", "cano", "barrero", "portaequipaje", "enganche"]],
  ["Luces y vidrios", ["polarizado", "opticas", "auxiliares", "neon", "colorNeon"]],
  ["Interior", ["butaca", "tapizado", "volante", "colgante"]],
];
// Lo que se ve si no se eligió ningún color.
const SOLO = { color2: 0x0c0d0f, colorVinilo: 0xe9ebec, colorLlanta: PLATA, colorFreno: 0x33363a, colorNeon: 0x2f7bff, tapizado: 0x3a3d43 };
const NOMBRES = {
  0x0c0d0f: "Negro", 0x2b2f36: "Gris oscuro", 0x6b7176: "Gris", 0xb4babd: "Plata", 0xe9ebec: "Blanco", 0xe8dcc0: "Crema", 0xb3272d: "Rojo", 0x6d1f2b: "Bordó", 0x1f3a63: "Azul", 0x2f6f9f: "Azul claro", 0x2d5b3f: "Verde",
  0xffae06: "Amarillo", 0xd4562b: "Naranja", 0xffc21a: "Amarillo", 0xa8b531: "Lima", 0x5fb0d6: "Celeste", 0x7b3f8c: "Violeta", 0xb9bdc1: "Aluminio", 0x33363a: "Grafito", 0x0f1012: "Negro", 0xf0f1f1: "Blanco", 0xb08a4a: "Dorado",
  0x8a5a33: "Bronce", 0x3d6b4c: "Verde", 0xb3141c: "Rojo", 0xf2b705: "Amarillo", 0x1d56a5: "Azul", 0x2f8f46: "Verde", 0xe2621b: "Naranja", 0x2f7bff: "Azul", 0x19d3ff: "Celeste", 0x27e07a: "Verde", 0xffffff: "Blanco", 0xffb02a: "Ámbar",
  0xff5a1f: "Naranja", 0xff2438: "Rojo", 0xb04bff: "Violeta", 0x3a3d43: "Gris oscuro", 0x17181a: "Negro", 0x6b675f: "Gris topo", 0xc9b68a: "Arena", 0x6d5236: "Tostado", 0x4a2f22: "Marrón", 0x8f1f24: "Rojo",
};
const css = (c) => "#" + c.toString(16).padStart(6, "0");

/** Escribir: el número o la patente. Se acepta al salir o con Enter; lo que no va, vuelve a lo que había. */
function texto({ label, nota, largo, ancho, ejemplo, valor, vale, cambia, mirar }) {
  const n = el("input"),
    fila = el("label", "fila", el("span", "fila-nombre", label, nota ? el("small", "", nota) : null), n);
  Object.assign(n, { type: "text", maxLength: largo, placeholder: ejemplo, autocomplete: "off", spellcheck: false });
  n.setAttribute("aria-label", label);
  Object.assign(n.style, { width: ancho, justifySelf: "center", textAlign: "center", textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: "var(--fuerte)", padding: "0.4em", background: "none", border: "0", borderBottom: "1px solid currentColor" });
  fila.pintar = () => document.activeElement !== n && (n.value = valor());
  n.onfocus = mirar;
  n.onchange = () => {
    const v = vale(n.value);
    if (v !== null && v !== valor()) cambia(v);
    n.value = v ?? valor();
  };
  // Las letras son letras: que no abran el mapa ni salteen nada.
  n.onkeydown = (e) => {
    if (e.key === "Enter") n.blur();
    if (!["Escape", "Tab", "Enter", "ArrowUp", "ArrowDown"].includes(e.key)) e.stopPropagation();
  };
  fila.pintar();
  return fila;
}

/** taller: { agregar(grupo, fila), pintar() } del menú; garage: el de garage.js. */
export function opcionesEsteticas(taller, garage) {
  const va = () => esteticaDe(OWN.model),
    cambiar = (c) => (garage.tunear(c), taller.pintar());
  let espera;
  const mirar = (k) => () => {
    clearTimeout(espera);
    espera = setTimeout(() => garage.mirar(k), 160);
  };
  // Los juegos armados, abajo de los de la puesta a punto. No tocan el color ni la patente.
  const juegos = el("div", "lista");
  for (const [n, j] of Object.entries(JUEGOS)) {
    const { color, patente: _, ...c } = j,
      b = el("button", "", n);
    b.type = "button";
    b.onclick = () => cambiar(c);
    b.onfocus = mirar("juego");
    b.juego = c;
    juegos.append(b);
  }
  juegos.pintar = () => {
    const e = va();
    for (const b of juegos.children) b.setAttribute("aria-pressed", Object.keys(b.juego).every((k) => b.juego[k] === e[k]));
  };
  taller.agregar("Estilo", juegos);
  const hace = (k) => {
    if (OPCIONES[k]) return selector({ label: OPCIONES[k].label, opciones: OPCIONES[k].levels.map((l, i) => [i, l]), valor: () => va()[k], cambia: (v) => cambiar({ [k]: +v }), mirar: mirar(k) });
    if (MEDIDAS[k]) {
      const { label, range, text } = MEDIDAS[k];
      return deslizador({ label, min: range[0], max: range[1], paso: range[2], valor: () => va()[k], cambia: (v) => cambiar({ [k]: v }), texto: text, mirar: mirar(k) });
    }
    if (COLORES[k]) {
      const m = muestras({ colores: MUESTRAS[k].map((c) => [c, css(c), NOMBRES[c] || css(c)]), valor: () => va()[k] ?? SOLO[k], cambia: (c) => cambiar({ [k]: c }), otro: (c) => cambiar({ [k]: c }) }),
        titulo = el("p", "", COLORES[k].label),
        fila = el("div", "", titulo, m);
      Object.assign(titulo.style, { margin: "0", padding: "var(--e3) var(--e4) 0", fontWeight: "var(--fuerte)" });
      fila.addEventListener("focusin", mirar(k));
      fila.pintar = m.pintar;
      return fila;
    }
    if (k === "numero") return texto({ label: "Número de carrera", largo: 3, ancho: "6rem", ejemplo: "Sin número", valor: () => va().numero, vale: numero, cambia: (v) => cambiar({ numero: v }), mirar: mirar(k) });
    return texto({ label: "Patente", nota: "AB 123 CD o ABC 123", largo: 9, ancho: "9rem", ejemplo: "La de siempre", valor: () => va().patente, vale: (t) => (t.trim() ? patente(t) || null : ""), cambia: (v) => cambiar({ patente: v }), mirar: mirar(k) });
  };
  for (const [grupo, claves] of GRUPOS)
    for (const k of claves) {
      const fila = hace(k),
        pinta = fila.pintar,
        // Lo que no corresponde ahora no se muestra: el rodado sin llantas nuevas, el color de lo que no está.
        solo = COLORES[k]?.solo || (["rodado", "colorLlanta"].includes(k) ? (e) => e.llanta > 0 : null);
      fila.dataset.estetica = k;
      fila.pintar = () => {
        if (solo) fila.style.display = solo(va()) ? "" : "none";
        pinta();
      };
      fila.pintar();
      taller.agregar(grupo, fila);
    }
  const nota = el("p", "", "Con X se saltea la animación.");
  Object.assign(nota.style, { margin: "0", padding: "var(--e3) var(--e4)", color: "var(--tenue)", fontSize: "var(--t-chico)" });
  taller.agregar("Estilo", nota);
}

