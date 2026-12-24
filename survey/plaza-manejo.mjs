// Plaza San Martín de Escobar: barre la calzada de las cuatro calles buscando choques del lugar, da la vuelta a la manzana manejando
// (joystick simulado) y mide el costo del cuadro con el lugar y sin él.
//    GPU=1 PUERTO=5197 node survey/plaza-manejo.mjs
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { conductor } from "./conductor.mjs";
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-34.34664&lon=-58.79392&rumbo=41&calidad=alta&hora=15&policia=0`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && __world.hitos?.length, undefined, { timeout: 100000 });
await p.waitForTimeout(12000);
console.log(await p.evaluate(() => {
  const hs = __world.hitos.filter((h) => /escobar-(plaza|esquina|piramide)$/.test(h.ficha.id)), h = hs.find((q) => q.ficha.id === "escobar-plaza"), mal = [];
  let n = 0;
  // Todo el asfalto alrededor, cada 25 cm: ¿hay un choque del lugar?
  for (let x = -62; x < 62; x += 0.25) for (let z = -80; z < 80; z += 0.25) {
    const [X, Z] = h.punto(x, z);
    if (!__world.asfaltado(X, Z)) continue;
    n++;
    // `hit` deja 1,1 m de aire (medio auto): acá interesa lo que de verdad está parado en el asfalto.
    const o = [];
    for (const q of hs) q.obstacles(X, Z, 0.2, o);
    if (o.some(([a, b, c, d, r]) => { const L = (c - a) ** 2 + (d - b) ** 2, t = L ? Math.max(0, Math.min(1, ((X - a) * (c - a) + (Z - b) * (d - b)) / L)) : 0; return Math.hypot(X - a - t * (c - a), Z - b - t * (d - b)) < r + 0.1; })) for (const q of hs.slice(0, 1)) mal.push(`${q.ficha.id} ${x},${z}`);
  }
  return `${(n / 16).toFixed(0)} m2 de calzada, choques del lugar encima: ${mal.length} ${mal.filter((_, i) => i % Math.ceil(mal.length / 12) === 0).join(" | ")}`;
}));
// El recorrido: una vuelta por el carril de afuera y otra por el de adentro, con la caja del auto contra los choques del mundo.
console.log(await p.evaluate(() => {
  const h = __world.hitos.find((q) => q.ficha.id === "escobar-plaza"), out = [];
  for (const [n, c] of [["pegado a la plaza", 1.6], ["del otro lado", 5.2]]) {
    const R = [[-48.9 - c, -64.9 - c], [48.1 + c, -64.4 - c], [48.1 + c, 67.2 + c], [-48.9 - c, 67.1 + c]];
    let m = 0; const toca = new Map();
    R.forEach((a, i) => { const q = R[(i + 1) % 4], L = Math.hypot(q[0] - a[0], q[1] - a[1]);
      for (let s = 0; s < L; s += 0.5, m += 0.5) for (const lado of [-0.95, 0, 0.95]) {
        const u = [(q[0] - a[0]) / L, (q[1] - a[1]) / L], x = a[0] + u[0] * s - u[1] * lado, z = a[1] + u[1] * s + u[0] * lado, [X, Z] = h.punto(x, z);
        for (const t of __world.hitos) if (t.hit(X, Z)) toca.set(t.ficha.id + " " + x.toFixed(1) + "," + z.toFixed(1), 1);
      } });
    out.push(`vuelta ${n}: ${m.toFixed(0)} m, toca ${toca.size} ${[...toca.keys()].slice(0, 4)}`);
  }
  return out.join("\n");
}));
// La vuelta manejada, con la plaza a la derecha.
await p.evaluate(() => {
  const h = __world.hitos.find((q) => q.ficha.id === "escobar-plaza"), c = 2.7, P = [], r = 7;
  const E = [[-48.9 - c, -64.9 - c], [48.1 + c, -64.4 - c], [48.1 + c, 67.2 + c], [-48.9 - c, 67.1 + c]];
  E.forEach((e, i) => { const a = E[(i + 3) % 4], b = E[(i + 1) % 4], d = (q) => { const l = Math.hypot(q[0] - e[0], q[1] - e[1]); return [e[0] + ((q[0] - e[0]) / l) * r, e[1] + ((q[1] - e[1]) / l) * r]; }, [A, B] = [d(a), d(b)];
    for (let t = 0; t <= 1; t += 0.1) P.push([0, 1].map((k) => (1 - t) ** 2 * A[k] + 2 * t * (1 - t) * e[k] + t * t * B[k])); });
  const Q = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < l; s += 0.5) Q.push(h.punto(a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l)); });
  const [a, b] = [Q[60], Q[64]];
  Object.assign(__car, { x: a[0], z: a[1], h: Math.atan2(b[0] - a[0], -(b[1] - a[1])), vx: 0, vz: 0 });
  const M = (globalThis.__marcha = { i: 60, n: 0, lejos: 0, golpes: 0, quieto: 0 });
  globalThis.__objetivo = (L) => {
    let m = 1e9, j = M.i;
    for (let k = -4; k < 40; k++) { const q = Q[(M.i + k + Q.length) % Q.length], d = Math.hypot(q[0] - __car.x, q[1] - __car.z); if (d < m) (m = d), (j = M.i + k); }
    const v = Math.hypot(__car.vx, __car.vz); if (M.v - v > 3) M.golpes++; M.v = v;
    M.n = Math.max(M.n, j - 60); M.i = j; M.lejos = Math.max(M.lejos, m); M.total = Q.length;
    const q = Q[(j + Math.round(L * 1.2)) % Q.length];
    return { x: q[0], z: q[1], kmh: 24 };
  };
});
await conductor(p).manejar(24, 75000, () => __marcha.n >= __marcha.total);
console.log(await p.evaluate(() => `manejando: ${(__marcha.n / 2).toFixed(0)} de ${(__marcha.total / 2).toFixed(0)} m, a lo sumo ${__marcha.lejos.toFixed(1)} m fuera de la línea, golpes ${__marcha.golpes}`));
// Costo del cuadro en la placa, con la plaza en pantalla y sin ella (gl.finish obliga a esperar el dibujo).
console.log(await p.evaluate(async () => {
  globalThis.__raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = () => 0;
  await new Promise((r) => setTimeout(r, 400));
  const h = __world.hitos.find((q) => q.ficha.id === "escobar-plaza"), C = __camera, [x, z] = h.punto(-50, 45), [u, v] = h.punto(20, -20), y = __world.height(x, z);
  C.matrixAutoUpdate = true; C.position.set(x, y + 2, z); C.lookAt(u, y + 3, v); C.updateMatrixWorld(true);
  __world.cull(x, z, 2500); __hitos.t = 0; __hitos.update(1, __world, C);
  const m = __hitos.vivos.get("escobar-plaza"), g = [...__hitos.vivos.values()].flatMap((q) => Object.values(q).filter((o) => o?.isObject3D && o.visible)), gl = __renderer.getContext(), px = new Uint8Array(4), info = {};
  const mide = (si) => { for (const o of g) o.visible = si; __draw(); const t = []; for (let i = 0; i < 24; i++) { const a = performance.now(); __renderer.info.reset(); __draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); } info[si] = [__renderer.info.render.calls, __renderer.info.render.triangles]; return t.sort((a, b) => a - b)[12]; };
  const T = { si: [], no: [] };
  for (let k = 0; k < 3; k++) T.si.push(mide(true)), T.no.push(mide(false));
  const f = (l) => l.map((x) => x.toFixed(2)).join(" / ");
  return `cuadro con los lugares ${f(T.si)} ms ${info.true}; sin ${f(T.no)} ms ${info.false} (${g.length} grupos, ${!!m})`;
}));
await b.close();
process.exit();
