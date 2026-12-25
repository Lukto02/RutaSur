// La escena del taller: la línea de tiempo de la entrada y la salida, los planos y los gestos de cada mejora. Sin three.js (pruebas
// en node); lo que toca la pantalla, en garage.js.
//
// Todo va en los ejes del lote (taller-lote.js): u a lo ancho, v hacia la calle, y desde el piso. Un rumbo h de 0 mira al fondo del
// galpón y uno de PI a la calle: adelante es (sin h, -cos h), igual que en el mundo.
import { resorte } from "../interfaz/persecucion.js";

export const LUGAR = { u: -3.75, v: -4.4 }, // donde queda el auto (el medio)
  BOCA = 0.4, // el frente del galpón
  FRENTE = { u: -3.75, v: 5.4, h: Math.PI }; // afuera y mirando a la calle: siempre libre
const ABRE = 0.85, // segundos que tarda la persiana en la escena
  BAJA = 1.05;
// Los planos cortos: a ras del piso mientras el auto entra, y desde el fondo mientras sube la persiana para salir.
const RAS = 0.95,
  FONDO = 1.05;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const suave = (t) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
export const vuelta = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** La persiana: arranca y frena de a poco al subir; al bajar cae con su peso y rebota apenas en el piso. k: 0 a 1 del recorrido. */
export const subir = (k) => ((k = clamp(k, 0, 1)), k - (0.6 * Math.sin(2 * Math.PI * k)) / (2 * Math.PI));
export const bajar = (k) => ((k = clamp(k, 0, 1)), k < 0.86 ? 1 - (k / 0.86) ** 1.25 : k === 1 ? 0 : 0.03 * Math.sin((Math.PI * (k - 0.86)) / 0.14));
const mezcla = (a, b, k) => a + (b - a) * k,
  mezcla3 = (a, b, k) => a.map((x, i) => mezcla(x, b[i], k));

// ---------- Recorridos ----------
/** Curva de Hermite de un lugar con rumbo a otro, en puntos cada ~0,25 m. */
export function curva(a, b, k = 1) {
  const L = Math.hypot(b.u - a.u, b.v - a.v) * k,
    n = Math.max(2, Math.ceil(L / 0.25)),
    d = (h) => [Math.sin(h) * L, -Math.cos(h) * L],
    [au, av] = d(a.h),
    [bu, bv] = d(b.h),
    out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      t2 = t * t,
      t3 = t2 * t,
      h00 = 2 * t3 - 3 * t2 + 1,
      h10 = t3 - 2 * t2 + t,
      h01 = 3 * t2 - 2 * t3,
      h11 = t3 - t2;
    out.push([h00 * a.u + h10 * au + h01 * b.u + h11 * bu, h00 * a.v + h10 * av + h01 * b.v + h11 * bv]);
  }
  return out;
}
/** Un recorrido por puntos [u, v], medido por el largo andado. */
export class Camino {
  constructor(puntos) {
    this.q = [];
    this.s = [];
    let L = 0;
    for (const p of puntos) {
      const o = this.q.at(-1),
        d = o ? Math.hypot(p[0] - o[0], p[1] - o[1]) : 0;
      if (o && d < 1e-4) continue;
      this.q.push(p);
      this.s.push((L += d));
    }
    this.L = L;
  }
  en(s) {
    const { q, s: S } = this;
    // Pasando las puntas sigue derecho: el rumbo del final es el de la curva y no el de la cuerda.
    if (s < 0 || s > this.L) {
      const [a, b] = s < 0 ? [q[0], q[1]] : [q.at(-1), q.at(-2)],
        d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
        k = (s < 0 ? -s : s - this.L) / d;
      return [a[0] + (a[0] - b[0]) * k, a[1] + (a[1] - b[1]) * k];
    }
    let a = 0,
      b = S.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (S[m] <= s) a = m;
      else b = m;
    }
    const k = (s - S[a]) / (S[b] - S[a] || 1);
    return [mezcla(q[a][0], q[b][0], k), mezcla(q[a][1], q[b][1], k)];
  }
  /** Lugar y rumbo: el rumbo sale de los ejes (±1,2 m), así dobla parejo como un auto y no como un punto. */
  pose(s) {
    s = clamp(s, 0, this.L);
    const [u, v] = this.en(s),
      e = 1.2,
      [a, b] = [this.en(s - e), this.en(s + e)],
      h = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
    return { u, v, h };
  }
}
/** Lo andado en t segundos: sale a v0, llega a v1 en T segundos habiendo hecho L metros. Devuelve [s, velocidad, aceleración]. */
export function andar(t, L, v0, v1, T) {
  const a = 0.36 * T,
    b = (v1 > 0.5 ? 0.24 : 0.42) * T,
    vm = Math.max(0.4, (L - (v0 * a) / 2 - (v1 * b) / 2) / (T - a / 2 - b / 2));
  t = clamp(t, 0, T);
  let s, v, w;
  if (t < a) (w = (vm - v0) / a), (v = v0 + w * t), (s = (v0 + v) * 0.5 * t);
  else if (t < T - b) (w = 0), (v = vm), (s = (v0 + vm) * 0.5 * a + vm * (t - a));
  else {
    const r = T - t;
    w = (v1 - vm) / b;
    v = v1 - w * r;
    s = L - (v1 + v) * 0.5 * r;
  }
  return [clamp(s, 0, L), t >= T ? v1 : v, t >= T ? 0 : w];
}

