// Camiones argentinos armados por código: tractores con semirremolque (furgón, contenedor, tolva
// cerealera, jaula ganadera, cisterna de combustible, playo con carga), camión con acoplado, camión de
// reparto con caja, recolector de residuos y volcador.
//
// Por qué por código: los camiones de Sketchfab que se probaron (Ford Cargo, Constellation, Eurocargo,
// Scania, Actros, semis) venían sin texturas, de un solo material, con cubiertas blancas o con texturas
// raras, y ninguno traía los remolques argentinos (tolva, jaula). Un camión es una caja con buenos
// detalles: largueros, parantes, lona, ópticas, paragolpes con la franja reflectiva, guardabarros y
// cubiertas duales.
//
// Cada modelo sale con los mismos atributos que los de models.js (color, tint, rm, lamp, head y un uv
// en la celda blanca de un atlas de 1 × 1): `modelMaterial`, `fullGeometry`, `brakeGeometry` y
// `parkedMeshes` de models.js los dibujan igual que a los autos, con un draw call por modelo, el color
// de cada instancia en la chapa (tint), las luces de freno (`brake`) y la noche (`NIGHT`).
//
// Los semis y el camión con acoplado son dos piezas (`model.tractor` y `model.trailer`), para que el
// remolque articule en el tránsito; `model` mismo es el camión entero derecho (para estacionados o
// para quien no articula). Medidas: tractor ~6 m, semi 13,5-14,5 m, total hasta 20,5 m, ancho 2,6 m
// (sin espejos), alto hasta 4,1 m.
//
// Sin DOM: se puede importar desde node (trucks.test.js).
import { buildCisternaChica, buildHormigonero } from "./camiones-obra.js";
import { buildMicro } from "./micros.js";
import { buildUrbano } from "./urbanos.js";
import * as T from "three";

import { cab, trompudo } from "./cabinas.js";
import {
  ALU, AMBER, BAGS, BLACK, Builder, CHASSIS, CHROME, DARKGREY, GALIBO, GALIBO_R, GOMA, GRILLE, GRIS, HOSE_R, HOSE_Y, LONA, PAINT, PAINT_DARK, PAINT_MID, PLASTICO, POLISHED, RED, REFLECT_RED, REFLECT_WHITE, RIM_STEEL, RUBBER, STEEL, STRAP, TAIL, WHITE, WOOD, YELLOW, axle, bandas, box, boxAt, cyl, decalX, decalZ, fender, fillet, lente, mat, mudflap, oblea, place, rails, rbox, rearEnd, sweep, tank,
} from "./camion-piezas.js";
export { fillet };
// ---------------------------------------------------------------------------------------------
// Tractor de ruta 4x2 con quinta rueda. Trompa en z = 0. Devuelve el largo y dónde va el perno.
function tractor(b, { high = true, tipo = "sueca" } = {}) {
  const R = 0.52,
    W = 2.5,
    f = 1.18,
    D = 2.3;
  const c = cab(b, { tipo, W, floor: f, depth: D, roof: high ? 3.82 : 3.16, high, wsBottom: 0.84, wsTop: 2.9, frontAxle: 1.46, R, track: 2.05, bumperY: 0.36 });
  const zr = -1.46 - 3.75; // eje de atrás (entre ejes 3,75 m)
  const L = -zr + 0.92;
  rails(b, -0.4, -L + 0.05, 1.06);
  // Tanque de combustible a la derecha, baterías y tanque de urea a la izquierda.
  tank(b, 1, -2.4, -3.95, 0.78, 0.3);
  tank(b, -1, -2.4, -3.3, 0.78, 0.3);
  boxAt(b, BLACK, -1.02, -0.5, 0.52, 1.0, -3.4, -3.95);
  // Tubo de escape bajo y cajas de aire.
  cyl(b, ALU, 0.13, 0.7, b.lod ? 8 : 14, 0.72, 0.62, -2.15, "z");
  // Mangueras de aire (roja y amarilla) y cable entre la cabina y el remolque.
  const hz = -D - 0.12;
  for (const [x, m] of [
    [-0.25, HOSE_R],
    [0.05, HOSE_Y],
  ]) {
    const g = new T.TorusGeometry(0.15, 0.02, 4, b.lod ? 8 : 16);
    b.add(g, m, place(x, f + 0.45, hz, 0, Math.PI / 2, 0));
    g.dispose();
  }
  boxAt(b, CHASSIS, -0.06, 0.06, f - 0.05, f + 0.75, hz - 0.08, hz + 0.02);
  // Quinta rueda: plato gris oscuro sobre su soporte, 0,5 m delante del eje de atrás.
  const zh = zr + 0.5,
    yh = 1.24;
  boxAt(b, CHASSIS, -0.55, 0.55, 1.06, 1.12, zh - 0.55, zh + 0.55);
  const g = new T.CylinderGeometry(0.62, 0.62, 0.12, b.lod ? 12 : 24);
  b.add(g, DARKGREY, place(0, 1.18, zh));
  g.dispose();
  b.solid("quinta rueda", -0.62, 0.62, 1.06, yh, zh - 0.62, zh + 0.62);
  // Eje de atrás con duales, guardabarros (cuarto de rueda) y barreros.
  axle(b, zr, R, 1.82, true, { tira: true });
  for (const s of [-1, 1]) {
    fender(b, R, 0.66, s * 0.93, R, zr, -0.2, 1.1);
    boxAt(b, BLACK, s * 0.55, s * 1.26, 1.1, 1.16, zr - 0.65, zr + 0.2);
    mudflap(b, s * 0.93, zr - R - 0.15, 0.62, 0.62);
  }
  b.solid("guardabarros", -1.26, 1.26, 0, 1.16, zr - 0.8, zr + 0.75);
  // Cola del chasis: travesaño con ópticas chicas.
  boxAt(b, CHASSIS, -1.1, 1.1, 0.72, 0.86, -L, -L + 0.12);
  for (const s of [-1, 1]) {
    lente(b, TAIL, s * 0.75, s * 0.99, 0.735, 0.845, -L, -1, 0.02);
    lente(b, AMBER, s * 1.0, s * 1.09, 0.735, 0.845, -L, -1, 0.02);
  }
  b.solid("chasis", -0.5, 0.5, 0.5, 1.06, -L, -D);
  return { L, hitchZ: zh, hitchY: yh, cabBack: c.back, H: c.H, W, cabH: c.H };
}

// ---------------------------------------------------------------------------------------------
// Chasis de semirremolque: frente en z = 0, cola en -L; piso a la altura fy. Tres ejes con duales
// al final. Devuelve dónde va el perno (kingpin) y el eje medio (para seguir al tractor).
function semiChassis(b, L, fy, { deck = true, legsZ = -3.6, kingpin = 1.2, rearBar = true, axleR = 0.52, guarda = true } = {}) {
  const zk = -kingpin;
  // Plato del perno (sobre la quinta rueda) y largueros con cuello (bajos atrás del plato).
  boxAt(b, CHASSIS, -0.62, 0.62, fy - 0.12, fy, -0.05, zk - 1.1);
  for (const s of [-1, 1]) {
    boxAt(b, CHASSIS, s * 0.45, s * 0.55, fy - 0.12, fy, -0.05, -L + 0.2);
    boxAt(b, CHASSIS, s * 0.45, s * 0.55, fy - 0.45, fy - 0.12, zk - 1.9, -L + 0.4);
  }
  cyl(b, STEEL, 0.045, 0.12, 8, 0, fy - 0.18, zk, "y");
  if (deck) boxAt(b, CHASSIS, -1.3, 1.3, fy - 0.08, fy, -0.02, -L + 0.02);
  // Pie de apoyo (patas) con manivela.
  for (const s of [-1, 1]) {
    boxAt(b, DARKGREY, s * 0.5, s * 0.62, 0.28, fy - 0.12, legsZ - 0.07, legsZ + 0.07);
    boxAt(b, DARKGREY, s * 0.42, s * 0.7, 0.24, 0.3, legsZ - 0.15, legsZ + 0.15);
  }
  boxAt(b, DARKGREY, -0.62, 0.62, fy - 0.42, fy - 0.36, legsZ - 0.03, legsZ + 0.03);
  b.solid("patas", -0.7, 0.7, 0.24, fy, legsZ - 0.15, legsZ + 0.15);
  // Rueda de auxilio colgada bajo el chasis.
  if (!b.lod) {
    const g = new T.CylinderGeometry(axleR, axleR, 0.28, 16);
    b.add(g, RUBBER, place(0, fy - 0.62, legsZ - 2.0));
    g.dispose();
  }
  // Tren de tres ejes: el último a 1,45 m de la cola, 1,3 m entre ejes.
  const axles = [-L + 4.05, -L + 2.75, -L + 1.45];
  for (const z of axles) {
    axle(b, z, axleR, 1.82, true, { rim: RIM_STEEL });
    // Elásticos (paquetes de hojas) y soportes.
    for (const s of [-1, 1]) boxAt(b, CHASSIS, s * 0.42, s * 0.58, axleR + 0.02, fy - 0.45, z - 0.55, z + 0.55);
  }
  // Guardabarros corridos sobre los tres ejes y barreros.
  for (const s of [-1, 1]) {
    boxAt(b, BLACK, s * 0.6, s * 1.27, Math.min(fy - 0.08, 2 * axleR + 0.12), Math.min(fy - 0.02, 2 * axleR + 0.17), axles[2] - 0.72, axles[0] + 0.72);
    boxAt(b, BLACK, s * 1.24, s * 1.27, 2 * axleR - 0.1, 2 * axleR + 0.17, axles[2] - 0.72, axles[0] + 0.72);
    mudflap(b, s * 0.93, axles[2] - axleR - 0.22, 0.62, 0.6);
    // Faros de gálibo ámbar a lo largo del costado.
    for (let z = -1.5; z > -L + 1; z -= 3.2) box(b, GALIBO, 0.03, 0.05, 0.1, s * 1.27, fy - 0.12, z);
    // Baranda de protección lateral, entre las patas y las ruedas, y las bandas reflectivas.
    const g0 = legsZ - 0.45,
      g1 = axles[0] + axleR + 0.35;
    if (guarda) {
      for (const y of [0.55, 0.85]) boxAt(b, ALU, s * 1.22, s * 1.25, y, y + 0.1, g1, g0);
      for (let k = 0; k <= 2; k++) boxAt(b, CHASSIS, s * 1.17, s * 1.22, 0.55, fy - 0.1, g0 + ((g1 - g0) * k) / 2 - 0.03, g0 + ((g1 - g0) * k) / 2 + 0.03);
    }
    bandas(b, s * 1.303, -0.2, -L + 0.1, fy - 0.075, s, 0.05);
    lente(b, GALIBO_R, s * 1.13, s * 1.27, fy - 0.09, fy - 0.04, -L + 0.02, -1, 0.03);
  }
  if (!b.lod) oblea(b, -0.55, Math.min(1.0, fy - 0.25), -L + 0.02);
  rearEnd(b, -L, 2.5, { y: 0.55, lampsY: Math.min(1.0, fy - 0.25), bar: rearBar });
  b.solid("chasis semi", -1.3, 1.3, fy - 0.12, fy, -L, 0);
  return { kingpinZ: zk, axleZ: axles[1] };
}

