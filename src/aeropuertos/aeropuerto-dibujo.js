// Lo que se levanta en un aeropuerto (aeropuerto.js): hangares, terminales, mangas, aviones estacionados, columnas de luz, mangas
// de viento, el cerco y las luces de pista. En pasos, dentro del armado de la tesela; todo junto por material: 5 a 8 mallas.
import * as T from "three";
import { Lote } from "../hitos/hitos-kit.js";
import { NIGHT } from "../vehiculos/models.js";
import { avion } from "./avion.js";
import { dentro, pasosCerco } from "./aeropuerto.js";

const azar = (x, z) => Math.abs(Math.sin(x * 12.99 + z * 78.23) * 43758.55) % 1;
const grados = (c, s) => (Math.atan2(s, c) * 180) / Math.PI; // giro de un Lote que lleva +x hacia (c, s)

// ---------- Cerco ----------
let tejidos = null;
/** Alambre romboidal y barrotes: una textura de 64 px cada una, con transparencia. */
function tejido(aMano) {
  tejidos ??= [false, true].map((barrotes) => {
    const c = Object.assign(document.createElement("canvas"), { width: 64, height: 64 }),
      t = c.getContext("2d");
    t.strokeStyle = t.fillStyle = "#fff";
    if (barrotes) {
      for (let k = 0; k < 4; k++) t.fillRect(k * 16 + 4, 0, 7, 64);
      t.fillRect(0, 4, 64, 5);
      t.fillRect(0, 50, 64, 5);
    } else {
      t.lineWidth = 3.4;
      for (const s of [-1, 1]) for (let k = -64; k < 128; k += 16) t.beginPath(), t.moveTo(k, s > 0 ? 0 : 64), t.lineTo(k + 64, s > 0 ? 64 : 0), t.stroke();
    }
    const map = new T.CanvasTexture(c);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    return new T.MeshLambertMaterial({ map, color: barrotes ? 0x3a6aa8 : 0xaab1b2, transparent: true, side: T.DoubleSide, depthWrite: false });
  });
  return tejidos[aMano ? 1 : 0];
}
const ALTO = 2.3;

// ---------- Luces ----------
// Puntos con tamaño mínimo en pantalla: una baliza de 20 cm a 500 m no llega a un píxel. De día no se dibujan.
const balizas = new T.ShaderMaterial({
  uniforms: { noche: NIGHT },
  vertexShader: `attribute vec3 color; varying vec3 vColor; uniform float noche;
void main(){
  vec4 m=modelViewMatrix*vec4(position,1.);
  gl_Position=noche<.05?vec4(2.,2.,2.,1.):projectionMatrix*m;
  gl_PointSize=clamp(1100./max(1.,-m.z),3.,11.);
  vColor=color*noche*clamp(1.25+m.z/3200.,.25,1.);
}`,
  fragmentShader: `varying vec3 vColor;
void main(){
  float r=length(gl_PointCoord-.5)*2.;
  float a=pow(max(0.,1.-r),1.6)+smoothstep(.45,.2,r);
  gl_FragColor=vec4(vColor*a*1.5,1.);
}`,
  blending: T.AdditiveBlending,
  transparent: true,
  depthWrite: false,
});
const LUZ = { blanca: [1, 0.93, 0.78], amarilla: [1, 0.7, 0.2], verde: [0.1, 1, 0.45], roja: [1, 0.12, 0.08], azul: [0.12, 0.3, 1] };

