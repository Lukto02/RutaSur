// Lo que se ve de paso-nivel.js: los brazos de las barreras con su contrapeso, las dos luces rojas que alternan y el tren. Todo por instancias:
// sin un paso cerca no se dibuja nada; con uno, dos dibujos, y con el tren, cuatro más.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { nightUniforms } from "../cielo/daylight.js";
import { brazo, TREN } from "./paso-nivel.js";

const MAX_COCHES = 18,
  MAX_BRAZOS = 24;
const col = new T.Color();
/** Caja de (x0, y0, z0) a (x1, y1, z1) de un color (sRGB). chaflan: cuánto se angosta arriba, de cada lado. */
function caja(x0, x1, y0, y1, z0, z1, color, chaflan = 0) {
  const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
    p = g.attributes.position;
  if (chaflan) {
    for (let i = 0; i < p.count; i++) if (p.getY(i) > (y0 + y1) / 2) p.setX(i, p.getX(i) - Math.sign(p.getX(i) - (x0 + x1) / 2) * chaflan);
    g.computeVertexNormals();
  }
  col.set(color);
  g.setAttribute("color", new T.Float32BufferAttribute(Array.from({ length: p.count }, () => [col.r, col.g, col.b]).flat(), 3));
  return g.toNonIndexed();
}
const cilindro = (x, y, z, r, w, color) => {
  const g = new T.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2).translate(x, y, z).toNonIndexed();
  col.set(color);
  g.setAttribute("color", new T.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [col.r, col.g, col.b]).flat(), 3));
  return g;
};
const union = (list) => {
  const g = mergeGeometries(list.map((x) => (x.deleteAttribute("uv"), x)));
  g.computeBoundingSphere();
  return g;
};
const W = TREN.medio,
  M = TREN.largo / 2 - 0.35; // medio largo de la caja; adelante es -z
const bogies = (z) => [-z, z].flatMap((c) => [caja(-1.15, 1.15, 0.35, 0.8, c - 1.5, c + 1.5, 0x26282a), ...[-1.1, 1.1].flatMap((e) => [-0.84, 0.84].map((x) => cilindro(x, 0.46, c + e, 0.46, 0.14, 0x3a3633)))]);

