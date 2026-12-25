// El forro del parante y el zócalo del parabrisas (parante.js), contra la chapa de cada auto.
import test from "node:test";
import assert from "node:assert/strict";
import { cabinaDe } from "../graficos/cine-autos.js";
import { ABERTURAS } from "./aberturas.js";
import { armar, encima } from "./interior.js";
import { burlete, cerca, corte, filo, medio, parante, trasero, zocalo } from "./parante.js";
import { auto, GARAJE } from "../../survey/autos-nodo.mjs";

for (const n of GARAJE)
  test(`${n}: el parante va forrado de una pieza y el pie del parabrisas también`, async () => {
    const m = await auto(n), c = cabinaDe(m.body), g = m.body.clone().rotateY(Math.PI), { P } = armar(n, c, g), puerta = ABERTURAS[n]?.puerta, y0 = P.tab - 0.06, y1 = P.techo - 0.015;
    for (const s of [-1, 1]) {
      const F = parante(g, s, { y0, y1, z: P.z, puerta });
      assert.ok(F.length >= 8, `${n} ${s}: ${F.length} filas`);
      // Liso: sin saltos entre una fila y la otra.
      for (let j = 2; j < F.length; j++) for (let k = 0; k < F[j].length; k++) {
        // (donde se salteó una fila, el doble de lejos no es un diente)
        if (F[j][k][1] - F[j - 2][k][1] > 0.08) continue;
        const d = [0, 2].map((e) => F[j][k][e] - 2 * F[j - 1][k][e] + F[j - 2][k][e]);
        assert.ok(Math.hypot(...d) < 0.08, `${n} ${s}: diente de ${Math.hypot(...d).toFixed(3)} a ${F[j][k][1].toFixed(2)}`);
      }
      // Adentro de la chapa, y tapando la junta de la puerta.
      const tris = cerca(g, s, { y0, y1, z1: P.z });
      let afuera = 0, todos = 0, junta = 0, tapa = 0;
      for (const f of F) {
        const { chapa, vidrio } = corte(tris, f[0][1], P.z, 200), z = filo(puerta, f[0][1]), an = f.map((q) => Math.atan2(q[0], P.z - q[2]) / (Math.PI / 360));
        f.forEach((q, k) => { const d = chapa[Math.round(an[k])]; todos++; if (d < 9 && Math.hypot(q[0], P.z - q[2]) > d + 0.012) afuera++; });
        // (donde la ventanilla empieza antes que la puerta, el forro termina en el vidrio)
        const fin = Math.round(an.at(-1)) + 2;
        if (z !== null && !(vidrio[fin] < chapa[fin])) (junta++, (tapa += f.at(-1)[2] > z - 0.02));
      }
      assert.ok(afuera / todos < 0.05, `${n} ${s}: ${afuera} de ${todos} afuera`);
      assert.ok(junta < 5 || tapa / junta > 0.75, `${n} ${s}: tapa la junta en ${tapa} de ${junta}`);
    }
    // La cinta de arriba de la puerta: corre a lo largo, pegada por debajo del techo y sin dientes.
    if (puerta) {
      const B = burlete(g, 1, { puerta, y0: P.techo - 0.35, y1: P.techo });
      assert.ok(B.length >= 8, `${n}: burlete de ${B.length} filas`);
      let sobre = 0;
      B.forEach((f, j) => f.forEach((q, k) => {
        const h = encima(g, q[0], q[2]);
        if (q[1] > h + 0.012 && q[1] < h + 0.08) sobre++; // (más, es un hueco del modelo)
        if (j) assert.ok(Math.hypot(q[0] - B[j - 1][k][0], q[1] - B[j - 1][k][1]) < 0.09, `${n}: el burlete salta en ${q[2].toFixed(2)}`);
      }));
      assert.ok(sobre < 0.06 * 5 * B.length, `${n}: ${sobre} de ${5 * B.length} arriba del techo`);
    }
    const Z = zocalo(g, { y0: P.tab - 0.02, z: P.z });
    assert.ok(Z.length, `${n}: sin zócalo`);
    for (let i = 1; i < Z[0].length; i++) assert.ok(Z.at(-1)[i][0] > Z.at(-1)[i - 1][0] - 0.01 && Math.abs(Z.at(-1)[i][1] - Z.at(-1)[i - 1][1]) < 0.04, `${n}: el zócalo se dobla en ${i}`);
    // Parejo en el medio (un lado del modelo recortado hacía un escalón: Duster) y a plomo (por abajo se iba atrás de la rejilla: Renault 9).
    const k = Z[0].findIndex((q) => q[0] > 0), lejos = (q) => Math.hypot(q[0], P.z - q[2]);
    assert.ok(Math.abs(Z.at(-1)[k][1] - Z.at(-1)[k - 1][1]) < 0.004, `${n}: escalón de ${(100 * Math.abs(Z.at(-1)[k][1] - Z.at(-1)[k - 1][1])).toFixed(1)} cm en el medio del zócalo`);
    for (let i = 0; i < Z[0].length; i++) assert.ok(lejos(Z[0][i]) < lejos(Z.at(-1)[i]) + 0.002, `${n}: el zócalo se mete abajo de la chapa en ${i}`);
    // El burlete no se dobla encima del forro del parante (Argo, Gol) ni pasa la junta de atrás (504).
    if (puerta) for (const s of [-1, 1]) {
      const F = parante(g, s, { y0, y1: Math.min(y1, (P.esquina > P.techo - 0.2 ? P.esquina : 9) + 0.02), z: P.z, puerta }), B = burlete(g, s, { puerta, y0: P.techo - 0.35, y1: P.techo, forro: F });
      for (const f of B.slice(0, 3)) for (const h of F) if (Math.abs(h[0][1] - f[2][1]) < 0.02) assert.ok(f[2][2] > h.at(-1)[2] - 0.05, `${n} ${s}: el burlete tapa el forro a ${f[2][1].toFixed(2)}`);
      // El de atrás: liso, y sin asomar por afuera de la chapa ni del vidrio.
      if (n !== "furgon") {
        const zc = -c.zr - 1, A = trasero(g, s, { y0: c.cintura - 0.05, y1: P.techo - 0.04, z: zc }), q = g.attributes.position.array.slice();
        assert.ok(A.length >= 7, `${n} ${s}: parante de atrás, ${A.length} filas`);
        for (let i = 2; i < q.length; i += 3) q[i] = -q[i];
        const T = cerca({ attributes: { position: { array: q }, rm: g.attributes.rm } }, s, { y0: c.cintura - 0.05, y1: P.techo, z1: -zc });
        let mal = 0;
        for (const f of A) { const { chapa, vidrio } = corte(T, f[0][1], -zc, 200); for (const [x, , z] of f) { const i = Math.round(Math.atan2(x, z - zc) / (Math.PI / 360)), d = Math.min(chapa[i] ?? 9, vidrio[i] ?? 9); if (d < 9 && Math.hypot(x, z - zc) > d + 0.012) mal++; } }
        assert.ok(A.at(-1)[0][1] < P.techo - 0.085, `${n} ${s}: la punta del parante de atrás queda sobre el tapizado del techo`);
        assert.ok(mal < 0.06 * 8 * A.length, `${n} ${s}: el parante de atrás asoma en ${mal} de ${8 * A.length}`);
      }
      // El parante del medio: tapa la rendija de la puerta, sin saltos, y las dos partes se tocan.
      const M = medio(g, s, { puerta, y0: c.cintura - 0.06, y1: Math.max(...puerta.map((q) => q[1])) - 0.03 });
      if (n === "furgon") { assert.equal(M.fijo.length, 0); continue; }
      assert.ok(M.fijo.length >= 6 && M.puerta.length === M.fijo.length, `${n} ${s}: parante del medio, ${M.fijo.length} filas`);
      M.fijo.forEach((f, j) => {
        const y = f[0][1], zf = Math.max(...puerta.flatMap((a, i) => { const e = puerta[(i + 1) % puerta.length]; return a[1] > y !== e[1] > y ? [a[0] + ((e[0] - a[0]) * (y - a[1])) / (e[1] - a[1])] : []; }));
        assert.deepEqual(M.puerta[j].at(-1), f[0]);
        // (por abajo de la cintura lo tapa el tapizado de la puerta)
        assert.ok(y < c.cintura || (M.puerta[j][0][2] < zf + 0.01 && f.at(-1)[2] > zf - 0.01), `${n} ${s}: a ${y.toFixed(2)} no tapa la junta`);
        if (j) for (let k = 0; k < f.length; k++) assert.ok(Math.hypot(f[k][0] - M.fijo[j - 1][k][0], f[k][2] - M.fijo[j - 1][k][2]) < 0.06, `${n} ${s}: el parante del medio salta a ${y.toFixed(2)}`);
      });
    }
  });