// ---------------------------------------------------------------------------------------------
// Cuerpos de los semis (sobre el piso a la altura fy, de z = 0 a -L).

// Furgón (carga seca) o térmico (con equipo de frío adelante): caja lisa con parantes y puertas.
function bodyFurgon(b, L, fy, { reefer = false, top = 4.08 } = {}) {
  const W = 2.56;
  rbox(b, PAINT, -W / 2, W / 2, fy, top, -L, 0, 0.04, 1);
  b.solid("caja", -W / 2, W / 2, fy, top, -L, 0);
  // Parantes (cada 1,2 m) y perfiles de arriba y abajo de aluminio.
  for (const s of [-1, 1]) {
    for (let z = -0.6; z > -L + 0.3; z -= b.lod ? 2.4 : 1.2) boxAt(b, PAINT_MID, s * (W / 2), s * (W / 2 + 0.012), fy + 0.1, top - 0.1, z - 0.03, z + 0.03);
    boxAt(b, ALU, s * (W / 2 - 0.01), s * (W / 2 + 0.018), top - 0.12, top, -L, 0);
    boxAt(b, ALU, s * (W / 2 - 0.01), s * (W / 2 + 0.018), fy, fy + 0.16, -L, 0);
  }
  rearDoors(b, -L, W, fy, top);
  if (reefer) {
    // Equipo de frío: caja blanca con rejilla oscura, arriba del frente.
    rbox(b, WHITE, -1.0, 1.0, top - 1.85, top - 0.08, 0.0, 0.42, 0.06, 1);
    decalZ(b, GRILLE, -0.75, 0.75, top - 1.5, top - 0.5, 0.425, 1);
    for (let i = 0; i < 4; i++) box(b, WHITE, 1.5, 0.03, 0.02, 0, top - 1.4 + i * 0.25, 0.43);
    b.solid("equipo de frío", -1, 1, top - 1.85, top, 0, 0.42);
  }
}

// Sider: lona corrediza en los costados, con sus pliegues, las cintas y las hebillas abajo; techo y marco de aluminio.
function bodySider(b, L, fy) {
  const W = 2.54,
    top = 4.06,
    y0 = fy + 0.1,
    y1 = top - 0.16;
  boxAt(b, PAINT, -W / 2 + 0.03, W / 2 - 0.03, fy, top - 0.02, -0.06, 0);
  boxAt(b, WHITE, -W / 2 + 0.02, W / 2 - 0.02, top - 0.05, top, -L + 0.02, -0.02);
  b.solid("caja", -W / 2, W / 2, fy, top, -L, 0);
  const n = b.lod ? 16 : 72,
    paso = (L - 0.24) / n;
  for (const s of [-1, 1]) {
    boxAt(b, ALU, s * (W / 2 - 0.05), s * (W / 2 + 0.012), y1, top, -L, 0);
    boxAt(b, ALU, s * (W / 2 - 0.05), s * (W / 2 + 0.012), fy, y0, -L, 0);
    for (const z of [0, -L + 0.12]) boxAt(b, ALU, s * (W / 2 - 0.1), s * (W / 2 + 0.012), fy, top, z - 0.12, z);
    // La lona cuelga: ondas suaves que mueren arriba y abajo.
    const x = (k) => s * (W / 2 - 0.008 + (b.lod ? 0 : 0.013 * Math.sin(k * 1.7) + 0.008 * Math.sin(k * 0.61 + 2)));
    for (let k = 0; k < n; k++) {
      const za = -0.12 - k * paso,
        zb = za - paso,
        xa = x(k),
        xb = x(k + 1),
        N = (d) => { const l = Math.hypot(1, d); return [s / l, 0, d / l]; },
        na = N(b.lod ? 0 : (s * (x(k + 1) - x(k - 1))) / (2 * paso)),
        nb = N(b.lod ? 0 : (s * (x(k + 2) - x(k))) / (2 * paso)),
        xe = s * (W / 2 - 0.006);
      const y2 = y0 + 0.35,
        y3 = y1 - 0.35;
      for (const [p, q, a0, a1, b0, b1] of [[y0, y2, xe, xa, xe, xb], [y2, y3, xa, xa, xb, xb], [y3, y1, xa, xe, xb, xe]])
        b.quad([a0, p, za], [b0, p, zb], [b1, q, zb], [a1, q, za], na, nb, nb, na, LONA_COLOR);
    }
    // Cintas cada 0,6 m, con la hebilla.
    for (let z = -0.5; z > -L + 0.3; z -= b.lod ? 1.2 : 0.6) {
      decalX(b, GRIS, s * (W / 2 + 0.013), z - 0.025, z + 0.025, y0 - 0.04, y0 + 0.62, s);
      if (!b.lod) boxAt(b, STEEL, s * (W / 2 + 0.012), s * (W / 2 + 0.03), y0 + 0.08, y0 + 0.2, z - 0.032, z + 0.032);
    }
    decalX(b, WHITE, s * (W / 2 + 0.014), -L * 0.68, -L * 0.32, (y0 + y1) / 2 - 0.05, (y0 + y1) / 2 + 0.55, s);
  }
  rearDoors(b, -L, W, fy, top);
  decalZ(b, PAINT, -W / 2 + 0.1, W / 2 - 0.1, fy + 0.05, top - 0.12, -L + 0.002, -1);
}
const LONA_COLOR = mat(0xf0f0f0, 1, 0.62, 0);

// Puertas traseras de dos hojas con cuatro barras de cierre, bisagras y marco de aluminio.
function rearDoors(b, z, W, y0, y1) {
  const hw = W / 2;
  boxAt(b, ALU, -hw, hw, y1 - 0.12, y1, z - 0.02, z + 0.02);
  for (const s of [-1, 1]) boxAt(b, ALU, s * (hw - 0.1), s * hw, y0, y1, z - 0.02, z + 0.02);
  decalZ(b, BLACK, -0.01, 0.01, y0 + 0.1, y1 - 0.12, z - 0.021, -1);
  for (const x of [-0.85, -0.3, 0.3, 0.85]) {
    cyl(b, STEEL, 0.022, y1 - y0 - 0.3, 6, x, (y0 + y1) / 2 - 0.05, z - 0.04, "y");
    box(b, STEEL, 0.05, 0.2, 0.04, x + 0.05, y0 + 1.1, z - 0.06);
  }
  for (const s of [-1, 1]) for (const y of [y0 + 0.4, (y0 + y1) / 2, y1 - 0.45]) box(b, STEEL, 0.18, 0.08, 0.04, s * (hw - 0.14), y, z - 0.03);
}