/** Lo de esta tesela, en pasos. alto: el terreno nivelado; calle(x, z): si pasa una calle; pone: recibe cada malla. Devuelve { lamparas }. */
export function* dibujarAeropuerto(aero, { X, Z, S, clave, alto, calle, pone }) {
  const en = (x, z) => x >= X && x < X + S && z >= Z && z < Z + S,
    aep = aero.id === "aep",
    choques = [],
    lamparas = [];
  // Cerco.
  const tramos = [];
  yield* pasosCerco(aero, { X, Z, S }, calle, tramos);
  choques.push(...tramos);
  let obra = new Lote();
  const listo = (sombra) => {
    for (const m of obra.mallas(sombra)) pone(m);
    obra = new Lote();
  };
  if (tramos.length) {
    // Por zonas de 640 m, así lo de atrás no se dibuja.
    const zonas = new Map(),
      h0 = aep ? 0.45 : 0.05,
      color = aep ? 0x2f5b94 : 0x8f9698;
    let n = 0;
    for (const [a, b, u, v] of tramos) {
      const k = Math.floor(a / 640) + "," + Math.floor(b / 640);
      if (!zonas.has(k)) zonas.set(k, { p: [], uv: [], n: [] });
      const q = zonas.get(k),
        y0 = alto(a, b) + h0,
        y1 = alto(u, v) + h0,
        L = Math.hypot(u - a, v - b),
        nx = -(v - b) / L,
        nz = (u - a) / L;
      q.p.push(a, y0, b, u, y1, v, u, y1 + ALTO, v, a, y0, b, u, y1 + ALTO, v, a, y0 + ALTO, b);
      const w = aep ? 4 : 6,
        t = aep ? 1 : 4.6;
      q.uv.push(0, 0, w, 0, w, t, 0, 0, w, t, 0, t);
      for (let e = 0; e < 6; e++) q.n.push(nx, 0, nz);
      const g = grados((u - a) / L, (v - b) / L);
      if (!aep || n % 2) obra.caja(a, y0 - h0 - 0.2, b, 0.09, ALTO + h0 + 0.45, 0.09, color, { giro: g });
      if (aep) obra.caja((a + u) / 2, Math.min(y0, y1) - h0 - 0.2, (b + v) / 2, L, h0 + 0.2, 0.28, 0xb4b1a8, { giro: g });
      if (++n % 40 === 0) yield 1;
    }
    for (const q of zonas.values()) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(q.p, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(q.n, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(q.uv, 2));
      g.computeBoundingSphere();
      const m = new T.Mesh(g, tejido(aep));
      m.receiveShadow = true;
      m.renderOrder = 4;
      m.userData.far = 420;
      pone(m);
      yield 1;
    }
    listo(false);
    yield 1;
  }
  // Hangares y terminales.
  for (const e of aero.edificios) {
    if (!en(e.r.x, e.r.z) || aero.aMano(e)) continue;
    if (e.tipo === "hangares") hangar(obra, aero, e, alto);
    else aero.despejar(e, Object.assign((x, z, m) => calle(x, z, m, true), { alto: calle.alto })), yield* terminal(obra, aero, e, alto, calle);
    yield 1;
  }
  for (const [x, z, h] of aep ? [] : aero.torres) if (en(x, z)) torre(obra, x, alto(x, z), z, h || 24);
  // Las mangas: el puente telescópico de la terminal al avión.
  for (const p of aero.mangas) {
    if (!en(...p[0])) continue;
    const y = alto(...p[0]),
      color = aep ? 0xd9a520 : 0xc3cbd0;
    for (let k = 1; k < p.length; k++) {
      const [a, b] = p[k - 1],
        [u, v] = p[k],
        L = Math.hypot(u - a, v - b);
      if (L < 1) continue;
      const g = grados((u - a) / L, (v - b) / L);
      obra.caja((a + u) / 2, y + 3.7, (b + v) / 2, L + 1.4, 2.6, 2.7, color, { giro: g });
      obra.caja((a + u) / 2, y + 4.7, (b + v) / 2, L * 0.86, 0.9, 2.76, 0x20303a, { giro: g, mat: "vidrio" });
      for (let s = 1.2; s < L; s += 2.4) obra.caja(a + ((u - a) * s) / L, y + 3.66, b + ((v - b) * s) / L, 0.14, 2.7, 2.84, 0x9b7a1c, { giro: g });
    }
    const [u, v] = p.at(-1);
    obra.cilindro(u, y, v, 0.35, 0.35, 3.8, 0x8d9499, { lados: 8 });
    obra.caja(u, y, v, 2.6, 0.9, 1.1, 0x3a4045);
    choques.push([u, v, u, v, 1.2]);
    yield 1;
  }
  listo(true);
  yield 1;
  // Aviones, con algún carrito al lado.
  for (const o of aero.puestos) {
    if (o.vacio || !en(...o.C)) continue;
    const y = alto(...o.C) + 0.03,
      giro = grados(-o.tz, o.tx), // de (tx, tz) al rumbo de la nariz
      ejecutivo = o.largo < 20,
      e = ejecutivo ? 0.45 : o.largo / 38;
    // Alguna guía de estacionamiento cae sobre un camino del predio: ahí no para nadie.
    if ([-0.5, -0.25, 0, 0.25, 0.5].some((f) => calle(o.C[0] + o.tx * o.largo * f, o.C[1] + o.tz * o.largo * f, 2.5) || calle(o.C[0] - o.tz * o.largo * f * 0.9, o.C[1] + o.tx * o.largo * f * 0.9, 1))) continue;
    const      solido = avion(obra, { x: o.x, y, z: o.z, giro, escala: e, pintura: Math.floor(azar(o.z, o.x) * 97), ejecutivo });
    const P = (dx, dz) => [o.x - o.tz * dx - o.tx * dz, o.z + o.tx * dx - o.tz * dz];
    for (const [z0, z1, dx, r] of solido) choques.push([...P(dx * e, z0 * e), ...P(dx * e, z1 * e), r * e]);
    yield 1;
    if (ejecutivo) continue;
    const carro = (dx, dz, w, h, d, color, g = 0) => {
      const [a, b] = P(dx, dz);
      obra.caja(a, y + 0.35, b, w, h, d, color, { giro: giro + g });
      obra.caja(a, y, b, w * 0.8, 0.4, d * 0.85, 0x22262a, { giro: giro + g });
      choques.push([a, b, a, b, Math.min(w, d) / 2]);
    };
    if (o.azar < 0.5) carro(5.4, 9, 2.2, 1.7, 4.6, 0xe9e6dd, 90), carro(6.5, 14, 1.5, 1, 2.4, 0xd8b21c), carro(6.5, 17, 1.5, 1.2, 2.4, 0x4a5b66), carro(6.5, 20, 1.5, 1.2, 2.4, 0x4a5b66);
    else carro(-7, 27, 2.4, 2.5, 7, 0xf0f1ee, 20), carro(5.5, 5, 1.7, 1.2, 3, 0xd8b21c, 70);
    if (obra.triangulos > 14000) listo(true);
    yield 1;
  }
  listo(true);
  yield 1;
  // Columnas de luz de las plataformas, en el borde y contra los edificios.
  for (const p of aero.plataformas) {
    let area = 0;
    p.forEach(([a, b], k) => (area += a * p[(k + 1) % p.length][1] - p[(k + 1) % p.length][0] * b));
    if (Math.abs(area) < 16000) continue;
    const s = Math.sign(area);
    let falta = 40;
    for (let k = 0; k < p.length; k++) {
      const [a, b] = p[k],
        [u, v] = p[(k + 1) % p.length],
        L = Math.hypot(u - a, v - b);
      for (; falta < L; falta += 95) {
        const x = a + ((u - a) * falta) / L + ((v - b) / L) * 4 * s,
          z = b + ((v - b) * falta) / L - ((u - a) / L) * 4 * s;
        if (!en(x, z) || aero.borde(x, z) < 2 || aero.borde(x, z, "pista") < 90 || aero.enEdificio(x, z, 1.5) || calle(x, z)) continue;
        const y = alto(x, z);
        obra.cilindro(x, y - 0.3, z, 0.34, 0.16, 20.3, 0xb9bfc2, { lados: 8 });
        const g = grados((u - a) / L, (v - b) / L);
        obra.caja(x, y + 19.4, z, 4.2, 0.35, 0.5, 0x8a9196, { giro: g });
        for (const o of [-1.5, -0.5, 0.5, 1.5]) obra.caja(x + ((u - a) / L) * o, y + 19.75, z + ((v - b) / L) * o, 0.75, 0.6, 0.35, 0xfff3d6, { giro: g, mat: "luz", foco: 1 });
        lamparas.push(x, y + 13, z);
        choques.push([x, z, x, z, 0.35]);
      }
      falta -= L;
      yield 1;
    }
  }
  // Manga de viento, cerca de cada cabecera.
  for (const q of aero.pistas) {
    if (q.desp || !aero.firme) continue;
    for (const s of [330, q.L - 330]) {
      const l = [-1, 1].find((l) => aero.borde(q.a[0] + q.tx * s - q.tz * l * (q.w / 2 + 38), q.a[1] + q.tz * s + q.tx * l * (q.w / 2 + 38)) > 15);
      if (!l || q.L < 900) continue;
      const x = q.a[0] + q.tx * s - q.tz * l * (q.w / 2 + 38),
        z = q.a[1] + q.tz * s + q.tx * l * (q.w / 2 + 38);
      if (!en(x, z)) continue;
      const y = alto(x, z);
      obra.cilindro(x, y - 0.2, z, 0.08, 0.06, 6.2, 0xe8e8e4, { lados: 6 });
      for (let k = 0; k < 5; k++) {
        const g = new T.CylinderGeometry(0.42 - k * 0.055, 0.42 - (k + 1) * 0.055, 0.72, 10, 1, true).rotateZ(Math.PI / 2 - 0.35).translate(0.4 + k * 0.68, 5.8 - k * 0.24, 0);
        obra.malla(g, k % 2 ? 0xf2f2ee : 0xe8641b, { x, y, z, giro: 35 });
      }
      choques.push([x, z, x, z, 0.1]);
    }
  }
  listo(true);
  yield 1;
  // Balizas.
  const pos = [],
    col = [],
    luz = (x, z, c, h = 0.35) => {
      if (en(x, z)) pos.push(x, alto(x, z) + h, z), col.push(...LUZ[c]);
    };
  for (const q of aero.pistas) {
    if (q.s > 1) continue;
    const P = (s, o) => [q.a[0] + q.tx * s - q.tz * o, q.a[1] + q.tz * s + q.tx * o];
    for (let s = 0; s <= q.L; s += 60) for (const l of [-1, 1]) luz(...P(s, l * (q.w / 2 + 1)), s < 600 || s > q.L - 600 ? "amarilla" : "blanca");
    if (!q.desp) for (const s of [-2, q.L + 2]) for (let o = -q.w / 2; o <= q.w / 2; o += 3) luz(...P(s, o), "verde");
    // El PAPI: cuatro luces al costado, dos y dos.
    if (!q.desp && q.L > 1200) for (const s of [300, q.L - 300]) for (let k = 0; k < 4; k++) luz(...P(s, q.w / 2 + 16 + k * 9), k < 2 ? "roja" : "blanca", 0.7);
    yield 1;
  }
  if (aero.firme)
    for (const q of aero.rodajes) {
      let falta = 10;
      for (let k = 1; k < q.e.length; k++) {
        const [a, b] = q.e[k - 1],
          [u, v] = q.e[k],
          L = Math.hypot(u - a, v - b) || 1;
        for (; falta < L; falta += 30)
          for (const l of [-1, 1]) {
            const x = a + ((u - a) * falta) / L - ((v - b) / L) * l * (q.w / 2 + 0.8),
              z = b + ((v - b) * falta) / L + ((u - a) / L) * l * (q.w / 2 + 0.8);
            if (aero.borde(x, z) > 0.2) luz(x, z, "azul");
          }
        falta -= L;
      }
      yield 1;
    }
  if (pos.length) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    const m = new T.Points(g, balizas);
    m.renderOrder = 6;
    pone(m);
  }
  aero.chocan(clave, choques);
  return { lamparas };
}

