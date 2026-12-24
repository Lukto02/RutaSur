// La parte de gráficos de Ajustes: los perfiles, las opciones sueltas y lo que se aplica. Los datos y las reglas, en graficos.js.
import { LIMITES, NOMBRES, OPCIONES } from "../graficos/graficos.js";
import { selector } from "./ui.js";

const nodo = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
};
/**
 * box: dónde va. api: { graficos, cambia() aplica lo elegido, listo() → ¿ya se aplicó?, recargar() → ¿falta recargar?, recarga(), detalle() → texto de la automática }.
 * Devuelve la función que lo pone al día.
 */
export function panelGraficos(box, { graficos, cambia, listo, recargar, recarga, detalle }) {
  // Los botones de los perfiles quedan escondidos (los usan las pruebas): en pantalla es un selector, como lo demás.
  const chips = nodo("div", { className: "nativo", ariaHidden: "true" }),
    dice = nodo("p", { className: "nota" }),
    aviso = nodo("p", { className: "nota alerta", role: "status", hidden: true }),
    otra = nodo("button", { type: "button", className: "boton", textContent: "Recargar ahora", hidden: true }),
    sueltas = nodo("div"),
    limite = nodo("select"),
    fps = nodo("input", { type: "checkbox", id: "setFps" }),
    campos = {};
  otra.onclick = recarga;
  const pon = (f) => () => {
    f();
    cambia();
    muestra();
  };
  for (const [id, [nombre]] of Object.entries(NOMBRES)) {
    const b = nodo("button", { type: "button", textContent: nombre });
    b.dataset.perfil = id;
    b.tabIndex = -1;
    b.onclick = pon(() => graficos.perfil(id));
    chips.append(b);
  }
  for (const [k, { nombre, valores, pesa }] of Object.entries(OPCIONES)) {
    const s = nodo("select", { id: "g-" + k }, ...valores.map(([v, t]) => new Option(t, v))),
      nota = nodo("small", { id: "g-" + k + "-pesa", textContent: pesa });
    s.setAttribute("aria-describedby", nota.id);
    s.onchange = pon(() => graficos.opcion(k, +s.value));
    campos[k] = s;
    sueltas.append(nodo("div", { className: "opcion" }, nodo("label", { htmlFor: s.id }, nombre, s), nota));
  }
  limite.id = "g-limite";
  fps.id = "g-fps";
  for (const l of LIMITES) limite.append(new Option(l ? l + " por segundo" : "Sin límite", l));
  limite.onchange = pon(() => graficos.general("limite", +limite.value));
  fps.onchange = pon(() => graficos.general("fps", fps.checked));
  const calidad = selector({ label: "Calidad", opciones: Object.entries(NOMBRES).map(([id, [n]]) => [id, n]), valor: () => graficos.estado.perfil, cambia: (id) => pon(() => graficos.perfil(id))() }),
    mas = nodo("div", { id: "masGraficos" }, sueltas);
  // El desenfoque ya estaba en la página: main.js lo maneja, acá va con las demás.
  const blur = document.getElementById("setBlur")?.closest("label");
  if (blur) sueltas.append(nodo("div", { className: "opcion" }, blur, nodo("small", { textContent: "Al andar rápido." })));
  box.replaceChildren(
    chips,
    calidad,
    dice,
    aviso,
    otra,
    nodo("label", {}, "Límite de cuadros", limite),
    nodo("label", {}, "Mostrar cuadros por segundo", fps),
    mas,
  );
  function muestra() {
    const { perfil, limite: tope, fps: ver } = graficos.estado,
      op = graficos.opciones;
    calidad.pintar();
    dice.textContent = NOMBRES[perfil][1] + (perfil === "auto" ? " " + detalle() : "");
    for (const [k, s] of Object.entries(campos)) s.value = op[k];
    limite.value = tope;
    fps.checked = ver;
    const espera = !listo();
    aviso.hidden = !espera && !recargar();
    aviso.textContent = espera ? "Preparando el cambio. Podés seguir jugando." : "El suavizado de bordes cambia al recargar el juego.";
    otra.hidden = espera || !recargar();
  }
  muestra();
  return muestra;
}
