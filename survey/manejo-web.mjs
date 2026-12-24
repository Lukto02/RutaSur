// El auto rígido (rigid.js) en el juego, con teclas simuladas. En la RN 8 llegando a Areco: 0-100,
// 100-0, un cambio de carril fuerte a 60 y un freno de mano a 50 con contravolanteo; en Escobar, la
// rama que baja del trébol y un lomo de burro de OSM a 20 y a 50; en San Antonio de Areco, el cordón
// subido en diagonal y un choque de costado a 30 contra un estacionado. Imprime la telemetría
// (velocidad, rolido y cabeceo, deriva, g de costado, ruedas apoyadas, cordón, chirrido, golpes) y
// saca capturas con la cámara de persecución y de costado a 4 m (`-lado`) en los momentos clave.
//   PUERTO=5197 GPU=1 [ESCENAS=rn8,trebol,lomo,areco] node survey/manejo-web.mjs [carpeta] [modelo]
// Sin tránsito (se lo saca para que no se cruce), en calidad baja y a 640×360, y sin dibujar salvo en
// las capturas: con SwiftShader y la PC ocupada cada cuadro tardaba más de 30 s. Con GPU=1 usa la placa
// (turno-gpu.mjs: a lo sumo dos a la vez). Las capturas van a survey/cache/manejo/ (o a la carpeta
// pedida) y la telemetría entera a telemetria.json ahí mismo.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { gameWait, intentos } from "./juego.mjs";

const dir = process.argv[2] || new URL("./cache/manejo/", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
const model = process.argv[3] || "";
mkdirSync(dir, { recursive: true });
const port = process.env.PUERTO || 5194;
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message) < 4 && console.log("ERROR en la página:", e.message, (e.stack || "").split("\n").slice(0, 3).join(" | ")));
const all = [];

