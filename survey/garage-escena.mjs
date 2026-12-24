// La escena del taller (garage.js): entra, prueba cambios y sale, con una hoja de cuadros por caso, los tiempos de cuadro y el estado final.
//   GPU=1 PUERTO=5248 [CARPETA=] [HORA=15] [CLIMA=] [CALIDAD=alta] [AUTOS=gol,hilux] [TRAFICO=1] node survey/garage-escena.mjs lat,lon caso[,caso...]
// Casos: completa, costado, reves, adentro, rapido, saltear, panel (capturas con la interfaz), gestos, color, garaje, policia, viaje, oculta.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [q = "-34.35,-58.79", lista = "completa"] = process.argv.slice(2),
  [lat, lon] = q.split(","),
  E = process.env,
  dir = E.CARPETA || "survey/cache/garage",
  base = `http://localhost:${E.PUERTO || 5197}/`,
  resto = `&hora=${E.HORA || 15}&calidad=${E.CALIDAD || "alta"}${E.CLIMA ? "&clima=" + E.CLIMA : ""}${E.TRAFICO ? "" : "&trafico=0"}${E.MAS || ""}`,
  pre = E.PRE || "";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: E.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] : [] }),
  p = await browser.newPage({ viewport: { width: 1440, height: 810 } }),
  errores = new Set();
p.on("pageerror", (e) => errores.add("ERROR " + e.stack.split("\n").slice(0, 3).join(" | ")));
p.on("console", (m) => (m.type() === "error" || /Shader Error|INVALID|CONTEXT_LOST|taller:/.test(m.text())) && errores.add(m.type() + " " + m.text().slice(0, 300)));
const listo = () => p.waitForFunction(() => document.querySelector("#coords")?.textContent && !document.body.classList.contains("flying"), undefined, { timeout: 100000 }),
  w = (ms) => p.waitForTimeout(ms),
  shot = (n) => p.screenshot({ path: `${dir}/${pre}${n}.jpg`, type: "jpeg", quality: 88 });
