// Cuánto cuesta cada parte de romper la chapa, en node: la propia (completa) y la de uno del tránsito.   node survey/chapa-costo.mjs [modelo=gol]
import * as T from "three";
import { auto } from "./autos-nodo.mjs";
import { Chapa, medir, piezasDe, segun, suelda, tesela } from "../src/choques/chapa.js";
const ms = (n, f, k = 1) => { const t = performance.now(); let r; for (let i = 0; i < k; i++) r = f(); console.log("  " + n.padEnd(34), ((performance.now() - t) / k).toFixed(2), "ms"); return r; };
const m = await auto(process.argv[2] || "gol");
for (const quien of ["propio", "copia"]) {
  let g = m.body.clone().rotateY(Math.PI);
  if (g.index) g = g.toNonIndexed();
  console.log(quien, g.attributes.position.count);
  g = ms("tesela", () => tesela(g, quien === "propio" ? 0.24 : 0.26));
  const M = ms("medir", () => medir(g)), piezas = ms("piezasDe", () => piezasDe(g, M)), rep = ms("suelda", () => suelda(g.attributes.position.array));
  const malla = ms("clone", () => new T.Mesh(g.clone()));
  const c = ms("new Chapa", () => new Chapa([malla], { base: { M, piezas, rep } }));
  if (quien === "propio") ms("calienta", () => c.calienta());
  ms("guarda", () => c.guarda());
  for (const d of [0.12, 0.25, 0.4]) ms("frontal a " + d, () => segun(c, [Object.assign((globalThis.e ||= {}), { na: 1, ns: 0, c: -M.z0, t0: -0.8, t1: 0.8, d, v: 20 })]));
  globalThis.e = null;
  for (const n of Object.keys(piezas)) ms("suelta " + n + " " + piezas[n].length, () => c.suelta(n));
  for (const k of [0, 1, 2]) ms("vidrio " + k, () => c.vidrio(k, 2));
  ms("faro", () => c.faro(0));
  const c2 = new Chapa([new T.Mesh(g.clone())], { base: { M, piezas, rep } });
  ms("segunda: guarda", () => c2.guarda());
  for (const d of [0.12, 0.25, 0.4]) ms("segunda: frontal a " + d, () => segun(c2, [Object.assign((globalThis.e ||= {}), { na: 1, ns: 0, c: -M.z0, t0: -0.8, t1: 0.8, d, v: 20 })]));
  globalThis.e = null;
  ms("segunda: paragolpes", () => c2.suelta("paragolpesD"));
}
