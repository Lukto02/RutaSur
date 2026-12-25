// Los árboles plantados por la cobertura (campo.js) mientras no se sabe si llega la foto aérea. Sin navegador.
import { ARBOL, CONSTRUIDO } from "./biomes.js";
/**
 * ¿Cuáles de los árboles plantados por la cobertura quedan cuando llega la foto aérea? El medidor cuenta copas sueltas: en un bosque cerrado, que
 * desde arriba es una mancha pareja y casi negra, sólo ve los bordes. Se decidía por tesela entera y la RP 65, con bosque cerrado en la foto,
 * quedaba con 16 árboles donde había 363. Ahora se decide en cada lugar: donde la foto midió una cantidad parecida manda ella; donde midió muchos
 * menos quedan los plantados, salvo encima de una copa medida o en un claro. plantados, medidos: [{ x, z }]; claro(x, z) (claros).
 */
export function completan(plantados, medidos, claro, { radio = 24, parte = 0.5, junto = 3.2 } = {}) {
  const C = radio / 2,
    llave = (a, b) => a * 65536 + b,
    pone = (l) => {
      const m = new Map();
      for (const t of l) {
        const k = llave(Math.floor(t.x / C), Math.floor(t.z / C));
        m.has(k) ? m.get(k).push(t) : m.set(k, [t]);
      }
      return m;
    },
    P = pone(plantados),
    M = pone(medidos),
    cuenta = (m, t) => {
      let n = 0;
      const a = Math.floor(t.x / C),
        b = Math.floor(t.z / C);
      for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) n += m.get(llave(a + u, b + v))?.length || 0;
      return n;
    },
    memo = new Map(),
    falta = (t) => {
      const k = llave(Math.floor(t.x / C), Math.floor(t.z / C));
      if (!memo.has(k)) memo.set(k, cuenta(M, t) < cuenta(P, t) * parte);
      return memo.get(k);
    },
    encima = (t) => {
      const a = Math.floor(t.x / C),
        b = Math.floor(t.z / C);
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const q of M.get(llave(a + u, b + v)) || []) if (Math.hypot(q.x - t.x, q.z - t.z) < junto) return true;
      return false;
    };
  return plantados.filter((t) => falta(t) && !claro(t.x, t.z) && !encima(t));
}
/**
 * Los claros de verdad de la foto: agua, playa, roca, campo y pasto. tono: { n, luz, grano }, brillo medio y variación de cada celda de 8 m
 * (ortho.worker.js; luz 0: ahí la foto no tiene dato). La referencia es el propio bosque de la tesela, porque cada vuelo tiene su luz: un claro es
 * bastante más brillante, o liso (un potrero). Lo liso y casi negro no cuenta: hay vuelos con zonas enteras tiznadas sin dato (Calamuchita) y en el
 * agua ya no se planta. Devuelve (x, z) => ¿claro?
 */
const NEGRO = 14;
export function claros(tono, plantados, X, Z, S) {
  if (!tono?.luz) return () => false;
  const { n, luz, grano } = tono,
    en = (x, z) => Math.min(n - 1, Math.max(0, Math.floor(((z - Z) / S) * n))) * n + Math.min(n - 1, Math.max(0, Math.floor(((x - X) / S) * n))),
    v = plantados.map((t) => luz[en(t.x, t.z)]).filter((l) => l > NEGRO).sort((a, b) => a - b);
  if (!v.length) return () => false;
  const ref = Math.min(80, Math.max(28, v[Math.floor(v.length * 0.35)])),
    tope = Math.max(ref * 1.8, ref + 26);
  return (x, z) => {
    const k = en(x, z);
    return luz[k] > NEGRO && (luz[k] > tope || grano[k] < 4);
  };
}
/**
 * ¿La copa que midió la foto es en realidad una mata? En el monte, la estepa y la puna una jarilla o un cardón, con su sombra, se ven
 * desde el aire como un árbol: el parque Los Cardones salía tapado de fresnos. La cobertura del suelo (biomes.js, coverAt) sí los distingue:
 * vale como árbol si hay monte a menos de `r` metros o si está en un pueblo (una ruta sola también figura como construida: no alcanza). Sin cobertura, o en zona húmeda, decide la foto.
 */
export const SECOS = new Set(["monte", "estepa", "puna", "altosAndes"]);
export function esMata(claseEn, bioma, x, z, r = 25) {
  if (!SECOS.has(bioma)) return false;
  let dato = false, pueblo = 0;
  for (const [u, v] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
    const c = claseEn(x + u, z + v);
    if (c === ARBOL || (c === CONSTRUIDO && ++pueblo > 3)) return false;
    dato ||= c > 0;
  }
  return dato;
}
/** Saca de la tesela los árboles plantados a la espera de la foto; `tirar(group)` libera las mallas. */
export function soltarBosque(tile, tirar) {
  const q = tile.bosque;
  if (!q) return;
  tile.bosque = null;
  const celdas = new Set(q.cells),
    pies = new Set(q.trees);
  tile.treeCells = (tile.treeCells || []).filter((c) => !celdas.has(c));
  for (const [k, l] of tile.treePosts || []) {
    const quedan = l.filter((p) => !pies.has(p[3]));
    if (quedan.length === l.length) continue;
    if (quedan.length) tile.treePosts.set(k, quedan);
    else tile.treePosts.delete(k);
  }
  tirar(q.group);
}