/**
 * Cómo entra el auto que está en { u, v, h } (ejes del lote) a `vel` m/s. libre(u, v, h): si el auto entero cabe ahí. Si está de
 * frente y hay lugar, va solo hasta la boca; de costado, al revés o ya adentro, se corta a un auto que ya viene derecho.
 */
export function planEntrada(auto, libre = () => true) {
  const { len = 4.4, puerta = 0 } = auto,
    fin = { ...LUGAR, h: 0 },
    boca = { u: LUGAR.u, v: 1.4 + len / 2, h: 0 };
  let camino = null,
    vel = clamp(auto.vel || 0, 0, 7);
  if (Math.abs(vuelta(auto.h)) < 1 && auto.v > boca.v + 1.2 + 1.3 * Math.abs(auto.u - LUGAR.u)) {
    const c = new Camino([...curva({ ...auto, h: vuelta(auto.h) }, boca), [fin.u, fin.v]]);
    let bien = true;
    for (let s = 0; bien && s <= c.L; s += 0.4) {
      const q = c.pose(s);
      bien = libre(q.u, q.v, q.h);
    }
    if (bien) camino = c;
  }
  const corte = !camino;
  if (corte) {
    camino = new Camino([[LUGAR.u, Math.max(5.2, boca.v + 1.2)], [fin.u, fin.v]]);
    vel = 2.6;
  }
  const T = clamp(1.3 + camino.L * 0.165, 2.4, 3.3);
  // La trompa no llega a la boca antes que la persiana.
  let llega = T,
    metido = T;
  for (let t = 0; t <= T; t += 0.02) {
    const q = camino.pose(andar(t, camino.L, vel, 0, T)[0]);
    if (q.v - len / 2 < BOCA + 0.4) llega = Math.min(llega, t);
    if (q.v + len / 2 < BOCA - 0.7) metido = Math.min(metido, t);
  }
  const espera = Math.max(0, ABRE * (0.9 - puerta) - llega);
  if (espera > 0) vel = Math.min(vel, 0.6);
  const baja = espera + metido + 0.05;
  return { modo: corte ? "corte" : "sigue", camino, vel, T, len, espera, puerta, adentro: espera + llega + 0.12, baja, fin: Math.max(espera + T + 0.25, baja + BAJA - 0.2) };
}

/**
 * Cómo sale. calle(u, v): la más cercana a ese punto, en ejes del lote: { a: [u, v], b: [u, v], w, mano (0 doble, 1 de a hacia b,
 * -1 al revés), nivel (a la altura del piso) } o null. libre(u, v, h): si entra el auto; transito(u, v, h, t): si nadie llega a ese
 * lugar para el segundo t. Termina andando en su mano; sin lugar o con tránsito encima, en la entrada del lote mirando a la calle.
 */
