/**
 * Las teclas y el joystick de la caja manual (caja.js tiene la mecánica), sus avisos y lo que muestra el tablero.
 * Teclado: I sube, K baja, J embrague, 1 a 6 la marcha derecho y 0 punto muerto. Joystick: RB sube, LB baja y el embrague es el
 * stick derecho para abajo, que es analógico: se suelta de a poco, como el pedal.
 */
import { manual, mover, poner } from "../fisica/caja.js";

export const CAJAS = [["automatica", "Automática"], ["secuencial", "Secuencial"], ["manual", "Con embrague"]];
const NOMBRE = (g) => (g < 0 ? "marcha atrás" : g ? g + "ª" : "punto muerto");

export class CajaMandos {
  // modo(): cuál está elegida; avisa(texto, ms, o): note de main.js; suena(evento): sound.evento; mando(): si se juega con joystick.
  constructor({ modo, avisa = () => {}, suena = () => {}, mando = () => false }) {
    Object.assign(this, { modo, avisa, suena, mando });
    this.contado = new Map();
    this.rasca = 0;
    this.vacio = 0; // s acelerando parado y en punto muerto
  }
  /** Una tecla recién apretada. true si era de la caja. */
  tecla(codigo, p) {
    if (!p || p.drift || this.modo() === "automatica") return false;
    if (codigo === "KeyJ") return (this.pisando = true);
    const n = /^(?:Digit|Numpad)([0-6])$/.exec(codigo)?.[1];
    if (codigo !== "KeyI" && codigo !== "KeyK" && n == null) return false;
    if (n != null && +n > (p.spec?.gears.length ?? 5)) return true;
    p.caja = this.modo();
    // La secuencial no tiene punto muerto.
    if (n === "0" && p.caja === "secuencial") return true;
    const quiso = n != null ? +n : p.gear + (codigo === "KeyI" ? 1 : -1),
      no = n != null ? poner(p, +n) : mover(p, codigo === "KeyI" ? 1 : -1);
    // El pie todavía va bajando: espera a que el embrague llegue abajo en vez de rascar.
    if (no === "rasca" && this.pisando) this.espera = { quiso, hasta: 0.3 };
    else this.dice(no, quiso);
    return true;
  }
  /** Los botones del joystick: s y antes son lo que devuelve readPad. */
  boton(s, antes, p) {
    if (s.sube && !antes.sube) this.tecla("KeyI", p);
    if (s.baja && !antes.baja) this.tecla("KeyK", p);
  }
  /** Las teclas que van a la física, con el embrague. */
  teclas(k, stick) {
    this.pisando = false;
    if (this.modo() !== "manual") return k;
    this.pisando = !!k.KeyJ || stick?.embrague > 0.6;
    return { ...k, embrague: k.KeyJ ? 1 : stick?.embrague || false };
  }
  /** Una vez por cuadro, antes de los pasos: la caja elegida y lo que haya que contar. seco: sin nafta; solo: el auto lo lleva otro (el taller). */
  cuadro(p, { dt = 0, seco = false, solo = false } = {}) {
    // Los dientes: un repiqueteo de un tercio de segundo.
    if (this.rasca > 0) {
      const antes = Math.ceil(this.rasca / 0.03);
      this.rasca -= dt;
      if (Math.ceil(this.rasca / 0.03) < antes) this.suena({ t: "golpe", tipo: "piedra", f: 1 });
    }
    p.caja = this.modo();
    if (this.espera) {
      const { quiso } = this.espera,
        no = p.caja === "manual" ? poner(p, quiso) : null;
      this.espera.hasta -= dt;
      if (no !== "rasca" || this.espera.hasta <= 0) (this.espera = null), this.dice(no, quiso);
    }
    if (p.caja !== "manual" || solo) p.motor = null;
    else if (seco && p.motor) Object.assign(p.motor, { calado: true, arranca: 0 });
    // Con la caja recién elegida el auto está en punto muerto: acelerar no lo movía y nada decía por qué. Dos veces en la partida; después se
    // sabe, y acelerar en vacío es también como se acepta una picada.
    this.vacio = p.caja === "manual" && !solo && !seco && !p.gear && p.throttle > 0.3 && !p.motor?.calado && Math.hypot(p.vx, p.vz) < 1 ? this.vacio + dt : 0;
    if (this.vacio > 1.6 && (this.contado.get("vacio") || 0) < 2) (this.vacio = -30), this.dice("vacio");
    for (const que of p.cajaDice?.splice(0) || []) if (!seco) this.dice(que);
  }
  dice(que, g) {
    if (!que) return;
    const pisa = this.mando() ? "stick derecho abajo" : "J";
    if (que === "rasca") this.rasca = 0.33;
    // Explicado las primeras veces; después alcanza con el nombre.
    const veces = (this.contado.get(que) || 0) + 1,
      largo = veces < 4;
    this.contado.set(que, veces);
    const texto = {
      calado: ["Se caló el motor", `Pisá el embrague (${pisa}) y acelerá`],
      vacio: ["En punto muerto", `Pisá el embrague (${pisa}) y poné primera (${this.mando() ? "RB" : "I"})`],
      rasca: ["Rascó la caja", `Pisá el embrague (${pisa}) para cambiar`],
      pasada: [`No entra la ${NOMBRE(g)}`, "Vas muy rápido"],
      andando: [`No entra ${g < 0 ? "la marcha atrás" : "la " + NOMBRE(g)}`, "Frená del todo"],
    }[que];
    this.avisa(largo ? texto.join(" · ") : texto[0], largo ? 2600 : 1300, { tipo: "auto", clave: "caja" });
  }
  /** Para el tablero: la letra de la marcha y si conviene subir o bajar. */
  tablero(p, v) {
    if (p.drift || !manual(p)) return { marcha: p.gear < 0 ? "R" : v < 0.2 && !p.throttle ? "N" : String(p.gear || "N"), pide: "" };
    const C = p.spec,
      calado = !!p.motor?.calado,
      pide = !C || calado || p.gear < 0 ? "" : !p.gear ? (p.throttle > 0.3 && v < 1 ? "sube" : "") : p.rpm > C.up * 0.97 && p.gear < C.gears.length ? "sube" : p.gear > 1 && p.rpm < C.idle * 1.45 && p.throttle > 0.3 ? "baja" : "";
    return { marcha: p.gear < 0 ? "R" : p.gear ? String(p.gear) : "N", pide, calado };
  }
}
