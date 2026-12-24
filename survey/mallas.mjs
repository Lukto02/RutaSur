// Mallas chicas (hasta N triángulos) a menos de R m del auto, con su caja, material, colores de
// vértice y la cadena de padres: para averiguar de dónde sale un objeto suelto de una captura.
// Uso (servidor en PUERTO): node survey/mallas.mjs lat lon [R=15] [N=60]
import { chromium } from "playwright";
const [lat, lon, R = 15, N = 60] = process.argv.slice(2).map(Number);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ viewport: { width: 400, height: 300 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&calidad=baja`, { timeout: 180000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.neighborhood !== undefined && globalThis.__car, undefined, { timeout: 240000 });
await p.waitForTimeout(8000);
const out = await p.evaluate(
  ([R, N]) => {
    const car = globalThis.__car,
      list = [];
    globalThis.__scene.updateMatrixWorld(true);
    globalThis.__scene.traverse((o) => {
      // Instancias: la más cercana al auto, con su escala (una caja de 1 × 1 × 1 escalada es un
      // estacionado lejano, un poste, etc.).
      if (o.isInstancedMesh && o.visible) {
        const m = new o.matrixWorld.constructor(),
          P = new (o.position.constructor)(),
          S = new (o.position.constructor)(),
          Q = o.quaternion.clone();
        let best = null;
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m);
          m.premultiply(o.matrixWorld).decompose(P, Q, S);
          const d = Math.hypot(P.x - car.x, P.z - car.z);
          if (d < R && (!best || d < best.d)) best = { d, p: P.clone(), s: S.clone() };
        }
        if (best) {
          const g = o.geometry,
            tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
          list.push(
            `instancias ${o.count} · ${tris} tri · ${o.material.type || "varios"}${o.material.map ? " con textura" : ""} · la más cerca a ${best.d.toFixed(1)} m en (${best.p.x.toFixed(1)}, ${best.p.y.toFixed(1)}, ${best.p.z.toFixed(1)}) escala ${best.s.toArray().map((v) => v.toFixed(2))} · ${o.name || ""} < ${o.parent?.name || o.parent?.type}`,
          );
        }
        return;
      }
      if (!o.isMesh || !o.geometry?.attributes?.position) return;
      const g = o.geometry,
        tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
      if (tris > N) return;
      g.computeBoundingBox();
      const b = g.boundingBox.clone().applyMatrix4(o.matrixWorld),
        cx = (b.min.x + b.max.x) / 2,
        cz = (b.min.z + b.max.z) / 2;
      if (Math.hypot(cx - car.x, cz - car.z) > R) return;
      const chain = [];
      for (let q = o; q; q = q.parent) chain.push((q.name || q.type) + (Object.keys(q.userData || {}).length ? "{" + Object.keys(q.userData).join(",") + "}" : ""));
      const col = g.attributes.color ? [...g.attributes.color.array.slice(0, 3)].map((v) => v.toFixed(2)).join(",") : "-";
      // Cada cuatro triángulos (una pieza de una caja o un caño): su caja y su color.
      const pos = g.attributes.position.array,
        idx = g.index ? g.index.array : null,
        pieces = [];
      for (let t = 0; t < tris; t += 4) {
        let lo = [Infinity, Infinity, Infinity],
          hi = [-Infinity, -Infinity, -Infinity];
        for (let k = t * 3; k < Math.min(tris, t + 4) * 3; k++) {
          const v = idx ? idx[k] : k;
          for (let a = 0; a < 3; a++) {
            lo[a] = Math.min(lo[a], pos[v * 3 + a]);
            hi[a] = Math.max(hi[a], pos[v * 3 + a]);
          }
        }
        const v0 = idx ? idx[t * 3] : t * 3,
          c = g.attributes.color ? [0, 1, 2].map((a) => g.attributes.color.array[v0 * 3 + a].toFixed(2)).join(",") : "-";
        pieces.push(`    [${lo.map((v) => v.toFixed(1))}] → [${hi.map((v) => v.toFixed(1))}] color ${c}`);
      }
      if (tris <= 24) list.push(...pieces);
      list.push(
        `${tris} tri · ${o.material.type}${o.material.map ? " con textura" : ""} · centro (${cx.toFixed(1)}, ${cz.toFixed(1)}) a ${Math.hypot(cx - car.x, cz - car.z).toFixed(1)} m · caja ${(b.max.x - b.min.x).toFixed(2)} × ${(b.max.y - b.min.y).toFixed(2)} × ${(b.max.z - b.min.z).toFixed(2)} · color ${col} · ${chain.slice(0, 5).join(" < ")}`,
      );
    });
    return list;
  },
  [R, N],
);
console.log(out.join("\n"));
await browser.close();