export function planSalida({ len = 4.4, calle = () => null, libre = () => true, transito = () => true }) {
  const desde = { u: LUGAR.u, v: LUGAR.v + 0.6, h: Math.PI };
  let porque = "sin calle al frente";
  const armar = (camino, v1, donde, espera = 0.5) => {
    const T = clamp(1.35 + camino.L * 0.145, 2.2, 5);
    return { donde, porque, camino, v1, T, len, espera, fin: espera + T };
  };
  const c = calle(LUGAR.u, 13);
  if (c?.nivel) {
    const carril = (q, fu, fv) => {
      // Corrimiento a la derecha del eje, como al aparecer (settle en main.js).
      const w = q.w,
        lw = q.mano ? Math.min(3.6, w) : w >= 13 ? w / 4 : w / 2,
        c0 = q.mano ? Math.max(0, w / 2 - lw / 2) : w / 2 - lw / 2;
      return { ru: -fv, rv: fu, corr: [c0, Math.max(0.9, c0 - 0.6), Math.max(0.7, c0 - 1.1)] };
    };
    const rumbo = (q, fu0) => {
      const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) || 1;
      let fu = (q.b[0] - q.a[0]) / L,
        fv = (q.b[1] - q.a[1]) / L;
      // Mano única: la suya. Doble: la de este lado, que es doblar a la derecha (hacia -u).
      if (q.mano ? q.mano < 0 : fu * fu0 < 0) (fu = -fu), (fv = -fv);
      return [fu, fv];
    };
    const pie = (q, u, v, fu, fv, r, ru, rv) => {
      const t = (u - q.a[0]) * fu + (v - q.a[1]) * fv;
      return [q.a[0] + fu * t + ru * r, q.a[1] + fv * t + rv * r];
    };
    const [fu, fv] = rumbo(c, -1),
      { ru, rv, corr } = carril(c, fu, fv);
    // Sólo si la calle pasa por el frente, más o menos a lo ancho del lote.
    if (Math.abs(fu) > 0.7)
      for (const D of [11, 13.5, 9, 16])
        for (const r of corr) {
          let [u, v] = pie(c, LUGAR.u, 13, fu, fv, r, ru, rv);
          (u += fu * D), (v += fv * D);
          // La calle puede seguir en otro tramo, con otro rumbo.
          const q = calle(u, v);
          if (!q?.nivel) continue;
          const [gu, gv] = rumbo(q, fu);
          if (gu * fu + gv * fv < 0.94) continue;
          const k = carril(q, gu, gv);
          [u, v] = pie(q, u, v, gu, gv, Math.min(r, k.corr[0]), k.ru, k.rv);
          if (v < 9.5 + 1.1 || v > 30) continue;
          const fin = { u, v, h: Math.atan2(gu, -gv) },
            recta = { u: LUGAR.u, v: BOCA + len * 0.62, h: Math.PI },
            camino = new Camino([[desde.u, desde.v], ...curva(recta, fin, 1.12)]);
          let bien = true;
          for (let s = 0; bien && s <= camino.L; s += 0.4) {
            const p = camino.pose(s);
            bien = libre(p.u, p.v, p.h);
          }
          // Y con lugar para arrancar.
          for (const a of [2, 4, 6]) bien = bien && libre(u + gu * a, v + gv * a, fin.h);
          if (!bien) {
            porque = "algo en el camino";
            continue;
          }
          porque = "";
          // Si viene alguien, con el portón ya abierto lo deja pasar un rato; si es una fila, se queda en la puerta.
          for (const espera of [0.5, 1.3, 2.1]) {
            const plan = armar(camino, 4.2, "calle", espera);
            if (!transito(u, v, fin.h, plan.fin)) continue;
            plan.lado = Math.sign(gu);
            return plan;
          }
          porque = "tránsito";
          return armar(new Camino([[desde.u, desde.v], [FRENTE.u, FRENTE.v]]), 0, "frente");
        }
  }
  return armar(new Camino([[desde.u, desde.v], [FRENTE.u, FRENTE.v]]), 0, "frente");
}

// ---------- Planos ----------
/**
 * De qué se ocupa cada ajuste. giro: dónde se para la cámara (0 adelante del auto, + hacia el medio del galpón), r y alto en metros,
 * largo: adónde mira a lo largo (en mitades del auto, + la trompa), y: a qué alto.
 */
export const SECTORES = {
  general: { giro: 0.95, r: 5.5, alto: 1.55, largo: 0, y: 0.62, fov: 50, va: 0.62, cada: 34 },
  motor: { giro: 0.5, r: 4.1, alto: 1.75, largo: 0.62, y: 0.72, fov: 44, va: 0.12, cada: 15 },
  ruedas: { giro: 1.2, r: 4, alto: 0.8, largo: 0.4, y: 0.62, fov: 44, va: 0.14, cada: 16 },
  frenos: { giro: 1.02, r: 3, alto: 0.72, largo: 0.62, y: 0.68, fov: 40, va: 0.12, cada: 13 },
  suspension: { giro: 1.5, r: 5.2, alto: 0.62, largo: 0, y: 0.5, fov: 44, va: 0.16, cada: 20 },
  direccion: { giro: 0.36, r: 4.1, alto: 0.72, largo: 0.6, y: 0.5, fov: 44, va: 0.14, cada: 15 },
  cola: { giro: 2.35, r: 4.3, alto: 1.05, largo: -0.7, y: 0.55, fov: 46, va: 0.14, cada: 15 },
  interior: { giro: 1.35, r: 3.9, alto: 1.6, largo: 0.05, y: 0.95, fov: 42, va: 0.14, cada: 16 },
  trompa: { giro: 0.45, r: 4, alto: 0.82, largo: 0.75, y: 0.45, fov: 42, va: 0.14, cada: 15 },
  capo: { giro: 0.45, r: 4, alto: 2, largo: 0.5, y: 0.8, fov: 42, va: 0.14, cada: 15 },
  costado: { giro: 1.25, r: 4.6, alto: 0.72, largo: 0, y: 0.42, fov: 48, va: 0.2, cada: 18 },
  techo: { giro: 2.15, r: 4.8, alto: 1.95, largo: -0.4, y: 1, fov: 48, va: 0.16, cada: 16 },
  vidrios: { giro: 1.1, r: 4.3, alto: 1.35, largo: 0.05, y: 0.95, fov: 44, va: 0.22, cada: 18 },
  patente: { giro: 2.72, r: 4.2, alto: 0.95, largo: -1, y: 0.62, fov: 34, va: 0.1, cada: 14 },
  abajo: { giro: 1.05, r: 5.6, alto: 0.72, largo: 0, y: 0.4, fov: 50, va: 0.4, cada: 24 },
  pintura: { giro: 1.25, r: 5.6, alto: 1.35, largo: 0, y: 0.6, fov: 48, va: 0.5, cada: 22 },
};
export const SECTOR = {
  motor: "motor", escape: "cola", peso: "interior", frenos: "frenos", gomas: "ruedas", traccion: "ruedas", aleron: "cola", tc: "interior",
  altura: "suspension", dureza: "suspension", caja: "motor", direccion: "direccion", balance: "suspension", pintura: "pintura", armado: "general",
  // Lo estético (estetica.js).
  color: "pintura", acabado: "pintura", tonos: "pintura", color2: "pintura", vinilo: "pintura", colorVinilo: "pintura", numero: "costado", patente: "patente",
  llanta: "ruedas", rodado: "ruedas", colorLlanta: "ruedas", colorFreno: "frenos", caida: "direccion", trocha: "direccion",
  labio: "trompa", opticas: "trompa", toma: "capo", faldon: "costado", polarizado: "vidrios", difusor: "cola", cano: "cola", ala: "techo", neon: "abajo", colorNeon: "abajo", juego: "general",
  auxiliares: "trompa", barrero: "costado", portaequipaje: "techo", enganche: "patente", butaca: "interior", volante: "interior", colgante: "interior", tapizado: "interior",
};
// Hasta dónde puede ir la cámara adentro del galpón (paredes, banco de trabajo del fondo y persiana).
const SALA = { u0: -6.55, u1: 6.9, v0: -8.2, v1: -0.15 };

