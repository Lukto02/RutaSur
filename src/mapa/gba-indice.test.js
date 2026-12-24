import test from "node:test";
import assert from "node:assert/strict";
import { boxesOf, expand, shrink } from "./gba-indice.js";

test("el índice guardado devuelve las cajas y las columnas del pie del archivo", () => {
  const col = (name, extra = {}, statistics) => ({ meta_data: { type: "BYTE_ARRAY", codec: "ZSTD", path_in_schema: name.split("."), statistics, ...extra } });
  const group = (rows, x, at) => ({
    num_rows: rows,
    columns: [
      col("height", { data_page_offset: at, total_compressed_size: 10n }),
      col("geometry", { data_page_offset: at + 10n, total_compressed_size: at * 2n, dictionary_page_offset: at === 4n ? undefined : at + 9n }),
      ...["xmin", "xmax", "ymin", "ymax"].map((k, n) => col("bbox." + k, {}, { min_value: x + n, max_value: x + n + 0.5 })),
    ],
  });
  const metadata = { version: 2, schema: [{ name: "root" }], key_value_metadata: [{ key: "geo", value: "{}" }, { key: "otra", value: "x" }], row_groups: [group(5n, -60, 4n), group(7n, -58, 900719925474099267n)] };
  const { byteLength, list, metadata: back } = expand(JSON.parse(JSON.stringify(shrink(metadata, 123))));
  assert.equal(byteLength, 123);
  assert.deepEqual(list, boxesOf(metadata));
  assert.deepEqual(back.key_value_metadata, [{ key: "geo", value: "{}" }]);
  assert.equal(back.num_rows, 12n);
  back.row_groups.forEach((g, k) => {
    assert.equal(g.num_rows, metadata.row_groups[k].num_rows);
    g.columns.forEach((c, n) => {
      const { statistics, ...want } = metadata.row_groups[k].columns[n].meta_data;
      assert.deepEqual({ dictionary_page_offset: undefined, ...c.meta_data }, { dictionary_page_offset: undefined, ...want });
    });
  });
});
