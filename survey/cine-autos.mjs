// El auto propio de cerca, en Alta y en Ultra, en el mismo lugar: modelos y puntos de vista.
//   GPU=1 PUERTO=5194 node survey/cine-autos.mjs carpeta lat,lon,rumbo,hora[,clima] gol,p208:0x1f3a63,... tres4,atras,lado,faro,rueda,vidrio,juego [GOLPE,TIERRA,ultra] [+ otro grupo]
//   PERFILES=ultra (sólo ese), GOLPE=1 (chocado), TIERRA=1 (embarrado), ANDA=segundos (vistas "anda" y "derrape")
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
// Varios de una: grupos separados por "+" (cada uno con su lugar, sus modelos y sus vistas), con un solo turno de la placa.
const [dir, ...grupos] = process.argv.slice(2),
  E = process.env;
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ headless: false, args: ["--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
for (const [g, grupo] of grupos.join(" ").split(" + ").entries()) {
  const [lugar, modelos = "gol", vistas = "tres4,atras", extra = ""] = grupo.split(" "),
    [lat, lon, rumbo, hora, clima = "despejado"] = lugar.split(","),
    con = (k) => E[k] || extra.includes(k),
    pre = g ? `${dir}/${g}-` : `${dir}/`;
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 400)));
  p.on("console", (m) => (/Shader Error|ERROR:|CONTEXT_LOST|cine/.test(m.text()) || (E.TODO && m.type() === "error")) && console.log(m.text().slice(0, 1500)));
  await p.goto(`http://localhost:${E.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&hora=${hora}&clima=${clima}&calidad=alta&policia=0&blur=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(__car.x, __car.z) && !__world.pending.size, undefined, { timeout: 400000 });
  // La de seguimiento.
  for (let i = 0; i < 3; i++) {
    await p.keyboard.press("KeyC");
    await p.waitForTimeout(300);
  }
  await p.keyboard.press("KeyH");
  await p.waitForTimeout(3000);
  // La cámara, en los ejes del auto (x a la derecha, z para atrás): [desde, hacia].
  await p.evaluate(() => {
    const V = {
        tres4: [[-3.3, 1.35, -4.3], [0, 0.55, -0.1]],
        atras: [[2.7, 1.5, 4.7], [0, 0.6, 0.2]],
        lado: [[-5.2, 1.15, 0.2], [0, 0.65, 0]],
        faro: [[-1.75, 0.95, -3.1], [-0.55, 0.62, -1.75]],
        rueda: [[-2.3, 0.6, -1.9], [-0.7, 0.34, -1.25]],
        vidrio: [[-2.6, 1.55, -1.1], [0, 0.95, 0.15]],
        luneta: [[0.7, 1.75, 4.1], [0, 0.95, 0.6]],
        arriba: [[-1.6, 2.6, -3.6], [0, 0.6, -0.4]],
      },
      R = __renderer,
      draw = R.render.bind(R),
      a = new __T.Vector3();
    R.render = (s, c) => {
      const v = V[globalThis.__vista];
      if (v && c === __camera && s === __scene) {
        c.position.copy(a.fromArray(v[0]).applyMatrix4(__coche.matrixWorld));
        c.up.set(0, 1, 0);
        c.lookAt(a.fromArray(v[1]).applyMatrix4(__coche.matrixWorld));
        c.fov = 40;
        c.updateProjectionMatrix();
        c.updateMatrixWorld();
        __sky.position.copy(c.position);
      }
      return draw(s, c);
    };
  });
  const fps = () => p.evaluate(() => new Promise((ok) => { let n = 0; const t0 = performance.now(), f = () => (++n, performance.now() - t0 > 3000 ? ok((n / 3).toFixed(1)) : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  for (const perfil of (extra.match(/ultra|alta/g)?.join(",") || E.PERFILES || "alta,ultra").split(",")) {
    if (perfil !== "alta") {
      const t = Date.now();
      await p.evaluate((n) => __perfil(n), perfil);
      await p.waitForFunction(() => !__cambiando(), undefined, { timeout: 120000 });
      console.log(perfil, "listo en", Date.now() - t, "ms");
    }
    if (con("TIERRA")) await p.evaluate(() => globalThis.__cineAutos && (__cineAutos.tierra = 1));
    for (const q of modelos.split(",")) {
      const [m, color] = q.split(":");
      await p.evaluate(([m, c]) => __elegir(m, c), [m, color ? Number(color) : undefined]);
      await p.waitForTimeout(1200);
      if (E.CABINA) console.log(m, await p.evaluate(async (m) => JSON.stringify((await import("/src/vehiculos/models.js")).loaded.get(m)?.cabina, (k, v) => (typeof v === "number" ? +v.toFixed(2) : v)), m));
      // De trompa contra una esquina, a 45 km/h.
      if (con("GOLPE"))
        await p.evaluate(async () => {
          const { damage } = await import("/src/choques/damage.js"),
            a = new __T.Vector3(-0.5, 0, -1.9).applyMatrix4(__coche.matrixWorld),
            n = new __T.Vector3(0.25, 0, 1).transformDirection(__coche.matrixWorld);
          damage(__car, __coche, { v: 12.5, at: [a.x, a.z], n: [n.x, n.z] });
        });
      for (const v of vistas.split(",")) {
        await p.evaluate((v) => (globalThis.__vista = v), v);
        // Bocanadas de las ruedas de atrás, sin manejar: humo, tierra.
        if (v === "humo" || v === "tierra") {
          await p.evaluate(async (v) => {
            globalThis.__vista = "atras";
            const a = new __T.Vector3();
            for (let k = 0; k < 40; k++) {
              for (const x of [-0.7, 0.7]) {
                a.set(x, 0.12, 1.4).applyMatrix4(__coche.matrixWorld);
                __effects.add(v, a.x, a.y, a.z, Math.random() - 0.5, 0.4, 1 + Math.random(), a.y - 0.12);
              }
              await new Promise((ok) => setTimeout(ok, 50));
            }
          }, v);
          await p.screenshot({ path: `${pre}${m}-${v}-${perfil}.jpg`, type: "jpeg", quality: 90 });
          await p.waitForTimeout(3500);
          continue;
        }
        // Andando (E.ANDA segundos) y, en "derrape", con el freno de mano doblando: humo o polvo.
        if (v === "anda" || v === "derrape") {
          await p.keyboard.down("KeyW");
          await p.waitForTimeout(1000 * (E.ANDA || 6));
          if (v === "derrape") {
            await p.keyboard.down("KeyD");
            await p.keyboard.down("Space");
            await p.waitForTimeout(1100);
          }
          await p.screenshot({ path: `${pre}${m}-${v}-${perfil}.jpg`, type: "jpeg", quality: 90 });
          for (const k of ["KeyW", "KeyD", "Space"]) await p.keyboard.up(k);
          await p.keyboard.press("KeyR");
          await p.waitForTimeout(1500);
          continue;
        }
        await p.waitForTimeout(v === "juego" ? 1500 : 900);
        await p.screenshot({ path: `${pre}${m}-${v}-${perfil}.jpg`, type: "jpeg", quality: 90 });
      }
    }
    await p.evaluate(() => (globalThis.__vista = "juego"));
    if (E.FPS !== "0") console.log(perfil, await fps(), "fps");
  }
  await p.close();
}
await b.close();
process.exit();
