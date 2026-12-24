// Embiste los sólidos de un lugar con la física del juego (rigid.js + collide.js), en piso plano y sin placa: de frente a 60 y rozando a
// 100 y 20°. Avisa si lo atraviesa, si queda metido, si sale con más velocidad que la que traía, si salta o si gira como un trompo.
//   node survey/embestir.mjs [auto=gol] lat,lon ...        (CAPA=vivo|rural|defensas, sólo ésa; MAX=24 por capa)
import { chromium } from "playwright";
const args = process.argv.slice(2), modelo = /,/.test(args[0]) ? "gol" : args.shift();
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(args.map(async (a) => {
  const [lat, lon] = a.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  p.on("pageerror", (e) => console.log(a, "ERROR", e.message.slice(0, 160)));
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=media&policia=0&trafico=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => globalThis.__world && !__world.pending.size && __world.tile(__car.x, __car.z), undefined, { timeout: 45000 }).catch(() => {});
  await p.waitForTimeout(4000);
  // La vereda viva se arma de a una celda por cuadro: se la espera (hasta 40 s) sólo donde hay casas.
  await p.waitForFunction(() => { let n = 0, casas = false; for (const t of __world.tiles.values()) { casas ||= t.vivo?.celdas.size > 20; for (const c of t.vivo?.celdas.values() || []) n += c.choques.length; } return !casas || n > 25; }, undefined, { timeout: 40000, polling: 1000 }).catch(() => {});
  console.log(a + "\n" + (await p.evaluate(async ([modelo, capa, max]) => {
    const { vehicle, specFor } = await import("/src/fisica/physics.js"), { drive, place, body } = await import("/src/fisica/rigid.js"), { resolve, contact } = await import("/src/fisica/collide.js");
    const W = __world, C = specFor(modelo), forma = { A: (C.len ?? 4.45) / 2, W: C.track / 2 + 0.15, rr: 0.3 }, piso = () => 0, H = 1 / 120, X = __car.x, Z = __car.z;
    const capas = { vivo: [], rural: [], defensas: [] };
    for (const t of W.tiles.values()) {
      for (const c of t.vivo?.celdas?.values() || []) for (const e of c.choques || []) capas.vivo.push(e);
      if (t.rural) for (let x = X - 700; x < X + 700; x += 40) for (let z = Z - 700; z < Z + 700; z += 40) t.rural.obstacles(x, z, 20, capas.rural);
      for (const d of t.defensas || []) capas.defensas.push(...(d.all || []));
    }
    const sale = [];
    for (const [k, lista] of Object.entries(capas)) {
      if (capa && k !== capa) continue;
      const unicos = [...new Map(lista.map((o) => [o.slice(0, 4).map((v) => v.toFixed(1)).join(), o])).values()].sort((p, q) => Math.hypot(p[0] - X, p[1] - Z) - Math.hypot(q[0] - X, q[1] - Z));
      const paso = Math.max(1, Math.floor(unicos.length / max)), prueba = unicos.filter((_, i) => i % paso === 0).slice(0, max), malos = [];
      let n = 0, peor = 0;
      for (const o of prueba) {
        const L = Math.hypot(o[2] - o[0], o[3] - o[1]), ux = L > 0.01 ? (o[2] - o[0]) / L : 1, uz = L > 0.01 ? (o[3] - o[1]) / L : 0, mx = (o[0] + o[2]) / 2, mz = (o[1] + o[3]) / 2;
        // de frente a la cara, de frente a la punta, y rozando
        for (const [modo, dx, dz, v, tx, tz] of [["frente", -uz, ux, 60, mx, mz], ["punta", ux, uz, 60, o[0], o[1]], ["roce", ux * 0.94 - uz * 0.342, uz * 0.94 + ux * 0.342, 100, mx, mz]]) {
          if (modo === "roce" && L < 4) continue;
          const h = Math.atan2(dx, -dz), D = 9, c = vehicle(tx - dx * D, tz - dz * D, h, false, C);
          c.vx = (dx * v) / 3.6; c.vz = (dz * v) / 3.6; c.gear = 3; place(c, piso);
          let hondo = 0, gira = 0, sube = 0, toco = 0, vmax = 0;
          for (let i = 0; i < 300; i++) {
            drive(c, {}, H, true, piso);
            toco = Math.max(toco, resolve(c, [o], { body: body(c), car: forma }));
            const q = contact(c, o, forma); if (q) hondo = Math.max(hondo, q.depth);
            if (toco) vmax = Math.max(vmax, Math.hypot(c.vx, c.vz) * 3.6);
            gira = Math.max(gira, Math.abs(c.r ?? c.yaw ?? 0)); sube = Math.max(sube, c.y ?? 0);
          }
          n++; peor = Math.max(peor, hondo);
          const lado = (c.x - tx) * dx + (c.z - tz) * dz, cruzo = modo === "frente" && toco && L > 3 && lado > forma.A && Math.abs((c.x - tx) * ux + (c.z - tz) * uz) < L / 2;
          const que = [!toco && "no toca", cruzo && "ATRAVIESA", hondo > 0.35 && `metido ${hondo.toFixed(2)} m`, vmax > v * 1.08 && `acelera a ${vmax.toFixed(0)}`, gira > 9 && `gira ${gira.toFixed(1)} rad/s`, !Number.isFinite(c.x) && "NaN"].filter(Boolean);
          if (que.length) malos.push(`   ${modo} largo ${L.toFixed(1)} r ${o[4].toFixed(2)} en ${mx.toFixed(0)},${mz.toFixed(0)}: ${que.join(", ")}`);
        }
      }
      sale.push(`  ${k}: ${unicos.length} sólidos, ${n} golpes, ${malos.length} raros, lo más metido ${peor.toFixed(2)} m`, ...malos.slice(0, 6));
    }
    return sale.join("\n");
  }, [modelo, process.env.CAPA || "", +(process.env.MAX || 24)]).catch((e) => "ERROR " + e.message.slice(0, 300))));
}));
await b.close();
process.exit();
