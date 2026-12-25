// El campo trabajado de una tesela: qué hay en cada lote según la zona y el mes (cultivos.js), los mantos e hileras (cultivos-malla.js), los
// invernaderos y parques solares de OpenStreetMap, los cascos con galpón y corral, las silobolsas (campo-piezas.js) y las máquinas
// (labores.js). Lo que crece solo (monte, matas, rocas) y los rodeos siguen en campo.js, que se llama desde acá con los lotes ya repartidos.
// Los datos de OSM los lee rural-datos.js.
import * as T from "three";
import { box } from "../fisica/collide.js";
import { CULTIVO, PASTO, ARBUSTO, DESNUDO, ARBOL, CONSTRUIDO, AGUA, wcClass, gridAngle, hash, pick, rasterRings } from "../vegetacion/biomes.js";
import { zonaDe, lotear, estado, labor, follaje, mesDelJuego, HILERAS } from "./cultivos.js";
import { mantoSteps, calles, alcance } from "./cultivos-malla.js";
import { campo, zoned, build } from "./campo.js";
import { HOJA } from "../vegetacion/especies.js";
import { plantParts } from "../vegetacion/foliage.js";
import { Obra, naves, nave, panel, silobolsa, galpon, corral, tramos } from "./campo-piezas.js";
import { Labores } from "./labores.js";
import { dibujo } from "../graficos/graficos.js";

const RUTAS = new Set(["motorway", "trunk", "primary", "secondary"]);
const G = 256,
  APAGADO = /[?&]cultivos=0/.test(globalThis.location?.search || ""); // para comparar con y sin
const PERMANENTE = ["olivo", "vid", "citrico", "pepita", "carozo", "nogal", "yerba"];
// Montes e hileras: distancia entre filas y entre plantas, ancho y alto de la copa, a qué altura del piso arranca, color y tronco.
const PLANTA = {
  vid: { fila: 2.5, paso: 6, w: 0.5, h: 1.5, y: 1.05 },
  olivo: { fila: 6.5, paso: 4.6, w: 3.5, h: 3.1, y: 0.8, color: 0x7f8a72, tronco: 0.42 },
  citrico: { fila: 6.2, paso: 3.8, w: 3.7, h: 3.4, y: 0.35, color: 0x3f6d2f, tronco: 0.35 },
  pepita: { fila: 4.2, paso: 3, w: 3, h: 3.3, y: 0.7, color: 0x5f8040, tronco: 0.25 },
  carozo: { fila: 5.2, paso: 3.8, w: 3.3, h: 2.9, y: 0.75, color: 0x5a7c3a, tronco: 0.3 },
  nogal: { fila: 9.5, paso: 8.5, w: 6.4, h: 6, y: 1.8, color: 0x5d7c3e, tronco: 0.6 },
  yerba: { fila: 3.2, paso: 2.2, w: 2, h: 1.9, y: 0.15, color: 0x3d6a30 },
};
const CERCA = 110,
  AFUERA = 154, // lo que puede crecer un lote (alcance)
  COPA = { flor: 0xdccdca, otoño: 0xb08a40, pelado: 0x8a7a66 };
const MAX_HILERAS = 7000,
  MAX_ALAMOS = 1700,
  MAX_NAVES = 1100,
  MAX_PANELES = 9000;