await p.goto(`${base}?lat=${lat}&lon=${lon}${resto}`);
await listo();
const donde = await p.evaluate(async () => {
  for (let k = 0; k < 90 && ![...__world.tiles.values()].some((t) => t.stations.some((s) => s.taller)); k++) await new Promise((ok) => setTimeout(ok, 500));
  const s = [...__world.tiles.values()].flatMap((t) => t.stations.filter((s) => s.taller)).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
  return s && __world.ll(s.x, s.z);
});
if (!donde) throw new Error("sin taller cerca de " + q);
if (E.IR !== "0") {
  await p.goto(`${base}?lat=${donde[0]}&lon=${donde[1]}${resto}`);
  await listo();
}
await w(+(E.ESPERA || 6000));
await p.evaluate(() => {
  const g = __garage,
    era = g.dibujado.bind(g),
    lienzo = document.querySelector("#view");
  globalThis.__T0 = 0;
  globalThis.__cuadros = [];
  let ultimo = performance.now(),
    eran = new Set(__renderer.info.programs.map((x) => x.id));
  globalThis.__tareas = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) __tareas.push([e.startTime, e.duration]); }).observe({ entryTypes: ["longtask"] });
  globalThis.__nuevos = [];
  const f = (t) => { globalThis.__cuadros.push([t, t - ultimo, g.escena.fase, globalThis.__dibujo, performance.now() - t]); ultimo = t; for (const q of __renderer.info.programs) if (!eran.has(q.id)) { eran.add(q.id); __nuevos.push([t, q.name, q.cacheKey.slice(0, 160)]); } requestAnimationFrame(f); };
  requestAnimationFrame(f);
  g.dibujado = () => {
    era();
    const H = globalThis.__hoja;
    if (!H || !H.max || performance.now() < H.prox || H.n >= H.max) return;
    H.prox = Math.max(performance.now(), H.prox + H.cada);
    const x = (H.n % 4) * 480, y = Math.floor(H.n / 4) * 270;
    H.g.drawImage(lienzo, x, y, 480, 270);
    H.g.fillStyle = "#fff"; H.g.font = "16px sans-serif";
    H.g.fillText(((performance.now() - H.t0) / 1000).toFixed(2) + " " + g.escena.fase, x + 8, y + 20);
    H.n++;
  };
  globalThis.__empezar = (cada, max) => {
    if (globalThis.__sinHoja) max = 0;
    const c = document.createElement("canvas"); c.width = 1920; c.height = Math.ceil(max / 4) * 270 || 1;
    globalThis.__hoja = { c, g: c.getContext("2d", { willReadFrequently: false }), n: 0, max, cada, t0: performance.now(), prox: 0 };
    globalThis.__cuadros.length = 0;
  };
  // El auto en ejes del lote más cercano.
  globalThis.__lote = () => { const c = __car, s = [...__world.tiles.values()].flatMap((t) => t.stations.filter((s) => s.taller)).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; return s; };
  globalThis.__poner = (u, v, h, vel = 0) => { const s = __lote(), c = __car; [c.x, c.z] = s.point(u, v); c.h = h + s.angle; c.vx = Math.sin(c.h) * vel; c.vz = -Math.cos(c.h) * vel; c.yaw = 0; c.rb = null; };
});
if (E.CAPO !== "1") for (let i = 0; i < 3; i++) await p.keyboard.press("KeyC"), await w(120);
const guardar = async (n) => {
    if (E.HOJA === "0") return;
    const d = await p.evaluate(() => { const c = __hoja.c.toDataURL("image/jpeg", 0.85); globalThis.__hoja = null; return c; });
    fs.writeFileSync(`${dir}/${pre}${n}.jpg`, Buffer.from(d.split(",")[1], "base64"));
  },
  tiempos = (n) => p.evaluate((n) => {
    const por = {};
    for (const [, d, f] of __cuadros.slice(1)) (por[f] ||= []).push(d);
    return n + ": " + Object.entries(por).map(([f, a]) => { const s = [...a].sort((x, y) => x - y); return `${f} ${a.length} cuadros, mediana ${s[s.length >> 1].toFixed(0)} ms, peor ${s.slice(-3).map((x) => x.toFixed(0)).join("/")}`; }).join("; ") + "; de más de 60 ms a los " + __cuadros.slice(1).filter((c) => c[1] > 60).map((c) => ((c[0] - __cuadros[0][0]) / 1000).toFixed(2) + " s (" + c[1].toFixed(0) + ", dibujar " + c[3]?.toFixed(0) + ")").join(", ") + "\n   tareas largas de la CPU: " + __tareas.filter((x) => x[0] > __cuadros[0][0]).map((x) => ((x[0] - __cuadros[0][0]) / 1000).toFixed(2) + " s (" + x[1].toFixed(0) + ")").join(", ") + "\n   programas nuevos: " + __nuevos.splice(0).map((x) => ((x[0] - __cuadros[0][0]) / 1000).toFixed(2) + " " + x[1] + " " + x[2]).join(" / ");
  }, n),
  programas = () => p.evaluate(() => __renderer.info.programs.length),
  estado = () => p.evaluate(() => { const c = __car, s = __lote(), [u, v] = s.local(c.x, c.z), g = __garage; return JSON.stringify({ fase: g.escena.fase, plan: g.escena.plan?.modo || g.escena.plan?.donde, u: +u.toFixed(2), v: +v.toFixed(2), h: +(((c.h - s.angle + 9 * Math.PI) % (2 * Math.PI)) - Math.PI).toFixed(2), vel: +Math.hypot(c.vx, c.vz).toFixed(2), puerta: +(s.puerta || 0).toFixed(2), dano: !!c.damage, dialogo: document.querySelector("#menu").open, clases: document.body.className, toca: __world.obstacles(c.x, c.z, 4).length }); }),
  fase = (f) => p.waitForFunction((f) => __garage.escena.fase === f, f, { timeout: 30000, polling: 30 }),
  frente = () => p.evaluate(() => __poner(-3.75, 6.5, 0)).then(() => w(700)),
  E_ = () => p.keyboard.press("KeyE");