/** La cámara de adentro: va de un sector a otro con resortes y en cada uno se hamaca despacio. */
export class Orbita {
  constructor() {
    this.k = {};
    this.poner("general");
  }
  poner(sector, desde = null) {
    const s = { ...SECTORES[sector], ...desde };
    this.sector = sector;
    this.t = 0;
    this.quieto = 0;
    for (const c of ["giro", "r", "alto", "largo", "y", "fov"]) this.k[c] = { x: s[c], v: 0 };
  }
  ir(sector) {
    if (!SECTORES[sector]) return;
    if (sector !== this.sector) this.t = 0;
    this.sector = sector;
    this.quieto = 0;
  }
  step(dt, { len = 4.4, sube = 0 } = {}) {
    // Un rato sin tocar nada: vuelve a mostrar el auto entero.
    if (this.sector !== "general" && (this.quieto += dt) > 9) this.ir("general");
    this.t += dt;
    const s = SECTORES[this.sector],
      w = 2.7;
    for (const c in this.k) {
      let meta = s[c];
      if (c === "giro") meta += s.va * Math.sin((this.t * 2 * Math.PI) / s.cada);
      if (c === "r") meta += (len - 4.4) * 0.55;
      if (c === "y" || c === "alto") meta += sube * (c === "y" ? 0.9 : 0.55);
      resorte(this.k[c], meta, w, dt);
    }
  }
  /** auto: dónde está (o por dónde viene). gira: lo que la corrió el que arrastra. */
  plano(auto = LUGAR, { len = 4.4, gira = 0 } = {}) {
    const { giro, r, alto, largo, y, fov } = this.k,
      a = giro.x + gira,
      du = Math.sin(a),
      dv = -Math.cos(a);
    // Hasta la pared más cercana en esa dirección.
    let R = r.x;
    if (du > 1e-4) R = Math.min(R, (SALA.u1 - LUGAR.u) / du);
    if (du < -1e-4) R = Math.min(R, (SALA.u0 - LUGAR.u) / du);
    if (dv > 1e-4) R = Math.min(R, (SALA.v1 - LUGAR.v) / dv);
    if (dv < -1e-4) R = Math.min(R, (SALA.v0 - LUGAR.v) / dv);
    // Lo que se perdió de distancia se gana abriendo el campo.
    const abre = clamp(r.x / R, 1, 1.7);
    return {
      pos: [LUGAR.u + du * R, alto.x, LUGAR.v + dv * R],
      mira: [auto.u, y.x, auto.v - largo.x * (len / 2)],
      fov: (2 * 180 * Math.atan(Math.tan((fov.x * Math.PI) / 360) * (1 + (abre - 1) * 0.6))) / Math.PI,
    };
  }
}