// Contenedor de 40 pies (12,19 × 2,44 × 2,59) de chapa ondulada sobre un chasis esqueleto.
function bodyContainer(b, L, fy) {
  const W = 2.44,
    H = 2.59,
    CL = 12.19;
  const z0 = -0.15,
    z1 = z0 - CL,
    y0 = fy,
    y1 = fy + H;
  // Chapa ondulada de los costados: trapecios cada 0,28 m (afuera 0,14, adentro 0,1, 3,5 cm de hondo).
  const p = 0.28,
    dep = 0.035;
  for (const s of [-1, 1]) {
    const xo = s * (W / 2),
      xi = s * (W / 2 - dep);
    for (let z = z0 - 0.12; z > z1 + 0.12 + 1e-6; z -= p) {
      const za = z,
        zb = z - 0.07,
        zc = z - 0.17,
        zd = z - 0.21,
        ze = Math.max(z - p, z1 + 0.12);
      const nOut = [s, 0, 0];
      // Cara de afuera, flancos y cara de adentro.
      b.quad([xo, y0 + 0.08, za], [xo, y0 + 0.08, zb], [xo, y1 - 0.08, zb], [xo, y1 - 0.08, za], nOut, nOut, nOut, nOut, PAINT);
      const nf1 = [s * 0.45, 0, -0.9],
        nf2 = [s * 0.45, 0, 0.9];
      b.quad([xo, y0 + 0.08, zb], [xi, y0 + 0.08, zc - 0.03], [xi, y1 - 0.08, zc - 0.03], [xo, y1 - 0.08, zb], nf1, nf1, nf1, nf1, PAINT_MID);
      b.quad([xi, y0 + 0.08, zc - 0.03], [xi, y0 + 0.08, zd], [xi, y1 - 0.08, zd], [xi, y1 - 0.08, zc - 0.03], nOut, nOut, nOut, nOut, PAINT_DARK);
      b.quad([xi, y0 + 0.08, zd], [xo, y0 + 0.08, ze], [xo, y1 - 0.08, ze], [xi, y1 - 0.08, zd], nf2, nf2, nf2, nf2, PAINT_MID);
    }
  }
  // Techo, frente, rieles de arriba y abajo y esquineros.
  boxAt(b, PAINT_MID, -W / 2 + 0.02, W / 2 - 0.02, y1 - 0.06, y1 - 0.02, z1, z0);
  boxAt(b, PAINT, -W / 2, W / 2, y0, y1, z0 - 0.06, z0);
  for (const s of [-1, 1]) {
    boxAt(b, PAINT_DARK, s * (W / 2 - 0.06), s * (W / 2 + 0.01), y1 - 0.1, y1, z1, z0);
    boxAt(b, PAINT_DARK, s * (W / 2 - 0.06), s * (W / 2 + 0.01), y0, y0 + 0.12, z1, z0);
    for (const z of [z0, z1 + 0.12]) {
      boxAt(b, PAINT_DARK, s * (W / 2 - 0.12), s * (W / 2 + 0.01), y0, y1, z - 0.12, z);
      for (const y of [y0, y1 - 0.12]) boxAt(b, CHASSIS, s * (W / 2 - 0.18), s * (W / 2 + 0.015), y, y + 0.12, z - 0.18, z + 0.005);
    }
  }
  // Puertas: dos hojas con cuatro barras de cierre.
  boxAt(b, PAINT_MID, -W / 2 + 0.1, W / 2 - 0.1, y0 + 0.1, y1 - 0.1, z1 + 0.08, z1 + 0.12);
  decalZ(b, BLACK, -0.012, 0.012, y0 + 0.15, y1 - 0.15, z1 + 0.078, -1);
  for (const x of [-0.85, -0.35, 0.35, 0.85]) {
    cyl(b, STEEL, 0.02, H - 0.2, 6, x, (y0 + y1) / 2, z1 + 0.05, "y");
    box(b, STEEL, 0.05, 0.22, 0.04, x + 0.06, y0 + 1.1, z1 + 0.04);
  }
  b.solid("contenedor", -W / 2, W / 2, y0, y1, z1, z0);
}

// Tolva cerealera: paredes con parantes, borde de arriba, lona negra y dos tolvas de descarga abajo.
function bodyTolva(b, L, fy) {
  const W = 2.5,
    top = 3.72;
  const y0 = fy + 0.02;
  rbox(b, PAINT, -W / 2, W / 2, y0, top - 0.12, -L + 0.05, -0.02, 0.05, 1);
  b.solid("tolva", -W / 2, W / 2, fy, top, -L, 0);
  // Parantes (perfiles verticales) cada 0,95 m y refuerzo horizontal a media altura.
  const step = b.lod ? 1.9 : 0.95;
  for (const s of [-1, 1]) {
    for (let z = -0.35; z > -L + 0.2; z -= step) boxAt(b, PAINT_DARK, s * (W / 2), s * (W / 2 + 0.05), y0, top - 0.14, z - 0.04, z + 0.04);
    boxAt(b, PAINT_DARK, s * (W / 2), s * (W / 2 + 0.055), y0 + 0.9, y0 + 0.98, -L + 0.05, -0.02);
    boxAt(b, PAINT_DARK, s * (W / 2), s * (W / 2 + 0.05), y0, y0 + 0.14, -L + 0.05, -0.02);
  }
  // Frente y cola con parantes.
  for (const z of [-0.02, -L + 0.05])
    for (const x of [-0.9, 0, 0.9]) boxAt(b, PAINT_DARK, x - 0.04, x + 0.04, y0, top - 0.14, z - 0.03, z + 0.03);
  // Lona: cubre el techo y cae 0,22 m por los costados, con la soga de atar.
  rbox(b, LONA, -W / 2 - 0.035, W / 2 + 0.035, top - 0.34, top, -L + 0.0, 0.03, 0.05, 1);
  for (const s of [-1, 1]) boxAt(b, BAGS, s * (W / 2 + 0.035), s * (W / 2 + 0.045), top - 0.3, top - 0.28, -L + 0.1, -0.05);
  if (!b.lod) for (let z = -0.6; z > -L + 0.3; z -= 0.95) boxAt(b, BAGS, -W / 2 - 0.045, W / 2 + 0.045, top - 0.01, top + 0.005, z - 0.01, z + 0.01);
  // Tolvas de descarga (pirámides invertidas) entre las patas y el tren de ejes, con la compuerta.
  const hop = (za, zb) => {
    const yb = 0.62,
      yt = y0;
    const top4 = [
      [-1.15, yt, za],
      [1.15, yt, za],
      [1.15, yt, zb],
      [-1.15, yt, zb],
    ];
    const zc = (za + zb) / 2;
    const bot4 = [
      [-0.3, yb, zc + 0.3],
      [0.3, yb, zc + 0.3],
      [0.3, yb, zc - 0.3],
      [-0.3, yb, zc - 0.3],
    ];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const a = top4[i],
        c = top4[j],
        d = bot4[j],
        e = bot4[i];
      // Normal hacia afuera: del centro del tronco al centro de la cara.
      const mx = (a[0] + c[0] + d[0] + e[0]) / 4,
        my = (a[1] + c[1] + d[1] + e[1]) / 4,
        mz = (a[2] + c[2] + d[2] + e[2]) / 4;
      const nn = new T.Vector3(mx, my - (yt + yb) / 2 + 0.6, mz - zc).normalize().toArray();
      b.quad(a, c, d, e, nn, nn, nn, nn, PAINT_DARK);
    }
    boxAt(b, DARKGREY, -0.36, 0.36, yb - 0.12, yb, zc - 0.36, zc + 0.36);
    b.solid("boca de tolva", -1.15, 1.15, yb - 0.12, yt, zb, za);
  };
  hop(-4.4, -6.4);
  hop(-6.6, -8.6);
  // Escalera al frente (izquierda).
  for (const x of [-1.12, -0.82]) boxAt(b, STEEL, x - 0.02, x + 0.02, fy - 0.3, top, 0.02, 0.06);
  for (let y = fy; y < top - 0.1; y += 0.32) boxAt(b, STEEL, -1.12, -0.82, y, y + 0.03, 0.02, 0.06);
}

