// Lugares hechos a mano (monumentos, plazas, edificios conocidos): dónde van, qué lugar reservan y con qué se choca.
// Sin three.js ni navegador: lo usan world.js y las pruebas. El modelo de cada uno se arma recién al acercarse (hitos-vista.js).
//
// Cada zona tiene dos archivos: hitos/<zona>.js con las fichas (livianas, se cargan siempre) y hitos/<zona>-modelos.js con
// la geometría (se baja sola cuando hay uno cerca). Ficha:
//   id, nombre, provincia, lat, lon (centro), rumbo (grados: hacia dónde mira el frente), alto (m),
//   radio (m a los que se empieza a ver; hasta 2.500), cerca (m: de ahí para adentro va el modelo completo; 160 si falta),
//   mirador: [lat, lon] en una calle desde donde se lo ve (ahí se aparece desde el menú; mira hacia el lugar),
//   huella: [{ x, z, w, d, giro }] lo que ocupa: ahí no van casas, árboles ni cercos y el piso queda plano,
//   choques: [{ x, z, w, d, giro } | { x, z, r }] lo sólido,
//   plano: false si no hay que aplanar el terreno; talud: metros en que se empalma con el de alrededor (12),
//   nivel: altura (m) donde va el cero del modelo; si falta, el suelo del centro (los puentes: el agua, no el lecho),
//   arboles: [[x, z, radio, especie de foliage.js, tinte]] los planta world.js con los demás (LOD, sombra y choque del tronco),
//   faroles: [[x, z]] alumbran el piso de noche; el farol lo dibuja el modelo,
//   menu: false si no va en la lista de lugares del menú (los docks y las grúas de Puerto Madero),
//   fuente: de dónde salen las medidas.
// Ejes del lugar, en metros: x a la derecha del que mira hacia donde mira el frente, y arriba, -z hacia el frente. giro en grados,
// horario visto de arriba, igual que rumbo.
import { box } from "./collide.js";
import { closest } from "./physics.js";
import cabaCentro from "./hitos/caba-centro.js";
import puertoMadero from "./hitos/puerto-madero.js";
import cabaNorte from "./hitos/caba-norte.js";
import centroLitoral from "./hitos/centro-litoral.js";
import cuyoNoa from "./hitos/cuyo-noa.js";
import patagoniaNea from "./hitos/patagonia-nea.js";
import escobar from "./hitos/escobar.js";
import aeroparque from "./hitos/aeroparque.js";

const zona = (nombre, fichas) => fichas.map((f) => ({ ...f, zona: nombre }));
export const HITOS = [
  ...zona("caba-centro", cabaCentro),
  ...zona("puerto-madero", puertoMadero),
  ...zona("caba-norte", cabaNorte),
  ...zona("centro-litoral", centroLitoral),
  ...zona("cuyo-noa", cuyoNoa),
  ...zona("patagonia-nea", patagoniaNea),
  ...zona("escobar", escobar),
  ...zona("aeroparque", aeroparque),
];
const RAD = Math.PI / 180;
/** Rumbo (rad) desde el mirador hacia el lugar. */
export const mirar = ({ lat, lon, mirador: [a, b] }) => Math.atan2((lon - b) * Math.cos(lat * RAD), lat - a);