// Piloto automático dentro de la página: aprieta y suelta teclas (eventos de teclado de verdad sobre
// window, como el jugador) según `__auto.cmd`, y anota la telemetría en cada cuadro.
async function install() {
  await page.evaluate(async () => {
    const { attitude } = await import("/src/fisica/rigid.js");
    const { cubiertas } = await import("/src/sonido/sound.js");
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const A = (globalThis.__auto = { cmd: { gas: "none", steer: "none" }, down: {}, log: [], tag: "", want: [], shots: [] });
    const press = (code, on) => {
      if (!!A.down[code] === on) return;
      A.down[code] = on;
      window.dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code }));
    };
    // Sin dibujar salvo en las capturas: con SwiftShader y la PC ocupada, cada cuadro dibujado
    // tardaba más de 30 s y la física (que es lo que se mide) no avanzaba.
    const gl = globalThis.__renderer,
      render = gl.render.bind(gl);
    gl.render = (...a) => A.drawing && render(...a);
    // Sin tránsito: que no aparezca ninguno y que se vayan los que hay.
    const city = globalThis.__traffic;
    // (main.js le pone `max` en cada cuadro.)
    Object.defineProperty(city, "max", { get: () => 0, set() {}, configurable: true });
    for (const c of city.cars) c.gone = true;
    globalThis.__hitLog = [];
    let last = -1;
    const tick = () => {
      requestAnimationFrame(tick);
      const p = globalThis.__car,
        w = globalThis.__world,
        t = globalThis.__time || 0;
      if (!p || !w || t === last) return;
      last = t;
      // Un comando con `for` (segundos de juego) pasa solo a `next` (y la fase a `nextTag`): el freno de
      // mano tiene que durar lo justo y desde node el tiempo de juego se mide de a 0,25 s o más.
      if (A.cmd.for !== undefined) {
        A.cmd.t0 ??= t;
        if (t - A.cmd.t0 >= A.cmd.for) {
          A.tag = A.cmd.nextTag || A.tag;
          A.cmd = A.cmd.next;
        }
      }
      const v = Math.hypot(p.vx, p.vz),
        { gas, steer, speed, lane = 0, hand = false, goal = p.h } = A.cmd;
      // Acelerador y freno.
      let W = false,
        S = false;
      if (gas === "full") W = true;
      else if (gas === "brake") S = v > 0.3;
      else if (gas === "hold") {
        W = v < speed - 0.4;
        S = v > speed + 2.5;
      }
      press("KeyW", W);
      press("KeyS", S);
      // Dirección: seguir el carril (`lane` m a la derecha del eje) o doblar a fondo.
      const q = w.nearest(p.x, p.z, 12, p.lift || 0);
      let hr = q.angle ?? p.h;
      if (Math.abs(wrap(hr - p.h)) > Math.PI / 2) hr += Math.PI;
      const rx = Math.cos(hr),
        rz = Math.sin(hr),
        off = q.seg ? (p.x - q.x) * rx + (p.z - q.z) * rz : 0;
      let D = false,
        L = false;
      if (steer === "lane" && q.seg) {
        const want = hr - Math.max(-0.25, Math.min(0.25, 0.12 * (off - lane)));
        const u = wrap(want - p.h) - 0.3 * (p.yaw || 0);
        D = u > 0.012;
        L = u < -0.012;
      } else if (steer === "right") D = true;
      else if (steer === "left") L = true;
      else if (steer === "counter") {
        // Contravolanteo: hacia donde va el auto si la deriva pasa de 3°; si no, al rumbo `goal`.
        const b = v > 1 ? wrap(Math.atan2(p.vx, -p.vz) - p.h) : 0,
          err = wrap(goal - p.h) - 0.25 * (p.yaw || 0);
        D = b > 0.05 || (Math.abs(b) <= 0.05 && err > 0.05);
        L = b < -0.05 || (Math.abs(b) <= 0.05 && err < -0.05);
      }
      press("KeyD", D);
      press("KeyA", L);
      press("Space", hand);
      // Capturas en el cuadro justo (con la página cargada, page.screenshot tarda segundos y el auto
      // ya pasó): se vuelve a dibujar y se lee el canvas en el mismo momento.
      while (A.want.length && t >= A.want[0].t) {
        const { name } = A.want.shift();
        A.drawing = true;
        globalThis.__draw();
        A.shots.push([name, globalThis.__renderer.domElement.toDataURL("image/jpeg", 0.85)]);
        // Y de costado (desde atrás el rolido y el cabeceo casi no se ven): la cámara a 4 m, 65° a la
        // izquierda de la trompa (se ve el costado y algo del frente), a la altura del techo; después
        // vuelve a donde estaba. A 7 m el auto quedaba chico.
        {
          const cam = globalThis.__camera,
            pos = cam.position.clone(),
            quat = cam.quaternion.clone(),
            a = p.h - 1.13,
            gy = p.rb ? p.rb.P[1] : 0;
          cam.position.set(p.x + Math.sin(a) * 4, gy + 0.75, p.z - Math.cos(a) * 4);
          cam.lookAt(p.x, gy - 0.05, p.z);
          globalThis.__draw();
          A.shots.push([name + "-lado", globalThis.__renderer.domElement.toDataURL("image/jpeg", 0.85)]);
          cam.position.copy(pos);
          cam.quaternion.copy(quat);
        }
        A.drawing = false;
      }
      if (!p.rb) return;
      const att = attitude(p),
        grade = Math.tan(att.pitch),
        beta = v > 2 ? wrap(Math.atan2(p.vx, -p.vz) - p.h) : 0;
      const ch = cubiertas(p, A.down, v).chirrido;
      A.log.push({
        tag: A.tag,
        t: +t.toFixed(3),
        kmh: +(v * 3.6).toFixed(1),
        roll: +((att.roll * 180) / Math.PI).toFixed(2),
        pitch: +((att.pitch * 180) / Math.PI).toFixed(2),
        beta: +((beta * 180) / Math.PI).toFixed(1),
        ay: +((p.ay || 0) / 9.81).toFixed(2),
        ax: +((p.ax || 0) / 9.81).toFixed(2),
        on: p.rb.wheels.map((h) => (h.on ? 1 : 0)).join(""),
        e: p.rb.wheels.map((h) => +h.e.toFixed(3)),
        y: +p.rb.P[1].toFixed(3),
        lift: +(p.lift || 0).toFixed(2),
        curb: +(p.curb || 0).toFixed(2),
        locked: !!p.locked,
        ch: +ch.toFixed(2),
        hit: +(globalThis.__hits?.pared || 0).toFixed(1),
        // Con qué chocó (collide.js resolve `log`).
        with: (globalThis.__hitLog || []).splice(0).slice(0, 3),
        x: +p.x.toFixed(2),
        z: +p.z.toFixed(2),
        h: +p.h.toFixed(3),
        gear: p.gear,
        off: +off.toFixed(2),
        up: +att.up.toFixed(3),
        // H = freno de mano; `rear` = ruedas de atrás trabadas (p.locked no cuenta las del freno de mano).
        keys: (W ? "W" : "") + (S ? "S" : "") + (L ? "A" : "") + (D ? "D" : "") + (hand ? "H" : ""),
        rear: p.rb.wheels.filter((h) => !h.front && h.locked).length,
      });
    };
    requestAnimationFrame(tick);
  });
}