// Jaula ganadera de doble piso: marco del color de la instancia y laterales de aluminio con hileras de
// ranuras (ventilación), techo de aluminio y portón trasero.
const PELAJES = [0x3a2418, 0x15130f, 0x5a3520, 0x6b4528, 0x1c1814, 0xb5a78e].map((c) => mat(c, 0, 0.95));
function bodyJaula(b, L, fy) {
  const W = 2.5,
    top = 4.08,
    mid = fy + 1.42;
  rbox(b, ALU, -W / 2, W / 2, fy, top, -L, 0, 0.05, 1);
  b.solid("jaula", -W / 2, W / 2, fy, top, -L, 0);
  const bay = b.lod ? 2.2 : 1.1;
  const nb = Math.round((L - 0.2) / bay);
  const bw = (L - 0.2) / nb;
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 0.004);
    // Ranuras: por piso, tres hileras largas entre parantes.
    for (let k = 0; k < nb; k++) {
      const za = -0.1 - k * bw - 0.07,
        zb = -0.1 - (k + 1) * bw + 0.07;
      for (const [ya, yb] of [
        [fy + 0.25, mid - 0.12],
        [mid + 0.2, top - 0.25],
      ]) {
        const rows = 3;
        for (let r = 0; r < rows; r++) {
          const h = (yb - ya) / rows;
          decalX(b, GRILLE, x, za, zb, ya + r * h + 0.05, ya + (r + 1) * h - 0.06, s);
          // La hacienda, por las ranuras: lomos y panzas en las dos de abajo, alguna cabeza en la de arriba.
          const piso = ya > mid ? 1 : 0;
          let z = -0.3 - 0.4 * piso - (s > 0 ? 0.7 : 0);
          for (let v = 0; z > -L + 1.6; v++) {
            const u = (Math.sin((v + 1) * 12.9898 + piso * 78.233 + s * 37.7) * 43758.5453) % 1,
              q = Math.abs(u),
              largo = 1.35 + 0.4 * q,
              pelo = PELAJES[Math.floor(q * 97) % PELAJES.length],
              [a, c] = r === 2 ? (q > 0.45 ? [z - 0.05, z - 0.42] : [0, 0]) : [z, z - largo],
              z1 = Math.min(a, za - 0.02),
              z2 = Math.max(c, zb + 0.02);
            if (z1 - z2 > 0.06) decalX(b, pelo, x + s * 0.002, z1, z2, ya + r * h + (r ? 0.055 : 0.5 * h), ya + (r + 1) * h - 0.065, s);
            z -= largo + 0.12 + 0.3 * q;
          }
        }
      }
    }
    // Parantes, largueros de arriba, del entrepiso y de abajo (del color de la instancia).
    for (let k = 0; k <= nb; k++) {
      const z = -0.1 - k * bw;
      boxAt(b, PAINT, s * (W / 2 - 0.01), s * (W / 2 + 0.04), fy, top, z - 0.045, z + 0.045);
    }
    for (const [ya, yb] of [
      [top - 0.16, top],
      [mid - 0.1, mid + 0.08],
      [fy, fy + 0.2],
    ])
      boxAt(b, PAINT, s * (W / 2 - 0.01), s * (W / 2 + 0.045), ya, yb, -L, 0);
  }
  // Frente (chapa) y portón de atrás de dos pisos con barrotes.
  decalZ(b, PAINT, -W / 2 + 0.05, W / 2 - 0.05, fy + 0.05, top - 0.05, 0.004, 1);
  const zr = -L - 0.004;
  for (const [ya, yb] of [
    [fy + 0.25, mid - 0.12],
    [mid + 0.2, top - 0.25],
  ])
    decalZ(b, GRILLE, -1.1, 1.1, ya, yb, zr, -1);
  for (const x of [-1.25, -0.42, 0.42, 1.25]) boxAt(b, PAINT, x - 0.05, x + 0.05, fy, top, zr - 0.04, zr);
  for (let y = fy + 0.4; y < top - 0.2; y += b.lod ? 0.6 : 0.3) boxAt(b, ALU, -1.2, 1.2, y, y + 0.03, zr - 0.03, zr);
  boxAt(b, PAINT, -W / 2, W / 2, mid - 0.1, mid + 0.08, zr - 0.05, zr);
}

// Cisterna de combustible: tanque de sección elíptica de aluminio pulido con anillos entre
// compartimentos, franja del color de la instancia, pasarela con baranda, bocas y gabinete de válvulas.
function bodyCisterna(b, L, fy) {
  const a = 1.25,
    h = 1.02,
    cy = fy + 0.2 + h;
  const z0 = -0.35,
    z1 = -L + 0.35;
  const segs = b.lod ? 16 : 36;
  const len = z0 - z1;
  // Cuerpo: cilindro escalado a elipse (las normales las corrige la matriz).
  const scale = (g, sx, sy, sz, x, y, z, rx = 0) => b.add(g, POLISHED, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, 0, 0)), new T.Vector3(sx, sy, sz)));
  const body = new T.CylinderGeometry(1, 1, len, segs, 1, true);
  scale(body, a, 1, h, 0, cy, (z0 + z1) / 2, Math.PI / 2);
  body.dispose();
  // Tapas abombadas.
  for (const [z, s] of [
    [z0, 1],
    [z1, -1],
  ]) {
    const cap = new T.SphereGeometry(1, segs, b.lod ? 3 : 6, 0, 2 * Math.PI, 0, Math.PI / 2);
    b.add(cap, POLISHED, new T.Matrix4().compose(new T.Vector3(0, cy, z), new T.Quaternion().setFromEuler(new T.Euler((s * Math.PI) / 2, 0, 0)), new T.Vector3(a, 0.33, h)));
    cap.dispose();
  }
  b.solid("tanque", -a, a, cy - h, cy + h, -L, 0);
  // Anillos entre compartimentos (cuatro compartimentos).
  for (let i = 0; i <= 4; i++) {
    const z = z0 - (len * i) / 4;
    const ring = new T.CylinderGeometry(1, 1, 0.08, segs, 1, true);
    scale(ring, a + 0.02, 1, h + 0.02, 0, cy, z, Math.PI / 2);
    ring.dispose();
  }
  // Franja del color de la instancia a media altura, de los dos lados.
  for (const s of [-1, 1]) {
    const band = new T.CylinderGeometry(1, 1, len - 0.3, b.lod ? 3 : 6, 1, true, s > 0 ? Math.PI / 2 - 0.32 : (3 * Math.PI) / 2 - 0.32, 0.64);
    b.add(band, PAINT, new T.Matrix4().compose(new T.Vector3(0, cy, (z0 + z1) / 2), new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)), new T.Vector3(a + 0.008, 1, h + 0.008)));
    band.dispose();
  }
  // Pasarela con baranda y bocas de carga arriba.
  const yt = cy + h;
  boxAt(b, ALU, -0.3, 0.3, yt - 0.02, yt + 0.04, z1 + 0.3, z0 - 0.3);
  for (let i = 0; i < 4; i++) {
    const z = z0 - (len * (i + 0.5)) / 4;
    cyl(b, ALU, 0.25, 0.12, b.lod ? 8 : 16, 0, yt + 0.08, z, "y");
  }
  for (const s of [-1, 1]) {
    boxAt(b, YELLOW, s * 0.32, s * 0.35, yt + 0.42, yt + 0.46, z1 + 0.3, z0 - 0.3);
    for (let z = z0 - 0.3; z >= z1 + 0.3; z -= b.lod ? (len - 0.6) / 3 : (len - 0.6) / 6) boxAt(b, YELLOW, s * 0.32, s * 0.35, yt, yt + 0.44, z - 0.015, z + 0.015);
  }
  // Silla (cuna) que apoya el tanque en el chasis.
  for (const z of [z0 - 1.0, -L / 2, z1 + 1.2]) boxAt(b, CHASSIS, -0.9, 0.9, fy, cy - h + 0.25, z - 0.12, z + 0.12);
  boxAt(b, CHASSIS, -0.55, 0.55, fy, cy - h + 0.12, z1, z0);
  // Gabinete de válvulas y mangueras entre las patas y los ejes; matafuegos rojos.
  for (const s of [-1, 1]) {
    boxAt(b, ALU, s * 0.55, s * 1.22, fy - 0.55, fy - 0.05, -5.2, -8.4);
    cyl(b, DARKGREY, 0.09, 3.0, 8, s * 1.05, fy - 0.05, -6.8, "z");
    boxAt(b, RED, s * 1.05, s * 1.25, fy - 0.5, fy - 0.12, -3.0, -3.35);
  }
  // Escalera atrás.
  for (const x of [-0.25, 0.25]) boxAt(b, ALU, x - 0.02, x + 0.02, fy, yt + 0.4, -L + 0.12, -L + 0.16);
  for (let y = fy + 0.3; y < yt; y += 0.35) boxAt(b, ALU, -0.25, 0.25, y, y + 0.03, -L + 0.12, -L + 0.16);
}

// Playo (plataforma) con carga: piso con barandas bajas, cabecera adelante y bolsas en pallets atadas
// con cintas.
function bodyPlayo(b, L, fy) {
  const W = 2.6;
  boxAt(b, WOOD, -W / 2 + 0.05, W / 2 - 0.05, fy, fy + 0.04, -L + 0.05, -0.05);
  for (const s of [-1, 1]) {
    boxAt(b, PAINT, s * (W / 2 - 0.06), s * (W / 2), fy - 0.18, fy + 0.06, -L, 0);
    // Cáncamos (ganchos de atar) a lo largo del borde.
    for (let z = -0.8; z > -L + 0.5; z -= b.lod ? 2.4 : 1.2) box(b, STEEL, 0.03, 0.08, 0.06, s * (W / 2 - 0.02), fy - 0.07, z);
  }
  // Cabecera: marco del color con barrotes.
  boxAt(b, PAINT, -W / 2, W / 2, fy, fy + 2.1, -0.1, 0);
  for (const s of [-1, 1]) boxAt(b, PAINT_DARK, s * (W / 2 - 0.1), s * (W / 2), fy, fy + 2.2, -0.12, 0.02);
  for (let y = fy + 0.4; y < fy + 2.1; y += 0.4) boxAt(b, PAINT_DARK, -W / 2, W / 2, y, y + 0.05, 0.0, 0.02);
  // Carga: pallets de bolsas (dos a lo ancho), apilados en una o dos alturas; cintas naranjas.
  const n = 11,
    pz = 1.15;
  for (let i = 0; i < n; i++) {
    const z = -0.3 - i * pz;
    const tall = i % 3 === 1 ? 1.35 : 1.05;
    for (const s of [-1, 1]) {
      boxAt(b, WOOD, s * 0.05, s * 1.2, fy + 0.04, fy + 0.18, z - 1.05, z);
      if (b.lod) boxAt(b, BAGS, s * 0.06, s * 1.2, fy + 0.18, fy + 0.18 + tall, z - 1.05, z);
      else rbox(b, BAGS, s > 0 ? 0.06 : -1.2, s > 0 ? 1.2 : -0.06, fy + 0.18, fy + 0.18 + tall, z - 1.05, z, 0.07, 1);
    }
    // Cinta por arriba y por los costados.
    boxAt(b, STRAP, -1.23, 1.23, fy + 0.18 + tall, fy + 0.2 + tall, z - 0.58, z - 0.5);
    for (const s of [-1, 1]) boxAt(b, STRAP, s * 1.2, s * 1.23, fy + 0.02, fy + 0.2 + tall, z - 0.58, z - 0.5);
  }
  b.solid("carga", -W / 2, W / 2, fy, fy + 2.2, -L, 0);
}

