// Pisos dobles: dónde dos superficies dibujadas se cruzan (una asoma arriba de la otra a los saltos) o quedan pegadas a la misma altura.
// Sin placa. Mira 360 m alrededor del auto, cada metro.   PUERTO=5197 [ESPERA=10] node survey/doble-suelo.mjs nombre,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }),
  { PUERTO = 5197, ESPERA = 10, CALIDAD = "alta", TOP = 9 } = process.env;
const uno = async (q) => {
  const [nombre, lat, lon] = q.split(","),
    p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => {
    let r;
    Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } });
  });
  await p.goto(`http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=14&policia=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world, undefined, { timeout: 60000 });
  await p.waitForTimeout(ESPERA * 1000);
  const r = await p.evaluate(() => {
    const R = 180, N = 2 * R, X0 = Math.round(__car.x) - R, Z0 = Math.round(__car.z) - R,
      capas = [], raiz = (() => { let o = __world.scene || [...__world.tiles.values()][0].group; while (o.parent) o = o.parent; return o; })();
    const visible = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    raiz.updateMatrixWorld(true);
    raiz.traverse((o) => {
      // El relieve lejano se recorta en el shader donde hay teselas (horizon.js).
      if (!o.isMesh || o.isInstancedMesh || o.userData.farRelief || !o.geometry?.attributes?.position || !visible(o)) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || m.visible === false || m.colorWrite === false) return;
      const g = o.geometry, P = g.attributes.position, C = g.attributes.color, I = g.index, tono = new Map(), e = o.matrixWorld.elements, T = Math.min(I ? I.count : P.count, g.drawRange.start + g.drawRange.count), h = new Map(),
        v = (n) => { const x = P.getX(n), y = P.getY(n), z = P.getZ(n); return [e[0] * x + e[4] * y + e[8] * z + e[12] - X0, e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14] - Z0]; };
      if (g.boundingSphere === null) g.computeBoundingSphere();
      const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
      if (Math.hypot(c.x - X0 - R, c.z - Z0 - R) > g.boundingSphere.radius + R * 1.5) return;
      for (let t = g.drawRange.start; t + 2 < T; t += 3) {
        const [a, b, d] = [0, 1, 2].map((k) => v(I ? I.getX(t + k) : t + k)),
          x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], d[0]))), x1 = Math.min(N - 1, Math.floor(Math.max(a[0], b[0], d[0]))),
          z0 = Math.max(0, Math.ceil(Math.min(a[2], b[2], d[2]))), z1 = Math.min(N - 1, Math.floor(Math.max(a[2], b[2], d[2])));
        if (x0 > x1 || z0 > z1) continue;
        const det = (b[2] - d[2]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[2] - d[2]);
        if (Math.abs(det) < 1e-6) continue;
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2],
          nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        if (Math.abs(ny) < 0.75 * Math.hypot(nx, ny, nz)) continue;
        // De espaldas y de una sola cara: no se ve desde arriba.
        if (m.side === 0 && ny < 0) continue;
        if (m.side === 1 && ny > 0) continue;
        for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
          const l = ((b[2] - d[2]) * (x - d[0]) + (d[0] - b[0]) * (z - d[2])) / det, k = ((d[2] - a[2]) * (x - d[0]) + (a[0] - d[0]) * (z - d[2])) / det;
          if (l < 0 || k < 0 || l + k > 1) continue;
          const y = l * a[1] + k * b[1] + (1 - l - k) * d[1], i = z * N + x;
          if (!(h.get(i) >= y)) { h.set(i, y); if (C) { const q = I ? I.getX(t) : t; tono.set(i, [C.getX(q), C.getY(q), C.getZ(q)]); } }
        }
      }
      if (h.size < 6) return;
      const pad = []; for (let q = o; q; q = q.parent) if (q.name) pad.push(q.name);
      capas.push({ h, tono, foto: !!m.map, n: `${pad.slice(0, 2).join("<") || "?"}|${m.name || m.type.replace("Mesh", "").replace("Material", "")}#${m.color?.getHexString?.() || ""}${m.map ? "+foto" : ""}${m.polygonOffset ? " po" + m.polygonOffsetFactor : ""}${m.transparent ? " transp" : ""}${o.renderOrder ? " ro" + o.renderOrder : ""}` });
    });
    // La superficie más alta de cada punto (con casas y techos no cuenta: se mira sólo lo que está a menos de 60 cm del terreno).
    const srgb = (v) => Math.round(255 * Math.min(1, v <= 0.0031 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)),
      que = (k, i) => {
        const c = capas[k], t = c.tono.get(i);
        if (/terreno/.test(c.n) || (c.foto && !/calcos|pueblos/.test(c.n))) return "TERRENO";
        const pre = c.n.split("|")[0].replace("?", "") + (c.n.match(/ ro\d/)?.[0] || " ro0");
        if (!t) return pre + (c.n.match(/#\w*/)?.[0] || "");
        const [a, b, d] = t.map(srgb), l = (a + b + d) / 3, s = Math.max(a, b, d) - Math.min(a, b, d);
        return pre + (s > 28 ? (b >= a ? " verde" : " tierra/color") : l < 95 ? " asfalto" : l < 200 ? " gris" : " blanco");
      };
    const pares = new Map(), alto = (i) => __world.height(X0 + (i % N), Z0 + ((i / N) | 0));
    let iguales = 0;
    const por = Array.from({ length: N * N }, () => null);
    capas.forEach((c, k) => c.h.forEach((y, i) => (por[i] ||= []).push(k, y)));
    for (let i = 0; i < por.length; i++) {
      const l = por[i];
      if (!l || l.length < 4) continue;
      const T = alto(i), s = [];
      for (let k = 0; k < l.length; k += 2) if (Math.abs(l[k + 1] - T) < 1.2) s.push([l[k], l[k + 1]]);
      if (s.length < 2) continue;
      s.sort((a, b) => b[1] - a[1]);
      // Sólo cuentan las dos de arriba: lo tapado no se ve.
      const [[a, ya], [b, yb]] = s, A = que(a, i), B = que(b, i);
      if (A === B) { iguales++; continue; } // el mismo material encima de sí mismo: no se nota
      const key = [A, B].sort().join("  ×  ");
      let P = pares.get(key);
      if (!P) pares.set(key, (P = { n: 0, arriba: { [A]: 0, [B]: 0 }, max: { [A]: 0, [B]: 0 }, pegadas: 0, en: { [A]: [], [B]: [] } }));
      P.n++; P.arriba[A]++; P.max[A] = Math.max(P.max[A], ya - yb);
      if (ya - yb < 0.012) P.pegadas++;
      if (ya - yb > 0.01) P.en[A].push([ya - yb, i]);
    }
    const ll = (i) => __world.ll(X0 + (i % N), Z0 + ((i / N) | 0)).map((v) => v.toFixed(6)).join(",");
    const l = [...pares].map(([k, P]) => {
      // La que casi siempre va abajo y a veces asoma.
      const [raro] = Object.entries(P.arriba).sort((a, b) => a[1] - b[1])[0];
      P.en[raro].sort((a, b) => b[0] - a[0]);
      return { k, raro, m2: P.arriba[raro], de: P.n, max: P.max[raro], pegadas: P.pegadas, d: P.en[raro].slice(0, 2).map(([, i]) => ll(i)) };
    }).filter((x) => x.m2 + x.pegadas > 3).sort((a, b) => b.m2 + b.pegadas - a.m2 - a.pegadas);
    return { iguales, l, capas: capas.length };
  });
  console.log(`== ${nombre} (${r.capas} capas; ${r.iguales} m2 del mismo material repetido)\n` + r.l.slice(0, +TOP).map((s) => `  ${s.k}: «${s.raro}» asoma ${s.m2} m2 de ${s.de}, hasta ${(100 * s.max).toFixed(0)} cm; ${s.pegadas} m2 pegados · ${s.d.join(" ")}`).join("\n"));
  await p.close();
};
const cola = process.argv.slice(2);
await Promise.all([0, 1, 2].map(async () => { while (cola.length) { const q = cola.shift(); await uno(q).catch((e) => console.log(q, "FALLA", e.message.slice(0, 200))); } }));
await b.close();
