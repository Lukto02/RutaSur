// Qué retiene los mundos viejos después de viajar: foto del heap y camino más corto desde la raíz.
//   node survey/fuga.mjs lat,lon lat,lon ...   (PUERTO, CLASE=World)
import { chromium } from "playwright";
const L = process.argv.slice(2).map((s) => s.split(",").map(Number)), CLASE = process.env.CLASE || "World";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--js-flags=--expose-gc"] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
p.on("console", (m) => console.log("  consola>", m.type(), m.text().slice(0, 160), JSON.stringify(m.location()).slice(0, 120)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${L[0][0]}&lon=${L[0][1]}&calidad=muybaja&hora=14&trafico=0&gente=0`, { waitUntil: "commit" });
for (let k = 0; k < L.length; k++) {
  if (k) await p.evaluate(([a, o]) => __viajar(a, o), L[k]);
  await p.waitForFunction(([a]) => { const c = document.querySelector("#coords")?.textContent.match(/-?\d+[.,]\d+/g); return c && Math.abs(+c[0].replace(",", ".") - a) < 0.02 && !!globalThis.__world?.tile(__car.x, __car.z); }, L[k], { timeout: 60000 });
  await p.waitForTimeout(6000);
}
await p.evaluate(async () => { for (let i = 0; i < 3; i++) { gc(); await new Promise((r) => setTimeout(r, 300)); } });
const c = await p.context().newCDPSession(p), T = [];
c.on("HeapProfiler.addHeapSnapshotChunk", (e) => T.push(e.chunk));
await c.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false });
await b.close();
// La foto pasa de 512 MB: se lee del búfer, los números directo a arreglos tipados.
const B = Buffer.concat(T.map((t) => Buffer.from(t))); T.length = 0;
const lista = (clave, cuantos) => { let i = B.indexOf(`"${clave}":[`) + clave.length + 4, v = 0, k = 0, d = false; const o = new Float64Array(cuantos); for (; ; i++) { const c = B[i]; if (c >= 48 && c < 58) (v = v * 10 + c - 48), (d = true); else { if (d) o[k++] = v; (v = 0), (d = false); if (c === 93) return o; } } };
const cab = JSON.parse(B.subarray(0, B.indexOf('"nodes":[')).toString().replace(/,\s*$/, "") + "}"), D = cab.snapshot;
const S = { snapshot: D, nodes: lista("nodes", D.node_count * D.meta.node_fields.length), edges: lista("edges", D.edge_count * D.meta.edge_fields.length), strings: JSON.parse(B.subarray(B.lastIndexOf('"strings":[') + 10, B.lastIndexOf("]") + 1).toString()) };
const M = S.snapshot.meta, nf = M.node_fields.length, ef = M.edge_fields.length, N = S.nodes, A = S.edges, str = S.strings, n = N.length / nf, tipoN = M.node_types[0], tipoE = M.edge_types[0];
const iN = M.node_fields.indexOf("name"), iC = M.node_fields.indexOf("edge_count"), iS = M.node_fields.indexOf("self_size"), ini = new Uint32Array(n + 1);
for (let i = 0; i < n; i++) ini[i + 1] = ini[i] + N[i * nf + iC];
const papa = new Int32Array(n).fill(-1), por = new Int32Array(n), cola = [0]; papa[0] = 0;
for (let h = 0; h < cola.length; h++) { const i = cola[h]; for (let e = ini[i]; e < ini[i + 1]; e++) { if (tipoE[A[e * ef]] === "weak") continue; const j = A[e * ef + 2] / nf; if (papa[j] < 0) (papa[j] = i), (por[j] = e), cola.push(j); } }
const nombre = (i) => str[N[i * nf + iN]].slice(0, 50), arista = (e) => { const t = tipoE[A[e * ef]], v = A[e * ef + 1]; return t === "element" || t === "hidden" ? `[${v}]` : "." + str[v]; };
console.log("nodos", n, "MB", (Array.from({ length: n }, (_, i) => N[i * nf + iS]).reduce((a, v) => a + v, 0) / 1048576).toFixed(0));
let k = 0;
for (let i = 0; i < n; i++) if (tipoN[N[i * nf]] === "object" && nombre(i) === CLASE && papa[i] >= 0) {
  const camino = []; let j = i;
  while (j && camino.length < 30) (camino.push(arista(por[j]) + " " + nombre(j)), (j = papa[j]));
  console.log(`\n#${++k} ${CLASE}:\n   ` + camino.reverse().join("\n   "));
}
// Lo que retiene la consola: un ejemplo de cada forma de objeto, con sus campos.
const formas = new Map();
for (let i = 0; i < n; i++) for (let e = ini[i]; e < ini[i + 1]; e++) if (tipoE[A[e * ef]] !== "weak" && arista(e).includes("DevTools console")) {
  const j = A[e * ef + 2] / nf, q = nombre(j) + " {" + Array.from({ length: Math.min(40, ini[j + 1] - ini[j]) }, (_, x) => arista(ini[j] + x) + "=" + nombre(A[(ini[j] + x) * ef + 2] / nf).slice(0, 40)).join(" ") + "}";
  formas.set(q.slice(0, 700), (formas.get(q.slice(0, 700)) || 0) + 1);
}
console.log("\nconsola:"); for (const [q, v] of [...formas].slice(0, 12)) console.log(" ", v, q);