const cmd = (c, tag) => page.evaluate(([c, tag]) => ((globalThis.__auto.cmd = c), tag && (globalThis.__auto.tag = tag)), [c, tag]);
const now = () => page.evaluate(() => globalThis.__auto.log.at(-1) || {});
// Guarda las capturas que juntó la página.
async function saveShots() {
  const shots = await page.evaluate(() => globalThis.__auto.shots.splice(0));
  for (const [name, url] of shots) writeFileSync(`${dir}/${name}.jpg`, Buffer.from(url.split(",")[1], "base64"));
}
// Espera hasta que se cumpla la condición sobre el último registro (o se acabe el tiempo de juego).
async function until(test, max) {
  for (let s = 0; s < max; s += 0.1) {
    await gameWait(page, 0.1);
    if (test(await now())) return true;
  }
  return false;
}
// Pone el auto en (x, z) mirando a h, a v m/s (se vuelve a apoyar: rigid.js lo nota por el salto).
// Pone el auto en (x, z) mirando a h, a v m/s (rigid.js lo vuelve a apoyar: nota el salto). `lift`:
// el alto del piso de la calle sobre el terreno ahí (puentes, ramas): con el de antes, main.js no
// encuentra la calzada y deshace cada paso (el auto quedaba clavado).
const put = (x, z, h, v, lift = 0) =>
  page.evaluate(
    ([x, z, h, v, lift]) => {
      const p = globalThis.__car,
        q = globalThis.__world.nearest(x, z, 4, lift);
      Object.assign(p, { x, z, h, vx: Math.sin(h) * v, vz: -Math.cos(h) * v, yaw: 0, steer: 0, rb: null, lift: q.lift || 0 });
      return [q.d?.toFixed(2), q.lift?.toFixed(2), q.kind];
    },
    [x, z, h, v, lift],
  );

// Lugares: un tramo recto largo de la Panamericana, una rama que baja y un lomo de burro en la ciudad.
const places = () =>
  page.evaluate(() => {
    const w = globalThis.__world,
      p = globalThis.__car,
      edges = [...globalThis.__traffic.graph.edges.values()];
    const lift = (x, z) => w.height(x, z) + (w.nearest(x, z, 3).lift || 0);
    const d = (e) => Math.hypot((e.ax + e.bx) / 2 - p.x, (e.az + e.bz) / 2 - p.z);
    // Lo más cerca del auto: lejos (más de ~400 m) la tesela todavía no está y el juego espera que
    // cargue (con la PC ocupada, minutos). La autopista sigue después del tramo: el piloto la sigue.
    const straight = edges.filter((e) => e.kind === "motorway" && !e.ramp && e.len > 60).sort((a, b) => d(a) - d(b))[0];
    let ramp = null,
      drop = 0;
    for (const e of edges)
      if (e.ramp && e.len > 80 && d(e) < 500) {
        const g = lift(e.ax, e.az) - lift(e.bx, e.bz);
        if (Math.abs(g) > drop) [ramp, drop] = [e, Math.abs(g)];
      }
    let bump = null;
    for (const t of w.tiles.values())
      for (const b of t.bumps || []) if (!bump || Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(bump.x - p.x, bump.z - p.z)) bump = b;
    const pick = (e, down) => e && { ax: e.ax, az: e.az, bx: e.bx, bz: e.bz, len: e.len, w: e.w, oneway: e.oneway, down, rev: down !== undefined && lift(e.ax, e.az) < lift(e.bx, e.bz) };
    return { straight: pick(straight), ramp: pick(ramp, drop), bump: bump && { x: bump.x, z: bump.z, dx: bump.dx, dz: bump.dz, w: bump.w, d: Math.hypot(bump.x - p.x, bump.z - p.z) }, me: [p.x, p.z] };
  });