// Eléctrico de pasajeros: caja lisa clara, faja celeste, puertas dobles, techo con equipos. cabeza: la punta con el parabrisas.
function electrico(cabeza) {
  const c = [], v = [];
  c.push(...bogies(M - 3.2));
  c.push(caja(-W, W, 0.95, 1.95, -M, M, 0x2f86c1), caja(-W, W, 1.95, 3.45, -M, M, 0xe9ecee), caja(-W, W, 3.45, 3.95, -M, M, 0xb9bfc3, 0.42));
  c.push(caja(-W - 0.012, W + 0.012, 1.86, 1.98, -M, M, 0xf4c20d));
  c.push(caja(-0.85, 0.85, 3.95, 4.2, -5.5, -2.2, 0x8b9196), caja(-0.85, 0.85, 3.95, 4.2, 2.2, 5.5, 0x8b9196));
  const puertas = [-7.2, -2.4, 2.4, 7.2];
  for (const z of puertas) for (const s of [-1, 1]) c.push(caja(s > 0 ? W : -W - 0.02, s > 0 ? W + 0.02 : -W, 1.05, 3.2, z - 0.72, z + 0.72, 0xcfd5d9), caja(s > 0 ? W : -W - 0.03, s > 0 ? W + 0.03 : -W, 1.05, 3.2, z - 0.02, z + 0.02, 0x55595c));
  for (const z of [-4.8, 0, 4.8, ...(cabeza ? [9.2] : [-9.2, 9.2])]) for (const s of [-1, 1]) for (const d of [-0.78, 0.78]) v.push(caja(s > 0 ? W : -W - 0.025, s > 0 ? W + 0.025 : -W, 2.12, 3.1, z + d - 0.68 * (Math.abs(z) > 9 ? 0.5 : 1), z + d + 0.68 * (Math.abs(z) > 9 ? 0.5 : 1), 0xffffff));
  for (const z of puertas) for (const s of [-1, 1]) for (const d of [-0.36, 0.36]) v.push(caja(s > 0 ? W : -W - 0.035, s > 0 ? W + 0.035 : -W, 2.0, 2.95, z + d - 0.23, z + d + 0.23, 0xffffff));
  // El fuelle entre coches.
  c.push(caja(-0.7, 0.7, 1.1, 3.2, M, M + 0.7, 0x2b2d2f));
  if (cabeza) {
    c.push(caja(-W + 0.1, W - 0.1, 0.55, 2.0, -M - 0.45, -M, 0x2f86c1), caja(-W + 0.14, W - 0.14, 2.0, 3.55, -M - 0.28, -M, 0x15181b, 0.16), caja(-1.2, 1.2, 0.25, 0.6, -M - 0.6, -M, 0x2a2c2e));
    v.push(caja(-0.55, 0.55, 3.2, 3.42, -M - 0.3, -M - 0.27, 0xffa21a));
  }
  return [union(c), union(v)];
}
// Locomotora diésel de carga, con el capot largo, la cabina adelante y barandas.
function diesel() {
  const c = [...bogies(5.6)], v = [];
  c.push(caja(-1.45, 1.45, 0.95, 1.35, -M + 1, M - 1, 0x1d1f21), caja(-1.3, 1.3, 0.5, 0.95, -2.4, 2.4, 0x2a2c2e));
  c.push(caja(-0.95, 0.95, 1.35, 3.35, -3.2, M - 1.6, 0xb5231f, 0.12), caja(-0.97, 0.97, 2.2, 2.5, -3.2, M - 1.6, 0xf0c419));
  c.push(caja(-1.42, 1.42, 1.35, 3.85, -6.3, -3.2, 0xb5231f, 0.14), caja(-1.47, 1.47, 3.85, 3.98, -6.45, -3.05, 0x8f1b18), caja(-1.0, 1.0, 1.35, 2.5, -M + 1.3, -6.3, 0xb5231f, 0.14), caja(-1.02, 1.02, 1.7, 1.95, -M + 1.28, -6.3, 0xf0c419));
  c.push(cilindro(0, 3.5, 1.5, 0.62, 1.1, 0x2a2c2e), caja(-0.22, 0.22, 3.35, 3.75, -0.6, 0.1, 0x232527), caja(-0.6, 0.6, 3.35, 3.5, 3.4, 6.2, 0x2f3234));
  for (const s of [-1, 1]) {
    c.push(caja(s * 1.42 - 0.02, s * 1.42 + 0.02, 2.3, 2.34, -3.1, M - 1.2, 0xe8e4da));
    for (let z = -2.6; z < M - 1; z += 1.7) c.push(caja(s * 1.42 - 0.02, s * 1.42 + 0.02, 1.35, 2.34, z - 0.02, z + 0.02, 0xe8e4da));
    v.push(caja(s > 0 ? 1.4 : -1.44, s > 0 ? 1.44 : -1.4, 2.65, 3.45, -5.9, -4.9, 0xffffff), caja(s > 0 ? 1.4 : -1.44, s > 0 ? 1.44 : -1.4, 2.65, 3.45, -4.6, -3.6, 0xffffff));
    v.push(caja(s * 0.72 - 0.5, s * 0.72 + 0.5, 2.75, 3.5, -6.36, -6.3, 0xffffff));
  }
  for (let k = 0; k < 6; k++) c.push(caja(-1.3 + k * 0.45, -1.12 + k * 0.45, 0.35, 0.95, -M + 0.72, -M + 0.8, k % 2 ? 0xf0c419 : 0x1d1f21));
  return [union(c), union(v)];
}
// Vagón tolva de granos: costados inclinados con costillas y tapas arriba.
function tolva() {
  const c = [...bogies(6.6)], largo = M - 1.1;
  c.push(caja(-1.35, 1.35, 0.95, 1.3, -M + 0.3, M - 0.3, 0x2a2624), caja(-1.4, 1.4, 1.75, 3.75, -largo, largo, 0x7d4a33, 0.1), caja(-1.05, 1.05, 1.0, 1.75, -largo + 2.2, largo - 2.2, 0x6b3f2c), caja(-0.5, 0.5, 3.75, 3.92, -largo + 0.6, largo - 0.6, 0x8b8a86));
  for (let z = -largo; z <= largo + 0.01; z += largo / 6) for (const s of [-1, 1]) c.push(caja(s * 1.42 - 0.05, s * 1.42 + 0.05, 1.6, 3.72, z - 0.06, z + 0.06, 0x693c29));
  c.push(caja(-0.35, 0.35, 0.8, 1.1, M - 0.3, M + 0.75, 0x232527));
  return [union(c), null];
}

