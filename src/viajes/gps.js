// El destino marcado en el mapa: el camino por las calles cargadas, cuánto falta y la próxima indicación.
// Si el destino está más lejos que lo cargado, lleva hasta la calle que más acerca. Sin nada del navegador (gps.test.js).
import { camino, maniobras, ubicar } from "../transito/camino.js";

const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

/**
 * Por dónde va (x, z) en la línea: { left: metros que faltan, at: punto que viene, turn: la próxima doblada por la forma de la
 * línea, off: a cuánto está de ella, largo(i): metros hasta el punto i }. desde: lo de antes ya se recorrió (un camino que pasa
 * dos veces por la misma cuadra no vuelve para atrás ni se saltea la vuelta).
 */
export function follow(path, x, z, desde = 1) {
  let best = Infinity,
    puntos = Infinity,
    at = 1,
    k = 0,
    lejos = 0;
  for (let i = Math.max(1, desde); i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      t = L ? Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L / L)) : 1,
      d = Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - z),
      s = d + (lejos + L * t) * 0.03;
    if (s < puntos) [puntos, best, at, k] = [s, d, i, t];
    lejos += L;
  }
  const tramo = (i) => Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]),
    suma = [];
  let left = tramo(at) * (1 - k),
    turn = null;
  suma[at] = left;
  for (let i = at; i < path.length - 1; i++) {
    const h0 = Math.atan2(path[i][0] - path[i - 1][0], -(path[i][1] - path[i - 1][1])),
      h1 = Math.atan2(path[i + 1][0] - path[i][0], -(path[i + 1][1] - path[i][1])),
      bend = wrap(h1 - h0);
    if (!turn && Math.abs(bend) > 0.7) turn = { d: left, side: Math.abs(bend) > 2.6 ? "vuelta" : bend > 0 ? "derecha" : "izquierda", name: "" };
    left += tramo(i + 1);
    suma[i + 1] = left;
  }
  return { left, turn, off: best, at, largo: (i) => suma[i] ?? 0 };
}

export class Gps {
  clear() {
    this.goal = this.path = this.info = null;
    this.at = -1;
    this.soltar(null);
    this.fuera = 0;
  }
  constructor() {
    this.clear();
  }
  set(lat, lon, name) {
    this.clear();
    this.goal = { lat, lon, name };
  }
  /** Pone un camino nuevo (o ninguno). */
  soltar(c) {
    this.path = c?.puntos || null;
    this.tramos = c?.tramos || null;
    this.nudos = c?.nudos || [];
    this.dichos = c ? maniobras(c.tramos) : [];
    this.whole = !!c?.llega;
    this.next = 1; // lo de antes ya se recorrió: no se dibuja
  }
  /**
   * x, z: el auto y h su rumbo; gx, gz: el destino en metros del mundo. Devuelve "llegaste" una vez. Deja en `info`:
   *   left (m que faltan), straight (true: el destino está fuera de lo cargado y left es en línea recta), segundos (estimado);
   *   turn: lo próximo que hay que hacer o null = { d (m), tipo, side, angulo (grados de la flecha), name, texto, salida, carril:
   *   { total, usar, texto } | null } (camino.js `maniobras`); luego: lo que viene pegado después (a menos de 120 m) o null;
   *   calle: por dónde va; contramano.
   */
  tick(now, graph, x, z, gx, gz, h) {
    if (!this.goal) return null;
    const straight = Math.hypot(gx - x, gz - z);
    this.goal.x = gx;
    this.goal.z = gz;
    if (straight < 28) {
      this.clear();
      return "llegaste";
    }
    let f = this.path?.length > 1 ? follow(this.path, x, z, this.next) : null;
    if (now > this.at) {
      this.at = now + 700;
      const aca = ubicar(graph, x, z, h);
      this.aca = aca;
      if (this.rehacer(now, graph, aca, f)) {
        this.fuera = 0;
        this.rev = revision(graph);
        this.soltar(camino(graph, x, z, h, gx, gz, { desde: aca }));
        // Un viaje (viajes.js) sabe por dónde sigue aunque al grafo le falte un pedazo: un túnel, una rotonda recortada.
        if (!this.whole && this.goal.linea) {
          const l = this.goal.linea();
          if (l?.length > 1) [this.path, this.tramos, this.nudos, this.dichos, this.whole, this.prestado] = [l, null, [], [], true, now];
        }
        f = this.path?.length > 1 ? follow(this.path, x, z) : null;
      }
    }
    if (f) this.next = f.at;
    let turn = null,
      luego = null;
    if (f) {
      const k = this.dichos.findIndex((m) => this.nudos[m.i] >= f.at);
      if (k >= 0) {
        const dar = (m) => ({ d: f.largo(this.nudos[m.i]), tipo: m.tipo, side: m.side, angulo: m.angulo, name: m.name, texto: m.texto, salida: m.salida || 0, carril: m.carril });
        turn = dar(this.dichos[k]);
        const q = this.dichos[k + 1];
        if (q && f.largo(this.nudos[q.i]) - turn.d < 120) luego = dar(q);
      }
    }
    // El camino arranca para el otro lado: es lo primero que hay que decir.
    const t0 = this.tramos?.[0];
    if (f && this.aca && t0 && t0.e === this.aca.e && t0.dir !== this.aca.dir && f.at <= (this.nudos[0] ?? 1)) {
      luego = turn;
      turn = { d: 0, tipo: "vuelta", side: "vuelta", angulo: 180, name: "", texto: "Pegá la vuelta", salida: 0, carril: null };
    }
    let segundos = 0;
    if (f && this.whole && this.tramos) for (let i = this.tramos.length - 1; i >= 0 && (this.nudos[i] ?? Infinity) >= f.at; i--) segundos += this.tramos[i].e.len / this.tramos[i].e.speed;
    this.info = {
      left: this.whole && f ? f.left : straight,
      straight: !this.whole,
      turn,
      luego,
      segundos,
      calle: this.aca?.e.seg?.name || "",
      contramano: !!this.aca?.contramano,
    };
    return null;
  }
  /** ¿Hay que buscar el camino de nuevo? Lo que queda de un buen camino sigue siendo bueno: yendo por él no se rehace. */
  rehacer(now, graph, aca, f) {
    if (!f) return true;
    if (!this.tramos) return f.off > 40 || now - this.prestado > 5000;
    if (this.tramos.some((t) => t.e.dead)) return true;
    const va = aca && this.tramos.some((t) => t.e === aca.e && t.dir === aca.dir);
    if (!va) {
      // En la esquina el auto pisa la transversal: recién a la segunda vez seguida, o ya lejos, se salió.
      return f.off > 25 || ++this.fuera > 1;
    }
    this.fuera = 0;
    // Cambiaron las calles cargadas o llegaron los giros prohibidos: se rehace, pero no encima de una esquina.
    if (this.rev === revision(graph)) return false;
    const m = this.dichos.find((m) => this.nudos[m.i] >= f.at);
    return !m || f.largo(this.nudos[m.i]) > 60;
  }
}
const revision = (g) => g.edges.size + "," + (g.giroRev || 0);