const row = (r) =>
  `${r.tag.padEnd(8)} t ${r.t.toFixed(1).padStart(6)} ${String(r.kmh).padStart(5)} km/h rol ${r.roll.toFixed(1).padStart(5)} cab ${r.pitch
    .toFixed(1)
    .padStart(5)} deriva ${String(r.beta).padStart(5)} ay ${r.ay.toFixed(2).padStart(5)} ax ${r.ax.toFixed(2).padStart(5)} ruedas ${r.on} cordón ${r.curb} lift ${r.lift} chirr ${r.ch}${r.locked ? " traba" : ""} ${r.keys}`;

async function phase(tag, c, test, max, shots = []) {
  await cmd(c, tag);
  const t0 = (await now()).t || 0;
  // [segundos desde el comienzo, nombre] o [desde, hasta, cada, nombre] (tira de cuadros).
  const want = [];
  for (const sh of shots)
    if (sh.length === 2) want.push({ t: t0 + sh[0], name: sh[1] });
    else for (let k = 0, x = sh[0]; x <= sh[1] + 1e-6; x += sh[2], k++) want.push({ t: t0 + x, name: `${sh[3]}-${String(k).padStart(2, "0")}` });
  want.sort((a, b) => a.t - b.t);
  await page.evaluate((w) => (globalThis.__auto.want = w), want);
  for (let s = 0; s < max; s += 0.25) {
    await gameWait(page, 0.25);
    const r = await now();
    if (test && test(r, r.t - t0)) break;
  }
  await page.evaluate(() => (globalThis.__auto.want = []));
  await saveShots();
  const r = await now();
  console.log("fin", tag, r.t, r.kmh, "km/h", (await page.evaluate(() => [performance.memory?.usedJSHeapSize / 1e6 | 0, globalThis.__auto.log.length])).join(" MB, filas "));
}

const escenas = process.env.ESCENAS?.split(",");
async function run(name, lat, lon, rumbo, body) {
  if (escenas && !escenas.includes(name)) return;
  await intentos(page, `http://localhost:${port}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=baja`, async () => {
    if (model) for (let k = 0; k < 10 && (await page.evaluate(() => globalThis.__car.spec?.name || "")) !== model; k++) await page.keyboard.press("KeyG");
    // Cámara de persecución (C: capó → lejos → aérea → persecución).
    for (let k = 0; k < 3; k++) await page.keyboard.press("KeyC");
    await install();
    await gameWait(page, 1);
    await body();
    all.push(...(await page.evaluate(() => globalThis.__auto.log.splice(0))));
    writeFileSync(`${dir}/telemetria.json`, JSON.stringify(all));
  });
}