export class Hito {
  /** x, z: el centro en el mundo; k: unidades del mundo por metro. */
  constructor(ficha, { x, z, k = 1 }) {
    Object.assign(this, { ficha, x, z, k });
    this.h = ficha.rumbo * RAD;
    this.c = Math.cos(this.h);
    this.s = Math.sin(this.h);
    this.nivel = null;
    const cajas = (lista) => lista.map((q) => {
      const [px, pz] = this.punto(q.x, q.z),
        a = this.h + (q.giro || 0) * RAD;
      return q.r ? { x: px, z: pz, r: q.r * k } : { x: px, z: pz, c: Math.cos(a), s: Math.sin(a), hw: (q.w * k) / 2, hd: (q.d * k) / 2 };
    });
    this.lotes = cajas(ficha.huella || []);
    this.solidos = cajas(ficha.choques || []);
    this.reach = Math.max(1, ...[...this.lotes, ...this.solidos].map((q) => Math.hypot(q.x - x, q.z - z) + (q.r || Math.hypot(q.hw, q.hd))));
  }
  punto(x, z) {
    return [this.x + (x * this.c - z * this.s) * this.k, this.z + (x * this.s + z * this.c) * this.k];
  }
  /** Distancia al borde de lo que ocupa (negativa, adentro). */
  borde(x, z) {
    let d = 1e3;
    for (const q of this.lotes) {
      const a = x - q.x,
        b = z - q.z;
      d = Math.min(d, q.r ? Math.hypot(a, b) - q.r : Math.max(Math.abs(a * q.c + b * q.s) - q.hw, Math.abs(b * q.c - a * q.s) - q.hd));
    }
    return d;
  }
  /** Marcas para `sites` de world.js, con la misma cara que una estación (forecourt.js). */
  marcas(X, Z, S) {
    const out = [],
      edge = (x, z) => this.borde(x, z);
    for (const q of this.lotes) {
      const hw = q.r || q.hw,
        hd = q.r || q.hd,
        n = Math.max(1, Math.ceil((2 * hw) / 25)),
        m = Math.max(1, Math.ceil((2 * hd) / 25)),
        c = q.c ?? 1,
        s = q.s ?? 0;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          const a = ((i + 0.5) / n - 0.5) * 2 * hw,
            b = ((j + 0.5) / m - 0.5) * 2 * hd,
            x = q.x + a * c - b * s,
            z = q.z + a * s + b * c;
          if (q.r && Math.hypot(a, b) > q.r) continue;
          if (x > X - 60 && x < X + S + 60 && z > Z - 60 && z < Z + S + 60) out.push({ x, z, pista: this, taller: true, aw: 14, ad: 14, edge, yardEdge: edge, hit: () => false });
        }
    }
    return out;
  }
  /** El terreno con el lugar aplanado. crudo(x, z): el de antes. */
  altura(x, z, crudo) {
    const y = crudo(x, z);
    if (this.ficha.plano === false || Math.abs(x - this.x) > this.reach + 40 || Math.abs(z - this.z) > this.reach + 40) return y;
    const T = this.ficha.talud ?? 12,
      e = this.borde(x, z);
    if (e >= T) return y;
    this.nivel ??= crudo(this.x, this.z);
    if (e <= 0) return this.nivel;
    const t = e / T;
    return this.nivel + (y - this.nivel) * t * t * (3 - 2 * t);
  }
  obstacles(x, z, R, out) {
    if (Math.abs(x - this.x) > this.reach + R + 1 || Math.abs(z - this.z) > this.reach + R + 1) return;
    for (const q of this.solidos)
      if (Math.hypot(x - q.x, z - q.z) < (q.r || Math.hypot(q.hw, q.hd)) + R + 1) {
        if (q.r) out.push([q.x, q.z, q.x, q.z, q.r]);
        else box(out, q.x, q.z, q.c, q.s, q.hw, q.hd);
      }
  }
  hit(x, z) {
    for (const q of this.solidos) if (!q.r && Math.abs((x - q.x) * q.c + (z - q.z) * q.s) < q.hw && Math.abs((z - q.z) * q.c - (x - q.x) * q.s) < q.hd) return true;
    const out = [];
    this.obstacles(x, z, 1.1, out);
    return out.some((e) => closest(x, z, e).d < 1.1 + e[4]);
  }
}

/** Una capa del mapa sin lo que cae adentro de un lugar: el espejo de una fuente entraba como laguna y cavaba 2,7 m. */
export const fueraDeHitos = (hitos, fn) => (p, r, tipo) => {
  // Entero adentro: un río que pasa por un lugar (un puente, un puerto) queda.
  const q = r[0] || [];
  if (!(q.length > 2 && hitos.some((h) => q.every((v) => h.borde(v[0], v[1]) < 0)))) fn(p, r, tipo);
};
/** Los árboles propios de cada lugar (`arboles` de la ficha) sumados a los de la tesela [X, X + S). */
export function conArboles(lista, hitos, [X, Z, S]) {
  const mios = [];
  for (const h of hitos)
    for (const [a, b, radius, species, tinte] of h.ficha.arboles || []) {
      const [x, z] = h.punto(a, b);
      if (x >= X && x < X + S && z >= Z && z < Z + S) mios.push({ x, z, radius, species, tinte, color: [0.24, 0.31, 0.16], forest: 0, lean: [0, 0] });
    }
  return mios.length ? [...lista, ...mios] : lista;
}
/** Las luces de la tesela [x, y, z, ...] con los faroles de los lugares (`faroles` de la ficha: [x, z], a 6 m: más arriba que el farol, que si no quema el piso). */
export function conFaroles(luces, hitos, height, [X, Z, S]) {
  const mias = [];
  for (const h of hitos)
    for (const f of h.ficha.faroles || []) {
      const [x, z] = h.punto(...f);
      if (x >= X && x < X + S && z >= Z && z < Z + S) mias.push(x, height(x, z) + 6, z);
    }
  return mias.length ? [...(luces || []), ...mias] : luces;
}

/** Los lugares de este mundo que tocan la tesela; los deja en `world.hitos` (una sola vez cada uno). */
export function hitosCerca(world, project, X, Z, S, lista = HITOS) {
  world.hitos ??= [];
  const out = [];
  for (const f of lista) {
    const [u, v] = project(f.lat, f.lon),
      x = (u - world.x) * world.size,
      z = (v - world.z) * world.size;
    if (x < X - 700 || x > X + S + 700 || z < Z - 700 || z > Z + S + 700) continue;
    let h = world.hitos.find((h) => h.ficha === f);
    if (!h) world.hitos.push((h = new Hito(f, { x, z, k: (world.size * 16384) / (40075017 * Math.cos(f.lat * RAD)) })));
    out.push(h);
  }
  return out;
}