// ---------------------------------------------------------------------------------------------
// Camiones rígidos (chasis con caja propia).

// Chasis de camión rígido con cabina "reparto": trompa en z = 0. Devuelve dónde empieza la caja.
function rigid(b, o) {
  const c = (o.cab.tipo === "trompudo" ? trompudo : cab)(b, { body: o.cabMat, ...o.cab });
  const R = o.cab.R;
  const rear = o.rearAxles; // z de los ejes de atrás
  const L = o.L;
  rails(b, -0.5, -L + 0.1, o.railY);
  tank(b, 1, c.back - 0.15, c.back - 1.15, o.railY - 0.32, 0.26);
  boxAt(b, BLACK, -0.98, -0.5, o.railY - 0.62, o.railY - 0.12, c.back - 0.2, c.back - 0.75);
  for (const z of rear) axle(b, z, R, o.track || 1.8, true, { rim: o.cab.rim, tira: true });
  const fz0 = Math.max(...rear) + R + 0.18,
    fz1 = Math.min(...rear) - R - 0.12;
  for (const s of [-1, 1]) {
    // Guardabarros corrido sobre los ejes de atrás (por debajo de la caja) y barreros.
    if (o.fenders !== false) {
      boxAt(b, BLACK, s * 0.6, s * 1.24, 2 * R + 0.08, 2 * R + 0.13, fz1, fz0);
      boxAt(b, BLACK, s * 1.21, s * 1.24, 2 * R - 0.12, 2 * R + 0.13, fz1, fz0);
    }
    mudflap(b, s * 0.93, fz1 - 0.02, 0.6, 2 * R - 0.25);
  }
  return { cabBack: c.back, H: c.H, f: o.cab.floor };
}

const RIGID_CAB = { tipo: "angulosa", W: 2.4, floor: 1.12, depth: 1.8, roof: 2.95, wsBottom: 0.72, wsTop: 2.68, frontAxle: 1.3, R: 0.5, track: 1.98, bumperY: 0.38 };
// El de capó, el camión viejo de la ruta y del corralón.
const TROMPUDO = { tipo: "trompudo", W: 2.12, floor: 1.0, depth: 2.62, roof: 2.62, wsBottom: 0.72, wsTop: 2.3, frontAxle: 0.76, R: 0.5, track: 1.86, bumperY: 0.46, rim: RIM_STEEL };

// Reparto: caja (furgón) sobre un rígido 4x2 de ~8,5 m (Atego 1726, Cargo 1723, Tector).
function buildReparto(b, { small = false, viejo = false } = {}) {
  const cabO = small ? { ...RIGID_CAB, tipo: "media", W: 2.16, floor: 0.98, roof: 2.68, depth: 1.62, wsBottom: 0.68, wsTop: 2.42, frontAxle: 1.15, R: 0.43, track: 1.78, bumperY: 0.32 } : viejo ? TROMPUDO : RIGID_CAB;
  const L = small ? 6.7 : 8.6;
  const rearZ = small ? -1.15 - 3.35 : viejo ? -0.76 - 5.1 : -1.3 - 4.8;
  const r = rigid(b, { cab: cabO, L, rearAxles: [rearZ], railY: small ? 0.86 : 0.98, track: small ? 1.6 : 1.8 });
  const z0 = r.cabBack - 0.12,
    z1 = -L;
  const W = small ? 2.3 : 2.5,
    y0 = small ? 0.98 : 1.12,
    top = small ? 3.2 : 3.65;
  // Caja: piso (bastidor), caja lisa del color con perfiles, persiana atrás.
  boxAt(b, CHASSIS, -W / 2, W / 2, y0 - 0.12, y0, z1, z0);
  rbox(b, PAINT, -W / 2, W / 2, y0, top, z1, z0, 0.05, 1);
  for (const s of [-1, 1]) {
    boxAt(b, ALU, s * (W / 2 - 0.01), s * (W / 2 + 0.015), top - 0.1, top, z1, z0);
    boxAt(b, ALU, s * (W / 2 - 0.01), s * (W / 2 + 0.015), y0, y0 + 0.12, z1, z0);
    for (const z of [z0 - 0.02, z1 + 0.02]) boxAt(b, ALU, s * (W / 2 - 0.06), s * (W / 2 + 0.015), y0, top, z - 0.03, z + 0.03);
  }
  // Persiana (cortina de enrollar) atrás: listones grises.
  decalZ(b, mat(0xc7c9c8, 0, 0.5, 0.4), -W / 2 + 0.08, W / 2 - 0.08, y0 + 0.08, top - 0.12, z1 - 0.004, -1);
  for (let y = y0 + 0.2; y < top - 0.15; y += b.lod ? 0.4 : 0.14) decalZ(b, DARKGREY, -W / 2 + 0.08, W / 2 - 0.08, y, y + 0.012, z1 - 0.006, -1);
  box(b, STEEL, 0.4, 0.05, 0.05, 0, y0 + 0.25, z1 - 0.03);
  b.solid("caja", -W / 2, W / 2, y0, top, z1, z0);
  rearEnd(b, z1 - 0.02, W, { y: small ? 0.5 : 0.55, lampsY: small ? 0.8 : 0.9 });
  return { L, H: Math.max(top, r.H), W: 2.5 };
}

// Recolector de residuos: caja compactadora con la tolva de carga atrás, estribos para los
// recolectores, balizas ámbar. Cabina blanca, caja del color de la instancia.
function buildRecolector(b) {
  const L = 8.9;
  const r = rigid(b, { cab: { ...RIGID_CAB, tipo: "recta" }, cabMat: WHITE, L: L - 0.5, rearAxles: [-1.3 - 4.2], railY: 0.98, track: 1.8 });
  const z0 = r.cabBack - 0.12;
  const W = 2.5;
  // Perfil de costado de la caja (z, y): cuerpo, techo, tolva trasera inclinada y umbral de carga.
  const prof = fillet(
    [
      [z0, 1.0, 0.04],
      [z0, 3.3, 0.22],
      [-6.6, 3.42, 0.3],
      [-7.8, 3.2, 0.25],
      [-L + 0.05, 1.75, 0.2],
      [-L + 0.05, 0.92, 0.06],
      [-7.25, 0.92, 0.05],
      [-6.9, 1.0, 0.03],
    ],
    b.lod ? 1 : 3,
  );
  sweep(b, prof, -W / 2, W / 2, 0.12, b.lod ? 1 : 2, ({ z, n, cap }) => {
    // Boca de carga atrás (oscura) y la tolva del color más oscuro.
    if (!cap && n[2] < -0.6 && z < -L + 0.4) return GRILLE;
    if (z < -6.75) return PAINT_DARK;
    return PAINT;
  });
  // Junta entre la caja y la tolva, refuerzos verticales, franja reflectiva y balizas.
  for (const s of [-1, 1]) {
    for (let z = z0 - 0.5; z > -6.5; z -= b.lod ? 1.8 : 0.9) boxAt(b, PAINT_DARK, s * (W / 2 - 0.01), s * (W / 2 + 0.04), 1.05, 3.25, z - 0.05, z + 0.05);
    boxAt(b, BLACK, s * (W / 2 - 0.02), s * (W / 2 + 0.03), 0.95, 3.38, -6.78, -6.7);
    for (let i = 0; i < 10; i++) {
      const za = -1.0 - 0.55 * i;
      decalX(b, i % 2 ? REFLECT_WHITE : REFLECT_RED, s * (W / 2 + 0.003), za, za - 0.55, 1.12, 1.24, s);
    }
    // Estribos y agarraderas atrás.
    boxAt(b, STEEL, s * 0.55, s * 1.2, 0.5, 0.56, -L - 0.05, -L + 0.45);
    for (const x of [0.7, 1.12]) cyl(b, YELLOW, 0.022, 1.2, 6, s * x, 1.75, -L - 0.02, "y");
    boxAt(b, AMBER, s * 0.8, s * 0.98, 3.18, 3.36, -2.5, -2.7);
    boxAt(b, AMBER, s * 0.8, s * 0.98, 3.0, 3.2, -7.75, -7.95);
  }
  // Brazos del levanta contenedores (negro) bajo la boca.
  for (const s of [-1, 1]) boxAt(b, CHASSIS, s * 0.6, s * 0.75, 0.55, 1.6, -L + 0.0, -L + 0.12);
  rearEnd(b, -L, W, { y: 0.45, lampsY: 0.72, bar: false });
  b.solid("compactadora", -W / 2, W / 2, 0.92, 3.42, -L, z0);
  return { L, H: 3.56, W };
}

