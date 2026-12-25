// Los ciclistas de ciclistas.js en pantalla: una sola malla por instancias con la bici y el que va arriba. Pedalea, dobla el manubrio, apoya el pie,
// gira la cabeza y levanta el brazo en el sombreador; acá sólo se mandan ocho números por ciclista.
// El que va arriba, de cerca, es una figura de gente-dibujo.js (la pose 14, en-bici.js): `gente` son los que hay que sumarle a su lista. El de esta malla
// queda para lejos y para cuando esas figuras no están.
import * as T from "three";
import { NIGHT } from "../vehiculos/models.js";
import { EN_BICI_GLSL, tobillo } from "./en-bici.js";
import { vestir } from "./ropa.js";

const { abs, sin, cos, hypot, sqrt, PI } = Math;
export const TOPE = 8;
const FIGURA = 76; // m: la figura se esfuma entre los 80 y los 90
// La bici, con la trompa a -z y el piso en y = 0 (m).
const R = 0.34,
  EJE = { del: [0, R, -0.56], tras: [0, R, 0.5] },
  CAJA = [0, 0.29, 0.09], // el eje de los pedales
  BIELA = 0.17,
  CADERA = [0.96, 0.27], // y, z: la del muñeco de lejos
  MUSLO = 0.43,
  PANTORRILLA = 0.43,
  DIRECCION = [0, 0.8, -0.4]; // por donde gira el manubrio
export { tobillo };
/** La rodilla, para adelante. [y, z] */
export function rodilla([y, z], [hy, hz] = CADERA) {
  const dy = y - hy,
    dz = z - hz,
    D = Math.min(hypot(dy, dz), (MUSLO + PANTORRILLA) * 0.998),
    L = hypot(dy, dz) || 1,
    k = (MUSLO * MUSLO - PANTORRILLA * PANTORRILLA + D * D) / (2 * D),
    h = sqrt(Math.max(0, MUSLO * MUSLO - k * k)),
    uy = dy / L,
    uz = dz / L;
  return [hy + uy * k - uz * h, hz + uz * k + uy * h];
}

