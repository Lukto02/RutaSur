// Las piezas sueltas del campo: molino de viento, tanque australiano con bebedero, vacas, ovejas, guanacos y rollos. En metros y con el color
// en los vértices. Antes eran cajas: la vaca, seis; el molino, una torre con dieciocho tablas quietas; el tanque, un cilindro gris lleno.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { vientoUniforms } from "../cielo/viento.js";

const lineal = (hex) => new T.Color(hex).toArray();
/** Pinta la pieza entera de un color. `fijo`: 1 si no lo tiñe la instancia; `gira`: 1 si es de la rueda del molino. */
function pinta(g, hex, { fijo = 0, gira = 0 } = {}) {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count,
    c = typeof hex === "number" ? lineal(hex) : hex;
  if (!g.attributes.color) g.setAttribute("color", new T.BufferAttribute(new Float32Array(n * 3).map((_, k) => c[k % 3]), 3));
  g.setAttribute("marca", new T.BufferAttribute(new Float32Array(n * 2).map((_, k) => (k % 2 ? gira : fijo)), 2));
  g.deleteAttribute("uv");
  return g;
}
const caja = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
/** Barra de sección cuadrada entre dos puntos. */
function barra(a, b, r, r2 = r, lados = 4) {
  const A = new T.Vector3(...a),
    d = new T.Vector3(...b).sub(A),
    g = new T.CylinderGeometry(r2, r, d.length(), lados, 1, true).translate(0, d.length() / 2, 0);
  return g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate(...a);
}
/** Cuerpo a lo largo de x: cortes [x, centro y, medio alto, medio ancho], con las puntas cerradas. */
function cuerpo(cortes, lados = 8) {
  const pos = [],
    en = ([x, y, h, w], k) => {
      const a = (k / lados) * Math.PI * 2;
      // Más ancho abajo que arriba: el lomo hace filo.
      return [x, y + h * Math.cos(a), w * Math.sin(a) * (1 - 0.18 * Math.cos(a))];
    };
  for (let i = 0; i + 1 < cortes.length; i++)
    for (let k = 0; k < lados; k++) {
      const [a, b, c, d] = [en(cortes[i], k), en(cortes[i + 1], k), en(cortes[i + 1], k + 1), en(cortes[i], k + 1)];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  for (const [i, s] of [[0, 1], [cortes.length - 1, -1]]) {
    const [x, y] = cortes[i];
    for (let k = 0; k < lados; k++) {
      const p = en(cortes[i], k),
        q = en(cortes[i], k + 1);
      pos.push(x, y, 0, ...(s > 0 ? [...p, ...q] : [...q, ...p]));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  // Normales suaves: las del eje hacia afuera, no por cara.
  const n = g.attributes.normal,
    p = g.attributes.position,
    eje = (x) => {
      let i = 0;
      while (i + 2 < cortes.length && cortes[i + 1][0] < x) i++;
      const [a, b] = [cortes[i], cortes[i + 1]],
        t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)));
      return [0, 1, 2, 3].map((q) => a[q] + (b[q] - a[q]) * t);
    },
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const [, y, h, w] = eje(p.getX(i));
    v.set(n.getX(i) * 0.6, (p.getY(i) - y) / (h || 1), p.getZ(i) / (w || 1)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** Animal de cuatro patas: { torso, cuello: cortes, patas: [[x, z, y de arriba, grueso]], pata, cabeza: color fijo de la cara, extras }. */
function animal({ torso, cuello, patas, pelo = 0xffffff, cara = null, pata = pelo, lados = 8, extras = [] }) {
  const g = [pinta(cuerpo(torso, lados), pelo)];
  // La cara es la segunda mitad del cuello: la que en un Hereford es blanca.
  const corte = Math.floor(cuello.length / 2);
  g.push(pinta(cuerpo(cuello.slice(0, corte + 1), lados - 2), pelo), pinta(cuerpo(cuello.slice(corte), lados - 2), cara ?? pelo, { fijo: cara == null ? 0 : 1 }));
  for (const [x, z, y, r, dx = 0] of patas) {
    // Muslo, caña y pezuña.
    g.push(pinta(barra([x + dx, y * 0.48, z], [x, y, z], r * 0.62, r, 5), pata), pinta(barra([x, 0.05, z], [x + dx, y * 0.48, z], r * 0.5, r * 0.62, 5), pata), pinta(barra([x, 0, z], [x, 0.07, z], r * 0.66, r * 0.55, 5), 0x1b1815, { fijo: 1 }));
  }
  return mergeGeometries([...g, ...extras.map(([q, c, o]) => pinta(q, c, o))]);
}
const TORSO = [[-0.86, 1.06, 0.12, 0.08], [-0.78, 1.04, 0.29, 0.2], [-0.45, 0.97, 0.35, 0.28], [0, 0.93, 0.38, 0.32], [0.38, 0.95, 0.37, 0.28], [0.66, 1.02, 0.3, 0.2], [0.78, 1.07, 0.2, 0.13]],
  PATAS = [[-0.68, 0.16, 0.95, 0.115, 0.06], [-0.62, -0.16, 0.95, 0.115, 0.05], [0.5, 0.15, 0.85, 0.095], [0.58, -0.15, 0.85, 0.095]],
  cola = (x, y) => [barra([x, y, 0], [x - 0.07, y - 0.62, 0.02], 0.024, 0.014, 3), 0xe6e0d8],
  orejas = (x, y, w, c) => [-1, 1].map((s) => [caja(0.05, 0.1, 0.17, 0, 0, 0).rotateX(s * 0.35).translate(x, y, s * w), c]);
function animales() {
  return {
    // Parada mirando, y pastando con la cabeza en el pasto: en un rodeo casi todas comen.
    vaca: [
      animal({ torso: TORSO, patas: PATAS, cara: 0xe9e2d6, cuello: [[0.62, 1.06, 0.26, 0.15], [0.9, 1.22, 0.18, 0.11], [1.06, 1.3, 0.15, 0.115], [1.16, 1.27, 0.14, 0.115], [1.36, 1.14, 0.09, 0.075], [1.44, 1.09, 0.06, 0.06]], extras: [cola(-0.86, 1.14), ...orejas(1.05, 1.37, 0.18, 0xffffff)] }),
      animal({ torso: TORSO, patas: PATAS, cara: 0xe9e2d6, cuello: [[0.62, 1.03, 0.25, 0.15], [0.88, 0.8, 0.22, 0.11], [1.06, 0.5, 0.18, 0.11], [1.14, 0.37, 0.16, 0.115], [1.26, 0.18, 0.1, 0.08], [1.31, 0.09, 0.05, 0.06]], extras: [cola(-0.86, 1.14), ...orejas(1.02, 0.6, 0.18, 0xffffff)] }),
    ],
    oveja: [
      animal({
        torso: [[-0.52, 0.6, 0.1, 0.08], [-0.46, 0.58, 0.22, 0.19], [-0.2, 0.56, 0.25, 0.24], [0.15, 0.56, 0.25, 0.24], [0.4, 0.59, 0.21, 0.18], [0.5, 0.62, 0.12, 0.1]],
        cuello: [[0.4, 0.66, 0.17, 0.12], [0.56, 0.62, 0.13, 0.09], [0.66, 0.5, 0.09, 0.07], [0.78, 0.36, 0.05, 0.045]],
        patas: [[-0.36, 0.11, 0.42, 0.05], [-0.32, -0.11, 0.42, 0.05], [0.3, 0.11, 0.42, 0.045], [0.35, -0.11, 0.42, 0.045]],
        cara: 0xcfc4b2, pata: 0xb0a594, lados: 8,
      }),
    ],
    // Guanaco en la estepa; con otros colores, llama en la puna.
    guanaco: [
      animal({
        torso: [[-0.58, 0.98, 0.1, 0.08], [-0.5, 0.97, 0.2, 0.16], [-0.15, 0.93, 0.22, 0.2], [0.25, 0.92, 0.24, 0.19], [0.45, 0.98, 0.2, 0.14], [0.52, 1.02, 0.12, 0.09]],
        cuello: [[0.4, 1.02, 0.18, 0.11], [0.56, 1.28, 0.14, 0.075], [0.62, 1.52, 0.12, 0.07], [0.66, 1.62, 0.09, 0.075], [0.8, 1.6, 0.06, 0.05], [0.88, 1.57, 0.04, 0.035]],
        patas: [[-0.44, 0.1, 0.85, 0.06, 0.04], [-0.4, -0.1, 0.85, 0.06, 0.03], [0.34, 0.1, 0.8, 0.05], [0.4, -0.1, 0.8, 0.05]],
        cara: 0x6d6660, pata: 0xf2e8da, lados: 8,
        extras: [[barra([-0.56, 1.05, 0], [-0.68, 0.86, 0], 0.04, 0.02, 4), 0xffffff], ...[-1, 1].map((s) => [barra([0.64, 1.68, s * 0.045], [0.62, 1.84, s * 0.06], 0.025, 0.008, 3), 0xffffff])],
      }),
    ],
  };
}
const EJE = 9.4; // alto del eje de la rueda
function molino() {
  const p = [],
    pata = (y) => 0.95 - (y / EJE) * 0.82, // medio lado de la torre a esa altura
    esq = [[-1, -1], [1, -1], [1, 1], [-1, 1]],
    GALV = 0xa3a8a8,
    OXIDO = 0x8d7464;
  for (const [a, b] of esq) p.push(pinta(barra([a * pata(0), -0.1, b * pata(0)], [a * pata(9), 9, b * pata(9)], 0.045, 0.035), GALV));
  const pisos = [0.9, 3, 4.9, 6.6, 8.1];
  pisos.forEach((y, i) => {
    for (let k = 0; k < 4; k++) {
      const [a, b] = esq[k],
        [c, d] = esq[(k + 1) % 4],
        w = pata(y);
      p.push(pinta(barra([a * w, y, b * w], [c * w, y, d * w], 0.022), GALV));
      const y2 = pisos[i + 1];
      if (!y2) continue;
      const v = pata(y2);
      p.push(pinta(barra([a * w, y, b * w], [c * v, y2, d * v], 0.011, 0.011, 3), OXIDO), pinta(barra([c * w, y, d * w], [a * v, y2, b * v], 0.011, 0.011, 3), OXIDO));
    }
  });
  // Escalera de una cara, plataforma, varilla de la bomba y el caño.
  for (let y = 0.5; y < 8.4; y += 0.42) p.push(pinta(barra([-0.17, y, pata(y)], [0.17, y, pata(y)], 0.012, 0.012, 3), GALV));
  for (const x of [-0.17, 0.17]) p.push(pinta(barra([x, 0.2, pata(0.2)], [x, 8.5, pata(8.5)], 0.014, 0.014, 3), GALV));
  p.push(pinta(caja(1, 0.05, 1, 0, 8.45, 0), 0x7d6b55), pinta(barra([0, 0, 0], [0, EJE - 0.2, 0], 0.028), GALV), pinta(barra([0, 0, 0], [0, 1.1, 0], 0.07, 0.07, 6), OXIDO), pinta(caja(1.3, 0.16, 1.3, 0, 0.02, 0), 0x9a948a));
  // Cabezal y cola.
  p.push(pinta(caja(0.55, 0.3, 0.26, 0.05, EJE, 0), OXIDO), pinta(barra([-0.2, EJE, 0], [-1.7, EJE + 0.05, 0], 0.03), GALV), pinta(barra([-0.2, EJE + 0.14, 0], [-1.5, EJE + 0.3, 0], 0.014, 0.014, 3), GALV));
  const cola = new T.Shape([[-1.35, -0.2], [-2.35, -0.48], [-2.5, 0.1], [-2.35, 0.62], [-1.35, 0.3]].map(([x, y]) => new T.Vector2(x, y)));
  p.push(pinta(new T.ShapeGeometry(cola).translate(0, EJE, 0), 0xc4c8c6));
  // Rueda: dieciocho aspas alabeadas, dos aros y la masa. Gira en el sombreador.
  const G = { gira: 1 };
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2,
      aspa = new T.PlaneGeometry(0.24, 0.86, 1, 2),
      q = aspa.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const y = q.getY(i),
        t = y / 0.86 + 0.5; // 0 en la masa, 1 en la punta
      const x = q.getX(i) * (0.55 + 0.6 * t),
        giro = 0.85 - 0.45 * t;
      q.setXYZ(i, x * Math.sin(giro), y + 0.78, x * Math.cos(giro));
    }
    aspa.computeVertexNormals();
    p.push(pinta(aspa.rotateX(a).translate(0.45, EJE, 0), k % 6 === 4 ? 0xb3aca0 : 0xd2d5d3, G));
  }
  for (const r of [0.52, 1]) p.push(pinta(new T.TorusGeometry(r, 0.014, 3, 24).rotateY(Math.PI / 2).translate(0.4, EJE, 0), GALV, G));
  for (let k = 0; k < 6; k++) p.push(pinta(barra([0.4, 0, 0], [0.4, 1, 0], 0.016, 0.016, 3).rotateX((k / 6) * Math.PI * 2).translate(0, EJE, 0), GALV, G));
  p.push(pinta(new T.CylinderGeometry(0.11, 0.13, 0.3, 8).rotateZ(Math.PI / 2).translate(0.42, EJE, 0), OXIDO, G));
  return mergeGeometries(p);
}
/** Tanque australiano de `R` m con el agua a nivel, su terraplén y el bebedero de hormigón conectado por un caño. */
function tanque(R = 4) {
  const H = 1.25,
    p = [];
  // Chapa ondulada: tiras de una onda por vuelta, claras y oscuras, y las uniones de las chapas.
  const N = 40,
    F = 12,
    chapa = new T.CylinderGeometry(R, R, H, N, F, true).toNonIndexed().translate(0, H / 2 + 0.12, 0),
    q = chapa.attributes.position,
    col = new Float32Array(q.count * 3),
    base = lineal(0xa9aeac),
    ox = lineal(0x8a6a50);
  for (let i = 0; i < q.count; i++) {
    const y = (q.getY(i) - 0.12) / H,
      onda = Math.round(y * F) % 2,
      a = Math.atan2(q.getZ(i), q.getX(i)),
      roya = Math.max(0, 0.35 - y) * (0.6 + 0.5 * Math.sin(a * 7)) + (Math.round((a / Math.PI / 2 + 0.5) * N) % 5 === 0 ? 0.12 : 0);
    const f = (onda ? 1.12 : 0.78) * (0.95 + 0.06 * Math.sin(a * 5));
    base.forEach((b, k) => (col[3 * i + k] = (b * (1 - roya) + ox[k] * roya) * f));
  }
  chapa.setAttribute("color", new T.BufferAttribute(col, 3));
  p.push(pinta(chapa, 0));
  p.push(pinta(new T.TorusGeometry(R, 0.045, 4, N).rotateX(Math.PI / 2).translate(0, H + 0.12, 0), 0xb7bab6));
  p.push(pinta(new T.CircleGeometry(R - 0.02, N).rotateX(-Math.PI / 2).translate(0, H - 0.1, 0), 0x35493f));
  // Verdín en la orilla de adentro.
  p.push(pinta(new T.RingGeometry(R - 0.35, R - 0.02, N).rotateX(-Math.PI / 2).translate(0, H - 0.09, 0), 0x4a5a33));
  p.push(pinta(new T.CylinderGeometry(R + 0.15, R + 1.9, 0.5, 24, 1, true).translate(0, -0.03, 0), 0x86775c));
  // Bebedero: la batea es hueca.
  const x0 = R + 3.6;
  for (const z of [-0.38, 0.38]) p.push(pinta(caja(0.12, 0.6, 5, x0 + z, 0.28, 0), 0xaaa498));
  for (const z of [-2.5, 2.5]) p.push(pinta(caja(0.88, 0.6, 0.12, x0, 0.28, z), 0xa29c90));
  p.push(pinta(caja(0.66, 0.02, 4.9, x0, 0.46, 0), 0x39483f), pinta(barra([R, 0.25, 0], [x0 - 0.4, 0.4, 0], 0.04, 0.04, 5), 0x6d6a66), pinta(caja(2.6, 0.06, 6.6, x0, 0, 0), 0x7c6d54));
  return mergeGeometries(p);
}
/** Rollo de pasto de 1,55 × 1,25 m acostado: las vueltas en las tapas y el hilo en el costado. */
function rollo() {
  const R = 0.77,
    perfil = [[0.001, 0.6], [0.13, 0.615], [0.26, 0.6], [0.39, 0.615], [0.52, 0.6], [0.65, 0.61], [0.74, 0.57], [R, 0.45], [R * 0.985, 0.3], [R, 0.15], [R * 0.985, 0]],
    puntos = [...perfil, ...perfil.slice(0, -1).reverse().map(([x, y]) => [x, -y])].map(([x, y]) => new T.Vector2(x, -y)),
    g = new T.LatheGeometry(puntos, 16),
    n = puntos.length,
    p = g.attributes.position,
    col = new Float32Array(p.count * 3),
    claro = lineal(0xc3aa70),
    oscuro = lineal(0x927848);
  for (let i = 0; i < p.count; i++) {
    const k = i % n,
      s = Math.floor(i / n),
      t = (k % 2 ? 0.75 : 0.15) + 0.18 * Math.sin(s * 2.3 + k);
    claro.forEach((c, q) => (col[3 * i + q] = c + (oscuro[q] - c) * Math.min(1, Math.max(0, t))));
  }
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  const o = pinta(g.toNonIndexed(), 0).rotateZ(Math.PI / 2),
    q = o.attributes.position;
  // Apoyado se achata.
  for (let i = 0; i < q.count; i++) if (q.getY(i) < -0.62) q.setY(i, -0.62 + (q.getY(i) + 0.62) * 0.3);
  return o.translate(0, 0.66, 0);
}
let hechas = null;
export function piezas() {
  if (hechas) return hechas;
  // Un material para todo. La cara clara (Hereford) sólo en los colorados; la rueda gira con el viento de viento.js.
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.userData.local = false; // compartido entre teselas: destroy() no lo libera
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.aire = vientoUniforms.aire;
    const giro = `#ifdef USE_INSTANCING
 if(marca.y>.5){ float a=aire.x*1.5+instanceMatrix[3].x; mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a)); GIRA }
#endif`;
    shader.vertexShader =
      "attribute vec2 marca; uniform vec2 aire;\n" +
      shader.vertexShader
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n" + giro.replace("GIRA", "objectNormal.yz=r*objectNormal.yz;"))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + giro.replace("GIRA", `transformed.yz=r*(transformed.yz-vec2(${EJE.toFixed(1)},0.))+vec2(${EJE.toFixed(1)},0.);`))
        .replace(
          "#include <color_vertex>",
          `#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
 if(marca.x>.5&&(color.r<.05||instanceColor.r>1.4*instanceColor.b)) vColor.rgb=color.rgb;
#endif`,
        );
  };
  mat.customProgramCacheKey = () => "piezas-campo";
  hechas = { mat, molino: molino(), tanque: tanque(), rollo: rollo(), ...animales() };
  return hechas;
}
