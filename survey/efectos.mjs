// Efectos en secuencia, cuadro por cuadro y a 60 por segundo aunque la placa esté ocupada: el reloj lo lleva la prueba.
//   GPU=1 TURNOS_GPU=4 [CALIDAD=alta] [ANTES=1] [AUTO=gol] node survey/efectos.mjs caso[:hora[:clima[:cámara[:lat[:lon[:rumbo]]]]]] …
// Todos los casos que se pidan, en un solo Chromium (lo que tarda es la fila de la placa).
// casos: llama (soltar a fondo con el auto preparado, cuadros desde el estampido más fuerte), quieto (llamaradas de fuerza conocida con el auto parado),
//   goma (patinando), arranca (desde parado), tierra (en el camino de tierra más largo de alrededor), agua (mojado), choque, vapor. Deja survey/cache/efectos/<caso>-<hora>.jpg (con antes- adelante): una hoja de 4 × 3 cuadros, y las medidas en la consola.
// ANTES=1: effects.js, escape.js, sound.js y main.js de survey/cache/efectos/antes (copias de antes de la ronda, *.web.js).
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const { CALIDAD = "alta", PUERTO = "5197", ANTES, CADA = "", PRESET = "Picadas", AUTO = "gol" } = process.env,
  dir = "survey/cache/efectos/";
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
for (const pedido of process.argv.slice(2)) {
  const [caso, hora = "22", clima = "", CAM = "", lat = "-34.57992", lon = "-61.090955", rumbo = "0"] = pedido.split(":"),
    nombre = `${ANTES ? "antes-" : ""}${caso}-${hora}${process.env.SUFIJO || ""}`;
  try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on("pageerror", (e) => console.log("ERROR " + e.stack.split("\n").slice(0, 3).join(" | ")));
  p.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 400)));
  if (ANTES)
    for (const f of ["vehiculos/effects", "sonido/escape", "sonido/sound", "main"])
      await p.route(new RegExp(`/src/${f}\\.js(\\?.*)?$`), async (r) => r.fulfill({ response: await r.fetch({ url: `http://localhost:${PUERTO}/${dir}antes/src/${f}.web.js` }) }));
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), cola = [];
    window.requestAnimationFrame = (f) => (window.__mano ? cola.push(f) : raf(f));
    let t = 0;
    window.__toma = () => ((window.__mano = true), new Promise((ok) => raf((n) => raf((n) => ((t = n), ok())))));
    window.__paso = (n = 1, ms = 1000 / 60) => { for (; n > 0; n--) { t += ms; for (const f of cola.splice(0)) f(t); } };
  });
  const va = async (lat, lon, rumbo) => {
    await p.goto(`http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&hora=${hora}&calidad=${CALIDAD}${clima ? "&clima=" + clima : ""}`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent && !document.body.classList.contains("flying"), undefined, { timeout: 120000 });
  };
  await va(lat, lon, rumbo);
  if (caso === "tierra") {
    const q = await p.evaluate(() => {
      let m = null;
      for (const t of __world.tiles.values()) for (const g of t.roads) {
        if (!g.dirt) continue;
        const l = Math.hypot(g[2] - g[0], g[3] - g[1]);
        if (!m || l > m.l) m = { l, a: __world.ll(g[0] + (g[2] - g[0]) * 0.1, g[1] + (g[3] - g[1]) * 0.1), h: (Math.atan2(g[2] - g[0], -(g[3] - g[1])) * 180) / Math.PI };
      }
      return m;
    });
    if (q) await va(q.a[0], q.a[1], q.h.toFixed(1));
  }
  await p.waitForTimeout(6000);
  await p.keyboard.press("KeyH");
  await p.evaluate(async ([AUTO, PRESET]) => {
    const { PRESETS, setTune } = await import("/src/taller/tune.js");
    setTune(AUTO, PRESETS[PRESET]);
    if (AUTO !== "gol") await __elegir(AUTO), await new Promise((ok) => setTimeout(ok, 4000));
    await __toma();
  }, [AUTO, PRESET]);
  const r = await p.evaluate(async ({ caso, CAM, CADA, MODELO }) => {
    const R = __renderer, fotos = [], E = __effects, info = [];
    // Cámara de la prueba, en los ejes del auto: [costado, alto, atrás] y a dónde mira.
    const CAMARAS = { cerca: [[1.6, 0.75, 4.6], [0.25, 0.42, 1.9]], atras: [[0.2, 1.15, 6.2], [0.2, 0.6, 0]], lado: [[4.2, 0.9, 3.4], [0, 0.4, 1.6]], lejos: [[2.2, 1.6, 10], [0, 0.7, 0]], rueda: [[3, 0.8, 4.4], [0.5, 0.35, 0.8]], frente: [[-3.6, 1.5, -6.6], [0.4, 0.6, -2]] },
      cual = CAMARAS[CAM || { llama: "cerca", rival: "cerca", brasas: "cerca", quieto: "cerca", goma: "lejos", arranca: "atras", tierra: "lejos", agua: "lejos", choque: "frente", vapor: "frente" }[caso]];
    let sujeto = null;
    if (cual && CAM !== "juego") {
      const cam = __camera, draw = R.render.bind(R);
      R.render = (s, c) => {
        if (c === cam) {
          const q = sujeto || __car, S = Math.sin(q.h), C = Math.cos(q.h), y = sujeto ? q.y : __coche.position.y, W = ([a, h, z]) => [q.x + C * a - S * z, y + h, q.z + S * a + C * z];
          c.position.set(...W(cual[0]));
          c.up.set(0, 1, 0);
          c.lookAt(...W(cual[1]));
          c.fov = 42;
          c.updateProjectionMatrix();
          c.updateMatrixWorld();
          __sky?.position.copy(c.position);
        }
        draw(s, c);
      };
    }
    const H = document.createElement("canvas"), g = H.getContext("2d"), N = 12, cada = +CADA || { llama: 1, rival: 1, quieto: 1, goma: 9, arranca: 9, tierra: 9, agua: 6, choque: 4, vapor: 14 }[caso];
    H.width = 4 * 640;
    H.height = 3 * 360;
    const foto = () => {
      const i = fotos.length;
      if (i >= N) return;
      __draw();
      g.drawImage(R.domElement, (i % 4) * 640, Math.floor(i / 4) * 360, 640, 360);
      fotos.push(1);
      info.push(E.list.length);
    };
    const tecla = (k, on) => dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code: k, key: k, bubbles: true }));
    const P = (s) => __paso(Math.round(s * 60));
    P(0.5);
    const fila = [];
    if (caso === "llama") {
      // Acelera, suelta y guarda desde el estampido más fuerte: se prueba hasta que salga uno.
      let fuerte = 0;
      const f = E.flame.bind(E);
      E.flame = (...a) => { fuerte = Math.max(fuerte, a[0]); fila.push(+a[0].toFixed(2)); f(...a); };
      for (let k = 0; k < 7 && !fotos.length; k++) {
        tecla("KeyW", true);
        for (let i = 0; i < 260 && !fotos.length; i++) { fuerte = 0; __paso(); if (fuerte > 0.6) for (let j = 0; j < N; j++) (foto(), __paso()); }
        tecla("KeyW", false);
        for (let i = 0; i < 120 && !fotos.length; i++) { fuerte = 0; __paso(); if (fuerte > 0.6) for (let j = 0; j < N; j++) (foto(), __paso()); }
      }
    } else if (caso === "quieto") {
      // Cuatro llamaradas (fuerza, azul), tres cuadros de cada una.
      const q = __car, S = Math.sin(q.h), C = Math.cos(q.h);
      for (const [f, azul] of [[0.35, 0.8], [0.6, 0.45], [1, 0.05], [1, 0.9]]) {
        const l = 2.1, b = __coche.userData.bocas?.[0] || { x: 0.45, y: 0.27, z: l, lado: 0 };
        E.flame(f, q.x - S * b.z + C * b.x, __coche.position.y + b.y, q.z + C * b.z + S * b.x, [-S, C], [0, 0], { azul });
        for (let j = 0; j < 3; j++) { __paso(j ? 2 : 1); const i = [0, 4, 8][j] + [[0.35], [0.6], [1, 0.05], [1, 0.9]].findIndex((v) => v[0] === f && (v[1] === undefined || v[1] === azul)); __draw(); g.drawImage(R.domElement, (i % 4) * 640, Math.floor(i / 4) * 360, 640, 360); info.push(E.list.length); }
        P(3);
      }
    } else if (caso === "rival") {
      // Un auto del tránsito vestido de rival (MODELO, si se pide), y una llamarada por el camino del juego: escape → picadas.js → main.js.
      const P1 = __picadas, ctx = { city: __traffic, p: __car };
      P1.on = true;
      P1.prob = () => 0;
      for (let k = 0; k < 400 && !fotos.length; k++) {
        const c = __traffic.cars.filter((o) => ["hatch", "sedan", "old"].includes(o.kind) && o.slot?.g && Math.hypot(o.x - __car.x, o.z - __car.z) < 85).sort((a, b) => Math.hypot(a.x - __car.x, a.z - __car.z) - Math.hypot(b.x - __car.x, b.z - __car.z))[0];
        if (!c) { P(0.5); continue; }
        if (!P1.preparar(c, ctx) || !c.picada.visto || (MODELO && c.picada.visto !== MODELO)) continue;
        sujeto = c;
        const u = P1.escape.update;
        P(0.2);
        if (!c.picada) continue;
        P1.escape.update = () => [{ f: 0.95, en: 0, azul: 0.1 }];
        P1.manejar(1 / 60, { ...ctx, mojado: 0, limit: 60, world: __world, keys: {} });
        P1.escape.update = u;
        fila.push(c.picada.visto + " " + P1.estampidos.length + " pendientes");
        for (let j = 0; j < N; j++) (__paso(), foto());
      }
    } else if (caso === "brasas") {
      // Cuatro llamaradas a pleno andando, a los 4, 11 y 20 cuadros de cada una.
      tecla("KeyW", true); P(3.5);
      const { bocaMundo } = await import("/src/vehiculos/effects.js");
      for (let i = 0; i < 4; i++) {
        for (let j = 0, b = 0; j < 40 && !b; j++) {
          E.clear();
          const o = bocaMundo(__coche.userData.bocas[0], __coche.position.x, __coche.position.y, __coche.position.z, __coche.quaternion);
          E.flame(1, o.x, o.y, o.z, o.dir, [__car.vx, __car.vz], { azul: 0.1 });
          b = E.list.filter((q) => q.rastro).length;
          if (b) fila.push(b);
        }
        for (const [k, n] of [[0, 4], [1, 7], [2, 9]]) { __paso(n); __draw(); g.drawImage(R.domElement, i * 640, k * 360, 640, 360); info.push(E.list.length); }
        P(0.5);
      }
    } else if (caso === "goma") {
      tecla("KeyW", true); P(3.2); tecla("KeyD", true); tecla("Space", true); P(0.25);
      for (let j = 0; j < N; j++) (foto(), __paso(cada));
    } else if (caso === "arranca") {
      // Desde parado a fondo: el humo negro de un diésel preparado (AUTO=hilux).
      tecla("KeyW", true);
      for (let j = 0; j < N; j++) (foto(), __paso(cada), fila.push(Math.round(__car.rpm)));
    } else if (caso === "tierra" || caso === "agua") {
      tecla("KeyW", true); P(5);
      for (let j = 0; j < N; j++) (foto(), __paso(cada));
    } else if (caso === "choque") {
      const q = __car, S = Math.sin(q.h), C = Math.cos(q.h), y = __coche.position.y;
      E.crash(14, q.x + S * 2.2 + C * 0.5, y + 0.55, q.z - C * 2.2 + S * 0.5, [-S, C], [S * 9, -C * 9], y, [0.6, 0.05, 0.05]);
      for (let j = 0; j < N; j++) (foto(), __paso(cada));
    } else if (caso === "costo") {
      // Lo que cuestan 400 de humo llenando el cuadro, contra ninguna: mediana de 80 dibujos intercalados, esperando a la placa.
      const gl = R.getContext(), px = new Uint8Array(4), q = __car, S = Math.sin(q.h), C = Math.cos(q.h), y = __coche.position.y, T = [[], []], J = [];
      const llena = () => { E.clear(); for (let i = 0; i < 400; i++) { const d = 1 + (i % 40) * 0.12, l = ((i * 7) % 23) / 8 - 1.4; E.add("humo", q.x - S * d + C * l, y + 0.3 + (i % 9) * 0.12, q.z + C * d + S * l, 0, 0, 0); } for (let i = 0; i < 2; i++) E.update(0.3, [0.8, 0.8, 0.8]); };
      for (let k = 0; k < 160; k++) {
        if (k % 2) llena(); else (E.clear(), E.update(0, [1, 1, 1]));
        const t0 = performance.now();
        if (k % 2) for (let j = 0; j < 10; j++) E.update(0, [0.8, 0.8, 0.8]);
        const t1 = performance.now();
        __draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (k > 19) (T[k % 2].push(performance.now() - t1), k % 2 && J.push((t1 - t0) / 10));
      }
      const med = (v) => v.sort((a, b) => a - b)[v.length >> 1];
      fila.push("sin " + med(T[0]).toFixed(2) + " ms", "con 400 " + med(T[1]).toFixed(2) + " ms", "update " + med(J).toFixed(3) + " ms");
      foto();
    } else if (caso === "vapor") {
      (__car.damage ||= { toe: [0, 0, 0, 0], dents: 0, last: -1 }).engine = 0.9;
      for (let j = 0; j < N; j++) (foto(), __paso(cada));
    }
    for (const k of ["KeyW", "KeyD", "Space"]) tecla(k, false);
    return { hoja: H.toDataURL("image/jpeg", 0.88), info, fila, v: Math.hypot(__car.vx, __car.vz) * 3.6, piso: document.querySelector("#surface")?.textContent };
  }, { caso, CAM, CADA, MODELO: process.env.MODELO || "" });
  writeFileSync(`${dir}${nombre}.jpg`, Buffer.from(r.hoja.split(",")[1], "base64"));
  console.log(nombre, "partículas por cuadro:", r.info.join(" "), "| km/h", r.v.toFixed(0), "| " + r.piso, r.fila.length ? "| llamaradas " + r.fila.join(" ") : "");
  await p.close();
  } catch (e) {
    console.log(nombre, "FALLÓ", e.message.split("\n")[0]);
    for (const q of b.contexts().flatMap((c) => c.pages())) await q.close();
  }
}
await b.close();