// Volcador: rígido 6x4 con batea basculante (caja de chapa con refuerzos y protector sobre la
// cabina), cilindro hidráulico y compuerta trasera.
function buildVolcador(b) {
  const L = 8.3;
  const rear = [-1.3 - 3.55, -1.3 - 3.55 - 1.36];
  const r = rigid(b, { cab: { ...RIGID_CAB, roof: 3.0, floor: 1.18, R: 0.52, wsBottom: 0.7, wsTop: 2.72, bumperY: 0.42 }, L, rearAxles: rear, railY: 1.05, track: 1.85 });
  const z0 = r.cabBack - 0.45,
    z1 = -L;
  const W = 2.5,
    y0 = 1.42,
    top = 2.82;
  // Bastidor de la batea.
  for (const s of [-1, 1]) boxAt(b, CHASSIS, s * 0.42, s * 0.52, 1.05, y0, z1 + 0.1, z0);
  // Batea: fondo, laterales con borde y refuerzos verticales, frente con protector que avanza
  // sobre la cabina.
  const prof = fillet(
    [
      [-W / 2 + 0.12, y0, 0.1],
      [W / 2 - 0.12, y0, 0.1],
      [W / 2, y0 + 0.25, 0.05],
      [W / 2, top, 0.0],
      [-W / 2, top, 0.0],
      [-W / 2, y0 + 0.25, 0.05],
    ],
    b.lod ? 1 : 2,
  );
  sweep(b, prof, z1, z0, 0.0, 0, ({ n, cap }) => (cap ? PAINT_DARK : n[1] > 0.9 ? PAINT_DARK : PAINT), { axis: "z" });
  for (const s of [-1, 1]) {
    boxAt(b, PAINT_DARK, s * (W / 2 - 0.02), s * (W / 2 + 0.06), top - 0.12, top + 0.02, z1, z0);
    for (let z = z0 - 0.6; z > z1 + 0.3; z -= b.lod ? 1.5 : 0.75) boxAt(b, PAINT_DARK, s * W / 2, s * (W / 2 + 0.05), y0 + 0.1, top - 0.12, z - 0.05, z + 0.05);
  }
  // Protector sobre la cabina.
  const pz = r.cabBack + 0.55;
  const shield = new T.BoxGeometry(W - 0.1, 0.06, pz - z0);
  b.add(shield, PAINT_DARK, place(0, top + 0.18, (pz + z0) / 2, -0.12, 0, 0));
  shield.dispose();
  boxAt(b, PAINT_DARK, -W / 2 + 0.05, W / 2 - 0.05, top - 0.2, top + 0.22, z0 - 0.08, z0);
  // Compuerta trasera con bisagras arriba y trabas abajo.
  boxAt(b, PAINT_DARK, -W / 2, W / 2, y0 + 0.05, top - 0.05, z1 - 0.08, z1);
  for (const s of [-1, 1]) {
    box(b, STEEL, 0.1, 0.12, 0.12, s * (W / 2 - 0.1), top - 0.02, z1 - 0.05);
    box(b, STEEL, 0.12, 0.08, 0.1, s * (W / 2 - 0.25), y0 + 0.12, z1 - 0.1);
  }
  // Cilindro hidráulico telescópico (cromado) entre la cabina y la batea.
  cyl(b, CHROME, 0.1, 1.4, b.lod ? 8 : 14, 0, 1.75, z0 + 0.12, "y");
  cyl(b, DARKGREY, 0.14, 0.4, b.lod ? 8 : 14, 0, 1.15, z0 + 0.12, "y");
  b.solid("batea", -W / 2, W / 2, y0, top + 0.25, z1, z0);
  rearEnd(b, z1 - 0.1, W, { y: 0.6, lampsY: 0.95 });
  return { L, H: Math.max(top + 0.3, r.H), W };
}

// Camión con acoplado: rígido 6x2 con caja tolva (lona) y un acoplado de dos ejes con lanza.
function buildCamionTolva(b, viejo) {
  const L = 9.9;
  const rear = viejo ? [-0.76 - 5.1, -0.76 - 5.1 - 1.32] : [-1.3 - 4.6, -1.3 - 4.6 - 1.32];
  const r = rigid(b, { cab: viejo ? { ...TROMPUDO, floor: 1.04, roof: 2.68, wsTop: 2.36, R: 0.52 } : { ...RIGID_CAB, tipo: "recta", W: 2.48, roof: 3.05, floor: 1.2, R: 0.52, wsBottom: 0.72, wsTop: 2.76, depth: 1.95, bumperY: 0.4 }, L, rearAxles: rear, railY: 1.08, track: 1.85, fenders: false });
  const z0 = r.cabBack - 0.15;
  boxAt(b, CHASSIS, -1.28, 1.28, 1.08, 1.2, -L, z0);
  const len = z0 + L;
  const sub = new Builder(b.lod);
  bodyTolvaRigid(sub, len, 1.2);
  merge(b, sub, z0);
  // Enganche (perno de la lanza) atrás.
  boxAt(b, CHASSIS, -0.15, 0.15, 0.7, 0.95, -L - 0.25, -L + 0.05);
  rearEnd(b, -L, 2.5, { y: 0.55, lampsY: 0.98, bar: false });
  b.solid("enganche", -0.15, 0.15, 0.7, 0.95, -L - 0.25, -L);
  return { L, H: 3.62, W: 2.6, hitchZ: -L - 0.2, hitchY: 0.82 };
}

// Caja tolva de un camión o acoplado (más baja que la del semi: 3,6 m) con lona.
function bodyTolvaRigid(b, L, fy) {
  const W = 2.5,
    top = 3.62;
  rbox(b, PAINT, -W / 2, W / 2, fy, top - 0.12, -L, 0, 0.05, 1);
  const step = b.lod ? 1.8 : 0.9;
  for (const s of [-1, 1]) {
    for (let z = -0.3; z > -L + 0.2; z -= step) boxAt(b, PAINT_DARK, s * (W / 2), s * (W / 2 + 0.05), fy, top - 0.14, z - 0.04, z + 0.04);
    boxAt(b, PAINT_DARK, s * (W / 2), s * (W / 2 + 0.055), fy + 0.9, fy + 0.98, -L, 0);
    boxAt(b, PAINT_DARK, s * (W / 2), s * (W / 2 + 0.05), fy, fy + 0.14, -L, 0);
  }
  for (const z of [0, -L]) for (const x of [-0.9, 0, 0.9]) boxAt(b, PAINT_DARK, x - 0.04, x + 0.04, fy, top - 0.14, z - 0.03, z + 0.03);
  rbox(b, LONA, -W / 2 - 0.035, W / 2 + 0.035, top - 0.34, top, -L - 0.03, 0.03, 0.05, 1);
  for (const s of [-1, 1]) boxAt(b, BAGS, s * (W / 2 + 0.035), s * (W / 2 + 0.045), top - 0.3, top - 0.28, -L + 0.05, -0.05);
  b.solid("tolva", -W / 2, W / 2, fy, top, -L, 0);
}

// Acoplado de dos ejes con caja tolva: lanza (triángulo) adelante, eje delantero en tornamesa.
function buildAcoplado(b) {
  const drawbar = 1.75; // del ojo de la lanza al frente de la caja
  const L = 8.2; // caja
  const fy = 1.32;
  const z0 = -drawbar;
  // Lanza: dos tubos en V del ojo al eje de adelante.
  const za = z0 - 1.25; // eje de adelante
  for (const s of [-1, 1]) {
    const dz = za - 0.0,
      dx = s * 0.55;
    const len = Math.hypot(dz, dx);
    const g = new T.BoxGeometry(0.08, 0.08, len);
    b.add(g, CHASSIS, place(dx / 2, 0.82, dz / 2, 0, Math.atan2(dx, dz), 0));
    g.dispose();
  }
  box(b, CHASSIS, 0.14, 0.1, 0.3, 0, 0.82, -0.1);
  // Tornamesa y bastidor.
  cyl(b, DARKGREY, 0.9, 0.1, b.lod ? 12 : 24, 0, fy - 0.2, za, "y");
  boxAt(b, CHASSIS, -1.0, 1.0, fy - 0.12, fy, z0 - 0.1, z0 - L + 0.1);
  for (const s of [-1, 1]) boxAt(b, CHASSIS, s * 0.42, s * 0.52, fy - 0.4, fy - 0.12, z0 - 2.0, z0 - L + 0.3);
  const R = 0.52;
  const rearAx = [z0 - L + 2.25, z0 - L + 0.95];
  axle(b, za, R, 1.82, true, { rim: RIM_STEEL });
  for (const z of rearAx) axle(b, z, R, 1.82, true, { rim: RIM_STEEL });
  for (const s of [-1, 1]) {
    for (const [zA, zB] of [
      [za + 0.7, za - 0.7],
      [rearAx[0] + 0.72, rearAx[1] - 0.72],
    ]) {
      boxAt(b, BLACK, s * 0.6, s * 1.27, 2 * R + 0.12, 2 * R + 0.17, zB, zA);
      boxAt(b, BLACK, s * 1.24, s * 1.27, 2 * R - 0.1, 2 * R + 0.17, zB, zA);
    }
    mudflap(b, s * 0.93, rearAx[1] - R - 0.22, 0.62, 0.6);
  }
  const sub = new Builder(b.lod);
  bodyTolvaRigid(sub, L, fy);
  merge(b, sub, z0);
  rearEnd(b, z0 - L, 2.5, { y: 0.55, lampsY: 0.98 });
  b.solid("chasis acoplado", -1.3, 1.3, fy - 0.4, fy, z0 - L, z0);
  return { L: drawbar + L + 0.0, kingpinZ: -0.1, axleZ: (rearAx[0] + rearAx[1]) / 2 };
}

