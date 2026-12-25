// La pantalla Picadas del menú: el respeto que juntaste, los rivales (con quién te falta correr y cómo corre cada uno), el historial y las marcas de cada auto.
// Los datos son de ambiente.js y picadas.js; los componentes, de ui.js.
import { el, ficha, grupos } from "../interfaz/ui.js";
import { RANGOS, RIVALES, rivalDe } from "./ambiente.js";

const coma = (x, d = 2) => x.toFixed(d).replace(".", ","),
  mayus = (s) => s[0].toUpperCase() + s.slice(1),
  veces = (n, uno, varios) => n + " " + (n === 1 ? uno : varios),
  cuando = (t) => {
    const dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
    return dias <= 0 ? "Hoy" : dias === 1 ? "Ayer" : new Date(t).toLocaleDateString("es-AR", { day: "numeric", month: "short" });
  };
const RES = { gano: "Ganada", perdio: "Perdida", falsa: "Largada en falso", nula: "Suspendida" };

/** picadas: el juego (Picadas); autos: [[modelo, nombre]]; nombre(modelo). Devuelve { pintar(), resumen }. */
export function panelPicadas({ picadas, autos, nombre }) {
  const caja = document.querySelector('[data-pane="picadas"]'),
    A = picadas.ambiente,
    parte = (id) => caja.querySelector("#" + id);
  let ver = null;
  function mirar(id) {
    const r = rivalDe(id),
      q = A.cuenta(id),
      abierto = A.abierto(r),
      debe = A.debe(id);
    ver = id;
    for (const b of parte("picRivales").children) b.setAttribute("aria-pressed", b.dataset.id === id);
    parte("picQuien").textContent = abierto ? mayus(r.nombre) : "Todavía no te busca";
    parte("picComo").textContent = abierto ? r.como : `Aparece cuando seas «${RANGOS[r.desde][1]}»: ${RANGOS[r.desde][0]} de respeto`;
    ficha(
      parte("picFicha"),
      abierto
        ? [
            { nombre: "Auto", valor: 0, texto: () => nombre(r.auto) + " preparado" },
            { nombre: "Le ganaste", valor: q.g, texto: (n) => veces(n, "vez", "veces") },
            { nombre: "Te ganó", valor: q.p, texto: (n) => veces(n, "vez", "veces") },
            q.mejor !== null && { nombre: "Tu mayor diferencia", valor: q.mejor, texto: (x) => coma(x) + " s" },
            { nombre: "Se juegan", valor: A.enJuego(id), texto: (n) => n + " de respeto" },
          ].filter(Boolean)
        : [],
    );
    parte("picNota").textContent = !abierto ? "" : q.racha >= 3 ? `Van ${q.racha} seguidas: cada vez suma menos` : debe === "el" ? "Quiere revancha: vale una vez y media" : debe === "yo" ? "Le debés una: vale una vez y media" : "Todavía no corriste contra " + (r.nombre.startsWith("el ") ? "él" : "ese auto");
  }
  function pintar() {
    const R = A.rango(),
      T = A.total;
    parte("picRango").textContent = R.nombre;
    parte("picRespeto").textContent = R.sigue ? `${A.respeto} de respeto · faltan ${R.falta} para «${R.sigue}»` : `${A.respeto} de respeto`;
    parte("picBarra").style.transform = `scaleX(${R.sigue ? (A.respeto - R.desde) / (R.hasta - R.desde) : 1})`;
    parte("picTotal").textContent = T.g + T.p ? `${veces(T.g, "ganada", "ganadas")}, ${veces(T.p, "perdida", "perdidas")} · les ganaste a ${T.a} de ${T.de}` : "Parate al lado de otro en un semáforo, de noche, y esperá";
    parte("picRivales").replaceChildren(
      ...RIVALES.map((r) => {
        const q = A.cuenta(r.id),
          abierto = A.abierto(r),
          b = el("button", "", el("span", "", abierto ? mayus(r.nombre) : "Sin conocer", el("small", "", abierto ? nombre(r.auto) : `Aparece con ${RANGOS[r.desde][0]} de respeto`)), el("small", "", !abierto ? "" : q.g + q.p ? `${q.g} a ${q.p}` : "Sin correr"));
        b.type = "button";
        b.dataset.id = r.id;
        b.onclick = b.onfocus = () => ver !== r.id && mirar(r.id);
        return b;
      }),
    );
    const l = A.historial.slice().reverse();
    parte("picHistorial").replaceChildren(
      ...(l.length
        ? l.map((h) => {
            const dif = h.yo !== null && h.el !== null ? " por " + coma(Math.abs(h.yo - h.el)) + " s" : "",
              b = el("button", "", el("span", "", `${RES[h.res] || "Suspendida"}${dif} contra ${rivalDe(h.r).nombre}`, el("small", "", [cuando(h.t), h.donde, h.auto && nombre(h.auto)].filter(Boolean).join(" · "))), el("small", "", (h.pts > 0 ? "+" : h.pts < 0 ? "−" : "") + Math.abs(h.pts)));
            b.type = "button";
            b.onclick = b.onfocus = () => ver !== h.r && mirar(h.r);
            return b;
          })
        : [el("p", "nota", "Acá quedan las últimas cuarenta, con quién y dónde")]),
    );
    parte("picMarcas").replaceChildren(
      ...autos.map(([m, n]) => {
        const k = picadas.marcas(m);
        return el("div", "ficha-fila", el("span", "", n), el("b", "", k.m400 || k.c100 ? [k.m400 && `400 m en ${coma(k.m400)} s`, k.c100 && `0-100 en ${coma(k.c100)} s`].filter(Boolean).join(" · ") : "Sin marca"));
      }),
    );
    mirar(ver || A.historial.at(-1)?.r || RIVALES[0].id);
  }
  grupos(caja);
  return { pintar, get resumen() { return A.respeto || A.historial.length ? A.rango().nombre : ""; } };
}