// Fracción de unos en la ventana de (2R + 1)² alrededor de cada celda.
export function densidad(a, G, R) {
  const W = G + 1,
    I = new Uint32Array(W * W),
    out = new Float32Array(G * G);
  for (let y = 0; y < G; y++) for (let x = 0, f = 0; x < G; x++) (f += a[y * G + x] ? 1 : 0), (I[(y + 1) * W + x + 1] = I[y * W + x + 1] + f);
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      const x0 = Math.max(0, x - R), x1 = Math.min(G, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(G, y + R + 1);
      out[y * G + x] = (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((x1 - x0) * (y1 - y0));
    }
  return out;
}

/** El campo de la tesela, entero. o: lo de `campo` más { suelo, vias, casas, ocupado: [{ ring, box }], datos, capital }. wait(): pausa. */
export async function rural(tile, o, wait) {
  const { X, Z, S, bioma: b, i, j } = o,
    suelo = o.suelo || o.height,
    group = tile.group,
    vivo = () => !group.userData.dead;
  if (APAGADO || !tile.cover || o.capital) return campo(tile, o);
  const corre = async (pasos) => {
    let t = performance.now();
    for (;;) {
      const q = pasos.next();
      if (q.done) return q.value;
      if (performance.now() - t > 5) {
        await wait();
        if (!vivo()) return null;
        t = performance.now();
      }
    }
  };
  const px = S / G,
    cx = X + S / 2,
    cz = Z + S / 2,
    datos = o.datos || { invernaderos: [], solares: [], frutales: [] },
    [lat, lon] = o.ll(cx, cz),
    zona = zonaDe(lat, lon, b.base || b.id),
    mes = mesDelJuego(),
    base = (i * 73856093) ^ (j * 19349663);
  // Clase por píxel de ~9 m, la misma de campo.js.
  const cls = new Uint8Array(G * G),
    paso = tile.cover.n / G;
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) cls[y * G + x] = wcClass(tile.cover.classes[y * paso * tile.cover.n + x * paso]);
  // Montes frutales, viñedos y yerbales dibujados: WorldCover los da como arbusto, pasto o árboles.
  const que = new Uint8Array(G * G),
    frutales = [...datos.frutales.map((f) => [f.que, [f.ring]]), ...(o.forests || []).filter((f) => f.sub === "vineyard").map((f) => ["vid", f.rings])];
  for (const [q, rings] of frutales) {
    const n = q === "te" ? 9 : q ? PERMANENTE.indexOf(q) + 1 : 10;
    rasterRings(rings, que, n, X, Z, px, G);
  }
  for (let p = 0; p < G * G; p++) if (que[p] && [ARBUSTO, PASTO, DESNUDO, ARBOL].includes(cls[p])) cls[p] = CULTIVO;
  // En las chacras y oasis bajo riego el satélite da los frutales como árboles.
  const riego = zona.nombre.startsWith("frutales") || b.oasis,
    monteOSM = new Uint8Array(G * G);
  rasterRings((o.forests || []).filter((f) => f.sub !== "vineyard").flatMap((f) => f.rings), monteOSM, 1, X, Z, px, G);
  if (riego) for (let p = 0; p < G * G; p++) if (cls[p] === ARBOL && !monteOSM[p]) cls[p] = CULTIVO;
  // Yerba y té: el satélite los confunde con pasto y matorral. Los cinturones hortícolas, lo mismo, y OSM tiene pocos invernaderos fuera de La
  // Plata. En esas zonas todo lo abierto se reparte en lotes, y una parte queda de potrero.
  const quintas = zona.nombre.startsWith("quintas");
  let mezcla = zona.mezcla;
  if (quintas || mezcla[0][0] === "yerba" || mezcla[0][0] === "te") {
    // En los cinturones hortícolas, sólo cerca (unos 200 m) de algo sembrado o de un invernadero de verdad: si no, el monte y los potreros de
    // Maschwitz salían llenos de invernaderos (23/12).
    const hay = new Uint8Array(G * G);
    if (quintas) {
      for (const q of datos.invernaderos) rasterRings([q.ring], hay, 1, X, Z, px, G);
      for (let p = 0; p < G * G; p++) if (cls[p] === CULTIVO) hay[p] = 1;
    }
    const cerca = quintas ? densidad(hay, G, 22) : null;
    for (let p = 0; p < G * G; p++) if ((cls[p] === PASTO || cls[p] === ARBUSTO || cls[p] === DESNUDO) && (!cerca || cerca[p] > 0.1)) cls[p] = CULTIVO;
    mezcla = [...mezcla, ["pastura", (quintas ? 0.7 : 0.15) * mezcla.reduce((s, q) => s + q[1], 0)]];
  }
  // Donde manda lo sembrado, el satélite deja huecos de pasto o tierra adentro de los lotes: se cierran si más de un tercio de los 230 m de
  // alrededor es cultivo.
  if (!["pastura", "alfalfa"].includes(zona.mezcla[0][0])) {
    const W = G + 1,
      A = new Uint32Array(W * W),
      R = 12;
    for (let y = 0; y < G; y++) for (let x = 0, f = 0; x < G; x++) (f += cls[y * G + x] === CULTIVO ? 1 : 0), (A[(y + 1) * W + x + 1] = A[y * W + x + 1] + f);
    for (let y = 0; y < G; y++)
      for (let x = 0; x < G; x++) {
        const c = cls[y * G + x];
        if (c !== PASTO && c !== DESNUDO && c !== ARBUSTO) continue;
        const a = Math.max(0, x - R),
          d = Math.min(G, x + R + 1),
          e = Math.max(0, y - R),
          f = Math.min(G, y + R + 1);
        if (A[f * W + d] - A[e * W + d] - A[f * W + a] + A[e * W + a] > (d - a) * (f - e) * 0.34) cls[y * G + x] = CULTIVO;
      }
  }
  await wait();
  // Donde no va nada: casas (con su patio), lo que tiene otro uso, estaciones, invernaderos y paneles de OSM.
  const fijo = new Uint8Array(G * G);
  const tapa = (x, z, R) => {
    for (let gz = Math.floor((z - R - Z) / px); gz <= Math.floor((z + R - Z) / px); gz++)
      for (let gx = Math.floor((x - R - X) / px); gx <= Math.floor((x + R - X) / px); gx++) if (gx >= 0 && gz >= 0 && gx < G && gz < G) fijo[gz * G + gx] = 1;
  };
  for (const h of o.casas || []) tapa(h.x, h.z, 8 + Math.sqrt(h.area || 100) / 2);
  for (const s of o.sites || []) tapa(s.x, s.z, Math.max(s.aw || 15, s.ad || 15) + 8);
  rasterRings([], fijo, 1, X, Z, px, G);
  for (const q of o.ocupado || []) rasterRings([q.ring], fijo, 1, X, Z, px, G);
  for (const q of datos.invernaderos) rasterRings([q.ring], fijo, 1, X, Z, px, G);
  const solar = new Uint8Array(G * G);
  for (const q of datos.solares) rasterRings([q], fijo, 1, X, Z, px, G), rasterRings([q], solar, 1, X, Z, px, G);
  for (let p = 0; p < G * G; p++) if (cls[p] === AGUA || cls[p] === CONSTRUIDO) fijo[p] = 1;
  const tapado = (x, z) => {
    const a = Math.floor((x - X) / px),
      c = Math.floor((z - Z) / px);
    return a >= 0 && c >= 0 && a < G && c < G && fijo[c * G + a] === 1;
  };
  // Metros a la calle más cercana (chaflán de dos pasadas); `ruta`, a las que se andan de verdad.
  const calle = new Uint8Array(G * G);
  const mapa = (roads) => {
    const dist = new Float32Array(G * G).fill(1e5);
    for (const q of roads) {
      const L = Math.hypot(q[2] - q[0], q[3] - q[1]) || 1;
      for (let t = 0; t <= L; t += px / 2) {
        const a = Math.floor((q[0] + ((q[2] - q[0]) * t) / L - X) / px),
          c = Math.floor((q[1] + ((q[3] - q[1]) * t) / L - Z) / px);
        if (a >= 0 && c >= 0 && a < G && c < G) (dist[c * G + a] = 0), (calle[c * G + a] = 1);
      }
    }
    for (const s of [1, -1])
      for (let n = 0; n < G * G; n++) {
        const p = s > 0 ? n : G * G - 1 - n,
          x = p % G,
          y = (p - x) / G,
          mira = (dx, dy, k) => {
            const u = x + dx * s,
              v = y + dy * s;
            if (u >= 0 && v >= 0 && u < G && v < G) dist[p] = Math.min(dist[p], dist[v * G + u] + k * px);
          };
        mira(-1, 0, 1), mira(0, -1, 1), mira(-1, -1, 1.414), mira(1, -1, 1.414);
      }
    return (x, z) => dist[Math.min(G - 1, Math.max(0, Math.floor((z - Z) / px))) * G + Math.min(G - 1, Math.max(0, Math.floor((x - X) / px)))];
  };
  const lejos = mapa(o.roads);
  await wait();
  const ruta = mapa(o.roads.filter((r) => RUTAS.has(r[5]))),
    // Qué se planta primero: lo que se ve desde una ruta; una callecita vale un tercio.
    vista = (x, z) => Math.min(ruta(x, z), 3 * lejos(x, z));
  await wait();
  if (!vivo()) return;
  const metido = calles(o.roads, o.vias);
  let rgb = null;
  if (o.sat)
    try {
      const ctx = new OffscreenCanvas(G, G).getContext("2d", { willReadFrequently: true });
      ctx.drawImage(o.sat, 0, 0, G, G);
      rgb = ctx.getImageData(0, 0, G, G).data;
    } catch {}
  const L = lotear({ cls, rgb, calle, fijo, G, S, angulo: gridAngle(o.roads.filter((r) => Math.hypot(r[2] - r[0], r[3] - r[1]) > 30)), lado: zona.lote, mezcla, semilla: (base >>> 0) % 100003 });
  await wait();
  const mundo = (u, v) => [cx + u * L.ca - v * L.sa, cz + u * L.sa + v * L.ca];
  // Lo que dice OSM de cada lote manda sobre el sorteo.
  const perm = zona.mezcla.filter(([c]) => HILERAS.has(c));
  for (const q of L.lotes) {
    const cuenta = new Uint16Array(11);
    let n = 0;
    for (let a = 0.1; a < 1; a += 0.2)
      for (let c = 0.1; c < 1; c += 0.2) {
        const [x, z] = mundo(q.u0 + (q.u1 - q.u0) * a, q.v0 + (q.v1 - q.v0) * c),
          p = Math.floor((z - Z) / px) * G + Math.floor((x - X) / px);
        if (x < X || z < Z || x >= X + S || z >= Z + S) continue;
        n++;
        cuenta[que[p]]++;
      }
    const m = cuenta.indexOf(Math.max(...cuenta.slice(1)), 1);
    if (m > 0 && cuenta[m] > n * 0.45) q.cultivo = m === 9 ? "te" : m === 10 ? (perm.length ? pick(perm, q.u) : lat > -33 ? "citrico" : "carozo") : PERMANENTE[m - 1];
    q.lejos = Math.min(...[[0, 0], [0.5, 0], [1, 0], [0, 0.5], [0.5, 0.5], [1, 0.5], [0, 1], [0.5, 1], [1, 1]].map(([a, c]) => {
      const [x, z] = mundo(q.u0 + (q.u1 - q.u0) * a, q.v0 + (q.v1 - q.v0) * c);
      return x < X || z < Z || x > X + S || z > Z + S ? 1e5 : lejos(x, z);
    }));
  }
  const secano = zona.lote[1] > 420,
    adentro = (x, z) => x > X + 2 && z > Z + 2 && x < X + S - 2 && z < Z + S - 2,
    // Un rectángulo girado como los lotes, entero en tierra libre: sin casas, calles ni desnivel.
    entra = (x, z, w, d, a, holgura = 1) => {
      const c = Math.cos(a),
        s = Math.sin(a);
      let lo = Infinity,
        hi = -Infinity;
      // Un punto cada 6 m a lo sumo: con cinco por lado, en el recorrido de una máquina entraba una calle entera entre dos.
      const n = Math.max(2, Math.ceil(w / 6)),
        m = Math.max(2, Math.ceil(d / 6));
      for (let p = 0; p <= n; p++)
        for (let q = 0; q <= m; q++) {
          const u = (p / n - 0.5) * w,
            v = (q / m - 0.5) * d,
            A = x + u * c - v * s,
            B = z + u * s + v * c;
          if (!adentro(A, B) || tapado(A, B) || (metido(A, B)?.d ?? -99) > -holgura) return null;
          const y = suelo(A, B);
          lo = Math.min(lo, y);
          hi = Math.max(hi, y);
        }
      return { lo, hi };
    };
  const O = new Obra(),
    solidos = [],
    arboles = [],
    molinos = [],
    trabajos = [],
    stats = { zona: zona.nombre, mes: +mes.toFixed(2), lotes: L.lotes.length, cultivos: {} };
  // ---------------------------------------------------------------- máquinas: a lo sumo una por tesela, y no en todas
  const lotes = [],
    estados = [];
  let maquinas = 0;
  for (const q of L.lotes) {
    const t = q.lejos < 260 && !HILERAS.has(q.cultivo) && maquinas < 1 ? labor(q.cultivo, mes, q.u, q.v) : null,
      w = q.u1 - q.u0,
      d = q.v1 - q.v0,
      largo = Math.max(w, d),
      ancho = Math.min(w, d);
    stats.cultivos[q.cultivo] = (stats.cultivos[q.cultivo] || 0) + 1;
    const pone = (c, e) => (lotes.push(c), estados.push(e));
    if (!t || largo < 150 || ancho < 90 || q.lleno < 0.7 || hash(base + q.u * 1e6) > (t === "cosecha" ? 0.3 : 0.05)) {
      pone(q, estado(q.cultivo, mes, q.u, q.v));
      continue;
    }
    const porU = w >= d,
      a = L.angulo + (porU ? 0 : Math.PI / 2);
    // Cosecha: el lote partido en dos, con la máquina en el corte; las otras dan vueltas en el medio.
    const vuelta = t === "pulverizada" ? 34 : t === "cosecha" ? 20 : 22,
      f = 0.35 + 0.3 * q.v,
      corte = (porU ? q.v0 : q.u0) + ancho * f,
      medio = t === "cosecha" ? corte - 6.2 - vuelta / 2 : corte;
    const [x, z] = porU ? mundo((q.u0 + q.u1) / 2, medio) : mundo(medio, (q.v0 + q.v1) / 2),
      L1 = largo - 34,
      ok = entra(x, z, L1 + 8, vuelta + 10, a, 3);
    if (!ok) {
      pone(q, estado(q.cultivo, mes, q.u, q.v));
      continue;
    }
    if (t === "cosecha") {
      const pie = [0, 0.25, 0.5, 0.75, 1, 1.5, 2].map((k) => estado(q.cultivo, (mes - k + 12) % 12, q.u, q.v)).find((e) => e && ["seco", "maduro", "capullo"].includes(e.etapa)),
        cortado = estado(q.cultivo, (mes + 0.6) % 12, q.u, q.v);
      pone({ ...q, ...(porU ? { v0: corte - 3, corte: "v" } : { u0: corte - 3, corte: "u" }) }, pie || estado(q.cultivo, mes, q.u, q.v));
      pone({ ...q, ...(porU ? { v1: corte + 1 } : { u1: corte + 1 }) }, cortado);
    } else pone(q, estado(q.cultivo, mes, q.u, q.v));
    trabajos.push({ tipo: t, marca: Math.floor(q.u * 40) % 4, x, z, a, largo: L1, ancho: vuelta, fase: q.v * 900 });
    maquinas++;
  }
  L.lotes = lotes;
  await wait();
  const alcanza = alcance({ lotes: L, metido, lejos, X, Z, S });
  // ---------------------------------------------------------------- cascos y puestos: galpón, tinglado, corral con manga, molino y monte
  if (secano && !["selva", "delta"].includes(b.id))
    for (const q of L.lotes) {
      if (solidos.length > 12 || q.lejos > 200 || hash(base * 3 + q.u * 1e6) > 0.2) continue;
      const A = L.angulo;
      let va = null;
      for (const [e, f] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const u = e ? q.u1 - 46 : q.u0 + 46,
          v = f ? q.v1 - 38 : q.v0 + 38,
          [x, z] = mundo(u, v),
          l = lejos(x, z);
        if (l < 45 || l > 190 || q.u1 - q.u0 < 130 || q.v1 - q.v0 < 110) continue;
        const r = entra(x, z, 84, 68, A, 2);
        if (r && r.hi - r.lo < 1.3 && (!va || l < va.l)) va = { x, z, l, y: r.lo };
      }
      if (!va) continue;
      const c = L.ca,
        s = L.sa,
        P = (u, v) => [va.x + u * c - v * s, va.z + u * s + v * c],
        color = [0xb4b9b8, 0x8fa08e, 0xc9c4b4, 0xa3a9ab][Math.floor(q.v * 4)];
      const pone = (u, v, w, d, f, solido = true) => {
        const [x, z] = P(u, v);
        O.en(x, suelo(x, z) - 0.12, z, A);
        f();
        if (solido) solidos.push({ x, z, c, s, w: w / 2, d: d / 2 });
      };
      pone(-22, -14, 20, 12, () => galpon(O, 20, 12, 4.8, { hex: color }));
      if (q.u > 0.35) pone(4, -16, 24, 9, () => galpon(O, 24, 9, 4.2, { abierto: true, techo: 0x9b7f6c }), false);
      pone(8, 14, 0, 0, () => corral(O), false);
      for (const [u0, v0, u1, v1] of [[-15, -10, 4, -10], [-15, 10, 4, 10], [-15, -10, -15, 10], [4, -10, 4, 10], [4, -0.45, 14, -0.45], [4, 0.45, 14, 0.45]]) solidos.push({ seg: [...P(8 + u0, 14 + v0), ...P(8 + u1, 14 + v1)] });
      const m = P(-24, 12);
      molinos.push({ x: m[0], z: m[1], sinRodeo: true });
      // Monte de reparo: eucaliptos en dos filas del lado del pampero (sur y oeste), más algún paraíso contra el galpón.
      const sur = c * 1 >= 0 ? 1 : -1;
      for (let k = 0; k < 2; k++) {
        for (let u = -40; u <= 40; u += 5.5) arboles.push([...P(u + k * 2.7, sur * (29 + k * 4.6)), "eucalipto", 3.6]);
        for (let v = -28; v <= 24; v += 5.5) arboles.push([...P(-sur * (37 + k * 4.4), v + k * 2.7), "eucalipto", 3.5]);
      }
      arboles.push([...P(-8, -3), "paraiso", 3.4], [...P(-30, -1), "paraiso", 3]);
      tapa(va.x, va.z, 34);
      (stats.cascos ||= []).push(o.ll(va.x, va.z).map((v) => +v.toFixed(5)));
    }
  // ---------------------------------------------------------------- silobolsas en lo cosechado, contra la punta del lote
  if (secano)
    lotes.forEach((q, k) => {
      const e = estados[k];
      if (!e || !["rastrojo", "barbecho"].includes(e.etapa) || q.lejos > 320 || hash(base * 5 + q.v * 1e6) > 0.34 || ["algodon", "cana"].includes(q.cultivo)) return;
      const porU = q.u1 - q.u0 >= q.v1 - q.v0,
        n = 1 + Math.floor(q.u * 4),
        L1 = 48 + 14 * q.v,
        a = L.angulo + (porU ? 0 : Math.PI / 2);
      for (let r = 0; r < n; r++) {
        const at = 14 + r * 4.6,
          al = 18 + L1 / 2,
          [x, z] = porU ? mundo(q.u0 + al, q.v0 + at) : mundo(q.u0 + at, q.v0 + al);
        if (!entra(x, z, L1, 3.4, a, 2)) continue;
        O.en(x, Math.min(suelo(x, z), suelo(x + Math.cos(a) * L1 * 0.4, z + Math.sin(a) * L1 * 0.4), suelo(x - Math.cos(a) * L1 * 0.4, z - Math.sin(a) * L1 * 0.4)) - 0.05, z, a);
        silobolsa(O, L1);
        solidos.push({ x, z, c: Math.cos(a), s: Math.sin(a), w: L1 / 2 - 1, d: 1.3 });
        (stats.bolsas ||= []).push(o.ll(x, z).map((v) => +v.toFixed(5)));
      }
    });
  await wait();
  // ---------------------------------------------------------------- invernaderos: los de OSM y, en los cinturones hortícolas, los lotes que tocan
  let azarN = base >>> 0;
  const azar = () => (azarN = (1664525 * azarN + 1013904223) >>> 0) / 4294967296,
    todas = [];
  // Los de OSM ya están en `fijo`: se mira sólo la calle y las casas de verdad.
  const enCasa = (x, z) => (o.casas || []).some((h) => Math.abs(h.x - x) < 14 && Math.abs(h.z - z) < 14);
  const agrega = (ring, entero, propio) => {
    for (const q of naves(ring, entero, azar)) {
      const c = Math.cos(q.a),
        s = Math.sin(q.a);
      if (!adentro(q.x, q.z)) continue;
      const pts = [];
      for (let k = 0, n = Math.ceil(q.largo / 6); k <= n; k++) for (const v of [-1, 1]) { const u = (2 * k) / n - 1; pts.push([q.x + (u * q.largo * c) / 2 - (v * q.ancho * s) / 2, q.z + (u * q.largo * s) / 2 + (v * q.ancho * c) / 2]); }
      // OSM lo dibujó pegado a la calle: alcanza con que no la pise.
      if (pts.some(([x, z]) => (metido(x, z)?.d ?? -99) > (propio ? -2 : 4.5) || (propio && tapado(x, z)))) continue;
      if (enCasa(q.x, q.z)) continue;
      todas.push({ ...q, lejos: lejos(q.x, q.z), ys: pts.map(([x, z]) => suelo(x, z)) });
    }
  };
  for (const q of datos.invernaderos) agrega(q.ring, q.entero, false);
  stats.invernaderosOSM = todas.length;
  lotes.forEach((q) => {
    if (q.cultivo !== "invernadero" || q.lejos > 700) return;
    const m = 5;
    agrega([mundo(q.u0 + m, q.v0 + m), mundo(q.u1 - m, q.v0 + m), mundo(q.u1 - m, q.v1 - m), mundo(q.u0 + m, q.v1 - m)], false, true);
  });
  todas.sort((p, q) => p.lejos - q.lejos);
  todas.length = Math.min(todas.length, MAX_NAVES);
  for (const q of todas) {
    O.en(q.x, Math.min(...q.ys) - 0.05, q.z, q.a);
    // En los de flores de Escobar y La Plata las lámparas quedan prendidas de noche: uno de cada doce.
    nave(O, q.largo, q.ancho, { capilla: q.capilla, pared: q.pared + Math.max(...q.ys) - Math.min(...q.ys), hex: [0xdfe6e2, 0xd2dbd6, 0xe6e8e0, 0xc7d0c8][(q.k + q.j) % 4], prendido: hash(Math.round(q.x) * 31 + Math.round(q.z)) < 0.08 });
    solidos.push({ x: q.x, z: q.z, c: Math.cos(q.a), s: Math.sin(q.a), w: q.largo / 2, d: q.ancho / 2 });
  }
  stats.naves = todas.length;
  await wait();
  // ---------------------------------------------------------------- parques solares
  let paneles = 0;
  for (const ring of datos.solares) {
    const zs = ring.map((q) => q[1]);
    for (let z = Math.max(Z, Math.min(...zs)) + 6; z < Math.min(Z + S, Math.max(...zs)) - 4 && paneles < MAX_PANELES; z += 8.5)
      for (const [a, c] of tramos(ring, 1, 0, z))
        for (let x = Math.max(a + 6, Math.ceil((a + 6) / 26) * 26); x + 24 < c - 6 && paneles < MAX_PANELES; x += 26) {
          const m = x + 12;
          if (!adentro(m, z) || (metido(m, z)?.d ?? -99) > -14) continue;
          O.en(m, suelo(m, z), z, 0);
          panel(O, 24);
          if (lejos(m, z) < 60) solidos.push({ x: m, z, c: 1, s: 0, w: 12, d: 1.6 });
          if (++paneles % 200 === 0) await wait();
        }
  }
  stats.paneles = paneles;
  if (!vivo()) return;
  // ---------------------------------------------------------------- hileras y cortinas de álamos
  const P = build(),
    pie = [];
  let vueltas = 0;
  for (let k = 0; k < lotes.length; k++) {
    const q = lotes[k],
      e = estados[k];
    if (!e || !PLANTA[q.cultivo] || q.lejos > CERCA) continue;
    const D = PLANTA[q.cultivo],
      porU = q.u1 - q.u0 >= q.v1 - q.v0,
      [a0, a1, b0, b1] = porU ? [q.u0, q.u1, q.v0, q.v1] : [q.v0, q.v1, q.u0, q.u1];
    for (let v = b0 + 5 - AFUERA; v < b1 - 4 + AFUERA; v += D.fila) {
      for (let u = a0 + 6 + D.paso / 2 - AFUERA; u < a1 - 5 + AFUERA - D.paso / 2; u += D.paso) {
        const [x, z] = porU ? mundo(u, v) : mundo(v, u);
        if (!adentro(x, z)) continue;
        const l = vista(x, z),
          fuera = u < a0 + 5 || u > a1 - 5 || v < b0 + 4 || v > b1 - 4;
        if (l > CERCA || (fuera && !(porU ? alcanza(q, u, v) : alcanza(q, v, u))) || tapado(x, z) || !L.siembra(x - cx, z - cz) || (metido(x, z)?.d ?? -99) > -D.paso / 2) continue;
        pie.push({ x, z, l, c: q.cultivo, e: e.etapa, a: L.angulo + (porU ? 0 : Math.PI / 2), n: hash(Math.round(x * 3) * 7919 + Math.round(z * 3)) });
      }
      if (++vueltas % 24 === 0) await wait();
    }
  }
  // Primero lo que se ve desde la calle. Más atrás de `corte`, en vez de árboles sueltos, las copas de las filas (cultivos-malla.js, `copa`).
  pie.sort((p, q) => p.l - q.l);
  const corte = pie.length > MAX_HILERAS ? pie[MAX_HILERAS].l : CERCA;
  pie.length = Math.min(pie.length, MAX_HILERAS);
  lotes.forEach((q, k) => {
    const D = PLANTA[q.cultivo],
      e = estados[k];
    if (!D || !e) return;
    const color = COPA[e.etapa] || (q.cultivo === "vid" ? 0x6f9040 : D.color);
    estados[k] = { ...e, copa: { h: q.cultivo === "vid" ? 2 : D.y + D.h * 0.92, tono: color, desde: (x, z) => vista(x, z) > corte } };
  });
  await wait();
  // ---------------------------------------------------------------- mantos
  const manto = await corre(mantoSteps({ lotes: L, estados, X, Z, S, suelo, metido, fijo: tapado, lejos, alcanza, alambrados: secano || zona.nombre === "secano" }));
  if (!manto || !vivo()) return;
  Object.assign(stats, { celdas: manto.celdas, plantas: manto.plantas });
  const vid = [],
    copas = [],
    troncos = [];
  for (const q of pie) {
    const D = PLANTA[q.c],
      y = suelo(q.x, q.z);
    if (q.c === "vid") {
      const g = 0.82 + 0.22 * q.n,
        [r1, g1, b1, h] = q.e === "pelado" ? [0.95 * g, 0.62 * g, 0.5 * g, 0.75] : q.e === "otoño" ? [(1.7 + q.n) * g, 1.05 * g, 0.45 * g, 1.35] : [g + (q.n < 0.12 ? 0.2 : 0), g, g * 0.95, D.h];
      const tono = new T.Color(Math.min(1, r1 / 2), Math.min(1, g1 / 2), Math.min(1, b1 / 2));
      vid.push({ x: q.x, y: y + D.y, z: q.z, sx: D.paso + 0.1, sy: h, sz: D.w, yaw: -q.a, color: tono.getHex(), k: 2 });
      troncos.push({ x: q.x - (Math.cos(q.a) * D.paso) / 2, y: y - 0.1, z: q.z - (Math.sin(q.a) * D.paso) / 2, sx: 0.24, sy: 1.95, color: 0xb8ab98 });
      continue;
    }
    const s = 0.86 + 0.28 * q.n,
      color = q.e === "flor" ? 0xe8d6d8 : q.e === "otoño" ? (q.n < 0.5 ? 0xb58a3a : 0xa8653a) : q.e === "pelado" ? 0x7d6b58 : D.color,
      f = q.e === "pelado" ? 0.72 : 1;
    copas.push({ x: q.x, y: y + D.y + (D.h * s) / 2, z: q.z, sx: D.w * s * f, sy: D.h * s * f, yaw: q.n * 6.28, color, k: 1.25, marca: plantParts.marca(HOJA.menuda) });
    if (D.tronco) troncos.push({ x: q.x, y: y - 0.1, z: q.z, sx: D.tronco, sy: D.y + D.h * 0.4, color: 0xa39482 });
  }
  // Álamos en el borde de las chacras de los oasis: contra el viento, en fila apretada.
  if (b.oasis || zona.nombre.startsWith("chacras") || zona.nombre.startsWith("frutales")) {
    const tupido = zona.nombre.startsWith("frutales") ? 0.85 : zona.nombre.startsWith("chacras") ? 0.55 : 0.32,
      al = [];
    for (const q of lotes)
      for (const [n, u0, v0, u1, v1] of [[1, q.u0, q.v0, q.u1, q.v0], [2, q.u0, q.v0, q.u0, q.v1]]) {
        if (hash(base + n * 97 + q.u * 1e6) > tupido) continue;
        const D = Math.hypot(u1 - u0, v1 - v0);
        for (let t = 4; t < D - 4; t += 2.6) {
          const [x, z] = mundo(u0 + ((u1 - u0) * t) / D, v0 + ((v1 - v0) * t) / D);
          if (!adentro(x, z) || tapado(x, z) || (metido(x, z)?.d ?? -99) > -1.5) continue;
          al.push([x, z, "alamo", 1.5 + 0.5 * hash(Math.round(x * 5) + Math.round(z * 5) * 131), lejos(x, z)]);
        }
      }
    al.sort((p, q) => p[4] - q[4]);
    al.length = Math.min(al.length, MAX_ALAMOS);
    arboles.push(...al);
  }
  stats.hileras = pie.length;
  await wait();
  if (!vivo()) return;
  // Desde acá todo junto, sin pausas: world.js toma lo que se agregó al grupo para compilarlo antes de mostrarlo.
  const enPie = [];
  lotes.forEach((q, k) => estados[k]?.h > 0.2 && enPie.push(q));
  const libre = (x, z) => {
    const a = x - cx,
      c = z - cz,
      u = a * L.ca + c * L.sa,
      v = -a * L.sa + c * L.ca;
    return !tapado(x, z) && !enPie.some((q) => u > q.u0 - 2 && u < q.u1 + 2 && v > q.v0 - 2 && v < q.v1 + 2) && !lotes.some((q, k) => HILERAS.has(q.cultivo) && u > q.u0 && u < q.u1 && v > q.v0 && v < q.v1);
  };
  const antes = new Set(group.children);
  // Va antes que el monte: ningún árbol adentro de un invernadero o un galpón.
  const andando = (tile.rural = new Rural(new Labores(group, trabajos, suelo), solidos, manto.cercos));
  const info = campo(tile, { ...o, cls, rural: { libre, arboles, molinos, lotes: L, arbol: (x, z) => !andando.hit(x, z, 2.6) && !solar[Math.min(G - 1, Math.max(0, Math.floor((z - Z) / px))) * G + Math.min(G - 1, Math.max(0, Math.floor((x - X) / px)))] && !trabajos.some((t) => enPaso(t, x, z)) } });
  const ajenas = new Set(group.children.filter((m) => !antes.has(m) && !andando.labores.grupos.includes(m)));
  for (const m of manto.mallas) group.add(m);
  if (!O.vacia) {
    const m = O.malla();
    m.userData.cull = true;
    group.add(m);
  }
  zoned(group, P.vine, P.vineMat, vid, { far: 300 });
  // Sin sombra propia: eran hasta 100 dibujos más. La da el piso del monte, que va más oscuro (cultivos-malla.js).
  zoned(group, plantParts.clump, plantParts.leaves, copas, { far: 420 });
  zoned(group, P.palmTrunk, P.trunkMat, troncos, { far: 100 });
  andando.mallas = group.children.filter((m) => !antes.has(m) && !ajenas.has(m)); // para medir (survey/campo.mjs)
  stats.maquinas = trabajos.map((t) => t.tipo).join();
  stats.trabajos = trabajos.map((t) => o.ll(t.x, t.z).map((v) => +v.toFixed(5)));
  if (info?.stats) info.stats.rural = stats;
  return info;
}