// Copia los triángulos de otro Builder corridos dz.
function merge(b, sub, dz = 0) {
  for (const k of ["nor", "col", "tint", "rm", "lamp", "head"]) for (const v of sub[k]) b[k].push(v);
  for (let i = 0; i < sub.eje.length; i += 4) b.eje.push(sub.eje[i], sub.eje[i + 1], sub.eje[i + 2] + (sub.eje[i + 3] > 1 ? dz : 0), sub.eje[i + 3]);
  for (let i = 0; i < sub.pos.length; i += 3) b.pos.push(sub.pos[i], sub.pos[i + 1], sub.pos[i + 2] + dz);
  for (const s of sub.solids) b.solids.push({ name: s.name, lo: [s.lo[0], s.lo[1], s.lo[2] + dz], hi: [s.hi[0], s.hi[1], s.hi[2] + dz] });
}

// ---------------------------------------------------------------------------------------------
// Modelos: el mismo formato que los de models.js.

// Atlas de 1 × 1 blanco: modelMaterial de models.js multiplica por el texel.
let whiteAtlas = null;
function atlas() {
  if (!whiteAtlas) {
    whiteAtlas = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    whiteAtlas.colorSpace = T.SRGBColorSpace;
    whiteAtlas.needsUpdate = true;
  }
  return whiteAtlas;
}

// Geometría de un Builder, corrida para que el modelo quede centrado en z (trompa en +z) y con el
// piso en 0. El largo L sale de la caja de los vértices; dz es cuánto se corrió.
function toModel(name, b, extra = {}) {
  let zmax = -Infinity,
    zmin = Infinity;
  for (let i = 2; i < b.pos.length; i += 3) {
    zmax = Math.max(zmax, b.pos[i]);
    zmin = Math.min(zmin, b.pos[i]);
  }
  const L = zmax - zmin,
    dz = -(zmax + zmin) / 2;
  const g = new T.BufferGeometry();
  const pos = new Float32Array(b.pos);
  for (let i = 2; i < pos.length; i += 3) pos[i] += dz;
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(b.nor, 3));
  g.setAttribute("uv", new T.BufferAttribute(new Float32Array((pos.length / 3) * 2).fill(0.5), 2));
  g.setAttribute("color", new T.Float32BufferAttribute(b.col, 3));
  g.setAttribute("tint", new T.Float32BufferAttribute(b.tint, 1));
  g.setAttribute("rm", new T.Float32BufferAttribute(b.rm, 2));
  g.setAttribute("lamp", new T.Float32BufferAttribute(b.lamp, 1));
  g.setAttribute("head", new T.Float32BufferAttribute(b.head, 1));
  const eje = new Float32Array(b.eje);
  for (let i = 0; i < eje.length; i += 4) if (eje[i + 3] > 1) eje[i + 2] += dz;
  g.setAttribute("eje", new T.BufferAttribute(eje, 4));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  const solids = b.solids.map((s) => ({ name: s.name, lo: [s.lo[0], s.lo[1], s.lo[2] + dz], hi: [s.hi[0], s.hi[1], s.hi[2] + dz] }));
  return {
    name,
    geometry: g,
    body: g,
    full: g,
    wheels: [],
    atlas: atlas(),
    whiteUV: [0.5, 0.5],
    textured: false,
    truck: true,
    L,
    W: 2.6,
    H: g.boundingBox.max.y,
    solids,
    ...extra,
    dz,
  };
}