// 1) RN 8 llegando a San Antonio de Areco (recta, doble mano, al nivel del suelo): 0-100 y 100-0
//    desde donde aparece, y un cambio de carril fuerte a 60 a la mano de enfrente y vuelta.
await run("rn8", -34.226439, -59.492505, 113, async () => {
  const lane = await page.evaluate(() => {
    const p = globalThis.__car,
      q = globalThis.__world.nearest(p.x, p.z, 12, p.lift || 0);
    return q.seg?.oneway ? Math.max(0, q.w / 2 - 1.9) : q.w / 4;
  });
  console.log("carril a", lane.toFixed(2), "m del eje");
  const t0 = (await now()).t;
  await phase("0-100", { gas: "full", steer: "lane", lane }, (r) => r.kmh >= 100, 30, [[4, "1-arranca"]]);
  console.log("0-100 en", ((await now()).t - t0).toFixed(1), "s");
  const s0 = await page.evaluate(() => [globalThis.__car.x, globalThis.__car.z]);
  await phase("100-0", { gas: "brake", steer: "lane", lane }, (r) => r.kmh < 0.5, 12, [[0.45, "2-frena"], [0, 1.6, 0.2, "tira-frena"]]);
  const s1 = await page.evaluate(() => [globalThis.__car.x, globalThis.__car.z]);
  console.log("100-0 en", Math.hypot(s1[0] - s0[0], s1[1] - s0[1]).toFixed(1), "m");
  await phase("a60", { gas: "hold", speed: 60 / 3.6, steer: "lane", lane }, (r) => r.kmh > 59, 12);
  await phase("a60", { gas: "hold", speed: 60 / 3.6, steer: "lane", lane }, null, 1.5);
  // A la izquierda hasta pasar a la otra mano (sin salirse de la calzada) y de vuelta.
  // (Hasta cruzar el eje: más, en la RN 8 se sale de la calzada y se cruza al cantero.)
  const d0 = (await now()).t;
  await phase("dobla", { gas: "hold", speed: 60 / 3.6, steer: "left" }, (r) => r.off < 0.3, 0.9, [[0.55, "3-dobla"], [0, 0.8, 0.1, "tira-dobla"]]);
  await phase("contra", { gas: "hold", speed: 60 / 3.6, steer: "right" }, null, Math.max(0.3, (await now()).t - d0), [[0.4, "3-contra"]]);
  await phase("vuelve", { gas: "hold", speed: 60 / 3.6, steer: "lane", lane }, null, 4);
  // Freno de mano a 50: volante a la derecha y espacio 0,45 s (la cola sale), después contravolanteo
  // hasta volver al rumbo de la ruta.
  await phase("a50", { gas: "hold", speed: 50 / 3.6, steer: "lane", lane }, (r) => Math.abs(r.kmh - 50) < 1.5, 8);
  const road = (await now()).h;
  await phase(
    "mano",
    { gas: "none", steer: "right", hand: true, for: 0.45, nextTag: "salida", next: { gas: "hold", speed: 40 / 3.6, steer: "counter", goal: road } },
    null,
    4,
    [[0.3, "7-mano"], [0.8, "7-contra"], [0, 2.4, 0.15, "tira-mano"]],
  );
});

// 2) Trébol de la Panamericana y la RP 25 (Escobar): la rama que baja, a 60.
await run("trebol", -34.356891, -58.798151, 28, async () => {
  const pl = await places();
  const rp = pl.ramp;
  if (!rp) return console.log("sin rama cerca");
  const [ax, az, bx, bz] = rp.rev ? [rp.bx, rp.bz, rp.ax, rp.az] : [rp.ax, rp.az, rp.bx, rp.bz];
  const ux = (bx - ax) / rp.len,
    uz = (bz - az) / rp.len;
  const top = await page.evaluate(([x, z]) => globalThis.__world.nearest(x, z, 4, 99).lift || 0, [ax + ux * 3, az + uz * 3]);
  console.log("rama de", rp.len.toFixed(0), "m que baja", rp.down.toFixed(1), "m; puesto:", await put(ax + ux * 3, az + uz * 3, Math.atan2(ux, -uz), 50 / 3.6, top));
  await phase("bajada", { gas: "hold", speed: 50 / 3.6, steer: "lane", lane: 0 }, null, Math.min(14, rp.len / 13.9 + 1.5), [[2, "5-bajada"]]);
});

// 2b) Lomo de burro de OSM (traffic_calming) en Escobar, a 20 y a 50: el auto 30 m antes, por su
//     carril, y la captura cuando la trompa está arriba.
await run("lomo", -34.362643, -58.789679, 0, async () => {
  const b = (await places()).bump;
  console.log("lomo más cerca a", b ? b.d.toFixed(0) + " m" : "-");
  if (!b || b.d > 200) return;
  // Cerca del medio de la calle: por el carril de la derecha (w/4) se iba contra los estacionados.
  const h = Math.atan2(b.dx, -b.dz),
    bl = Math.min(0.6, b.w / 6);
  for (const kmh of [20, 50]) {
    const back = Math.max(25, kmh * 0.9);
    await put(b.x - b.dx * back + -b.dz * bl, b.z - b.dz * back + b.dx * bl, h, kmh / 3.6);
    const arrive = back / (kmh / 3.6);
    await phase("lomo" + kmh, { gas: "hold", speed: kmh / 3.6, steer: "lane", lane: bl }, null, arrive + 2, [[arrive - 0.05, "6-lomo" + kmh], [arrive - 0.5, arrive + 0.7, 0.1, "tira-lomo" + kmh]]);
  }
});