// ---------- Gestos ----------
// Lo que hace el auto con cada mejora, en segundos. Los sonidos y las chispas salen como eventos una sola vez.
const pulso = (t, a, b, c, d) => suave((t - a) / (b - a)) * (1 - suave((t - c) / (d - c)));
const GESTOS = {
  gomas: { T: 2.5, sube: [0, 0.45, 2, 2.5], fx: [[0, "gato"], [0.5, "llave"], [1.55, "llave"], [2.35, "apoya"]] },
  traccion: { T: 2.3, sube: [0, 0.4, 1.8, 2.3], fx: [[0, "gato"], [0.35, "llave"], [2.15, "apoya"]] },
  frenos: { T: 2.4, sube: [0, 0.4, 1.9, 2.4], fx: [[0, "gato"], [1.15, "freno"], [1.2, "chispasFreno"], [1.32, "chispasFreno"], [1.44, "chispasFreno"], [2.25, "apoya"]] },
  motor: { T: 3, capo: [0, 0.45, 2.45, 2.85], fx: [[0, "clac"], [0.35, "llave"], [0.5, "chispasMotor"], [0.64, "chispasMotor"], [0.95, "acelera"], [1.15, "vapor"], [1.35, "vapor"], [2.82, "cierra"]] },
  caja: { T: 1.9, capo: [0, 0.4, 1.4, 1.75], fx: [[0, "clac"], [0.4, "llave"], [0.8, "clac"], [1.73, "cierra"]] },
  escape: { T: 1.9, fx: [[0, "llave"], [0.55, "acelera"], [0.95, "llama"], [1.2, "llama"], [1.38, "llama"]] },
  aleron: { T: 0.9, fx: [[0, "llave"], [0.35, "clac"]] },
  peso: { T: 2, puerta: [0, 0.5, 1.4, 1.85], fx: [[0, "clac"], [0.7, "clac"], [1.1, "clac"], [1.83, "cierra"]] },
  // Con las puertas abiertas se ve entrar lo nuevo.
  interior: { T: 2.5, puerta: [0, 0.55, 1.85, 2.35], fx: [[0, "clac"], [0.95, "cambia"], [0.95, "encaja"], [1.1, "llave"], [2.32, "cierra"]] },
  tc: { T: 0.6, fx: [[0, "bip"]] },
  altura: { T: 0.6, fx: [[0, "gato"]] },
  dureza: { T: 1.2, fx: [[0, "clac"], [0.15, "apoya"]] },
  direccion: { T: 1.7, fx: [[0, "clac"]] },
  balance: { T: 1.3, fx: [[0, "clac"]] },
  pintura: { T: 1.3, fx: [[0, "pintura"]] },
  // Lo estético. "cambia": el momento en que garage.js pone lo nuevo.
  llanta: { T: 3, sube: [0, 0.45, 2.45, 3], fx: [[0, "gato"], [0.42, "llave"], [0.86, "rueda"], [1.4, "cambia"], [1.84, "rueda"], [2.08, "llave"], [2.85, "apoya"]] },
  disco: { T: 0.9, fx: [[0, "clac"], [0.05, "pintura"], [0.3, "cambia"]] },
  apoyo: { T: 0.7, fx: [[0, "llave"], [0, "cambia"]] },
  pieza: { T: 1.25, fx: [[0, "clac"], [0.6, "cambia"], [0.6, "encaja"], [0.7, "llave"]] },
  saca: { T: 0.6, fx: [[0, "llave"], [0, "cambia"], [0.3, "clac"]] },
  vinilo: { T: 1.2, fx: [[0, "vinilo"]] },
  film: { T: 0.8, fx: [[0, "vinilo"]] },
  neon: { T: 1, fx: [[0, "neon"]] },
  juego: { T: 3, sube: [0, 0.45, 2.45, 3], fx: [[0, "gato"], [0.42, "llave"], [0.86, "rueda"], [1.4, "cambia"], [1.42, "pintura"], [1.84, "rueda"], [2.08, "llave"], [2.85, "apoya"]] },
  armado: { T: 2.7, sube: [0, 0.45, 2.1, 2.7], fx: [[0, "gato"], [0.45, "llave"], [0.55, "chispasMotor"], [0.9, "chispasMotor"], [1.5, "llave"], [2.5, "apoya"]] },
};
/** Qué gesto hace cada opción de estetica.js. */
export const GESTO_DE = {
  color: "pintura", acabado: "pintura", tonos: "pintura", color2: "pintura", vinilo: "vinilo", colorVinilo: "vinilo", numero: "vinilo", patente: "pieza",
  llanta: "llanta", rodado: "llanta", colorLlanta: "disco", colorFreno: "disco", caida: "apoyo", trocha: "apoyo",
  labio: "pieza", toma: "pieza", faldon: "pieza", difusor: "pieza", cano: "pieza", ala: "pieza", polarizado: "film", opticas: "film", neon: "neon", colorNeon: "neon", juego: "juego",
  auxiliares: "pieza", barrero: "pieza", portaequipaje: "pieza", enganche: "pieza", butaca: "interior", volante: "interior", colgante: "interior", tapizado: "interior",
};
export const SUBE = 0.46; // metros del elevador

