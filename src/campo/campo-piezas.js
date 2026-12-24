// Lo construido del campo (invernaderos, paneles solares, galpones, corrales, silobolsas, máquinas), armado por código con un solo material.
// Cada vértice lleva `dato`: color y qué material es (TIPO); `cuv`, los metros a lo largo y a lo alto de cada cara, para las chapas, los
// arcos del invernadero y las juntas de los paneles. Como en cultivos-malla.js, el color no va en `color` (el pasto de Ultra).
import * as T from "three";
import { nightUniforms } from "../cielo/daylight.js";

export const TIPO = { liso: 0, nailon: 1, panel: 2, chapa: 3, madera: 4, luz: 5, vidrio: 6, bolsa: 7, nailonLuz: 8 };

let mat = null;
export function material() {
  if (mat) return mat;
  mat = new T.MeshLambertMaterial({ side: T.DoubleSide });
  mat.userData.local = false;
  mat.onBeforeCompile = (s) => {
    s.uniforms.noche = nightUniforms.night;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 dato; attribute vec2 cuv; varying vec2 vM; varying vec4 vDato;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvM=cuv; vDato=vec4(pow(dato.rgb,vec3(2.2)),floor(dato.a*255.+.5));");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec2 vM; varying vec4 vDato; uniform float noche;
// Raya de ancho w cada p metros; de lejos se funde con su promedio en vez de titilar.
float rayaC(float x,float p,float w){ float f=fwidth(x)/p,q=abs(fract(x/p)-.5)*2.,k=1.-w/p; return mix(smoothstep(k-f*2.,k+f*2.,q),w/p,clamp(f*2.,0.,1.)); }
float ruidoC(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(0.,1.,57.,58.)+dot(i,vec2(1.,57.)))*43758.5453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }`)
      .replace("#include <color_fragment>", `diffuseColor.rgb=vDato.rgb; float tipo=vDato.a;
if((tipo>.5&&tipo<1.5)||tipo>7.5){ // nailon: arcos cada 2,5 m, tierra pegada abajo y paños más nuevos que otros
  diffuseColor.rgb*=.86+.2*ruidoC(vec2(floor(vM.x/2.5)*3.1,7.))-.16*ruidoC(vM*vec2(.35,1.1));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.17,.12),.45*rayaC(vM.x,2.5,.12)+.3*smoothstep(1.1,.0,vM.y));
}else if(tipo>1.5&&tipo<2.5){ // panel: celdas de 1 × 2 m con el marco claro
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.36,.4),.55*max(rayaC(vM.x,1.1,.05),rayaC(vM.y,2.1,.06)));
}else if(tipo>2.5&&tipo<3.5) diffuseColor.rgb*=(.86+.2*rayaC(vM.x,.22,.11))*(.88+.2*ruidoC(vM*vec2(.5,.25)));
else if(tipo>3.5&&tipo<4.5) diffuseColor.rgb*=.75+.45*ruidoC(vM*vec2(1.2,22.));
else if(tipo>6.5&&tipo<7.5) diffuseColor.rgb*=.93+.09*ruidoC(vM*vec2(.8,2.5));`)
      .replace("#include <emissivemap_fragment>", `if(vDato.a>4.5&&vDato.a<5.5) totalEmissiveRadiance+=vDato.rgb*(.15+5.*noche); if(vDato.a>7.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.78,.5)*.55*noche;`)
      // El nailon deja pasar la luz: la cara de la sombra no es oscura.
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nif((vDato.a>.5&&vDato.a<1.5)||vDato.a>7.5) reflectedLight.indirectDiffuse+=diffuseColor.rgb*.22*(1.-noche);");
  };
  mat.customProgramCacheKey = () => "piezas-campo";
  return mat;
}

/** Arma caras en coordenadas locales (x al costado, y arriba, z adelante) y las pasa al mundo con `en`. */
export class Obra {
  p = [];
  n = [];
  u = [];
  d = [];
  i = [];
  #m = [0, 0, 0, 1, 0];
  /** Origen y rumbo de lo que sigue: el eje x local queda en (cos a, sen a) de (x, z). */
  en(x = 0, y = 0, z = 0, a = 0) {
    this.#m = [x, y, z, Math.cos(a), Math.sin(a)];
    return this;
  }
  get vacia() {
    return !this.i.length;
  }
  cara(pts, hex, tipo = 0, uv = null) {
    const [ox, oy, oz, c, s] = this.#m,
      q = pts.map(([x, y, z]) => [ox + x * c - z * s, oy + y, oz + x * s + z * c]),
      [a, b, e] = [q[0], q[1], q[q.length - 1]],
      ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = e[0] - a[0],
      vy = e[1] - a[1],
      vz = e[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1,
      k = this.p.length / 3,
      L = Math.hypot(ux, uy, uz),
      H = Math.hypot(vx, vy, vz);
    q.forEach((w, j) => {
      this.p.push(...w);
      this.n.push((nx / l) * 127, (ny / l) * 127, (nz / l) * 127, 0);
      this.u.push(...(uv ? uv[j] : [[0, 0], [L, 0], [L, H], [0, H]][j] || [0, 0]));
      this.d.push((hex >> 16) & 255, (hex >> 8) & 255, hex & 255, tipo);
    });
    for (let j = 2; j < q.length; j++) this.i.push(k, k + j - 1, k + j);
    return this;
  }
  /** Caja con la base en y. */
  caja(x, y, z, w, h, d, hex, tipo = 0, abajo = false) {
    const a = x - w / 2,
      b = x + w / 2,
      e = z - d / 2,
      f = z + d / 2,
      t = y + h;
    this.cara([[a, y, f], [b, y, f], [b, t, f], [a, t, f]], hex, tipo);
    this.cara([[b, y, e], [a, y, e], [a, t, e], [b, t, e]], hex, tipo);
    this.cara([[b, y, f], [b, y, e], [b, t, e], [b, t, f]], hex, tipo);
    this.cara([[a, y, e], [a, y, f], [a, t, f], [a, t, e]], hex, tipo);
    this.cara([[a, t, f], [b, t, f], [b, t, e], [a, t, e]], hex, tipo);
    if (abajo) this.cara([[a, y, e], [b, y, e], [b, y, f], [a, y, f]], hex, tipo);
    return this;
  }
  /** Cilindro entre dos puntos. */
  tubo(a, b, r0, r1, hex, { lados = 8, tipo = 0, tapas = true } = {}) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      L = d.length();
    d.normalize();
    const u = new T.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(),
      v = new T.Vector3().crossVectors(d, u),
      P = (o, r, k) => {
        const t = (k / lados) * Math.PI * 2;
        return [o[0] + (u.x * Math.cos(t) + v.x * Math.sin(t)) * r, o[1] + (u.y * Math.cos(t) + v.y * Math.sin(t)) * r, o[2] + (u.z * Math.cos(t) + v.z * Math.sin(t)) * r];
      };
    for (let k = 0; k < lados; k++) this.cara([P(a, r0, k), P(a, r0, k + 1), P(b, r1, k + 1), P(b, r1, k)], hex, tipo, [[k * 0.4, 0], [k * 0.4 + 0.4, 0], [k * 0.4 + 0.4, L], [k * 0.4, L]]);
    if (tapas)
      for (const [o, r, s] of [[a, r0, -1], [b, r1, 1]])
        if (r > 0.05) this.cara(Array.from({ length: lados }, (_, k) => P(o, r, s * k)), hex, tipo, Array(lados).fill([0, 0]));
    return this;
  }
  /** Rueda con el eje a lo largo de x. */
  rueda(x, z, r, w, llanta = 0xd8b23a) {
    this.tubo([x - w / 2, r, z], [x + w / 2, r, z], r, r, 0x1d1c1a, { lados: 14 });
    this.tubo([x - w / 2 - 0.02, r, z], [x + w / 2 + 0.02, r, z], r * 0.52, r * 0.52, llanta, { lados: 10 });
    return this;
  }
  geometria() {
    const g = new T.BufferGeometry(),
      n = this.p.length / 3;
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("normal", new T.BufferAttribute(new Int8Array(this.n), 4, true));
    g.setAttribute("cuv", new T.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute("dato", new T.BufferAttribute(new Uint8Array(this.d), 4, true));
    g.setIndex(new T.BufferAttribute(n < 65536 ? new Uint16Array(this.i) : new Uint32Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  }
  malla({ sombra = true, far } = {}) {
    const m = new T.Mesh(this.geometria(), material());
    m.castShadow = sombra;
    m.receiveShadow = true;
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
    if (far) m.userData.far = far;
    return m;
  }
}

// ------------------------------------------------------------------ invernaderos
/**
 * Una nave de `largo` × `ancho` con el eje a lo largo de x. capilla: dos aguas de madera con una lucarna que ventila (La Plata,
 * Corrientes); si no, túnel de caño. pared: alto de la pared.
 */
export function nave(o, largo, ancho, { capilla = true, pared = 2.4, hex = 0xdfe6e2, puntas = [true, true], lados = [true, true], prendido = false } = {}) {
  const a = -largo / 2,
    b = largo / 2,
    w = ancho / 2,
    T1 = prendido ? TIPO.nailonLuz : TIPO.nailon,
    perfil = capilla
      ? [[-w, 0], [-w, pared], [0.12 * w, pared + ancho * 0.24], [0.12 * w, pared + ancho * 0.17], [w, pared], [w, 0]]
      : [[-w, 0], [-w, pared * 0.8], [-w * 0.8, pared * 1.22], [-w * 0.42, pared * 1.53], [0, pared * 1.64], [w * 0.42, pared * 1.53], [w * 0.8, pared * 1.22], [w, pared * 0.8], [w, 0]];
  for (let k = 1; k < perfil.length; k++) {
    if ((k === 1 && !lados[0]) || (k === perfil.length - 1 && !lados[1])) continue; // pegada a la de al lado
    const [z0, y0] = perfil[k - 1],
      [z1, y1] = perfil[k];
    o.cara([[a, y0, z0], [b, y0, z0], [b, y1, z1], [a, y1, z1]], hex, T1, [[0, y0], [largo, y0], [largo, y1], [0, y1]]);
  }
  for (const [e, x] of [[0, a], [1, b]]) {
    if (!puntas[e]) continue;
    const q = perfil.map(([z, y]) => [x, y, z]);
    o.cara(q, hex, T1, perfil.map(([z, y]) => [z + 1.25, y]));
    // Portón.
    o.cara([[x + (e ? 0.05 : -0.05), 0, -1], [x + (e ? 0.05 : -0.05), 0, 1], [x + (e ? 0.05 : -0.05), 2.2, 1], [x + (e ? 0.05 : -0.05), 2.2, -1]], 0x6d6a5c, TIPO.liso);
  }
}
/** Tramos [s0, s1] de la recta v = o (en ejes girados por c, s) adentro de un anillo. */
export function tramos(ring, c, s, o) {
  const xs = [];
  for (let k = 0; k < ring.length; k++) {
    const [x0, z0] = ring[k],
      [x1, z1] = ring[(k + 1) % ring.length],
      a = -x0 * s + z0 * c - o,
      b = -x1 * s + z1 * c - o;
    if (a <= 0 !== b <= 0) {
      const t = a / (a - b);
      xs.push((x0 + (x1 - x0) * t) * c + (z0 + (z1 - z0) * t) * s);
    }
  }
  xs.sort((p, q) => p - q);
  const out = [];
  for (let k = 0; k + 1 < xs.length; k += 2) out.push([xs[k], xs[k + 1]]);
  return out;
}
/** Rumbo del lado más largo de un anillo. */
export function rumbo(ring) {
  let mejor = 0,
    a = 0;
  for (let k = 0; k < ring.length; k++) {
    const [x0, z0] = ring[k],
      [x1, z1] = ring[(k + 1) % ring.length],
      l = Math.hypot(x1 - x0, z1 - z0);
    if (l > mejor) (mejor = l), (a = Math.atan2(z1 - z0, x1 - x0));
  }
  return a;
}
/**
 * Naves adentro de un anillo: { x, z, a, largo, ancho, y otros datos de `nave` }. entero: es un invernadero ya dibujado (se llena de punta a
 * punta); si no, un predio, con pasillos y algún claro. azar(): 0 a 1.
 */
export function naves(ring, entero, azar) {
  const a = rumbo(ring),
    c = Math.cos(a),
    s = Math.sin(a),
    vs = ring.map(([x, z]) => -x * s + z * c),
    v0 = Math.min(...vs),
    v1 = Math.max(...vs),
    capilla = azar() < 0.62,
    margen = entero ? 0 : 4,
    n = Math.max(1, Math.round((v1 - v0 - 2 * margen) / (capilla ? 6.6 : 8))),
    ancho = (v1 - v0 - 2 * margen) / n,
    modulo = 36 + 26 * azar(),
    out = [];
  if (ancho < 3 || n > 400) return out;
  // De a grupos de naves pegadas; entre grupo y grupo, un pasillo.
  const grupo = 3 + Math.floor(azar() * 5),
    datos = { capilla, pared: 2.1 + 0.8 * azar() },
    vacio = new Map();
  for (let k = 0; k < n; k++) {
    const pasillo = !entero && k % (grupo + 1) === grupo;
    if (pasillo) continue;
    const o = v0 + margen + (k + 0.5) * ancho;
    for (const [p, q] of tramos(ring, c, s, o)) {
      const L = q - p - 2 * margen;
      if (L < 7) continue;
      const m = entero ? 1 : Math.max(1, Math.round(L / (modulo + 5)));
      for (let j = 0; j < m; j++) {
        const g = Math.floor(k / (grupo + 1)) * 100 + j;
        if (!vacio.has(g)) vacio.set(g, !entero && azar() < 0.2);
        if (vacio.get(g)) continue;
        const largo = L / m - (m > 1 ? 5 : 0),
          u = p + margen + ((j + 0.5) * L) / m;
        out.push({ x: u * c - o * s, z: u * s + o * c, a, largo, ancho, k, j, ...datos });
      }
    }
  }
  return out;
}

// ------------------------------------------------------------------ lo demás
/** Fila de paneles de `largo` m, inclinada al norte (−z) 28°. */
export function panel(o, largo, fondo = 4.2) {
  const h = fondo * Math.sin(0.49),
    d = (fondo * Math.cos(0.49)) / 2,
    y = 0.7;
  o.cara([[-largo / 2, y, -d], [largo / 2, y, -d], [largo / 2, y + h, d], [-largo / 2, y + h, d]], 0x1c222d, TIPO.panel);
  for (let x = -largo / 2 + 2; x < largo / 2; x += 8) o.cara([[x, 0, 0.3], [x + 0.14, 0, 0.3], [x + 0.14, y + h * 0.6, 0.3], [x, y + h * 0.6, 0.3]], 0x8b9094);
}
/** Silobolsa a lo largo de x: panza achatada, con las puntas que se cierran. */
export function silobolsa(o, L) {
  const M = 12,
    N = 9,
    P = (k, j) => {
      const t = k / M,
        e = Math.min(1, Math.sin(Math.PI * Math.min(0.5, Math.min(t, 1 - t) * 5)) + 0.04),
        a = Math.PI * (j / N);
      return [(t - 0.5) * L, 1.62 * Math.sin(a) ** 0.75 * (0.25 + 0.75 * e) * (1 - 0.05 * Math.sin(k * 2.3)), 1.42 * Math.cos(a) * e];
    };
  for (let k = 0; k < M; k++) for (let j = 0; j < N; j++) o.cara([P(k, j), P(k + 1, j), P(k + 1, j + 1), P(k, j + 1)], 0xe6e8e3, TIPO.bolsa);
}
/** Galpón de chapa a dos aguas; abierto: tinglado con tres lados libres. */
export function galpon(o, w, d, h, { hex = 0xb4b9b8, techo = 0x9aa1a3, abierto = false } = {}) {
  const c = h + d * 0.16;
  if (!abierto) {
    o.cara([[-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, h, d / 2], [-w / 2, h, d / 2]], hex, TIPO.chapa);
    for (const s of [-1, 1]) o.cara([[(s * w) / 2, 0, d / 2], [(s * w) / 2, 0, -d / 2], [(s * w) / 2, h, -d / 2], [(s * w) / 2, c, 0], [(s * w) / 2, h, d / 2]], hex, TIPO.chapa, [[0, 0], [d, 0], [d, h], [d / 2, c], [0, h]]);
    o.caja(0, 0, -d / 2 - 0.04, Math.min(5, w * 0.3), h * 0.85, 0.1, 0x6f7678, TIPO.chapa);
  } else for (let x = -w / 2; x <= w / 2 + 0.1; x += w / Math.max(2, Math.round(w / 6))) for (const s of [-1, 1]) o.caja(x, 0, (s * d) / 2, 0.2, h, 0.2, 0x6d6f6c);
  o.cara([[-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [w / 2, h, -d / 2], [-w / 2, h, -d / 2]], hex, TIPO.chapa);
  for (const s of [-1, 1]) o.cara([[-w / 2 - 0.4, h - 0.1, s * (d / 2 + 0.5)], [w / 2 + 0.4, h - 0.1, s * (d / 2 + 0.5)], [w / 2 + 0.4, c, 0], [-w / 2 - 0.4, c, 0]], techo, TIPO.chapa);
}
/** Corral de tablas con manga, cepo y cargador. Ocupa unos 30 × 20 m. */
export function corral(o) {
  const M = 0x7b6a55,
    cerco = (x0, z0, x1, z1, h = 1.6) => {
      const L = Math.hypot(x1 - x0, z1 - z0),
        n = Math.max(1, Math.round(L / 2.6));
      for (let k = 0; k <= n; k++) o.caja(x0 + ((x1 - x0) * k) / n, 0, z0 + ((z1 - z0) * k) / n, 0.18, h + 0.15, 0.18, 0x66574a, TIPO.madera);
      for (const y of [0.35, 0.75, 1.15, 1.5]) if (y < h) o.cara([[x0, y, z0], [x1, y, z1], [x1, y + 0.17, z1], [x0, y + 0.17, z0]], M, TIPO.madera);
    };
  cerco(-15, -10, 4, -10);
  cerco(-15, 10, 4, 10);
  cerco(-15, -10, -15, 10);
  cerco(-5, -10, -5, 5);
  cerco(4, -10, 4, -2);
  cerco(4, 2, 4, 10);
  // La manga: dos paredes a 80 cm, y la rampa del cargador al final.
  cerco(4, -2, 7, -0.45);
  cerco(4, 2, 7, 0.45);
  cerco(7, -0.45, 14, -0.45, 1.7);
  cerco(7, 0.45, 14, 0.45, 1.7);
  o.cara([[12, 0, -0.45], [16, 1.1, -0.45], [16, 1.1, 0.45], [12, 0, 0.45]], M, TIPO.madera);
  o.caja(16, 0, 0, 0.3, 1.1, 1.1, M, TIPO.madera);
  o.caja(-10, 0, 0, 0.8, 0.55, 5, 0xa7a39a); // bebedero
  o.caja(9, 2.6, 0, 7, 0.08, 3.4, 0x9aa1a3, TIPO.chapa); // techito de la manga
  for (const [x, z] of [[5.8, -1.5], [5.8, 1.5], [12.2, -1.5], [12.2, 1.5]]) o.caja(x, 0, z, 0.14, 2.6, 0.14, 0x66574a);
}

// ------------------------------------------------------------------ máquinas (la trompa hacia −z)
const MARCAS = [[0x2f6b2c, 0xe0c02c], [0xa52a22, 0xd8d6cc], [0xd9a72a, 0x2a2a28], [0x23506f, 0xd8d6cc]];
const cabina = (o, y, z, w, h, d) => {
  o.caja(0, y, z, w, h, d, 0x24323a, TIPO.vidrio);
  o.caja(0, y + h, z, w + 0.15, 0.14, d + 0.15, 0xe2e0d8);
  for (const s of [-1, 1]) o.caja((s * w) / 2, y + h - 0.02, z - d / 2 - 0.06, 0.3, 0.16, 0.1, 0xfff0cf, TIPO.luz);
};
export function cosechadora(marca) {
  const o = new Obra(),
    [A, B] = MARCAS[marca % MARCAS.length];
  o.caja(0, 1.1, 1.2, 3, 2.2, 6.2, A, 0, true);
  o.caja(0, 3.3, 1.5, 3.2, 0.75, 3.4, A);
  o.caja(0, 3.3, 3.9, 2.4, 0.5, 1.4, 0x33332f);
  cabina(o, 2, -2.6, 2, 1.75, 1.7);
  o.caja(0, 0.75, -3.6, 1.5, 0.9, 2, 0x3a3a36); // embocador
  // Plataforma de 9 m con el molinete.
  o.caja(0, 0.15, -5, 9.2, 0.75, 0.9, A);
  o.cara([[-4.6, 0.12, -6], [4.6, 0.12, -6], [4.6, 0.3, -5], [-4.6, 0.3, -5]], 0x8f9190);
  for (const s of [-1, 1]) o.caja(s * 4.6, 0.1, -5.6, 0.12, 0.9, 2, B);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    o.tubo([-4.4, 0.95 + 0.48 * Math.sin(a), -5.8 + 0.48 * Math.cos(a)], [4.4, 0.95 + 0.48 * Math.sin(a), -5.8 + 0.48 * Math.cos(a)], 0.05, 0.05, B, { lados: 4, tapas: false });
  }
  for (const s of [-1, 1]) {
    o.rueda(s * 1.75, -1.4, 0.98, 0.75, B);
    o.rueda(s * 1.5, 3.3, 0.62, 0.45, B);
  }
  o.tubo([1.5, 3.5, 1.4], [1.7, 4.1, 5.2], 0.2, 0.2, A, { lados: 7 }); // tubo de descarga plegado
  o.caja(0, 1.2, 4.6, 2.2, 1.3, 0.8, 0x33332f);
  return o;
}
export function tractor(marca, o = new Obra(), z0 = 0) {
  const [A, B] = MARCAS[marca % MARCAS.length];
  o.caja(0, 0.95, z0 - 1.35, 0.95, 0.95, 2.4, A);
  o.caja(0, 1, z0 - 2.6, 0.85, 0.75, 0.15, 0x22221f);
  for (const s of [-1, 1]) o.caja(s * 0.3, 1.45, z0 - 2.69, 0.24, 0.16, 0.06, 0xfff0cf, TIPO.luz);
  o.caja(0, 0.7, z0 + 0.6, 1, 0.6, 2.2, 0x33332f);
  cabina(o, 1.5, z0 + 0.6, 1.55, 1.45, 1.5);
  o.tubo([0.62, 1.8, z0 - 0.7], [0.62, 3.1, z0 - 0.7], 0.06, 0.06, 0x2a2a28, { lados: 6 });
  for (const s of [-1, 1]) {
    o.rueda(s * 1.12, z0 + 0.75, 0.94, 0.62, B);
    o.rueda(s * 0.98, z0 - 1.85, 0.64, 0.44, B);
    o.caja(s * 1.12, 1.92, z0 + 0.75, 0.66, 0.08, 1.5, A);
  }
  return o;
}
/** Tractor con tolva autodescargable. */
export function tolva(marca) {
  const o = tractor(marca),
    c = 0xb43a26,
    z = 5.2;
  o.caja(0, 0.75, 2.6, 0.16, 0.16, 2.6, 0x33332f);
  const a = [[-1.6, z - 2.4], [1.6, z - 2.4], [1.6, z + 2.4], [-1.6, z + 2.4]],
    b = [[-0.5, z - 1.2], [0.5, z - 1.2], [0.5, z + 1.2], [-0.5, z + 1.2]];
  for (let k = 0; k < 4; k++) {
    const n = (k + 1) % 4;
    o.cara([[a[k][0], 2.2, a[k][1]], [a[n][0], 2.2, a[n][1]], [a[n][0], 3.3, a[n][1]], [a[k][0], 3.3, a[k][1]]], c);
    o.cara([[b[k][0], 0.85, b[k][1]], [b[n][0], 0.85, b[n][1]], [a[n][0], 2.2, a[n][1]], [a[k][0], 2.2, a[k][1]]], c);
  }
  o.cara([[-1.5, 3.15, z - 2.3], [1.5, 3.15, z - 2.3], [1.5, 3.15, z + 2.3], [-1.5, 3.15, z + 2.3]], 0xc9a45a); // el grano
  o.tubo([1.5, 1, z - 2.2], [2.3, 3.9, z - 2.4], 0.17, 0.17, c, { lados: 7 });
  for (const s of [-1, 1]) o.rueda(s * 1.45, z, 0.86, 0.7, 0xd8d6cc);
  return o;
}
/** Tractor con sembradora de siembra directa. */
export function sembradora(marca) {
  const o = tractor(marca),
    c = [0xc23b22, 0x2f6b2c, 0xd9a72a][marca % 3],
    z = 5.4;
  o.caja(0, 0.6, 3, 0.18, 0.16, 3.4, 0x33332f);
  o.caja(0, 0.65, z, 8.4, 0.22, 0.25, c);
  o.caja(0, 0.65, z + 1.5, 8.4, 0.22, 0.25, c);
  for (const s of [-1, 0, 1]) o.caja(s * 2.75, 1, z + 0.7, 2.5, 0.85, 1, c);
  for (let x = -4; x <= 4; x += 0.8) o.caja(x, 0.05, z + 1.9, 0.1, 0.7, 1, 0x33332f);
  for (const s of [-1, 1]) o.rueda(s * 2.2, z - 0.6, 0.5, 0.35, c);
  return o;
}
/** Pulverizadora autopropulsada, alta, con los botalones abiertos (28 m). */
export function pulverizadora(marca) {
  const o = new Obra(),
    [A, B] = MARCAS[marca % MARCAS.length];
  o.caja(0, 1.7, 0.4, 1.3, 0.35, 5.6, 0x33332f);
  cabina(o, 2, -1.9, 1.6, 1.6, 1.6);
  o.caja(0, 2, 2.6, 1.3, 1, 1.5, A);
  o.tubo([0, 2.75, -0.8], [0, 2.75, 1.7], 0.75, 0.75, 0xe8e6da, { lados: 12 });
  for (const s of [-1, 1]) {
    for (const z of [-1.7, 2.2]) {
      o.caja(s * 1.35, 1, z, 0.18, 0.9, 0.2, A);
      o.rueda(s * 1.35, z, 0.85, 0.32, B);
    }
    for (const y of [1.15, 1.6]) o.tubo([s * 0.6, y, 3.7], [s * 14, y === 1.15 ? 1.1 : 1.2, 3.7], 0.05, 0.04, B, { lados: 4, tapas: false });
    for (let k = 1; k < 9; k++) o.tubo([s * k * 1.5, 1.14, 3.7], [s * (k * 1.5 + 0.75), 1.6 - k * 0.045, 3.7], 0.03, 0.03, B, { lados: 3, tapas: false });
  }
  return o;
}