// Piezas: qué parte se mueve con qué.
const P = { cuadro: 0, tras: 1, manubrio: 2, del: 3, biela: 4, musloI: 5, musloD: 6, piernaI: 7, piernaD: 8, cuerpo: 9, cabeza: 10, brazoI: 11, brazoD: 12, casco: 13, caja: 14, canasto: 15, luz: 16, pedalI: 17, pedalD: 18, faro: 19, cascoBici: 20 };
// Tintes: 0 el color del vértice, 1 la remera, 2 el cuadro, 3 el pantalón, 4 la piel.
class Armado {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.pie = [];
    this.c = new T.Color();
  }
  mas(g, parte, color = 0xffffff, tinte = 0) {
    const q = g.index ? g.toNonIndexed() : g,
      p = q.attributes.position,
      n = q.attributes.normal;
    this.c.set(color);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(this.c.r, this.c.g, this.c.b);
      this.pie.push(parte, tinte);
    }
    return this;
  }
  // Un caño de a a b (radios ra y rb).
  cano(a, b, ra, rb, parte, color, tinte, lados = 6, tapa = true) {
    const A = new T.Vector3(...a),
      d = new T.Vector3(...b).sub(A),
      g = new T.CylinderGeometry(rb, ra, d.length(), lados, 1, !tapa);
    g.applyMatrix4(new T.Matrix4().compose(A.addScaledVector(d, 0.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), new T.Vector3(1, 1, 1)));
    return this.mas(g, parte, color, tinte);
  }
  bola([x, y, z], [rx, ry, rz], parte, color, tinte, n = 8, m = 6, o = {}) {
    return this.mas(new T.SphereGeometry(1, n, m, 0, 2 * PI, 0, o.hasta ?? PI).scale(rx, ry, rz).rotateX(o.gira || 0).translate(x, y, z), parte, color, tinte);
  }
  caja([x, y, z], [w, h, d], parte, color, tinte, gira = 0) {
    return this.mas(new T.BoxGeometry(w, h, d).rotateX(gira).translate(x, y, z), parte, color, tinte);
  }
  get geometry() {
    const g = new T.BufferGeometry();
    for (const [k, a, n] of [["position", this.pos, 3], ["normal", this.nor, 3], ["color", this.col, 3], ["pieza", this.pie, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
    return g;
  }
}
/** La malla, en la pose de la biela a 0. */
export function geometria() {
  const b = new Armado(),
    GOMA = 0x17181a,
    METAL = 0xa9adb0,
    NEGRO = 0x1b1c1f;
  for (const [eje, parte] of [[EJE.tras, P.tras], [EJE.del, P.del]]) {
    b.mas(new T.TorusGeometry(R - 0.022, 0.022, 8, 32).rotateY(PI / 2).translate(...eje), parte, GOMA);
    b.mas(new T.TorusGeometry(R - 0.052, 0.011, 5, 32).rotateY(PI / 2).translate(...eje), parte, METAL);
    // Rayos: catorce tiras finas; de lejos hacen el brillo de la rueda girando.
    for (let k = 0; k < 14; k++) {
      const a = (k * PI) / 7 + 0.2;
      b.cano([0.012 * (k % 2 ? 1 : -1), eje[1], eje[2]], [0, eje[1] + (R - 0.05) * cos(a), eje[2] + (R - 0.05) * sin(a)], 0.0028, 0.0028, parte, 0xc7cacc, 0, 3, false);
    }
    b.cano([-0.045, eje[1], eje[2]], [0.045, eje[1], eje[2]], 0.02, 0.02, parte, METAL, 0, 6);
  }
  // Cuadro.
  const asiento = [0, 0.8, 0.27],
    frente = [0, 0.74, -0.37],
    pipa = [0, 0.86, -0.41];
  b.cano(CAJA, asiento, 0.018, 0.018, P.cuadro, 0xffffff, 2).cano(CAJA, frente, 0.022, 0.02, P.cuadro, 0xffffff, 2).cano([0, 0.78, 0.26], [0, 0.82, -0.4], 0.017, 0.018, P.cuadro, 0xffffff, 2);
  b.cano([0, 0.7, -0.355], pipa, 0.024, 0.024, P.cuadro, 0xffffff, 2);
  for (const s of [-1, 1]) b.cano([s * 0.02, CAJA[1], CAJA[2]], [s * 0.05, R, EJE.tras[2]], 0.011, 0.01, P.cuadro, 0xffffff, 2, 5).cano([s * 0.02, 0.76, 0.27], [s * 0.05, R, EJE.tras[2]], 0.01, 0.009, P.cuadro, 0xffffff, 2, 5);
  b.cano(asiento, [0, 0.9, 0.3], 0.014, 0.014, P.cuadro, METAL).bola([0, 0.915, 0.29], [0.085, 0.032, 0.13], P.cuadro, NEGRO, 0, 8, 5);
  b.bola([0, 0.79, 0.36], [0.025, 0.025, 0.015], P.luz, 0x9c1a16, 0, 6, 4);
  // Guardabarros de atrás y cadena.
  b.mas(new T.TorusGeometry(R + 0.03, 0.018, 3, 10, PI * 0.62).rotateY(PI / 2).rotateX(1).translate(...EJE.tras), P.cuadro, NEGRO).caja([0.05, 0.315, 0.3], [0.012, 0.05, 0.4], P.cuadro, NEGRO, 0, -0.11);
  // Portaequipaje, guardabarros de adelante, faro, frenos y el forro de los cables.
  b.caja([0, 0.735, 0.55], [0.11, 0.012, 0.3], P.cuadro, METAL);
  for (const s of [-1, 1]) b.cano([s * 0.05, 0.73, 0.66], [s * 0.05, R, EJE.tras[2]], 0.005, 0.005, P.cuadro, METAL, 0, 4);
  b.mas(new T.TorusGeometry(R + 0.03, 0.018, 3, 10, PI * 0.5).rotateY(PI / 2).rotateX(1.05).translate(...EJE.del), P.manubrio, NEGRO);
  b.mas(new T.CylinderGeometry(0.035, 0.022, 0.06, 10).rotateX(-PI / 2).translate(0, 0.9, -0.46), P.manubrio, NEGRO).mas(new T.CircleGeometry(0.032, 10).rotateY(PI).translate(0, 0.9, -0.4915), P.faro, 0xf4efdc);
  for (const s of [-1, 1]) b.cano([s * 0.19, 1.0, -0.45], [s * 0.25, 0.985, -0.35], 0.005, 0.005, P.manubrio, METAL, 0, 4).caja([s * 0.03, 0.7, -0.4], [0.012, 0.05, 0.03], P.manubrio, NEGRO);
  b.cano([0.17, 1.01, -0.45], [0.02, 0.88, -0.47], 0.004, 0.004, P.manubrio, NEGRO, 0, 3);
  // Los pedales: van con la biela pero quedan parejos.
  for (const s of [-1, 1]) b.caja([s * 0.125, CAJA[1] + (s < 0 ? BIELA : -BIELA), CAJA[2]], [0.085, 0.022, 0.09], s < 0 ? P.pedalI : P.pedalD, NEGRO);
  // Horquilla y manubrio (giran).
  for (const s of [-1, 1]) b.cano([s * 0.045, 0.69, -0.36], [s * 0.05, R, EJE.del[2]], 0.014, 0.011, P.manubrio, 0xffffff, 2, 5);
  b.cano([0, 0.84, -0.4], [0, 0.98, -0.45], 0.013, 0.013, P.manubrio, METAL);
  for (const s of [-1, 1]) b.cano([0, 0.98, -0.45], [s * 0.2, 1.02, -0.43], 0.012, 0.012, P.manubrio, METAL, 0, 5).cano([s * 0.2, 1.02, -0.43], [s * 0.29, 1.02, -0.26], 0.012, 0.017, P.manubrio, NEGRO, 0, 5);
  // Canasto de alambre, adelante.
  for (const [p, q] of [[[0, 0.86, -0.68], [0.34, 0.2, 0.012]], [[0, 0.86, -0.46], [0.34, 0.2, 0.012]], [[0.17, 0.86, -0.57], [0.012, 0.2, 0.22]], [[-0.17, 0.86, -0.57], [0.012, 0.2, 0.22]], [[0, 0.765, -0.57], [0.34, 0.012, 0.22]]]) b.caja(p, q, P.canasto, 0x55585c);
  // Plato y bielas: la izquierda arriba.
  b.mas(new T.CylinderGeometry(0.09, 0.09, 0.012, 12).rotateZ(PI / 2).translate(0.05, CAJA[1], CAJA[2]), P.biela, METAL);
  for (const s of [-1, 1]) {
    const y = CAJA[1] + (s < 0 ? BIELA : -BIELA);
    b.cano([s * 0.07, CAJA[1], CAJA[2]], [s * 0.085, y, CAJA[2]], 0.012, 0.01, P.biela, METAL, 0, 4);
  }
  // Las piernas, en la pose de reposo: la izquierda con la biela arriba.
  for (const s of [-1, 1]) {
    const t = tobillo(s < 0 ? 0 : PI),
      k = rodilla(t),
      x = s * 0.1;
    b.cano([s * 0.085, CADERA[0], CADERA[1]], [x, ...k], 0.085, 0.056, s < 0 ? P.musloI : P.musloD, 0xffffff, 3, 7);
    const canilla = s < 0 ? P.piernaI : P.piernaD;
    b.bola([x, ...k], [0.055, 0.057, 0.057], canilla, 0xffffff, 3, 7, 5).cano([x, ...k], [x, ...t], 0.052, 0.036, canilla, 0xffffff, 3, 6);
    // El pie queda parejo con el piso en el pedal; se mueve con el tobillo.
    b.caja([x, t[0] - 0.055, t[1] - 0.07], [0.085, 0.07, 0.25], canilla, 0x2a2523).caja([x, t[0] - 0.1, t[1] - 0.07], [0.09, 0.022, 0.26], canilla, 0xcfcac0);
  }
  // Cuerpo: cadera, tronco apenas echado para adelante, cuello.
  const hombros = [0, 1.42, 0.03];
  b.bola([0, 0.99, 0.27], [0.155, 0.11, 0.13], P.cuerpo, 0xffffff, 3, 9, 6);
  b.mas(new T.CylinderGeometry(0.175, 0.14, 0.44, 9, 2).scale(1, 1, 0.68).rotateX(-0.5).translate(0, 1.22, 0.15), P.cuerpo, 0xffffff, 1);
  b.bola(hombros, [0.2, 0.085, 0.115], P.cuerpo, 0xffffff, 1, 9, 6);
  b.cano([0, 1.45, 0.02], [0, 1.56, -0.02], 0.052, 0.05, P.cuerpo, 0xffffff, 4, 7);
  // Cabeza, pelo o casco.
  b.bola([0, 1.655, -0.035], [0.077, 0.108, 0.092], P.cabeza, 0xffffff, 4, 10, 8).caja([0, 1.64, -0.128], [0.022, 0.035, 0.02], P.cabeza, 0xffffff, 4);
  b.bola([0, 1.685, -0.018], [0.084, 0.098, 0.1], P.cabeza, 0x2b211a, 0, 10, 5, { hasta: PI * 0.6, gira: 0.6 });
  b.bola([0, 1.69, -0.03], [0.1, 0.115, 0.135], P.casco, 0xffffff, 2, 10, 5, { hasta: PI * 0.5, gira: 0.08 });
  // El casco de la figura de cerca (parada: lo lleva a su lugar el sombreador): nervios del color de la bici y huecos negros a lo largo.
  {
    const g = new T.SphereGeometry(1, 18, 7, 0, 2 * PI, 0, PI * 0.54).toNonIndexed(),
      q = g.attributes.position.array,
      n = g.attributes.normal.array,
      corte = { claro: [[], []], oscuro: [[], []] };
    for (let i = 0; i < q.length; i += 9) {
      const x = (q[i] + q[i + 3] + q[i + 6]) / 3,
        y = (q[i + 1] + q[i + 4] + q[i + 7]) / 3,
        k = abs(((x / 0.36 + 100.5) % 1) - 0.5) > 0.24 && y > 0.32 ? "oscuro" : "claro";
      corte[k][0].push(...q.slice(i, i + 9));
      corte[k][1].push(...n.slice(i, i + 9));
    }
    for (const [k, [p, m]] of Object.entries(corte)) {
      const h = new T.BufferGeometry(),
        e = k === "claro" ? 1 : 0.94;
      h.setAttribute("position", new T.Float32BufferAttribute(p, 3)).setAttribute("normal", new T.Float32BufferAttribute(m, 3));
      h.scale(0.107 * e, 0.118 * e, 0.152 * e).rotateX(0.1).translate(0, 1.675, -0.012);
      b.mas(h, P.cascoBici, k === "claro" ? 0xffffff : NEGRO, k === "claro" ? 2 : 0);
    }
    for (const s of [-1, 1]) b.cano([s * 0.088, 1.68, 0], [s * 0.03, 1.545, -0.06], 0.006, 0.006, P.cascoBici, NEGRO, 0, 4);
  }
  // Brazos: del hombro a la mano en el puño.
  for (const s of [-1, 1]) {
    const parte = s < 0 ? P.brazoI : P.brazoD,
      codo = [s * 0.27, 1.2, -0.11],
      mano = [s * 0.27, 1.035, -0.33];
    b.cano([s * 0.19, 1.42, 0.03], codo, 0.055, 0.043, parte, 0xffffff, 1, 6).bola(codo, [0.043, 0.043, 0.043], parte, 0xffffff, 4, 6, 4).cano(codo, mano, 0.04, 0.028, parte, 0xffffff, 4, 6).bola(mano, [0.036, 0.04, 0.05], parte, 0xffffff, 4, 6, 4);
  }
  // La caja de reparto en la espalda (parado: la inclina el sombreador con el tronco): bordes redondos, tapa con cierre, franja reflectiva y breteles.
  const k = [0, 1.3, 0.315],
    lado = (w, h, d, r) => new T.ExtrudeGeometry(new T.Shape().moveTo(-w / 2 + r, -h / 2).lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r).lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2).lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r).lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2), { depth: d - 0.03, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 2 }).translate(0, 0, -d / 2 + 0.015);
  b.mas(lado(0.39, 0.4, 0.36, 0.05).translate(...k), P.caja, 0xffffff, 5);
  b.caja([k[0], k[1] + 0.1, k[2]], [0.424, 0.012, 0.366], P.caja, NEGRO).caja([k[0], k[1] - 0.09, k[2] + 0.182], [0.36, 0.045, 0.006], P.caja, 0xd9dcd8).caja([k[0], k[1] - 0.17, k[2] + 0.182], [0.36, 0.02, 0.006], P.caja, NEGRO);
  b.caja([k[0], k[1] + 0.217, k[2] - 0.02], [0.12, 0.02, 0.03], P.caja, NEGRO);
  for (const s of [-1, 1]) {
    const x = s * 0.125,
      p = [[x, 1.44, 0.14], [x, 1.475, 0.03], [x, 1.42, -0.09], [x * 1.15, 1.24, -0.135], [x * 1.5, 1.12, -0.02], [x * 1.4, 1.12, 0.14]];
    for (let i = 1; i < p.length; i++) b.cano(p[i - 1], p[i], 0.02, 0.02, P.caja, NEGRO, 0, 5);
  }
  return b.geometry;
}