/** Los gestos en marcha y la carrocería sobre sus resortes. */
export class Taller {
  constructor() {
    this.limpiar(0);
  }
  limpiar(alto = 0) {
    this.gesto = null;
    this.alto = { x: alto, v: 0 }; // lo que subió o bajó la carrocería (tune.js ride)
    this.elev = { x: 0, v: 0 };
    this.cab = { x: 0, v: 0 };
    this.rol = { x: 0, v: 0 };
    this.giros = [0, 0, 0, 0];
  }
  hacer(nombre) {
    const G = GESTOS[nombre];
    if (!G) return;
    // Arrastrando un deslizador llega el mismo gesto muchas veces por segundo: sigue el que está.
    if (this.gesto?.nombre === nombre && this.gesto.t < G.T * 0.8) return;
    this.gesto = { nombre, G, t: 0, fx: 0 };
    if (nombre === "disco" || nombre === "apoyo") this.alto.v -= 0.12;
    if (nombre === "dureza") this.alto.v -= 0.75;
    if (nombre === "balance") this.rol.v += 0.75;
    if (nombre === "peso") this.alto.v += 0.4;
    if (nombre === "aleron") this.cab.v += 0.22;
  }
  /** Lo que estaba haciendo, ya hecho: el auto abajo y en su altura. */
  terminar(ride = 0) {
    if (!this.gesto) return false;
    this.limpiar(ride);
    return true;
  }
  /** ride: el alto de la ficha; hz y damp: cómo se mueve sobre los resortes (rigid.js). Devuelve la pose y los eventos. */
  step(dt, { ride = 0, hz = 1.5, damp = 0.4 } = {}) {
    const g = this.gesto,
      n = g?.nombre,
      eventos = [];
    if (g) {
      g.t += dt;
      while (g.fx < g.G.fx.length && g.G.fx[g.fx][0] <= g.t) {
        const e = g.G.fx[g.fx++][1];
        eventos.push(e);
        if (e === "apoya") this.alto.v -= 0.42;
        if (e === "encaja") (this.alto.v -= 0.16), (this.cab.v += 0.07);
      }
    }
    const t = g?.t ?? 9,
      sube = g?.G.sube ? pulso(t, ...g.G.sube) * SUBE : 0;
    // Un resorte de verdad: rebota según la ficha. A pasos chicos, para que dé lo mismo a 30 cuadros.
    const w = 2 * Math.PI * hz * 1.15,
      z = clamp(damp * 0.8, 0.2, 0.7);
    for (let q = dt; q > 1e-6; q -= 1 / 120) {
      const h = Math.min(q, 1 / 120);
      for (const [s, meta] of [[this.alto, ride], [this.cab, 0], [this.rol, 0]]) {
        s.v += (-(s.x - meta) * w * w - 2 * z * w * s.v) * h;
        s.x += s.v * h;
      }
    }
    if (dt > 0) resorte(this.elev, sube, 14, dt);
    const colgado = suave(this.elev.x / 0.12),
      sale = (a) => pulso(t, a, a + 0.32, a + 0.62, a + 0.95);
    // Ruedas en el orden de siempre: delantera izq., der., trasera izq., der.
    const afuera = n === "gomas" || n === "armado" ? [sale(0.62), sale(0.5), sale(0.86), sale(0.74)].map((x) => x * 0.42) : [0, 0, 0, 0];
    const giro = [0, 0, 0, 0],
      baja = [0, 0, 0, 0],
      rueda = [0, 0, 0, 0];
    // Cambio de llantas: la rueda sale de la maza, baja al piso, se va rodando para la cola y vuelve la nueva por el mismo camino.
    if (n === "llanta" || n === "juego")
      for (let i = 0; i < 4; i++) {
        const q = t - [0.07, 0, 0.13, 0.05][i];
        afuera[i] = 0.42 * pulso(q, 0.55, 0.78, 2.04, 2.26);
        baja[i] = -this.elev.x * pulso(q, 0.74, 0.88, 1.9, 2.06);
        rueda[i] = 2.6 * (q < 1.36 ? clamp((q - 0.84) / 0.44, 0, 1) ** 1.6 : clamp((1.9 - q) / 0.46, 0, 1) ** 1.6);
      }
    if (n === "gomas" || n === "armado") for (let i = 0; i < 4; i++) giro[i] = 16 * pulso(t, 0.45, 0.6, 1.7, 1.95);
    if (n === "traccion") giro.fill(22 * pulso(t, 0.4, 0.9, 1.3, 1.8));
    if (n === "frenos") giro.fill(30 * suave((t - 0.3) / 0.6) * (1 - suave((t - 1.1) / 0.45)));
    const tiembla = n === "motor" ? pulso(t, 0.95, 1.15, 1.7, 2.3) : n === "escape" ? pulso(t, 0.55, 0.75, 1.3, 1.9) : n === "caja" || n === "aleron" ? 0.4 * pulso(t, 0, 0.05, 0.3, 0.4) : 0;
    if (g && g.t >= g.G.T) this.gesto = null;
    return {
      elev: this.elev.x,
      cuelga: colgado,
      alto: this.alto.x + tiembla * 0.0035 * Math.sin(t * 95),
      cab: this.cab.x,
      rol: this.rol.x + tiembla * 0.006 * Math.sin(t * 71),
      afuera,
      baja,
      rueda,
      // Una pieza que llega: 1 lejos, 0 en su lugar. film y neon: por dónde va el cambio.
      vuela: n === "pieza" ? (1 - clamp(t / 0.6, 0, 1)) ** 2 : 0,
      va: g ? clamp(t / g.G.T, 0, 1) : 1,
      giro,
      dobla: n === "direccion" ? 0.5 * Math.sin(clamp(t / 1.7, 0, 1) * 2 * Math.PI) : 0,
      motor: n === "motor" ? pulso(t, 0.9, 1.12, 1.3, 1.9) : n === "escape" ? pulso(t, 0.5, 0.72, 0.9, 1.5) : 0,
      // El capó y las puertas, de 0 (cerrado) a 1.
      capo: g?.G.capo ? pulso(t, ...g.G.capo) : 0,
      puerta: g?.G.puerta ? pulso(t, ...g.G.puerta) : 0,
      eventos,
    };
  }
}