// Si (x, z) está en el recorrido de una máquina, con lo que ocupa (la pulverizadora, sus botalones de 14 m).
function enPaso(t, x, z) {
  const c = Math.cos(t.a),
    s = Math.sin(t.a),
    a = x - t.x,
    b = z - t.z,
    m = t.tipo === "pulverizada" ? 18 : 9;
  return Math.abs(a * c + b * s) < t.largo / 2 + m && Math.abs(-a * s + b * c) < t.ancho / 2 + m;
}
/** Lo que queda andando en la tesela: las máquinas y lo que choca. */
class Rural {
  constructor(labores, solidos, cercos) {
    this.labores = labores;
    this.grilla = new Map();
    const suma = (x0, z0, x1, z1, q) => {
      for (let a = Math.floor(x0 / 64); a <= Math.floor(x1 / 64); a++)
        for (let c = Math.floor(z0 / 64); c <= Math.floor(z1 / 64); c++) {
          const k = a * 100003 + c;
          this.grilla.has(k) ? this.grilla.get(k).push(q) : this.grilla.set(k, [q]);
        }
    };
    for (const q of solidos) {
      if (q.seg) {
        const [a, b, u, v] = q.seg;
        suma(Math.min(a, u), Math.min(b, v), Math.max(a, u), Math.max(b, v), q);
        continue;
      }
      const R = Math.hypot(q.w, q.d);
      suma(q.x - R, q.z - R, q.x + R, q.z + R, q);
    }
    for (const c of cercos) suma(Math.min(c[0], c[2]), Math.min(c[1], c[3]), Math.max(c[0], c[2]), Math.max(c[1], c[3]), { seg: c });
  }
  update(x, z, limite) {
    this.labores.update(x, z, limite);
  }
  obstacles(x, z, R, out) {
    const visto = new Set();
    for (let a = Math.floor((x - R) / 64); a <= Math.floor((x + R) / 64); a++)
      for (let c = Math.floor((z - R) / 64); c <= Math.floor((z + R) / 64); c++)
        for (const q of this.grilla.get(a * 100003 + c) || []) {
          if (visto.has(q)) continue;
          visto.add(q);
          if (q.seg) {
            const [p, r, u, v] = q.seg;
            if (Math.min(p, u) - R < x && Math.max(p, u) + R > x && Math.min(r, v) - R < z && Math.max(r, v) + R > z) out.push([p, r, u, v, 0.06]);
          } else if (Math.hypot(q.x - x, q.z - z) < R + Math.hypot(q.w, q.d)) box(out, q.x, q.z, q.c, q.s, q.w, q.d);
        }
    this.labores.obstacles(x, z, R, out);
  }
  hit(x, z, m = 1) {
    return (this.grilla.get(Math.floor(x / 64) * 100003 + Math.floor(z / 64)) || []).some((q) => {
      if (q.seg) return false;
      const a = x - q.x,
        b = z - q.z;
      return Math.abs(a * q.c + b * q.s) < q.w + m && Math.abs(-a * q.s + b * q.c) < q.d + m;
    });
  }
}
