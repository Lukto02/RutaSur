// Le pone al auto propio lo que se eligió en el taller (estetica.js): la pintura y los vinilos (pintura.js), las piezas (piezas.js), las llantas y los
// frenos (llantas.js), la caída y la trocha (ruedas.js) y la luz de abajo. Rehace sólo lo que cambió. car.js lo arma y lo llama.
import * as T from "three";
import { Molde } from "./molde.js";
import { arma } from "./piezas.js";
import { llanta, freno, parte, PLATA } from "./llantas.js";
import { chapaPropia, dibujaPatente, guardaPintura, ponCalcos, ponPintura, reposo, U } from "./pintura.js";
import { alaDe, FABRICA } from "./estetica.js";
import { wheelMaterial } from "../vehiculos/models.js";
import { Holgura } from "../fisica/ruedas.js";

const BULONES = { hilux: 6, corolla: 5, furgon: 5 };
/** De la goma para adentro: qué parte del radio es llanta en la rueda del modelo, y el ancho de la cubierta. */
function deFabrica(w) {
  if (w.llanta) return w.llanta;
  const { position: p, rm } = w.geometry.attributes;
  let rim = 0, r = 0, h = 0;
  for (let i = 0; i < p.count; i++) {
    const q = Math.hypot(p.getY(i), p.getZ(i));
    r = Math.max(r, q);
    h = Math.max(h, Math.abs(p.getX(i)));
    if (rm.getX(i) < 0.8) rim = Math.max(rim, q);
  }
  return (w.llanta = { r, rim: Math.min(0.74, Math.max(0.58, rim / r)), ancho: Math.min(0.26, Math.max(0.15, 2 * h)) });
}
/** La mancha de luz en el piso: fuerte debajo del borde del auto, y se va perdiendo hacia afuera. En metros alrededor de un auto de W × L. */
function mancha(W, L) {
  const M = 0.75, w = W + 2 * M, l = L + 2 * M, N = 48, H = 96, px = new Uint8Array(4 * N * H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < N; i++) {
      const x = Math.abs((i + 0.5) / N - 0.5) * w - (W / 2 - 0.3), z = Math.abs((j + 0.5) / H - 0.5) * l - (L / 2 - 0.45),
        d = Math.hypot(Math.max(0, x), Math.max(0, z)) + Math.min(0, Math.max(x, z)),
        borde = Math.min(1, 6 * Math.min((i + 0.5) / N, 1 - (i + 0.5) / N), 9 * Math.min((j + 0.5) / H, 1 - (j + 0.5) / H)),
        v = (d > 0 ? Math.exp(-4.2 * d) : Math.exp(2.2 * d)) * borde * borde;
      px.set([255 * v, 255 * v, 255 * v, 255], 4 * (j * N + i));
    }
  const t = new T.DataTexture(px, N, H);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return { t, w, l };
}