// 3) San Antonio de Areco (donde la camioneta quedaba de frente): un lomo de burro a 30 si hay uno
//    cerca, y el cordón de la izquierda subido en diagonal a 25.
await run("areco", -34.246, -59.472, 0, async () => {
  const pl = await places();
  const b = pl.bump;
  console.log("lomo más cerca a", b ? b.d.toFixed(0) + " m" : "-");
  const lane = await page.evaluate(() => {
    const p = globalThis.__car,
      q = globalThis.__world.nearest(p.x, p.z, 12, 0);
    return q.seg?.oneway ? Math.max(0, q.w / 2 - 1.9) : q.w / 4;
  });
  if (b && b.d < 450) {
    const h = Math.atan2(b.dx, -b.dz),
      bl = Math.min(1.8, b.w / 4);
    await put(b.x - b.dx * 30 + -b.dz * bl, b.z - b.dz * 30 + b.dx * bl, h, 30 / 3.6);
    await phase("lomo", { gas: "hold", speed: 30 / 3.6, steer: "lane", lane: bl }, null, 5.5, [[3.6, "6-lomo"]]);
  } else await phase("arranca", { gas: "hold", speed: 25 / 3.6, steer: "lane", lane }, (r) => r.kmh > 24, 10);
  // Al cordón de la izquierda (a la derecha están los estacionados: contra ellos se clava).
  await phase("cordón", { gas: "hold", speed: 25 / 3.6, steer: "left" }, (r) => r.curb > 0 || r.on !== "1111", 3);
  await phase("cordón", { gas: "hold", speed: 25 / 3.6, steer: "none" }, null, 1.2, [[0.15, "4-cordon"]]);
  await phase("para", { gas: "brake", steer: "none" }, (r) => r.kmh < 0.5, 4);
  // Choque de costado a 30 contra un estacionado (parked.js lo corre): el auto propio le pega de trompa en
  // la puerta del lado de la calle, cruzado (90°) o en diagonal (60° o 45°, como quien se abre de golpe),
  // desde 9 o 6 m. Se busca el estacionado más cerca con ese camino libre: a más de 0,3 m de los costados
  // del auto propio contra postes, árboles y otros autos. Desde atrás no sirve: en una fila de estacionados
  // el camino a la cola pasa por el de atrás, y corrido hacia la calle pasaba rozándolo y se clavaba en un
  // poste de la vereda. Los obstáculos se piden alrededor de cada candidato (pedidos alrededor del auto,
  // a 80 m faltaban los vecinos y elegía uno "solo" que no lo estaba).
  const target = await page.evaluate(() => {
    const p = globalThis.__car,
      w = globalThis.__world;
    const segDist = (px, pz, ax, az, bx, bz) => {
      const dx = bx - ax,
        dz = bz - az,
        l = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l));
      return Math.hypot(px - ax - t * dx, pz - az - t * dz);
    };
    const cands = [];
    for (const o of w.obstacles(p.x, p.z, 60))
      if (o[5]) {
        const L = Math.hypot(o[2] - o[0], o[3] - o[1]);
        cands.push({ o, x: (o[0] + o[2]) / 2, z: (o[1] + o[3]) / 2, ux: (o[2] - o[0]) / L, uz: (o[3] - o[1]) / L });
      }
    for (const c of cands) c.d = Math.hypot(c.x - p.x, c.z - p.z);
    cands.sort((a, b) => a.d - b.d);
    for (const deg of [90, 60, 45])
      for (const dist of [9, 6])
        for (const c of cands) {
          const near = w.obstacles(c.x, c.z, 20),
            a = (deg * Math.PI) / 180;
          for (const sn of [1, -1])
            for (const su of deg === 90 ? [1] : [1, -1]) {
              const nx = -c.uz * sn,
                nz = c.ux * sn,
                // Hacia dónde va el auto propio: contra el costado, con algo de avance a lo largo.
                dx = -Math.sin(a) * nx + Math.cos(a) * su * c.ux,
                dz = -Math.sin(a) * nz + Math.cos(a) * su * c.uz,
                // Centro del auto propio cuando la trompa toca (costado del estacionado a 0,9 m del eje).
                ex = c.x + nx * 0.9 - dx * 2.3,
                ez = c.z + nz * 0.9 - dz * 2.3,
                sx = ex - dx * dist,
                sz = ez - dz * dist;
              let ok = true;
              // Todo a nivel de calle hasta el costado del estacionado: con un cordón en el medio (el
              // estacionado arriba de la vereda) el cordón desviaba al auto y no llegaba a pegarle.
              for (let k = 0; k <= 16 && ok; k++) {
                const px = sx + ((ex + dx * 2.2 - sx) * k) / 16,
                  pz = sz + ((ez + dz * 2.2 - sz) * k) / 16,
                  b = w.height(px, pz);
                if (w.curb(px, pz, b) > b + 0.03) ok = false;
              }
              for (const o of near) {
                if (!ok) break;
                if (o[5] && o[5] === c.o[5]) continue;
                // El auto propio como tres círculos (trompa, medio, cola) a lo largo del camino.
                for (let k = 0; k <= 12 && ok; k++)
                  for (const l of [-1.5, 0, 1.5]) {
                    const px = sx + ((ex - sx) * k) / 12 + dx * l,
                      pz = sz + ((ez - sz) * k) / 12 + dz * l;
                    if (segDist(px, pz, o[0], o[1], o[2], o[3]) < o[4] + 1.2) {
                      ok = false;
                      break;
                    }
                  }
                if (!ok) break;
              }
              if (ok && w.nearest(sx, sz, 4).seg) return { x: c.x, z: c.z, d: c.d, sx, sz, fx: dx, fz: dz, deg, dist };
            }
        }
    return null;
  });
  if (!target) return console.log("sin estacionados con camino libre");
  const { fx, fz, sx, sz } = target,
    tHit = target.dist / 8.3;
  console.log("estacionado a", target.d.toFixed(0), "m, a", target.deg, "° desde", target.dist, "m; puesto:", await put(sx, sz, Math.atan2(fx, -fz), 30 / 3.6));
  const before = [target.x, target.z];
  await phase("choque", { gas: "none", steer: "none" }, null, tHit + 2.2, [[tHit, "8-choque"], [Math.max(0, tHit - 0.4), tHit + 1.4, 0.1, "tira-choque"]]);
  const after = await page.evaluate(([x, z]) => {
    for (const o of globalThis.__world.obstacles(x, z, 12)) if (o[5]?.mv) return [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2, o[5].mv.h - o[5].mv.h0];
    return null;
  }, before);
  console.log("el estacionado", after ? `se corrió ${Math.hypot(after[0] - before[0], after[1] - before[1]).toFixed(2)} m y giró ${((after[2] * 180) / Math.PI).toFixed(1)}°` : "no se movió");
});