let mats = null;
function materiales() {
  if (mats) return mats;
  const vidrio = new T.MeshLambertMaterial({ vertexColors: true });
  vidrio.onBeforeCompile = (s) => {
    s.uniforms.night = nightUniforms.night;
    s.fragmentShader = "uniform float night;\n" + s.fragmentShader
      .replace("#include <color_fragment>", "vec3 propio=vColor.rgb; bool cartel=propio.b<.5; diffuseColor.rgb*=cartel?propio:vec3(.035,.045,.055);")
      // Los coches, con la luz prendida de noche; el cartel de destino, siempre.
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance+=cartel?propio*1.4:vec3(1.15,1.05,.82)*night;");
  };
  vidrio.customProgramCacheKey = () => "tren-vidrio";
  // Brazo: franjas rojas y blancas de 45 cm sin textura, por la posición. Más allá del largo del brazo no hay nada.
  const vara = new T.MeshLambertMaterial({ vertexColors: true });
  vara.onBeforeCompile = (s) => {
    s.vertexShader = "varying float vL; varying float vEs;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vEs=step(color.b,.01)*step(color.r,.01); vL=length(instanceMatrix[1].xyz)*position.y;\n if(vEs<.5) transformed.y/=length(instanceMatrix[1].xyz);");
    s.fragmentShader = "varying float vL; varying float vEs;\n" + s.fragmentShader.replace("#include <color_fragment>", "diffuseColor.rgb*=vEs>.5?mix(vec3(.62,.02,.025),vec3(.86),step(.5,fract(vL/.9))):vColor.rgb;");
  };
  vara.customProgramCacheKey = () => "barrera-vara";
  mats = { caja: new T.MeshLambertMaterial({ vertexColors: true }), vidrio, vara, luz: new T.MeshBasicMaterial({ color: 0xffffff }), faro: new T.MeshBasicMaterial({ color: new T.Color(5, 4.8, 4.2) }) };
  return mats;
}
export class PasosNivelVista {
  constructor(scene) {
    this.raiz = new T.Group();
    this.raiz.name = "pasos a nivel";
    scene.add(this.raiz);
    this.m = new T.Matrix4();
    this.q = new T.Quaternion();
    this.q2 = new T.Quaternion();
    this.p = new T.Vector3();
    this.s = new T.Vector3(1, 1, 1);
    this.e = new T.Euler(0, 0, 0, "YXZ");
    this.z = new T.Vector3(0, 0, 1);
    this.color = new T.Color();
  }
  malla(geo, mat, max, sombra = true) {
    const m = new T.InstancedMesh(geo, mat, max);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    m.castShadow = sombra;
    m.receiveShadow = sombra;
    m.count = 0;
    m.visible = false;
    this.raiz.add(m);
    return m;
  }
  armar() {
    const M_ = materiales();
    // El brazo a lo largo de +y desde su eje (la instancia lo estira) y el contrapeso, para el otro lado.
    const vara = union([caja(-0.055, 0.055, 0, 1, -0.035, 0.035, 0x000000), caja(-0.09, 0.09, -0.75, 0.12, -0.05, 0.05, 0x3f4447), caja(-0.2, 0.2, -1.0, -0.62, -0.09, 0.09, 0x33373a)]);
    this.brazos = this.malla(vara, M_.vara, MAX_BRAZOS);
    // La chapa negra con dos viseras y las dos luces.
    this.fondo = this.malla(union([caja(-0.42, 0.42, -0.17, 0.17, 0.02, 0.06, 0x141517), caja(-0.36, -0.08, 0.1, 0.13, 0.06, 0.24, 0x141517), caja(0.08, 0.36, 0.1, 0.13, 0.06, 0.24, 0x141517)]), M_.caja, MAX_BRAZOS, false);
    this.luces = this.malla(new T.CircleGeometry(0.1, 14).translate(0, 0, 0.075), M_.luz, 2 * MAX_BRAZOS, false);
    this.luces.setColorAt(0, this.color.set(0));
  }
  // La formación se arma la primera vez que viene un tren de ese tipo.
  formacion(tipo) {
    const k = "t_" + tipo;
    if (this[k]) return this[k];
    const M_ = materiales(),
      [a, av] = tipo === "electrico" ? electrico(true) : diesel(),
      [b, bv] = tipo === "electrico" ? electrico(false) : tolva(),
      faro = union([[-0.95, 1.55], [0.95, 1.55]].map(([x, y]) => caja(x - 0.13, x + 0.13, y - 0.09, y + 0.09, -M - 0.5, -M - 0.44, 0xffffff)));
    if (tipo !== "electrico") faro.translate(0, 0.75, 1.2);
    return (this[k] = { cabeza: this.malla(a, M_.caja, 2), cabezaV: this.malla(av, M_.vidrio, 2, false), coche: this.malla(b, M_.caja, MAX_COCHES), cocheV: bv && this.malla(bv, M_.vidrio, MAX_COCHES, false), faro: this.malla(faro, M_.faro, 1, false) });
  }
  /** Las barreras y las luces de los pasos cerca, y el tren. ojo: la cámara. */
  update(P, ojo) {
    let n = 0,
      l = 0;
    if (P.pasos.length && !this.brazos) this.armar();
    for (const q of P.pasos) {
      if (!q.barrera || Math.abs(q.x - ojo.x) > 330 || Math.abs(q.z - ojo.z) > 330) continue;
      for (const b of q.brazos) {
        if (n >= MAX_BRAZOS) break;
        const a = -brazo(q.baja || 0) * (1 - 0.42 * (b.cede || 0)) * (Math.PI / 2 - 0.02) - (1 - (q.baja || 0)) * 0.1;
        // b.cara: para dónde mira el que llega; el brazo baja hacia el medio de la calle (su -x).
        this.q.setFromEuler(this.e.set(0, b.cara, 0)).multiply(this.q2.setFromAxisAngle(this.z, -a));
        // Roto, queda el muñón.
        this.brazos.setMatrixAt(n, this.m.compose(this.p.set(b.x, b.y + 1.1, b.z), this.q, this.s.set(1, b.roto ? 0.7 : b.len, 1)));
        this.q.setFromEuler(this.e.set(0, b.cara, 0));
        this.fondo.setMatrixAt(n, this.m.compose(this.p.set(b.px, b.y + 2.05, b.pz), this.q, this.s.set(1, 1, 1)));
        for (const k of [0, 1]) {
          this.p.set(b.px + Math.cos(b.cara) * (k ? 0.22 : -0.22), b.y + 2.05, b.pz - Math.sin(b.cara) * (k ? 0.22 : -0.22));
          this.luces.setMatrixAt(l, this.m.compose(this.p, this.q, this.s));
          const on = q.sonando && q.golpes % 2 === k;
          this.luces.setColorAt(l++, this.color.setRGB(on ? 5 : 0.09, on ? 0.12 : 0.008, on ? 0.08 : 0.008));
        }
        n++;
      }
    }
    if (this.brazos) {
      for (const [m, c] of [[this.brazos, n], [this.fondo, n], [this.luces, l]]) {
        m.count = c;
        m.visible = c > 0;
        if (c) m.instanceMatrix.needsUpdate = true;
      }
      if (l) this.luces.instanceColor.needsUpdate = true;
    }
    for (const tipo of ["electrico", "carga"]) {
      const F = P.tren?.tipo === tipo ? this.formacion(tipo) : this["t_" + tipo];
      if (!F) continue;
      let a = 0,
        b = 0,
        f = 0;
      if (P.tren?.tipo === tipo)
        P.coches.forEach((c, k) => {
          if (!c.visible) return;
          // El último coche del eléctrico es otra cabina, mirando para atrás.
          const cola = tipo === "electrico" && k === P.coches.length - 1;
          this.q.setFromEuler(this.e.set(cola ? -c.cabeceo : c.cabeceo, -c.h + (cola ? Math.PI : 0), 0));
          this.m.compose(this.p.set(c.x, c.y + 0.2, c.z), this.q, this.s.set(1, 1, 1));
          if (!k || cola) {
            F.cabeza.setMatrixAt(a, this.m);
            F.cabezaV.setMatrixAt(a++, this.m);
            if (!k) F.faro.setMatrixAt(f++, this.m);
          } else {
            F.cocheV?.setMatrixAt(b, this.m);
            F.coche.setMatrixAt(b++, this.m);
          }
        });
      for (const [m, c] of [[F.cabeza, a], [F.cabezaV, a], [F.coche, b], [F.cocheV, b], [F.faro, f]]) {
        if (!m) continue;
        m.count = c;
        m.visible = c > 0;
        if (c) m.instanceMatrix.needsUpdate = true;
      }
    }
  }
}
