// Lo que mide molde.js en cada auto, en números: PUERTO= node survey/molde.mjs
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5265}/survey/vitrina/propio.html`);
await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 90000 });
console.log(await p.evaluate(async () => {
  const { loadModels } = await import("/src/vehiculos/models.js"), { Molde } = await import("/src/taller/molde.js"), out = [], f = (x) => (x == null ? "-" : x.toFixed(2));
  for (const n of ["gol", "p208", "r12", "uno", "corolla", "hilux", "p504", "furgon"]) {
    const m = (await loadModels({ names: [n] })).get(n), g = m.body.clone().rotateY(Math.PI), t = performance.now(),
      M = new Molde(g, m.wheels.map((w) => ({ x: -w.x, y: w.y, z: -w.z, r: w.r }))), B = M.bordes();
    const L = M.borde(-1), Q = M.borde(1), Z = M.zocalo();
    out.push(`${n} z ${f(M.z0)} ${f(M.z1)} alto ${f(B.techo.alto)} ruedas z ${f(M.eje0.z)} ${f(M.eje1.z)} r ${f(M.eje0.r)} x ${f(M.eje0.x)} | piso ${f(M.piso(-1))} ${f(M.piso(1))} | techo z ${f(B.techo.z)} y ${f(B.techo.y)} baul ${B.baul ? f(B.baul.z) + " y " + f(B.baul.y) + " desde " + f(B.baul.desde) : "-"} | patentes ${M.patentes.map((q) => [q.x, q.y, q.w, q.h, q.z].map(f)).join(" / ")} | ${(performance.now() - t).toFixed(0)} ms`);
    out.push("  trompa " + L.filter((_, i) => i % 4 === 0).map((q) => `${f(q.x)},${f(q.z)},${f(q.y)}`).join(" "));
    out.push("  cola   " + Q.filter((_, i) => i % 4 === 0).map((q) => `${f(q.x)},${f(q.z)},${f(q.y)}`).join(" "));
    out.push("  zócalo " + Z.filter((_, i) => i % 4 === 0).map((q) => `${f(q.z)},${f(q.x)},${f(q.y)}`).join(" "));
    out.push("  capó " + [-0.35, -0.6, -0.9, -1.2, -1.5, -1.8].map((z) => f(M.arriba(0, z))).join(" ") + "  perfil atrás " + B.perfil.filter((_, i) => i % 5 === 0).map((q) => f(q[1])).join(" "));
  }
  return out.join("\n");
}));
await b.close();
