// Guardarraíles, carteles y desgaste de las rutas (rutas-detalle.js): cuentas de la tesela, errores de la consola y, con una
// carpeta, capturas desde el auto. Una sola página por lugar.
// VISTAS=chevron,baranda,puente... (o "todo") saca además una captura parado 14 m antes de la primera de cada cosa (BORDE=1:
// otra pegada al borde del asfalto).
//   GPU=1 PUERTO=5197 node survey/rutas-detalle.mjs carpeta|- nombre,lat,lon,rumbo[,hora] ...     (EXTRA="&detalle=0" lo apaga)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, ...puntos] = process.argv.slice(2);
if (dir !== "-") fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const ctx = await b.newContext({ viewport: { width: 1100, height: 640 } });
for (const punto of puntos) {
  const [nombre, lat, lon, rumbo = 0, hora] = punto.split(","),
    p = await ctx.newPage(),
    vistos = new Map(),
    t0 = Date.now(),
    anota = (m) => vistos.set(m, (vistos.get(m) || 0) + 1);
  p.on("pageerror", (e) => anota("ERROR " + e.stack.split("\n").slice(0, 3).join(" | ")));
  p.on("console", (m) => /error|warning/.test(m.type()) && anota(m.text().slice(0, 400)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}${hora ? "&hora=" + hora : ""}${nombre.endsWith("-sin") ? "&detalle=0" : ""}${process.env.EXTRA || ""}`, { timeout: 60000 });
    await p.waitForFunction(() => globalThis.__world?.tile?.(0, 0), undefined, { timeout: 1000 * (process.env.ESPERA || 100) });
    await p.waitForFunction(() => globalThis.__world.tile(0, 0).ortho, undefined, { timeout: 1000 * (process.env.ORTO || 40) }).catch(() => console.log("SIN ORTOFOTO"));
    await p.waitForTimeout(4000);
    console.log(nombre, Math.round((Date.now() - t0) / 1000) + " s", JSON.stringify(await p.evaluate(() => ({ ...globalThis.__rutasDetalle, lugares: undefined }))));
    // COSTO=1: ms por cuadro (30 cuadros con la placa vaciada al final, la mediana de 12 tandas), dibujos, triángulos y MB de geometría.
    // Intercalar a mano el mismo lugar con y sin: nombre "x" y "x-sin" (el que termina en -sin va con ?detalle=0).
    if (process.env.COSTO) {
      await p.waitForTimeout(6000);
      console.log("   ", JSON.stringify(await p.evaluate(async () => {
        const R = __renderer,
          gl = R.getContext(),
          px = new Uint8Array(4),
          t = [];
        for (let k = 0; k < 12; k++) {
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          const a = performance.now();
          for (let n = 0; n < 30; n++) __draw();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          t.push((performance.now() - a) / 30);
          await new Promise((r) => setTimeout(r, 60));
        }
        t.sort((a, b) => a - b);
        R.info.autoReset = false;
        R.info.reset();
        __draw();
        let mb = 0;
        const g = new Set();
        __scene.traverse((o) => o.geometry && g.add(o.geometry));
        for (const q of g) for (const a of [...Object.values(q.attributes), q.index]) mb += a?.array?.byteLength || 0;
        return { ms: +t[6].toFixed(2), min: +t[0].toFixed(2), dibujos: R.info.render.calls, tri: R.info.render.triangles, MB: +(mb / 1048576).toFixed(1) };
      })));
    }
    // AB=1: lo mismo sin recargar, prendiendo y apagando lo dibujado y la parte del sombreador, 14 pares intercalados. Es la medida que
    // vale con la placa compartida: entre una carga y otra el tiempo cambia al doble.
    if (process.env.AB) {
      await p.waitForTimeout(8000);
      console.log("    AB", JSON.stringify(await p.evaluate(async () => {
        const R = __renderer, gl = R.getContext(), px = new Uint8Array(4), mallas = [], calles = new Map(), bordes = new Set();
        __scene.traverse((o) => {
          if (o.name === "rutas-detalle") mallas.push([o, o.visible]);
          const d = o.material?.defines;
          if (d && ("RUTA_HUELLA" in d)) calles.set(o.material, d);
          if (d && ("BORDE_RUTA" in d)) bordes.add(o.material);
        });
        const era = [...bordes].map((m) => [m, m.visible]),
          pone = (si) => {
            for (const [m, v] of mallas) m.visible = si && v;
            for (const [m, v] of era) m.visible = si && v;
            for (const [m, d] of calles) {
              m.defines = si ? d : Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith("RUTA_")));
              m.needsUpdate = true;
            }
            for (let k = 0; k < 3; k++) __draw();
          },
          lee = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px),
          mide = () => {
            lee();
            const a = performance.now();
            for (let n = 0; n < 12; n++) __draw();
            lee();
            return (performance.now() - a) / 12;
          },
          cuenta = () => ((R.info.autoReset = false), R.info.reset(), __draw(), (R.info.autoReset = true), [R.info.render.calls, R.info.render.triangles]),
          dif = [], con = [], sin = [];
        pone(true); pone(false);
        const c0 = cuenta();
        pone(true);
        const c1 = cuenta();
        for (let k = 0; k < 14; k++) {
          const v = {};
          for (const si of k % 2 ? [true, false] : [false, true]) pone(si), (v[si] = mide());
          dif.push(v.true - v.false), con.push(v.true), sin.push(v.false);
          await new Promise((r) => setTimeout(r, 30));
        }
        pone(true);
        const med = (l) => +l.sort((a, b) => a - b)[l.length >> 1].toFixed(2);
        const cuartos = [...dif].sort((a, b) => a - b);
        return { con: med(con), sin: med(sin), dif: med(dif), entre: [cuartos[3], cuartos[10]].map((v) => +v.toFixed(2)), dibujos: c1[0] - c0[0], de: c1[0], tri: c1[1] - c0[1], calles: calles.size, bordes: era.map((e) => e[1]) };
      })));
    }
    if (dir !== "-") {
      await p.keyboard.press("KeyH");
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${dir}/${nombre}.jpg`, type: "jpeg", quality: 90 });
    }
    const vistas = process.env.VISTAS;
    if (dir !== "-" && (vistas || process.env.BORDE)) {
      await p.evaluate(() => {
        const E = __effects,
          era = E.update;
        E.update = function (...a) {
          const v = globalThis.__mira;
          if (v) {
            __camera.up.set(0, 1, 0);
            __camera.position.set(...v.slice(0, 3));
            __camera.lookAt(...v.slice(3));
            __camera.updateMatrixWorld(true);
          }
          return era.apply(this, a);
        };
      });
      const l = await p.evaluate(() => {
          // Las más cercanas al auto: lo de lejos se dibuja con menos detalle.
          const c = globalThis.__car,
            o = globalThis.__rutasDetalle.lugares;
          return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map((q) => [Math.hypot(q[0] - c.x, q[2] - c.z), ...q]).sort((a, b) => a[0] - b[0])]));
        }),
        foto = async (k, m) => {
          await p.evaluate((m) => void (globalThis.__mira = m), m);
          await p.waitForTimeout(700);
          await p.screenshot({ path: `${dir}/${nombre}-${k}.jpg`, type: "jpeg", quality: 90 });
        };
      for (const [k, v] of Object.entries(l)) {
        console.log("   ", k, v.length, "a", Math.round(v[0][0]) + " m");
        if (v[0][0] > 900 || (vistas !== "todo" && !vistas?.split(",").includes(k))) continue;
        const [, x, y, z, dx, dz] = v[0],
          o = 1.7;
        await foto(k, [x - dx * 14 - dz * o, y + 1.5, z - dz * 14 + dx * o, x + dx * 14, y + 0.7, z + dz * 14]);
      }
      if (process.env.BORDE) {
        const [x, y, z, dx, dz, hw] = Object.values(l).flat().sort((a, b) => a[0] - b[0])[0].slice(1);
        await foto("borde", [x - dz * (hw - 1), y + 1.5, z + dx * (hw - 1), x + dx * 7 - dz * (hw + 0.3), y, z + dz * 7 + dx * (hw + 0.3)]);
        await foto("alto", [x - dx * 30, y + 16, z - dz * 30, x + dx * 25, y, z + dz * 25]);
      }
    }
  } catch (e) {
    console.log(nombre, "FALLÓ", e.message.split("\n")[0]);
    if (dir !== "-") await p.screenshot({ path: `${dir}/${nombre}-mal.jpg`, type: "jpeg", timeout: 20000 }).catch(() => {});
  }
  for (const [m, k] of vistos) console.log("  ", k, "×", m);
  await p.close();
}
await b.close();