export class Vestidor {
  constructor(car, wheels) {
    Object.assign(this, { car, wheels, e: FABRICA, color: 0xffffff, model: null });
    this.brillo = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    this.brillo.visible = false;
    this.brillo.renderOrder = 2;
    car.add(this.brillo);
  }
  /** Mide de a poco lo que después usan los vinilos y las piezas, para que el primer cambio no lo pague todo junto. */
  *mide() {
    const m = this.molde;
    yield;
    m.bordes();
    yield;
    this.abajo();
  }
  /** El alto del zócalo y hasta dónde llega el techo: sólo les hacen falta a los vinilos. */
  abajo() {
    const M = this.medidas;
    if (M.zocalo !== null) return;
    const Z = this.molde.zocalo();
    M.zocalo = Z[Z.length >> 1].y;
    M.techo1 = this.molde.bordes().techo.z - 0.05;
  }
  get molde() {
    // De la chapa sana del modelo: la del auto puede estar abollada o partida (choques.js).
    return (this.model.molde ||= new Molde(this.model.body.clone().rotateY(Math.PI), this.model.wheels.map((w) => ({ x: -w.x, y: w.y, z: -w.z, r: w.r }))));
  }
  /** Las medidas que no salen de la chapa: baratas, se usan siempre. */
  get medidas() {
    const m = this.model;
    if (m.medidas) return m.medidas;
    const c = m.cabina || { cintura: 0.95, techo: 1.35, zf: 1 },
      z = (delante) => -(m.wheels.find((w) => w.z > 0 === delante)?.z ?? (delante ? 1.25 : -1.25)),
      r = m.wheels[0]?.r ?? 0.3,
      L = m.L / 2,
      cuello = -c.zf;
    return (m.medidas = { nombre: m.name, z0: -L, z1: L, rueda0: z(true), rueda1: z(false), r: r + 0.05, cintura: c.cintura, cuello, puerta: Math.max(cuello + 0.66, z(true) + r + 0.42), techo0: cuello + 0.8, techo1: -c.zr - 0.35, alto: c.techo, zocalo: null });
  }
  /** El auto recién puesto: `real`, la malla de la chapa (car.js). */
  auto(model, real) {
    Object.assign(this, { model, real });
    this.hecho = {};
    this.piezas = null;
    this.car.userData.piezas = null;
    this.car.userData.bocas = null;
  }
  /** e: lo elegido; aleron: el de la puesta a punto. barre: la pintura nueva se ve entrar de la trompa a la cola (`pinta`). vuela: la pieza que todavía viene en el
   * aire (`trae`); sinRuedas: las llantas cambian después. */
  viste(e, color, aleron = 0, { barre = false, vuela = null, sinRuedas = false } = {}) {
    const { model } = this, H = this.hecho, M = this.medidas,
      cambia = (k, v) => (v = JSON.stringify(v)) !== H[k] && ((H[k] = v), true),
      nuevos = [];
    this.e = e;
    this.color = color;
    if (e.vinilo || e.numero || e.tonos === 2) this.abajo();
    // El corte del techo, por encima del baúl: en los sedanes la tapa sube más que la línea de las ventanillas.
    if (e.tonos === 1 && !M.techoY) {
      const b = this.molde.bordes().baul;
      M.techoY = Math.max(M.cintura + 0.015, b && !b.caja ? this.molde.arriba(0, b.desde + 0.04) + 0.02 : 0);
    }
    const corte = { techo: M.techoY || M.cintura + 0.015, abajo: (M.zocalo ?? 0.25) + 0.44 * (M.cintura - (M.zocalo ?? 0.25)), capo: M.cuello, parabrisas: M.cuello + 0.95 },
      pintura = cambia("pintura", [color, e.color2, e.acabado, e.tonos]),
      vinilo = cambia("vinilo", [e.vinilo, e.colorVinilo, e.numero]);
    if (pintura || vinilo) nuevos.push(pintura ? "pintura" : "vinilo");
    if (barre && (pintura || vinilo)) {
      guardaPintura();
      U.barre.value.set(-9, 0.4, 1, vinilo ? 1 : 0);
    } else if (pintura || vinilo) U.barre.value.z = 0;
    if (cambia("vidrios", [e.polarizado, e.opticas])) nuevos.push("vidrios");
    ponPintura(e, color, corte);
    ponCalcos(e, color, M);
    // Piezas.
    const cual = vuela === "ala" ? 0 : alaDe(e, aleron), E = vuela && vuela !== "ala" ? { ...e, [vuela]: FABRICA[vuela] } : e;
    this.suelta();
    if (cambia("piezas", [E.labio, E.faldon, E.difusor, cual, E.toma, E.cano, E.patente.length])) this.arma(E, cual), nuevos.push("piezas");
    if (vuela) this.trae(vuela, aleron);
    const p = E.patente || vuela === "patente" ? this.molde.patentes : [],
      d = p.find((q) => q.s < 0), t = p.find((q) => q.s > 0);
    U.placa.value.set(p.length ? (e.patente.length === 9 ? 0.4 : 0.294) : 0, 0.13, d?.y ?? 0, t?.y ?? 0);
    // Ruedas.
    if (!sinRuedas && cambia("llantas", [e.llanta, e.llanta ? e.rodado : 0, e.llanta ? e.colorLlanta : 0, e.colorFreno])) this.calza(), nuevos.push("llantas");
    if (cambia("holgura", [e.caida, e.trocha])) this.holgura = null, nuevos.push("ruedas");
    // La luz.
    if (e.neon) {
      if (!model.mancha) model.mancha = mancha(model.W, model.L);
      this.brillo.material.map = model.mancha.t;
      this.brillo.material.color.set(e.colorNeon ?? 0x2f7bff);
      this.brillo.scale.set(model.mancha.w, 1, model.mancha.l);
      this.luz = this.brillo.material.color.clone();
    }
    this.brillo.visible = !!e.neon;
    if (!e.neon) U.neonK.value.setScalar(0);
    return nuevos;
  }
  /** La pieza que llega: sola, para moverla (`acerca`) hasta que `viste` la ponga con las demás. */
  trae(k, aleron) {
    const { malla } = arma(this.molde, { ...FABRICA, [k]: k === "ala" ? 0 : this.e[k], faldon: k === "faldon" || k === "cano" ? this.e.faldon : 0 }, { uv: this.model.whiteUV, cuello: this.medidas.cuello, cual: k === "ala" ? alaDe(this.e, aleron) : 0 });
    if (malla.vacia) return;
    this.vuelo = new T.Mesh(reposo(malla.geometria()), chapaPropia(this.model));
    this.vuelo.userData.k = k;
    this.real.add(this.vuelo);
    this.acerca(1);
  }
  suelta() {
    if (!this.vuelo) return;
    this.real.remove(this.vuelo);
    this.vuelo.geometry.dispose();
    this.vuelo = null;
  }
  /** x: 1 lejos, 0 en su lugar. Cada una viene de donde se la pone. */
  acerca(x) {
    const v = this.vuelo;
    if (!v) return;
    const { k } = v.userData, lateral = k === "cano" && this.e.cano === 3;
    v.position.set(lateral ? 0.6 * x : 0, { ala: 0.55, toma: 0.5 }[k] * x || 0, k === "labio" ? -0.7 * x : k === "difusor" || (k === "cano" && !lateral) || k === "ala" ? 0.6 * x : 0);
    v.scale.set(k === "faldon" ? 1 + 0.55 * x : 1, 1, k === "patente" ? 1 + 0.16 * x : 1);
  }
  arma(e, cual) {
    const { real, model, car } = this;
    if (this.piezas) {
      real.remove(this.piezas);
      this.piezas.geometry.dispose();
      this.piezas = null;
    }
    car.userData.bocas = null;
    if (e.labio || e.faldon || e.difusor || cual || e.toma || e.cano || e.patente) {
      const { malla, bocas, de } = arma(this.molde, e, { uv: model.whiteUV, cuello: this.medidas.cuello, cual }),
        m = (this.piezas = new T.Mesh(reposo(malla.geometria()), chapaPropia(model))),
        w = m.geometry.attributes.reposo.array;
      // La toma sigue el vinilo del capó también en los costados.
      for (const [a, b] of de.capo || []) for (let v = a; v < b; v++) w[4 * v + 3] = 0;
      m.castShadow = m.receiveShadow = true;
      m.userData.de = de; // con qué pieza de la chapa se van al soltarse (chapa.js)
      real.add(m);
      car.userData.bocas = bocas;
    }
    car.userData.piezas = this.piezas;
  }
  /** Discos y calipers a la vista antes de sacar las ruedas: con la llanta de fábrica no se dibujan. */
  maza() {
    if (this.e.llanta || !this.model) return;
    // La próxima vez que se vista, se rehacen.
    this.calza(true);
    delete this.hecho.llantas;
  }
  calza(todas = false) {
    const { model, e } = this, hechas = new Map(),
      una = (k, f) => (hechas.has(k) || hechas.set(k, f()), hechas.get(k));
    this.wheels.forEach((q, i) => {
      const w = model.wheels[i];
      if (!q.apoyo || !w) return;
      const mesh = q.wheel.children[0], { r, rim, ancho } = deFabrica(w), izq = -w.x < 0, delante = w.z > 0,
        gira = (g) => (izq ? g.rotateY(Math.PI) : g);
      mesh.userData.fabrica ??= mesh.geometry;
      if (mesh.geometry !== mesh.userData.fabrica) mesh.geometry.dispose();
      const R = e.llanta ? parte(r, rim, e.rodado) : rim;
      mesh.geometry = e.llanta
        ? gira(una("llanta", () => llanta({ r, rim: R, ancho, estilo: e.llanta, color: e.colorLlanta ?? PLATA, bulones: BULONES[model.name] || 4, uv: model.whiteUV }).geometria()).clone())
        : mesh.userData.fabrica;
      if (q.freno) q.apoyo.remove(q.freno), q.freno.geometry.dispose(), (q.freno = null);
      if (!todas && !e.llanta && e.colorFreno === null) return;
      // El caliper, detrás del eje adelante y delante del eje atrás. Del lado izquierdo la malla va girada: se arma al revés.
      const g = freno({ r, rim: R, ancho, color: e.colorFreno, delante: delante !== izq, chico: !delante, abierta: todas || e.llanta > 0, uv: model.whiteUV }).geometria();
      q.freno = new T.Mesh(gira(g), wheelMaterial(model, w.r));
      q.freno.castShadow = false;
      q.apoyo.add(q.freno);
    });
    for (const g of hechas.values()) g.dispose();
  }
  /** Cuánto hay que meter cada rueda para que no salga de la chapa, con la caída y la trocha elegidas. */
  get calce() {
    if (this.holgura) return this.holgura;
    const { model, e } = this;
    if (!model?.wheels.length) return null;
    const k = e.caida + "/" + e.trocha, H = (model.holguras ||= new Map());
    if (!H.has(k)) {
      if (H.size > 6) H.delete([...H.keys()].find((q) => q !== "0/0"));
      H.set(k, new Holgura(model, { caida: (e.caida * Math.PI) / 180, trocha: e.trocha / 1000, dePasos: this.previa?.model === model }));
    }
    const h = H.get(k);
    // Cambiada con el auto a la vista: mientras se mide, la de antes.
    if (!h.adelanta(5)) return this.previa.h;
    this.previa = { model, h };
    return (this.holgura = h);
  }
  /** Una vez por cuadro. */
  anda(noche, sombra) {
    if (!this.brillo.visible) return;
    const k = 0.2 + 0.5 * noche, p = this.pulso ?? 1;
    this.brillo.position.y = sombra.position.y + 0.004;
    this.brillo.material.color.copy(this.luz).multiplyScalar(1.5 * k * p);
    U.neonK.value.set(this.luz.r, this.luz.g, this.luz.b).multiplyScalar(0.8 * k * p);
  }
  /** Por dónde va la pintada: 0 a 1; 1 la termina. */
  pinta(k) {
    const b = U.barre.value, L = this.model.L / 2 + 0.2;
    if (k >= 1) b.z = 0;
    else b.set(-L + (2 * L + b.y) * k, b.y, 1, b.w);
  }
}
export { dibujaPatente };
