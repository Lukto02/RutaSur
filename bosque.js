// Los árboles plantados por la cobertura (campo.js) mientras no se sabe si llega la foto aérea. Sin navegador.
/**
 * ¿La foto midió árboles como para reemplazar los plantados por la cobertura? En el bosque cerrado o con la foto a medio
 * llegar mide unos pocos: ahí se quedan los plantados. medidos: cuántos vio la foto.
 */
export const fotoAlcanza = (medidos, plantados) => medidos >= plantados * 0.4;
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
