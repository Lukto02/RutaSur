// Índice de los GeoParquet de GlobalBuildingAtlas, guardado en public/gba/ (lo arma survey/gba-indice.mjs). Para saber qué
// pedazo bajar hacían falta tres pedidos en fila (tamaño, cola y pie del archivo: 0,6 MB y 4 s) antes de pedir el primer edificio.
// Se guarda sólo lo que usa gba.js: la caja de cada grupo de filas y dónde están la altura y el contorno.
export const COLUMNS = ["height", "geometry"];
const BIG = "n"; // los enteros de 64 bits de hyparquet van como texto: "123n"
const pack = (v) => (typeof v === "bigint" ? v + BIG : v);
const unpack = (v) => (typeof v === "string" && /^-?\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v);
const stat = (g, path) => g.columns.find((c) => c.meta_data.path_in_schema.join(".") === path).meta_data.statistics;

/** Las cajas de los grupos: [{ start, end, x0, x1, y0, y1 }], en grados. */
export function boxesOf(metadata) {
  let start = 0;
  return metadata.row_groups.map((g) => {
    const rows = Number(g.num_rows),
      box = {
        start,
        end: start + rows,
        x0: Number(stat(g, "bbox.xmin").min_value),
        x1: Number(stat(g, "bbox.xmax").max_value),
        y0: Number(stat(g, "bbox.ymin").min_value),
        y1: Number(stat(g, "bbox.ymax").max_value),
      };
    start += rows;
    return box;
  });
}
/** El pie del archivo reducido a un objeto que entra en JSON. */
export function shrink(metadata, byteLength) {
  const list = boxesOf(metadata);
  const columns = COLUMNS.map((name) => {
    const all = metadata.row_groups.map((g) => {
      const { statistics, size_statistics, key_value_metadata, ...meta } = g.columns.find(
        (c) => c.meta_data.path_in_schema.join(".") === name,
      ).meta_data;
      return meta;
    });
    // Lo que es igual en todos los grupos, una vez; lo demás, en filas.
    const same = {},
      vary = [];
    for (const k of new Set(all.flatMap(Object.keys))) {
      const texts = new Set(all.map((m) => JSON.stringify(m[k], (_, v) => pack(v))));
      if (texts.size === 1) same[k] = JSON.parse(JSON.stringify(all[0][k], (_, v) => pack(v)) ?? "null");
      else vary.push(k);
    }
    return { same, vary, rows: all.map((m) => vary.map((k) => JSON.parse(JSON.stringify(m[k], (_, v) => pack(v)) ?? "null"))) };
  });
  return {
    byteLength,
    version: metadata.version,
    schema: metadata.schema,
    keys: metadata.key_value_metadata?.filter((k) => k.key === "geo"),
    boxes: list.map((b) => [b.end - b.start, b.x0, b.x1, b.y0, b.y1]),
    columns,
  };
}
/** Lo de `shrink` de vuelta: { byteLength, list (boxesOf), metadata (lo que pide parquetRead) }. */
export function expand(index) {
  const deep = (v) =>
    Array.isArray(v)
      ? v.map(deep)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)]))
        : v === null
          ? undefined
          : unpack(v);
  const columns = index.columns.map(({ same, vary, rows }) =>
    rows.map((row) => ({ meta_data: deep({ ...same, ...Object.fromEntries(vary.map((k, n) => [k, row[n]])) }) })),
  );
  let start = 0;
  const list = index.boxes.map(([rows, x0, x1, y0, y1]) => ({ start, end: (start += rows), x0, x1, y0, y1 }));
  return {
    byteLength: index.byteLength,
    list,
    metadata: {
      version: index.version,
      schema: index.schema,
      num_rows: BigInt(start),
      row_groups: list.map((b, n) => ({ num_rows: BigInt(b.end - b.start), columns: columns.map((c) => c[n]) })),
      key_value_metadata: index.keys,
    },
  };
}