const f = (v) => v.toFixed(4);
const REPOSO = [-1, 1].map((s) => {
  const t = tobillo(s < 0 ? 0 : PI);
  return { t, k: rodilla(t) };
});
// iAnda: fase del pedal, giro de la rueda, pie (0 a 1), manubrio. iAire: mira, queja (0 a 1), señas (1 casco + 2 caja + 4 canasto), pantalón (0 a 1).
const COMUN = `
attribute vec2 pieza; attribute vec4 iAnda; attribute vec4 iAire; attribute vec3 iCuadro;
${EN_BICI_GLSL}
void gira2(inout vec2 v, vec2 c, float a){ float s=sin(a), k=cos(a); v-=c; v=vec2(k*v.x-s*v.y, s*v.x+k*v.y)+c; }
vec2 rodillaDe(vec2 t){ vec2 h=vec2(${f(CADERA[0])},${f(CADERA[1])}), d=t-h; float L=max(length(d),.001), D=min(L,${f((MUSLO + PANTORRILLA) * 0.998)}); d/=L;
 float k=(${f(MUSLO * MUSLO - PANTORRILLA * PANTORRILLA)}+D*D)/(2.*D), q=sqrt(max(0.,${f(MUSLO * MUSLO)}-k*k)); return h+d*k+vec2(-d.y,d.x)*q; }
// Pasa un punto (y, z) del hueso a-b al hueso A-B.
vec2 hueso(vec2 v, vec2 a, vec2 b, vec2 A, vec2 B, float dir){ vec2 u=normalize(b-a), U=normalize(B-A); float c=dot(u,U), s=u.x*U.y-u.y*U.x; v-=dir*a; return vec2(c*v.x-s*v.y, s*v.x+c*v.y)+dir*A; }
void ciclista(inout vec3 v, float dir){
  // v.yz como (y, z): x es el costado. dir: 1 un punto, 0 una normal.
  float p=pieza.x;
  if(p>.5&&p<1.5){ vec2 q=v.yz; gira2(q,vec2(${f(EJE.tras[1])},${f(EJE.tras[2])})*dir,-iAnda.y); v.yz=q; }
  if(p>2.5&&p<3.5){ vec2 q=v.yz; gira2(q,vec2(${f(EJE.del[1])},${f(EJE.del[2])})*dir,-iAnda.y); v.yz=q; }
  // iAire.z >= 8: arriba va una figura de gente-dibujo.js. De la persona de acá queda sólo la caja.
  bool ajena=iAire.z>7.5; if(ajena&&p>4.5&&p<13.5){ v*=1.-dir; return; }
  if((p>1.5&&p<3.5)||(p>14.5&&p<15.5)||(p>18.5&&p<19.5)){ vec2 q=v.xz; gira2(q,vec2(0.,${f(DIRECCION[2])})*dir,iAnda.w); v.xz=q; }
  if(p>16.5&&p<18.5){ float s=p<17.5?1.:-1.; v.yz+=dir*s*${f(BIELA)}*vec2(cos(iAnda.x)-1.,-sin(iAnda.x)); }
  if(p>3.5&&p<4.5){ vec2 q=v.yz; gira2(q,vec2(${f(CAJA[1])},${f(CAJA[2])})*dir,-iAnda.x); v.yz=q; }
  if(p>4.5&&p<8.5){
    bool der=(p>5.5&&p<6.5)||p>7.5; float a=iAnda.x+(der?${f(PI)}:0.), baja=der?iAnda.z*iAnda.z*(3.-2.*iAnda.z):0.;
    vec2 t0=der?vec2(${REPOSO[1].t.map(f)}):vec2(${REPOSO[0].t.map(f)}), k0=der?vec2(${REPOSO[1].k.map(f)}):vec2(${REPOSO[0].k.map(f)}), h=vec2(${f(CADERA[0])},${f(CADERA[1])});
    vec2 t=mix(vec2(${f(CAJA[1] + 0.1)}+${f(BIELA)}*cos(a),${f(CAJA[2] + 0.07)}-${f(BIELA)}*sin(a)),vec2(.105,.2),baja);
    // Con el pie en el piso la cadera baja un poco: no queda colgado.
    vec2 k=rodillaDe(t); float largo;
    if(p<6.5){ largo=clamp((h.x-v.y)/.45,0.,1.)*.45; v.yz=hueso(v.yz,h,k0,h,k,dir); }
    else { largo=.45+.55*clamp((k0.x-v.y)/max(.05,k0.x-t0.x),0.,1.);
      // El zapato no gira con la canilla: queda como el pedal.
      if(v.y<t0.x-.012*dir&&dir>.5) v.yz+=t-t0; else if(dir>.5) v.yz=hueso(v.yz,k0,t0,k,t,dir); else v.yz=hueso(v.yz,k0,t0,k,t,0.); }
    v.x+=dir*baja*.19*largo;
  }
  if(p>8.5&&p<14.5){ v.x+=dir*.012*sin(iAnda.x)*(1.-iAnda.z); }
  if((p>9.5&&p<10.5)||(p>12.5&&p<13.5)){ vec2 q=v.xz; gira2(q,vec2(0.,-.02)*dir,iAire.x); v.xz=q; }
  if(p>10.5&&p<11.5&&iAire.y>.001){ vec2 q=v.yz; gira2(q,vec2(1.42,.03)*dir,2.1*iAire.y+.22*iAire.y*sin(iAire.y*19.)); v.yz=q; }
  if(p>13.5&&p<14.5){ vec2 q=v.yz; float b=biciPie(iAnda.z); if(ajena){ gira2(q,vec2(.92,0.)*dir,-biciTronco(b)); q+=dir*(biciCadera(b)-vec2(.9,0.)); } else { gira2(q,vec2(.92,0.)*dir,-.42); q+=dir*vec2(.06,.27); } v.yz=q; }
  if(p>19.5){
    if(!ajena||mod(iAire.z,2.)<.5) v*=1.-dir;
    else { float b=biciPie(iAnda.z); vec2 q=v.yz; gira2(q,vec2(1.5,.02)*dir,.85*biciTronco(b)); v.yz=q; q=v.xz; gira2(q,vec2(0.),iAire.x); v.xz=q; q=v.yz; gira2(q,vec2(.92,0.)*dir,-.02-biciTronco(b)); v.yz=q+dir*(biciCadera(b)-vec2(.9,0.)); }
  }
  if(p>12.5&&p<15.5){ float b=p<13.5?mod(iAire.z,2.):p<14.5?mod(floor(iAire.z*.5),2.):mod(floor(iAire.z*.25+.01),2.); if(b<.5) v*=1.-dir; }
}`;
const anima = (s) => {
  s.vertexShader = COMUN + "\n" + s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed=position; ciclista(transformed,1.);");
};
export class CiclistasDibujo {
  constructor(scene) {
    this.scene = scene;
    this.malla = null;
    this.m = new T.Matrix4();
    this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, "YXZ");
    this.p = new T.Vector3();
    this.s = new T.Vector3();
    this.c = new T.Color();
    this.gente = [];
  }
  armar() {
    const g = geometria(),
      por = (n) => new T.InstancedBufferAttribute(new Float32Array(n * TOPE), n).setUsage(T.DynamicDrawUsage),
      m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    g.setAttribute("iAnda", (this.anda = por(4)));
    g.setAttribute("iAire", (this.aire = por(4)));
    g.setAttribute("iCuadro", (this.cuadro = por(3)));
    m.onBeforeCompile = (s) => {
      s.uniforms.noche = NIGHT;
      anima(s);
      s.vertexShader = "varying float vLuz;\n" + s.vertexShader
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n ciclista(objectNormal,0.);")
        .replace("#include <color_vertex>", `vColor=vec4(color,1.); vLuz=pieza.x>19.5?0.:pieza.x>18.5?-1.:pieza.x>15.5&&pieza.x<16.5?1.:0.;
 { float q=pieza.y; vec3 piel=mix(vec3(.62,.4,.27),vec3(.3,.17,.1),fract(iAire.w*7.3)), tela=iAire.w<.4?vec3(.045,.06,.11):iAire.w<.7?vec3(.03):vec3(.2,.17,.12);
 if(q>.5&&q<1.5) vColor.rgb=instanceColor.rgb; else if(q>1.5&&q<2.5) vColor.rgb=iCuadro; else if(q>2.5&&q<3.5) vColor.rgb=tela; else if(q>3.5&&q<4.5) vColor.rgb=piel; else if(q>4.5) vColor.rgb=mix(vec3(.75,.05,.04),vec3(.85,.28,.02),step(.5,fract(iAire.w*3.7))); }`);
      s.fragmentShader = "varying float vLuz; uniform float noche;\n" + s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance+=(vec3(3.5,.12,.08)*max(vLuz,0.)+vec3(2.6,2.4,1.9)*max(-vLuz,0.))*noche;");
    };
    m.customProgramCacheKey = () => "ciclistas";
    const M = (this.malla = new T.InstancedMesh(g, m, TOPE)),
      sombra = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    sombra.onBeforeCompile = anima;
    sombra.customProgramCacheKey = () => "ciclistas-sombra";
    M.customDepthMaterial = sombra;
    M.name = "ciclistas";
    M.frustumCulled = false;
    M.castShadow = M.receiveShadow = true;
    M.count = 0;
    M.setColorAt(0, this.c.setRGB(1, 1, 1));
    M.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.scene.add(M);
  }
  /** El que va arriba, como lo pide gente-dibujo.js. Se viste una vez, con el clima del momento. */
  persona(b, clima) {
    if (b.persona) return b.persona;
    let s = (Math.abs(b.id) * 48271) % 2147483647;
    const q = () => (s = (s * 16807) % 2147483647) / 2147483647;
    q();
    const r = vestir(q, { ...clima, lluvia: 0, oficio: b.caja ? "adulto" : q() < 0.25 ? "deporte" : "adulto" });
    Object.assign(r, { arriba: b.remera, talla: b.talla, ancho: 1, pollera: false, bolsa: false, paraguas: false, cartera: false, baston: false, calzado: "zapatilla", mochila: r.mochila && !b.caja, gorro: b.casco ? "nada" : r.gorro, peinado: b.casco ? (r.mujer ? "cola" : "rapado") : r.peinado, estampa: b.caja ? 0 : r.estampa });
    if (["pollera", "larga"].includes(r.bajo)) r.bajo = "jean";
    return (b.persona = { id: b.id, ropa: r, alto: 0, pose: 14, rueda: (M, o) => {
      // Va con la bici: la misma matriz, inclinada en las curvas.
      const de = this.m.compose(this.p.set(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(b.cabeceo, -b.h, -b.rolido, "YXZ")), this.s.setScalar(b.talla)).elements;
      for (let i = 0; i < 16; i++) M[o + i] = de[i];
    } });
  }
  /** figuras: { grados, hora } si las de gente-dibujo.js están listas; deja en `this.gente` a los que tiene que dibujar. */
  update(lista, ojo, figuras = null) {
    this.gente.length = 0;
    if (!this.malla) {
      if (!lista.length) return;
      this.armar();
    }
    let n = 0;
    for (const b of lista) {
      if (n >= TOPE || Math.abs(b.x - ojo.x) > 240 || Math.abs(b.z - ojo.z) > 240) continue;
      this.q.setFromEuler(this.e.set(b.cabeceo, -b.h, -b.rolido, "YXZ"));
      this.malla.setMatrixAt(n, this.m.compose(this.p.set(b.x, b.y, b.z), this.q, this.s.setScalar(b.talla)));
      this.malla.setColorAt(n, this.c.set(b.remera));
      this.anda.setXYZW(n, b.fase, b.giro % (2 * PI), b.pie, b.dobla); // a la derecha es +: giraba al revés
      const q = b.queja > 0 ? Math.min(1, b.queja * 4, (1.5 - b.queja) * 4) : 0;
      const cerca = figuras && hypot(b.x - ojo.x, b.z - ojo.z) < FIGURA;
      if (cerca) {
        const p = this.persona(b, figuras);
        Object.assign(p, { x: b.x, y: b.y, z: b.z, h: b.h, fase: b.fase % (2 * PI), va: b.pie + 2 * Math.round(20 * Math.max(0, q)), gesto: 0.5 + 0.5 * b.dobla, mira: b.mira });
        this.gente.push(p);
      }
      this.aire.setXYZW(n, b.mira, Math.max(0, q), (b.casco ? 1 : 0) + (b.caja ? 2 : 0) + (b.canasto ? 4 : 0) + (cerca ? 8 : 0), b.pantalon);
      this.c.set(b.cuadro);
      this.cuadro.setXYZ(n++, this.c.r, this.c.g, this.c.b);
    }
    this.malla.count = n;
    this.malla.visible = n > 0;
    if (n) for (const a of [this.malla.instanceMatrix, this.malla.instanceColor, this.anda, this.aire, this.cuadro]) a.needsUpdate = true;
  }
}