const CHAPAS = [0xc9ced0, 0xb4bcc0, 0xd9d8d0, 0xa9b6bd, 0xc7c2b4];
/** Hangar de techo curvo, con los portones hacia la plataforma. */
function hangar(o, aero, e, alto) {
  const { r } = e,
    y = alto(r.x, r.z),
    libre = [[r.c, r.s, r.hw], [-r.c, -r.s, r.hw], [-r.s, r.c, r.hd], [r.s, -r.c, r.hd]].map(([a, b, d]) => [a, b, d, aero.borde(r.x + a * (d + 9), r.z + b * (d + 9))]).sort((p, q) => p[3] - q[3])[0],
    [fx, fz, D] = libre,
    W = D === r.hw && Math.abs(fx * r.c + fz * r.s) > 0.5 ? r.hd : r.hw,
    giro = grados(-fz, fx),
    H = e.h || Math.min(13, Math.max(6.5, W * 0.42)),
    color = CHAPAS[Math.floor(azar(r.x - aero.x, r.z - aero.z) * CHAPAS.length)];
  if (r.llena < 0.7) {
    o.prisma(e.p.map(([a, b]) => [a - r.x, b - r.z]), y - 0.3, H + 0.3, color, { x: r.x, z: r.z });
    return;
  }
  const P = (dx, dz) => [r.x - fz * dx - fx * dz, r.z + fx * dx - fz * dz], // dx a la derecha del que mira al frente, -dz adelante
    caja = (dx, h, dz, w, a, d, c, m) => { const [x, z] = P(dx, dz); o.caja(x, y + h, z, w, a, d, c, { giro, ...m }); };
  caja(0, -0.3, 0, W * 2, H + 0.3, D * 2, color);
  // Techo: tantas naves como entren de unos 35 m.
  const naves = Math.max(1, Math.round((W * 2) / 38)),
    w = (W * 2) / naves,
    sube = Math.min(4, w * 0.1);
  for (let k = 0; k < naves; k++) {
    const arco = [];
    for (let a = 0; a <= 8; a++) arco.push([(a / 8 - 0.5) * w, Math.sin((a / 8) * Math.PI) * sube]);
    const f = new T.Shape(arco.map((p) => new T.Vector2(...p))),
      g = new T.ExtrudeGeometry(f, { depth: D * 2 + 0.8, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -D - 0.4),
      [x, z] = P(-W + w * (k + 0.5), 0);
    o.malla(g, k % 2 ? 0xd4d8d9 : 0xe0e2e1, { x, y: y + H, z, giro });
    // Portones corredizos: hojas con costillas; algunos, abiertos.
    const u = -W + w * (k + 0.5),
      hojas = Math.max(3, Math.round(w / 7)),
      a = (w - 2.4) / hojas,
      abierto = azar(r.x + k * 7 - aero.x, r.z - aero.z) > 0.55;
    caja(u, 0, -D - 0.03, w - 2, H * 0.86, 0.1, abierto ? 0x23292e : 0x6f7d86);
    for (let h = 0; h < hojas; h++) {
      const dx = u - (w - 2.4) / 2 + a * (h + 0.5);
      if (abierto && h > 0 && h < hojas - 1) continue;
      caja(dx, 0, -D - 0.16, a - 0.12, H * 0.84, 0.12, h % 2 ? 0x8b9aa3 : 0x97a5ad);
      caja(dx, H * 0.6, -D - 0.24, a * 0.7, 0.9, 0.04, 0x26333c, { mat: "vidrio" });
    }
  }
  caja(0, H * 0.88, -D - 0.12, W * 2, 0.5, 0.2, 0x3f5568);
}

/** Terminal: el contorno de OSM, vidriada, con alero, marquesina y el nombre del lado de la calle. */
function* terminal(o, aero, e, alto, calle) {
  const { r, p } = e,
    y = Math.min(...p.map((q) => alto(...q))),
    alta = e.h || (r.hw * r.hd * 4 > 3000 ? 11 : 7.5),
    centro = (q) => q.map(([a, b]) => [a - r.x, b - r.z]);
  let area = 0;
  p.forEach(([a, b], k) => (area += a * p[(k + 1) % p.length][1] - p[(k + 1) % p.length][0] * b));
  const s = Math.sign(area);
  const B = e.pasa ? 5 + Math.max(e.piso ?? -Infinity, ...p.map((q) => alto(...q))) - y : 0; // una calle lo cruza por abajo: la planta baja, sólo donde no pasa
  if (B)
    for (const [a, b, u, v] of e.pasa) {
      const L = Math.hypot(u - a, v - b);
      o.caja((a + u) / 2, y - 0.4, (b + v) / 2, L, B + 0.4, 0.3, 0xd7dbdc, { giro: grados((u - a) / L, (v - b) / L) });
      for (let h = 0.7; h + 2.4 < B; h += 3.2) o.caja((a + u) / 2, y + h, (b + v) / 2, L - 0.4, 2.4, 0.4, 0x7d9fae, { giro: grados((u - a) / L, (v - b) / L), mat: "vidrio", foco: 0.12 });
    }
  const H = Math.max(alta, B && B + 3.5);
  o.prisma(centro(p), y - 0.4 + (B && B + 0.4), H + 0.4 - (B && B + 0.4), 0xd7dbdc, { x: r.x, z: r.z });
  // La membrana gris del techo y los equipos de aire: blanco parejo, desde arriba era un papel recortado.
  o.prisma(centro(p), y + H, 0.08, 0x8b9498, { x: r.x, z: r.z });
  for (let i = -r.hw + 9; i < r.hw - 6; i += 22)
    for (let j = -r.hd + 8; j < r.hd - 5; j += 18) {
      const x = r.x + i * r.c - j * r.s,
        z = r.z + i * r.s + j * r.c;
      if (![[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([a, b]) => dentro(p, x + a, z + b))) continue;
      const k = Math.abs(Math.round(i * 3 + j * 7)) % 4;
      if (k) o.caja(x, y + H, z, 2 + k, 1 + 0.3 * k, 2.2, [0xb4babc, 0xa3abae, 0xc2c6c6][k - 1], { giro: grados(r.c, r.s) });
    }
  let frente = null;
  for (let k = 0; k < p.length; k++) {
    const [a, b] = p[k],
      [u, v] = p[(k + 1) % p.length],
      L = Math.hypot(u - a, v - b);
    if (L < 5) continue;
    const c = (u - a) / L,
      z = (v - b) / L,
      nx = z * s,
      nz = -c * s,
      g = grados(-nz, nx), // el frente de la pared (-z del Lote) hacia afuera
      mx = (a + u) / 2,
      mz = (b + v) / 2,
      pared = (t, h, sale, w, a2, d, color, m) => o.caja(mx + c * t + nx * sale, y + h, mz + z * t + nz * sale, w, a2, d, color, { giro: g, ...m });
    pared(0, B + 0.7, 0.05, L - 1, H - 2.3 - B, 0.14, 0x7d9fae, { mat: "vidrio", foco: 0.12 });
    pared(0, H - 0.9, 0.5, L + 1, 0.9, 1.2, 0x8f9aa1);
    const n = Math.max(1, Math.round(L / 6));
    for (let q = 0; q <= n; q++) pared(-L / 2 + (L * q) / n, B, 0.12, 0.28, H - 0.9 - B, 0.3, 0xeef0f0);
    pared(0, Math.max(B, H * 0.45), 0.1, L - 1, 0.25, 0.2, 0xeef0f0);
    const lejos = aero.borde(mx + nx * 6, mz + nz * 6);
    if (lejos > 14 && L > (frente?.L ?? 14)) frente = { L, mx, mz, nx, nz, g, pared };
    yield 1;
  }
  if (!frente) return;
  const { L, mx, mz, nx, nz, g, pared } = frente;
  // La marquesina, sólo si no cae sobre la calle.
  const w = Math.min(L * 0.8, 70);
  if (![-0.5, 0, 0.5].some((t) => calle(mx - nz * t * w + nx * 5, mz + nx * t * w + nz * 5))) {
    pared(0, 4, 2.6, w, 0.35, 5, 0xe9ebeb);
    for (let t = -w / 2 + 2; t < w / 2; t += 9) pared(t, 0, 4.4, 0.35, 4, 0.35, 0x9aa3a8);
    pared(0, 3.96, 2.6, w * 0.9, 0.06, 0.4, 0xfff0cf, { mat: "luz", foco: 1 });
  }
  const nombre = aero.nombre.replace(/ (Internacional|Nacional|Metropolitano)/g, "") || "Aeropuerto",
    ancho = Math.min(L * 0.7, nombre.length * 1.05);
  if (aero.edificios.every((q) => q.tipo !== "terminales" || q.r.hw * q.r.hd * q.r.llena <= r.hw * r.hd * r.llena)) o.cartel(nombre, mx + nx * 1.4, y + H + 0.9, mz + nz * 1.4, ancho, 1.7, { giro: g, color: "#1d3b57", luz: 0.35 });
}
function torre(o, x, y, z, h) {
  o.cilindro(x, y - 0.3, z, 3.2, 2.6, h - 6 + 0.3, 0xd3d3cc, { lados: 12 });
  o.cilindro(x, y + h - 6, z, 2.8, 5, 1.6, 0xb9bcba, { lados: 12 });
  o.cilindro(x, y + h - 4.4, z, 4.6, 5.3, 2.8, 0x2f4c5a, { lados: 12, mat: "vidrio" });
  o.cilindro(x, y + h - 1.6, z, 5.7, 5.4, 0.6, 0xe3e4e0, { lados: 12 });
  o.cilindro(x, y + h - 1, z, 0.1, 0.05, 5, 0xc4422e, { lados: 5 });
}
