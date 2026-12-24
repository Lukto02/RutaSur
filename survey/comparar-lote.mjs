// Varios pares foto real (Panoramax) contra juego con un solo Chromium y un solo turno de GPU (comparar.mjs
// abre uno por par; con varios agentes la espera era más larga que la corrida). Mismo encuadre que comparar.mjs.
//   GPU=1 PUERTO=5197 node survey/comparar-lote.mjs carpeta nombre,lat,lon[,rumbo] ...
// SOLO=1: sólo el juego (sin buscar foto), en el punto pedido. Escribe <carpeta>/<nombre>.jpg.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [folder, ...points] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const W = 1100,
  H = 640;
// Las fotos se bajan antes de pedir el turno de la GPU.
const jobs = [];
for (const point of points) {
  const [name, lat, lon, rumbo] = point.split(",");
  if (process.env.SOLO) {
    jobs.push({ name, plat: +lat, plon: +lon, heading: +(rumbo || 0) });
    continue;
  }
  try {
    const d = 0.0007;
    const r = await (await fetch(`https://api.panoramax.xyz/api/search?bbox=${+lon - d},${+lat - d},${+lon + d},${+lat + d}&limit=40`)).json();
    const dist = (f) => Math.hypot(f.geometry.coordinates[0] - lon, f.geometry.coordinates[1] - lat);
    const pick = r.features.filter((f) => f.properties["pers:interior_orientation"]?.field_of_view === 360).sort((a, b) => dist(a) - dist(b))[0];
    if (!pick) {
      console.log(name, "sin panorámicas 360 a menos de ~70 m");
      continue;
    }
    const [plon, plat] = pick.geometry.coordinates,
      azimuth = pick.properties["view:azimuth"] ?? 0,
      pano = `${folder}/${name}-pano.jpg`;
    if (!existsSync(pano)) writeFileSync(pano, Buffer.from(await (await fetch(pick.assets.sd.href)).arrayBuffer()));
    jobs.push({ name, plat, plon, azimuth, pano, heading: rumbo ? +rumbo : azimuth });
  } catch (e) {
    console.log(name, "FALLÓ la foto:", e.message);
  }
}
await import("./turno-gpu.mjs"); // a lo sumo dos Chromium en la placa a la vez
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const context = await browser.newContext({ viewport: { width: W, height: H } });
for (const { name, plat, plon, azimuth, pano, heading } of jobs) {
  const t0 = Date.now(),
    p = await context.newPage(),
    game = `${folder}/${name}-juego.jpg`,
    errors = new Set();
  p.on("pageerror", (e) => errors.add(e.message));
  p.on("console", (m) => /CONTEXT_LOST|Context Lost|Shader Error/.test(m.text()) && errors.add("NO SIRVE: " + m.text().slice(0, 200)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${plat}&lon=${plon}&rumbo=${heading}&calidad=${process.env.CALIDAD || "alta"}${process.env.HORA ? "&hora=" + process.env.HORA : ""}`, { timeout: 60000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 120000 });
    const ortho = await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 1000 * (process.env.ORTO || 45) }).then(() => "", () => " SIN ORTOFOTO");
    const onRoad = await p.evaluate(([deg, alinear]) => {
      const w = globalThis.__world,
        car = globalThis.__car,
        h = (deg * Math.PI) / 180,
        fx = Math.sin(h),
        fz = -Math.cos(h);
      let best = null;
      for (const t of w.tiles.values())
        for (const r of t.roads || []) {
          if (r.bridge || r.ramp) continue;
          const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
          if (L < 1) continue;
          const ux = (r[2] - r[0]) / L,
            uz = (r[3] - r[1]) / L,
            s = Math.max(0, Math.min(L, -r[0] * ux - r[1] * uz)),
            x = r[0] + ux * s,
            z = r[1] + uz * s,
            d = Math.hypot(x, z);
          if (d > 25) continue;
          const align = Math.abs(fx * ux + fz * uz),
            score = Math.max(0, d - r[4] / 2) + 30 * (1 - align);
          if (!best || score < best.score) best = { r, ux, uz, s, L, score, d, align };
        }
      if (!best) return "sin calzada a 25 m: queda donde la puso el juego";
      const { r, ux, uz, s, L } = best,
        dir = fx * ux + fz * uz < 0 ? -1 : 1,
        lane = r.oneway ? Math.max(0, r[4] / 2 - 1.8) : r[4] / 4,
        t = Math.max(2, Math.min(L - 2, s));
      car.x = r[0] + ux * t - uz * dir * lane;
      car.z = r[1] + uz * t + ux * dir * lane;
      // ALINEAR=1: el rumbo es el de la calle más parecido al pedido (para lugares sin foto con rumbo).
      car.h = alinear ? Math.atan2(ux * dir, -uz * dir) : h;
      for (const k of ["vx", "vz", "v", "speed"]) if (typeof car[k] === "number") car[k] = 0;
      return `${r[5]}${r.name ? " " + r.name : ""} a ${best.d.toFixed(1)} m, ${((Math.acos(Math.min(1, best.align)) * 180) / Math.PI).toFixed(0)}° del rumbo`;
    }, [heading, !!process.env.ALINEAR]);
    await p.waitForTimeout(7000);
    await p.keyboard.press("KeyH");
    await p.waitForTimeout(500);
    await p.screenshot({ path: game, type: "jpeg", quality: 90, timeout: 60000 });
    // Qué se ve de verdad en las fotos proyectadas (panorama.js), según su segmentación: cielo, calzada y
    // autos o gente pintados en una pared son errores de proyección. También lo que cuesta dibujar.
    const fotos = await p.evaluate(() => {
      const sum = { frentes: 0, n: 0, cielo: 0, calzada: 0, autos: 0 },
        peor = [];
      globalThis.__scene.traverse((m) => {
        const { labels, count } = m.userData || {};
        if (!labels || !count) return;
        const uv = m.geometry.attributes.uv,
          q = [0, 0, 0, 0];
        for (let i = 0; i < uv.count; i++) {
          const row = Math.floor((0.8 - uv.getY(i)) * 80);
          if (row < 0 || row >= 48) continue;
          const l = labels[row * 160 + Math.floor((((uv.getX(i) % 1) + 1) % 1) * 160)];
          q[0]++;
          if (l === 10) q[1]++;
          else if (l < 2) q[2]++;
          else if (l >= 11) q[3]++;
        }
        sum.frentes += count;
        sum.n += q[0];
        sum.cielo += q[1];
        sum.calzada += q[2];
        sum.autos += q[3];
        peor.push(q.slice(1).map((c) => Math.round((100 * c) / q[0])).join("/"));
      });
      const pct = (k) => ((100 * sum[k]) / Math.max(1, sum.n)).toFixed(1) + " %",
        r = globalThis.__renderer.info;
      return `fotos: ${sum.frentes} frentes, cielo ${pct("cielo")}, calzada ${pct("calzada")}, autos ${pct("autos")} [${peor.join(" ")}] · ${r.programs?.length} programas, ${r.memory.geometries} geometrías`;
    });
    if (pano)
      execFileSync("python", ["-I", fileURLToPath(new URL("./comparar.py", import.meta.url)), pano, azimuth, heading, 67, W, H, `${folder}/${name}.jpg`, game]);
    else copyFileSync(game, `${folder}/${name}.jpg`);
    console.log(name, "ok", Math.round((Date.now() - t0) / 1000) + " s", `${plat.toFixed(6)},${plon.toFixed(6)} rumbo ${Math.round(heading)} · calzada: ${onRoad}${ortho} · ${fotos}`, [...errors].join("; "));
  } catch (e) {
    console.log(name, "FALLÓ", e.message.split("\n")[0], [...errors].join("; "));
  }
  await p.close();
}
await browser.close();