const casos = {
  // Lo de siempre en el mismo lugar, para comparar: manejar por la calle del taller.
  async base() {
    await p.evaluate(() => __poner(-20, 12.9, -Math.PI / 2)), await w(500);
    await p.evaluate(() => __empezar(300, 0));
    await p.keyboard.down("KeyW"), await w(4000), await p.keyboard.up("KeyW");
    console.log(await tiempos("base"));
  },
  async completa(n = "completa") {
    await frente();
    await p.evaluate(() => __empezar(300, 32));
    await E_();
    console.log(n, "entra", await estado());
    await fase("adentro");
    console.log(n, "adentro", await estado());
    await w(1300);
    await p.keyboard.press("Escape");
    await w(60);
    console.log(n, "sale", await estado());
    await fase("nada");
    console.log(n, "listo", await estado());
    await w(900);
    console.log(await tiempos(n));
    await guardar(n);
    console.log(n, "después", await estado());
  },
  async desde(n, ...a) {
    await p.evaluate((a) => __poner(...a), a);
    await w(400);
    await p.evaluate(() => __empezar(300, 16));
    await E_();
    console.log(n, "entra", await estado());
    await fase("adentro");
    console.log(n, "adentro", await estado(), await tiempos(n));
    await guardar(n);
    await p.keyboard.press("Escape"), await w(200), await p.keyboard.press("KeyW"), await w(400);
    console.log(n, "salteada la salida", await estado());
  },
  costado: () => casos.desde("costado", 3, 6, -1.4),
  reves: () => casos.desde("reves", -3.75, 6, Math.PI),
  adentro: () => casos.desde("adentro", -3.75, -4, 0),
  rapido: () => casos.desde("rapido", -1.5, 9.4, -0.25, 6),
  async saltear() {
    for (const ms of [30, 400, 1200, 2400, 3200]) {
      await frente();
      await E_();
      await w(ms);
      await p.keyboard.press("Space");
      await w(250);
      const a = await estado();
      await p.keyboard.press("Escape");
      await w(ms);
      await p.mouse.click(700, 400);
      await w(150);
      console.log("saltear a los", ms, "\n  ", a, "\n  ", await estado());
    }
  },
  async panel() {
    await frente();
    await E_();
    await w(700), await shot("p0-afuera");
    await fase("adentro"), await w(120), await shot("p1-panel"), await w(1500), await shot("p2-panel");
  },
  async gestos() {
    await frente();
    await E_(), await w(500), await p.keyboard.press("Space"), await w(900);
    for (const k of (E.GESTOS || "gomas,frenos,motor,escape,altura,peso,direccion,aleron").split(",")) {
      await p.evaluate(() => __empezar(300, 12));
      await p.evaluate((k) => { const s = document.querySelector(`[data-part=${k}]`) || document.querySelector(`[data-slider=${k}]`); s.focus(); const n = k === "altura" ? 12 : 1; for (let i = 0; i < n; i++) s.paso(k === "altura" ? -1 : 1); }, k);
      await w(3700);
      console.log(await tiempos(k));
      await guardar("g-" + k);
    }
    await p.keyboard.press("Escape"), await w(200), await p.keyboard.press("Space");
  },
  // Lo estético (estetica.js), de a un cambio: CAMBIOS='[{"llanta":2}]'.
  async tuneo() {
    await frente();
    await E_(), await w(500), await p.keyboard.press("Space"), await w(1200);
    // Cuánto tarda cada paso, aparte de lo que cargue la ciudad.
    await p.evaluate(() => {
      globalThis.__pasos = [];
      for (const [o, k] of [[__garage, "tunear"], [__garage, "aplica"], [__garage.taller, "step"], [__garage, "vestir"]]) {
        const f = o[k].bind(o);
        o[k] = (...a) => { const t = performance.now(), r = f(...a), d = performance.now() - t; if (d > 4) __pasos.push(k + " " + d.toFixed(0)); return r; };
      }
    });
    await p.evaluate(() => __empezar(230, 0)), await w(3300);
    console.log(await tiempos("sin tocar nada"));
    const lista = JSON.parse(E.CAMBIOS || '[{"acabado":2},{"llanta":2},{"labio":2},{"ala":4},{"vinilo":5,"numero":"17"},{"polarizado":3},{"neon":1}]');
    for (const [i, c] of lista.entries()) {
      await p.evaluate(() => __empezar(+230, 12));
      await p.evaluate((c) => __garage.tunear(c), c);
      await w(3300);
      console.log(await tiempos(JSON.stringify(c)), "\n   mis pasos:", await p.evaluate(() => __pasos.splice(0).join(", ")));
      await guardar("t" + i + "-" + Object.keys(c)[0]);
    }
    await p.keyboard.press("Escape"), await w(200), await p.keyboard.press("Space");
  },
  // Las solapas de lo estético, y un cambio hecho con el teclado, salteado con la X, que tiene que seguir después de recargar.
  async pantalla() {
    await frente();
    await E_(), await w(500), await p.keyboard.press("Space"), await w(900);
    for (const [i, g] of ["Estilo", "Pintura", "Ruedas", "Carrocería", "Luces y vidrios"].entries()) {
      await p.click(`[data-pane=taller] .tira button:text-is("${g}")`), await w(350), await shot("s" + i);
    }
    await p.click(`[data-pane=taller] .tira button:text-is("Ruedas")`), await w(300);
    await p.focus("[data-estetica=llanta]"), await p.keyboard.press("ArrowRight"), await w(500);
    const antes = await p.evaluate(() => !!__garage.taller.gesto);
    await p.keyboard.press("KeyX"), await w(300);
    console.log("con la X:", antes, "->", await p.evaluate(() => !!__garage.taller.gesto + " elevador " + __garage.taller.elev.x + " menú " + document.querySelector("#menu").open));
    await p.click(`[data-pane=taller] .tira button:text-is("Pintura")`), await w(200);
    await p.fill("[data-estetica=numero] input", "17"), await p.keyboard.press("Enter"), await w(1800);
    await p.fill("[data-estetica=patente] input", "ab123xy"), await p.keyboard.press("Enter"), await w(1800), await shot("s5-puesto");
    const lee = () => p.evaluate(() => localStorage.getItem("estetica:gol"));
    const v = await lee();
    await p.reload(), await listo(), await w(4000);
    console.log("guardado:", v, "\n  igual al recargar:", v === (await lee()), await p.evaluate(() => JSON.stringify(__garage.car.userData.vestidor.e)));
    await shot("s6-recargado");
  },
  async color() {
    await frente();
    await E_(), await w(500), await p.keyboard.press("Space"), await w(900);
    await p.evaluate(() => __empezar(200, 12));
    await p.click("#paints [data-color='3104319'], #paints button:nth-child(7)");
    await w(2600);
    console.log(await tiempos("color"));
    await guardar("color");
    await p.keyboard.press("Escape"), await w(200), await p.keyboard.press("Space");
  },
  async garaje() {
    await p.evaluate(() => __poner(-3.75, 6.5, Math.PI)), await w(700);
    await p.evaluate(() => __empezar(200, 24));
    await p.evaluate(() => __menu.open("garaje")), await w(1600);
    await p.evaluate((a) => __garage.elegir(a, 0xd9dadb), E.AUTO || "hilux"), await w(2000);
    await p.keyboard.press("Escape"), await w(1300);
    console.log(await tiempos("garaje"));
    await guardar("garaje");
  },
  async autos() {
    for (const a of (E.AUTOS || "gol,p208,r12,uno,corolla,hilux,p504,furgon").split(",")) {
      await p.evaluate((a) => __garage.choose(a, 0xb01020), a);
      await w(600);
      await frente();
      await p.evaluate(() => __empezar(450, 20));
      await E_();
      await fase("adentro");
      const x = await estado();
      await w(500), await p.keyboard.press("Escape"), await fase("nada");
      const y = await estado();
      await w(500);
      console.log(await tiempos(a), "\n  ", x, "\n  ", y, "\n  ", await estado());
      await guardar("auto-" + a);
    }
  },
  async viaje() {
    await frente();
    await E_(), await w(900);
    // En plena entrada: cambia de lugar desde el código, como un tramo de rally.
    await p.evaluate(() => { const s = __lote(); globalThis.__volver = __world.ll(s.x, s.z); });
    await p.keyboard.press("KeyM"), await w(400);
    console.log("viaje: M en la entrada", await estado());
    await p.click("[data-tab=mapa]"), await w(600);
    await p.fill("#point", (+donde[0] + 0.0012).toFixed(6) + ", " + (+donde[1]).toFixed(6));
    await p.click("#card .green");
    await w(2500);
    console.log("viaje: después", await estado());
    await shot("viaje");
  },
  async policia() {
    await frente();
    await p.evaluate(() => (__police.level = 2));
    await E_(), await w(300);
    console.log("policia: perseguido no entra", await estado(), "nivel", await p.evaluate(() => __police.level));
    await p.evaluate(() => (__police.level = 0));
  },
  async oculta() {
    await frente();
    await E_(), await w(800);
    const c = await browser.newPage(); // la pestaña del juego queda atrás
    await c.goto("about:blank"), await w(2500), await c.close();
    await p.bringToFront(), await fase("adentro");
    console.log("oculta", await estado());
    await p.keyboard.press("Escape"), await w(200), await p.keyboard.press("Space");
  },
};
await p.evaluate((x) => {
  globalThis.__sinHoja = x;
  // Cuánto tarda cada paso de la escena de un saque (lo que pasa de 4 ms) y por qué sale como sale.
  const g = globalThis.__garage;
  globalThis.__pasos = [];
  for (const k of ["entrar", "salir", "panel", "fundir", "soltar", "listo", "tick"]) {
    const f = g[k].bind(g);
    g[k] = (...a) => { const t = performance.now(), r = f(...a), d = performance.now() - t; if (d > 4) __pasos.push(k + " " + d.toFixed(0)); if (k === "salir" && g.escena.plan) __pasos.push("sale: " + g.escena.plan.donde + (g.escena.plan.porque ? " (" + g.escena.plan.porque + ")" : "")); return r; };
  }
  // Cuánto de cada cuadro es de la CPU y en qué: dibujar, la escena y el resto.
  const d = __post.render.bind(__post);
  __post.render = (...a) => { const t = performance.now(); d(...a); globalThis.__dibujo = performance.now() - t; };
}, E.HOJA === "0");
console.log("programas", await programas());
// PERFIL=1: qué corrió en cada tarea de la CPU de más de 90 ms.
const cdp = E.PERFIL && (await p.context().newCDPSession(p));
let cero = 0;
if (cdp) {
  await p.evaluate(() => { globalThis.__lentas = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => e.duration > 90 && __lentas.push([e.startTime, e.duration]))).observe({ type: "longtask" }); });
  await cdp.send("Profiler.enable"), await cdp.send("Profiler.setSamplingInterval", { interval: 1000 }), await cdp.send("Profiler.start");
  cero = await p.evaluate(() => performance.now());
}
for (const c of lista.split(",")) {
  await (casos[c] ? casos[c]() : console.log("no hay caso", c));
  console.log("   pasos:", (await p.evaluate(() => (globalThis.__pasos || []).splice(0))).join(", "));
}
if (cdp) {
  const lentas = await p.evaluate(() => __lentas),
    { profile: f } = await cdp.send("Profiler.stop"), nodo = new Map(f.nodes.map((n) => [n.id, n])), padre = new Map();
  for (const n of f.nodes) for (const h of n.children || []) padre.set(h, n.id);
  const nombre = (id) => { const c = nodo.get(id).callFrame; return (c.functionName || "?") + ":" + c.url.split("/").at(-1).split("?")[0] + ":" + c.lineNumber; };
  let t = f.startTime;
  const at = f.samples.map((id, i) => ((t += f.timeDeltas[i]), (t - f.startTime) / 1000 + cero));
  for (const [ini, dura] of lentas) {
    const total = {};
    f.samples.forEach((id, i) => { if (at[i] < ini || at[i] > ini + dura) return; const v = new Set(); for (let q = id; q; q = padre.get(q)) { const k = nombre(q); if (!v.has(k)) v.add(k), (total[k] = (total[k] || 0) + f.timeDeltas[i] / 1000); } });
    console.log(`lenta ${dura.toFixed(0)} ms a los ${((ini - cero) / 1000).toFixed(2)}: ` + Object.entries(total).filter(([k]) => !/^.root/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 11).map(([k, d]) => k + " " + d.toFixed(0)).join(", "));
  }
}
console.log("programas", await programas());
console.log("errores:", [...errores]);
await browser.close();