// ---------- La escena ----------
/**
 * Fases: nada → entrando → adentro → saliendo → nada. `step` devuelve lo que pasó en el cuadro ("luces", "abre", "baja", "cerro",
 * "adentro", "panel", "listo"). Se saltee cuando se saltee, termina igual que si se hubiera visto entera.
 */
export class Escena {
  constructor() {
    this.fase = "nada";
    this.plan = null;
    this.corre = 0; // lo que se corre a lo ancho la cámara de afuera para no tener un poste adelante
    this.t = 0;
    this.puerta = 0;
    this.auto = null;
    this.orbita = new Orbita();
    this.dicho = new Set();
    this.corta = false; // la cámara del juego es la del capó: se pasa con un corte, no volando a través del auto
  }
  get andando() {
    return this.fase === "entrando" || this.fase === "saliendo";
  }
  entrar(auto, libre) {
    if (this.fase !== "nada") return null;
    this.plan = planEntrada(auto, libre);
    this.fase = "entrando";
    this.t = 0;
    this.puerta = auto.puerta || 0;
    this.dicho.clear();
    this.orbita.poner("general", { giro: 0.62, r: 5.1, alto: 1.02, y: 0.7, fov: 46 });
    this.mover();
    return this.plan;
  }
  salir(plan) {
    if (this.fase !== "adentro") return null;
    this.plan = plan;
    this.fase = "saliendo";
    this.t = 0;
    this.puerta = 0;
    this.dicho.clear();
    this.mover();
    return plan;
  }
  /** Al final de lo que se esté viendo. Los eventos salen en el próximo step. */
  saltear() {
    if (this.andando) this.t = this.plan.fin;
  }
  cancelar() {
    this.fase = "nada";
    this.plan = this.auto = null;
  }
  mover() {
    const { plan, t } = this,
      ida = this.fase === "entrando",
      [s, vel, acel] = andar(t - plan.espera, plan.camino.L, ida ? plan.vel : 0, ida ? 0 : plan.v1, plan.T),
      q = plan.camino.pose(s),
      a = plan.camino.pose(s - 0.5),
      b = plan.camino.pose(s + 0.5),
      quieto = t < plan.espera || t >= plan.espera + plan.T;
    this.auto = { ...q, vel: quieto && !(plan.v1 && t >= plan.fin) ? 0 : vel, acel: quieto ? 0 : acel, dobla: clamp(vuelta(b.h - a.h) * 2.6, -0.55, 0.55) };
    this.puerta = ida
      ? t < plan.baja
        ? Math.max(plan.puerta, subir(t / ABRE))
        : bajar((t - plan.baja) / BAJA)
      : subir(t / ABRE);
  }
  step(dt, datos) {
    const eventos = [];
    if (this.andando) {
      this.t = Math.min(this.plan.fin, this.t + dt);
      const { plan, t } = this,
        ida = this.fase === "entrando",
        una = (nombre, en) => t >= en && !this.dicho.has(nombre) && (this.dicho.add(nombre), eventos.push(nombre));
      if (ida) {
        if (plan.puerta < 0.95) una("abre", 0);
        una("luces", Math.max(0, plan.adentro - 0.35));
        una("adentro", plan.adentro);
        una("baja", plan.baja);
      } else una("abre", 0);
      if (t >= plan.fin) {
        this.fase = ida ? "adentro" : "nada";
        this.t = plan.fin;
        this.mover0(ida);
        if (ida && !this.dicho.has("cerro")) eventos.push("cerro");
        eventos.push(ida ? "panel" : "listo");
      } else {
        this.mover();
        if (ida) una("cerro", plan.baja + BAJA * 0.86);
      }
    }
    // Adentro la cámara ya está andando mientras el auto llega: el plano del portón sigue de largo a la órbita.
    if (this.fase === "adentro" || (this.fase === "entrando" && this.t > this.plan.espera + this.plan.T * 0.8)) this.orbita.step(dt, datos);
    return eventos;
  }
  mover0(ida) {
    // El último cuadro exacto, venga de donde venga.
    const { plan } = this;
    if (ida) (this.auto = { ...LUGAR, h: 0, vel: 0, acel: 0, dobla: 0 }), (this.puerta = 0);
    else (this.auto = { ...plan.camino.pose(plan.camino.L), vel: plan.v1, acel: 0, dobla: 0 }), (this.puerta = 1);
  }
  /**
   * El plano del cuadro: { pos, mira, fov, peso }, en ejes del lote; peso: cuánto manda sobre la cámara del juego (0 a 1).
   * null si no hay escena.
   */
  plano({ len = 4.4, gira = 0 } = {}) {
    if (this.fase === "nada") return null;
    if (this.fase === "adentro") return { ...this.orbita.plano(LUGAR, { len, gira }), peso: 1, corte: "adentro" };
    const { plan, t, auto } = this;
    if (this.fase === "entrando") {
      if (t >= plan.adentro) {
        // A ras del piso, adelante y al costado: el auto se viene encima, con la calle atrás. Después, corte al plano que gira.
        const c = (t - plan.adentro) / RAS;
        if (c < 1 && plan.fin - plan.adentro > RAS + 0.7)
          return { pos: [LUGAR.u + mezcla(1.75, 1.95, c), mezcla(0.36, 0.5, c), mezcla(-6.5, -6.75, c)], mira: [mezcla(LUGAR.u, auto.u, 0.5) + 0.1, 0.72, auto.v - len * 0.32], fov: 50, peso: 1, corte: "ras" };
        const q = this.orbita.plano(auto, { len });
        // Mira por donde viene el auto; la altura de la mirada, la de la trompa.
        return { ...q, peso: 1, corte: "adentro" };
      }
      // Afuera: baja al ras del piso, atrás y a la derecha, con el portón de fondo.
      const k = suave(t / Math.max(0.6, plan.adentro)),
        pos = mezcla3([0.4 + this.corre, 1.3, 11.4], [-0.2 + this.corre, 0.9, 9.6], k);
      return { pos, mira: [mezcla(auto.u, LUGAR.u, 0.35) + 0.7, 1.15, auto.v - 1.2], fov: 50, peso: plan.modo === "corte" || this.corta ? 1 : suave(t / Math.min(1.1, plan.adentro)), corte: "afuera" };
    }
    // Salida: primero de adentro, por encima del techo, con la persiana que sube y la calle atrás.
    if (t < FONDO) {
      const c = t / FONDO;
      return { pos: [LUGAR.u + mezcla(1.9, 1.7, c), mezcla(1.75, 1.6, c), -7.7], mira: [LUGAR.u + 0.25, mezcla(1.05, 0.95, c), 1], fov: 54, peso: 1, corte: "fondo" };
    }
    // Y después desde la vereda, del lado contrario al que dobla. El auto pasa y la cámara del juego lo toma de atrás.
    const lado = plan.lado > 0 ? -1 : 1,
      k = suave(t / plan.fin);
    return {
      pos: [LUGAR.u + this.corre + lado * mezcla(4.1, 4.5, k), mezcla(0.75, 1.15, k), mezcla(8.6, 7.9, k)],
      mira: [auto.u, 0.75, auto.v],
      fov: 48,
      peso: this.corta ? 1 : 1 - suave((t - (plan.fin - 1.5)) / 1.45),
      corte: "salida",
    };
  }
}

/**
 * De un plano a la cámara del juego girando alrededor del auto y no en línea recta: por el medio pasaba por adentro del auto.
 * Todo en metros del mundo: auto [x, y, z]; A y B: { pos, mira, fov }; k: 0 es A y 1 es B.
 */
export function pasar(auto, A, B, k) {
  const cil = (p) => [Math.atan2(p[0] - auto[0], p[2] - auto[2]), Math.hypot(p[0] - auto[0], p[2] - auto[2]), p[1]],
    [a0, r0, y0] = cil(A.pos),
    [a1, r1, y1] = cil(B.pos),
    a = a0 + vuelta(a1 - a0) * k,
    r = Math.max(mezcla(r0, r1, k), 2.6 * Math.min(1, Math.min(r0, r1) / 2.6));
  return { pos: [auto[0] + Math.sin(a) * r, mezcla(y0, y1, k), auto[2] + Math.cos(a) * r], mira: mezcla3(A.mira, B.mira, k), fov: mezcla(A.fov, B.fov, k) };
}