writeFileSync(`${dir}/telemetria.json`, JSON.stringify(all));
// Resumen: una fila cada 0,25 s y los extremos de cada fase.
let lastT = -1;
for (const r of all)
  if (r.t - lastT >= 0.25) {
    console.log(row(r));
    lastT = r.t;
  }
for (const r of all) if (r.with?.length) console.log("golpe", r.tag, r.t, r.kmh, "km/h", JSON.stringify(r.with));
const tags = [...new Set(all.map((r) => r.tag))];
for (const tag of tags) {
  const rs = all.filter((r) => r.tag === tag),
    ext = (k) => [Math.min(...rs.map((r) => r[k])), Math.max(...rs.map((r) => r[k]))].map((v) => v.toFixed(1)).join("..");
  console.log(`${tag.padEnd(8)} rol ${ext("roll")} cab ${ext("pitch")} deriva ${ext("beta")} ay ${ext("ay")} ax ${ext("ax")} up mín ${Math.min(...rs.map((r) => r.up)).toFixed(2)} golpe ${Math.max(...rs.map((r) => r.hit || 0)).toFixed(1)} m/s ${(rs.at(-1).kmh)} km/h al final`);
}
console.log(errors.length ? "errores: " + errors.slice(0, 5).join(" / ") : "sin errores");
await browser.close();