// Junta dos modelos en uno (el camión entero derecho), cada uno corrido dz.
function joined(name, parts, L, extra) {
  const g = new T.BufferGeometry();
  for (const key of Object.keys(parts[0].model.geometry.attributes)) {
    const k = parts[0].model.geometry.attributes[key].itemSize;
    const arrays = parts.map(({ model, z }) => {
      const a = model.geometry.attributes[key].array.slice();
      if (key === "position") for (let i = 2; i < a.length; i += 3) a[i] += z;
      if (key === "eje") for (let i = 2; i < a.length; i += 4) if (a[i + 1] > 1) a[i] += z;
      return a;
    });
    const out = new Float32Array(arrays.reduce((s, a) => s + a.length, 0));
    let o = 0;
    for (const a of arrays) {
      out.set(a, o);
      o += a.length;
    }
    g.setAttribute(key, new T.BufferAttribute(out, k));
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return { name, geometry: g, body: g, full: g, wheels: [], atlas: atlas(), whiteUV: [0.5, 0.5], textured: false, truck: true, L, W: 2.6, H: g.boundingBox.max.y, ...extra };
}

// Semi de cuerpo `body` (función de arriba) con un tractor de techo alto o bajo.
const SEMIS = {
  "semi-tolva": { L: 13.8, fy: 1.36, body: bodyTolva, high: false, tipo: "recta" },
  "semi-tolva-alta": { L: 13.8, fy: 1.36, body: bodyTolva, high: false, tipo: "sueca" },
  "semi-furgon": { L: 14.4, fy: 1.36, body: bodyFurgon, high: true, tipo: "sueca" },
  "semi-sider": { L: 14.4, fy: 1.36, body: bodySider, high: true, tipo: "italiana" },
  "semi-termico": { L: 14.0, fy: 1.36, body: (b, L, fy) => bodyFurgon(b, L, fy, { reefer: true }), high: true, tipo: "italiana" },
  "semi-contenedor": { L: 12.6, fy: 1.36, body: bodyContainer, high: true, deck: false, tipo: "recta" },
  "semi-jaula": { L: 14.2, fy: 1.36, body: bodyJaula, high: false, tipo: "sueca" },
  "semi-cisterna": { L: 13.6, fy: 1.36, body: bodyCisterna, high: false, tipo: "italiana", guarda: false },
  "semi-playo": { L: 13.8, fy: 1.36, body: bodyPlayo, high: true, tipo: "recta" },
};
const RIGIDS = {
  reparto: (b) => buildReparto(b),
  "reparto-chico": (b) => buildReparto(b, { small: true }),
  "reparto-viejo": (b) => buildReparto(b, { viejo: true }),
  recolector: buildRecolector,
  volcador: buildVolcador,
  hormigonero: (b) => buildHormigonero(b, rigid, RIGID_CAB),
  "cisterna-chica": (b) => buildCisternaChica(b, rigid, RIGID_CAB),
  "micro-largo": (b) => buildMicro(b, { librea: 0 }),
  "micro-largo-oscuro": (b) => buildMicro(b, { librea: 1 }),
  "micro-dos-pisos": (b) => buildMicro(b, { dos: true, librea: 1 }),
  "micro-dos-pisos-liso": (b) => buildMicro(b, { dos: true, librea: 2 }),
  "urbano-bajo": (b) => buildUrbano(b, { tipo: "bajo", librea: 0 }),
  "urbano-bajo-liso": (b) => buildUrbano(b, { tipo: "bajo", librea: 2 }),
  "urbano-corto": (b) => buildUrbano(b, { tipo: "corto", librea: 0 }),
  "urbano-corto-faja": (b) => buildUrbano(b, { tipo: "corto", librea: 1 }),
};
export const TRUCK_NAMES = [...Object.keys(SEMIS), "acoplado", "acoplado-viejo", ...Object.keys(RIGIDS)];

// Camión entero derecho a partir del tractor (o camión) y el remolque: el perno del remolque sobre el
// enganche. parts[k].z: dónde queda el centro de cada pieza en el modelo entero (centrado en z).
function articulated(name, tm, rm, hitch, kingpinZ, axleZ, extra = {}) {
  const off = hitch.z - kingpinZ; // centro del remolque en coordenadas del tractor
  const zmax = Math.max(tm.L / 2, off + rm.L / 2),
    zmin = Math.min(-tm.L / 2, off - rm.L / 2);
  const total = zmax - zmin,
    c = (zmax + zmin) / 2;
  const parts = [
    { model: tm, z: -c },
    { model: rm, z: off - c },
  ];
  const whole = joined(name, parts, total, { W: 2.6, ...extra });
  whole.tractor = tm;
  whole.trailer = rm;
  whole.parts = parts;
  whole.hitch = hitch;
  rm.kingpin = { z: kingpinZ };
  rm.axleZ = axleZ;
  return whole;
}

function* buildSemi(name, lod) {
  const s = SEMIS[name];
  const bt = new Builder(lod);
  const t = tractor(bt, { high: s.high, tipo: s.tipo });
  yield;
  const tm = toModel(name + ":tractor", bt, { W: t.W });
  yield;
  const br = new Builder(lod);
  const c = semiChassis(br, s.L, s.fy, { deck: s.deck !== false, guarda: s.guarda !== false });
  yield;
  s.body(br, s.L, s.fy);
  yield;
  const rm = toModel(name + ":semi", br, { W: 2.6 });
  yield;
  // Todo en las coordenadas centradas de cada pieza (+ dz).
  const whole = articulated(name, tm, rm, { z: t.hitchZ + tm.dz, y: t.hitchY }, c.kingpinZ + rm.dz, c.axleZ + rm.dz);
  whole.cabBack = t.cabBack + tm.dz;
  return whole;
}

function* buildAcopladoModel(name, lod) {
  const bt = new Builder(lod);
  const t = buildCamionTolva(bt, name === "acoplado-viejo");
  yield;
  const tm = toModel(name + ":camion", bt, { W: 2.6 });
  yield;
  const br = new Builder(lod);
  const a = buildAcoplado(br);
  yield;
  const rm = toModel(name + ":acoplado", br, { W: 2.6 });
  yield;
  return articulated(name, tm, rm, { z: t.hitchZ + tm.dz, y: t.hitchY }, a.kingpinZ + rm.dz, a.axleZ + rm.dz);
}

function* build(name, lod) {
  if (SEMIS[name]) return yield* buildSemi(name, lod);
  if (name.startsWith("acoplado")) return yield* buildAcopladoModel(name, lod);
  const f = RIGIDS[name];
  if (!f) return null;
  const b = new Builder(lod);
  const r = f(b);
  yield;
  const m = toModel(name, b, { W: r.W });
  // Las puertas del colectivo, en los ejes del tránsito (la trompa a -z, la puerta del lado +x).
  if (r.urbano) Object.assign(m, { urbano: true, vanos: r.vanos.map((v) => ({ z0: -(v.a + m.dz), z1: -(v.b + m.dz), y0: v.y0, y1: v.y1 })) });
  return m;
}

// Modelo de un camión (lod 0: el completo, para verlo de cerca; 1: el liviano, para el tránsito y los
// estacionados). Se arma la primera vez y queda guardado. null si no existe.
const cache = new Map(),
  enObra = new Map(); // los que se están armando en pasos: el tractor y el remolque piden el mismo camión y lo adelantan entre los dos
export function truckModel(name, o) {
  const pasos = truckSteps(name, o);
  for (;;) {
    const r = pasos.next();
    if (r.done) return r.value;
  }
}
/** Lo mismo en pasos: el semi de cerca, entero, son más de 100 ms (fleet.js da un paso por cuadro). */
export function* truckSteps(name, { lod = 1 } = {}) {
  const key = name + ":" + lod;
  while (!cache.has(key)) {
    if (!enObra.has(key)) enObra.set(key, build(name, lod));
    const r = enObra.get(key).next();
    if (r.done) cache.set(key, r.value), enObra.delete(key);
    else yield;
  }
  return cache.get(key);
}
/** Suelta el de cerca, que pesa hasta 20 MB: si vuelve a hacer falta se arma otra vez. */
export function sueltaCamion(name) {
  cache.delete(name + ":0");
  enObra.delete(name + ":0");
}

// Para la vitrina (y por si algún día se bajan modelos): hoy no hay nada que cargar.
export async function loadTrucks() {}

// Qué camión va en cada tipo (models.js FOR_KIND usa los mismos nombres): repetir le da más peso.
export const TRUCK_KINDS = {
  // Reparto con caja: el de 8,5 m y el chico (Delivery, Accelo). Y los de obra: el volcador, el hormigonero y el cisterna.
  truck: ["reparto", "reparto-viejo", "reparto-chico", "volcador", "reparto", "hormigonero", "reparto-chico", "cisterna-chica"],
  // Semis de ruta: tolva cerealera la más vista, después furgón, jaula, cisterna, playo, contenedor.
  semi: ["semi-tolva", "semi-furgon", "semi-tolva-alta", "semi-jaula", "semi-cisterna", "semi-tolva", "semi-playo", "semi-termico", "semi-contenedor", "semi-sider"],
  acoplado: ["acoplado", "acoplado-viejo", "acoplado"],
  recolector: ["recolector"],
  volcador: ["volcador"],
  // Los de larga distancia: los colectivos de la ruta (fleet.js).
  micro: ["micro-dos-pisos", "micro-largo", "micro-dos-pisos-liso", "micro-largo-oscuro", "micro-dos-pisos"],
};
export function truckFor(kind, seed, { lod = 1 } = {}) {
  const list = TRUCK_KINDS[kind];
  if (!list) return null;
  return truckModel(list[Math.abs(Math.round(seed)) % list.length], { lod });
}

// Colores de camiones: mucho blanco, después rojo, azul, gris, naranja, verde. Los contenedores con
// los colores de las navieras. seed: número cualquiera (determinista).
const TRUCK_COLORS = [
  [0xeeeeec, 34],
  [0xb3221e, 12],
  [0x1f4f9a, 11],
  [0x9aa1a6, 9],
  [0x1a1c1f, 7],
  [0xd8731c, 6],
  [0x2c6e3f, 6],
  [0xe2b51c, 5],
  [0x6d1c22, 4],
  [0x3c8fc8, 3],
];
const CONTAINER_COLORS = [0x2a72b8, 0xb6402c, 0x5e6b73, 0xa79066, 0x2f6150, 0xc7c7c2, 0x8a2a2a, 0xd08a2a];
const MICRO_COLORS = [0x1f4f9a, 0xb3221e, 0x2c6e3f, 0xd8731c, 0xe8e8e4, 0x5a2d6e, 0x1d7f8c, 0xc9a227, 0x8a939b];
const GARBAGE_COLORS = [0x2c8a46, 0xeeeeec, 0xe07a1c, 0x1f5fa8, 0x8bbf2a];
export function truckColor(name, seed) {
  const k = Math.abs(Math.round(seed * 7919));
  if (name.startsWith("urbano")) return null; // el de la línea (city.js LINES)
  if (name === "semi-contenedor") return CONTAINER_COLORS[k % CONTAINER_COLORS.length];
  if (name.startsWith("micro")) return MICRO_COLORS[k % MICRO_COLORS.length];
  if (name === "recolector") return GARBAGE_COLORS[k % GARBAGE_COLORS.length];
  const total = TRUCK_COLORS.reduce((s, c) => s + c[1], 0);
  let v = k % total;
  for (const [hex, n] of TRUCK_COLORS) if ((v -= n) < 0) return hex;
  return TRUCK_COLORS[0][0];
}

// ---------------------------------------------------------------------------------------------
// Articulación del remolque.

// Matriz del remolque (convención de three: trompa hacia +z girada `h` alrededor de y) para un tractor
// en (x, y, z) con rumbo h y el remolque quebrado `bend` (+ hacia la izquierda del tractor). Para la
// vitrina y para quien dibuje con la convención de three.
export function trailerMatrix(model, x, y, z, h, bend = 0) {
  const hz = model.hitch.z,
    kz = model.trailer.kingpin.z;
  const px = x + Math.sin(h) * hz,
    pz = z + Math.cos(h) * hz;
  const ht = h + bend;
  const cx = px - Math.sin(ht) * kz,
    cz = pz - Math.cos(ht) * kz;
  return new T.Matrix4().compose(new T.Vector3(cx, y, cz), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ht), new T.Vector3(1, 1, 1));
}

// Remolque que sigue al tractor (convención del juego: rumbo h con adelante = (sin h, -cos h), como el
// auto propio y city.js). x, z, h: centro y rumbo del tractor (`model.tractor`). state: objeto que
// guarda quien llama por camión ({} al aparecer). Devuelve {x, z, h} del centro del remolque
// (`model.trailer`), con su rumbo. El eje medio del tren de atrás del remolque sigue al perno como un
// tractriz (sin patinar de costado); el quiebre se limita a ±80°.
export function trailerFollow(model, x, z, h, state) {
  const fx = Math.sin(h),
    fz = -Math.cos(h);
  const px = x + fx * model.hitch.z,
    pz = z + fz * model.hitch.z;
  const tr = model.trailer;
  const lt = tr.kingpin.z - tr.axleZ;
  if (state.h === undefined) state.h = h;
  // Eje del remolque: donde estaba, corrido para quedar a lt del perno.
  let ax = state.ax ?? px - Math.sin(state.h) * lt,
    az = state.az ?? pz + Math.cos(state.h) * lt;
  let dx = px - ax,
    dz = pz - az;
  const d = Math.hypot(dx, dz) || 1;
  let ht = Math.atan2(dx / d, -dz / d);
  let bend = ht - h;
  while (bend > Math.PI) bend -= 2 * Math.PI;
  while (bend < -Math.PI) bend += 2 * Math.PI;
  const lim = (80 * Math.PI) / 180;
  if (Math.abs(bend) > lim) ht = h + Math.sign(bend) * lim;
  ax = px - Math.sin(ht) * lt;
  az = pz + Math.cos(ht) * lt;
  state.ax = ax;
  state.az = az;
  state.h = ht;
  return { x: px - Math.sin(ht) * tr.kingpin.z, z: pz + Math.cos(ht) * tr.kingpin.z, h: ht };
}
