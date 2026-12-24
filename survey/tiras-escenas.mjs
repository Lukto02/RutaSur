// Las escenas de tiras.mjs: cada una prepara lo suyo y devuelve { tira, ...lo que haya medido }.
const con = (f, a) => (p) => p.evaluate(f, a);
// Adentro de la página: espera a uno que camina y le acerca el auto de a saltos cortos (con uno de más de 25 m la gente es otra).
const ALGUIEN = `async (d) => {
  const L = () => __gente.list.filter((g) => !g.oculto && g.e === "camina" && g.v > 0.7).sort((a, b) => Math.hypot(a.x - __car.x, a.z - __car.z) - Math.hypot(b.x - __car.x, b.z - __car.z));
  for (let i = 0; i < 1500 && !L().length; i++) await __cuadro();
  const g = L()[0];
  if (!g) return null;
  for (let k = 0; k < 12; k++) {
    const dx = g.x - __car.x, dz = g.z - __car.z, e = Math.hypot(dx, dz);
    if (e < d) break;
    const a = Math.min(18, e - d + 1);
    Object.assign(__car, { x: __car.x + (dx / e) * a, z: __car.z + (dz / e) * a, vx: 0, vz: 0, yaw: 0, rb: null });
    for (let i = 0; i < 6; i++) await __cuadro();
  }
  return __gente.list.includes(g) ? g : null;
}`;
export const ESCENAS = {
  // De costado a uno que camina; `patina`: m/s del pie apoyado contra el piso no se ve desde acá (gente.test.js lo mide).
  camina: con(async () => {
    const L = () => __gente.list.filter((g) => !g.oculto && g.e === "camina" && g.v > 0.9).sort((a, b) => Math.hypot(a.x - __car.x, a.z - __car.z) - Math.hypot(b.x - __car.x, b.z - __car.z));
    for (let i = 0; i < 400 && !L().length; i++) await __cuadro();
    const g = L()[0];
    if (!g) return { nadie: __gente.list.length };
    let x = g.x, z = g.z;
    const h = g.h;
    __toma.f = () => { const s = Math.sin(h), c = Math.cos(h); return { de: [g.x + c * -4.6 + s * 0.6, g.y + 1.3, g.z + s * -4.6 - c * 0.6], a: [g.x, g.y + 0.85, g.z], fov: 26 }; };
    for (let i = 0; i < 12; i++) await __cuadro();
    const tira = await __tira(14, 90, { ancho: 190, columnas: 7, caja: { x: 0.3, y: 0, w: 0.4, h: 1 }, cada: () => g.v.toFixed(2) });
    __toma.f = null;
    return { tira, v: g.v, e: g.e };
  }),
  // Bocinazo con gente cerca.
  bocina: con(async (alguien) => {
    const g = await (0, eval)(alguien)(20);
    if (!g) return {};
    const d = 7; const h0 = g.h;
    Object.assign(__car, { x: g.x - Math.sin(h0) * d, z: g.z + Math.cos(h0) * d, h: h0, vx: 0, vz: 0, yaw: 0, rb: null });
    __toma.f = () => ({ de: [g.x + Math.sin(h0) * 4 + 2, g.y + 1.6, g.z - Math.cos(h0) * 4], a: [g.x, g.y + 1, g.z], fov: 34 });
    for (let i = 0; i < 40; i++) await __cuadro();
    const tira = await __tira(12, 110, { ancho: 240, columnas: 6, caja: { x: 0.2, y: 0, w: 0.6, h: 1 }, antes: () => __gente.ruido(1, __car.x, __car.z, "bocina"), cada: () => g.e });
    __toma.f = null;
    return { tira };
  }, ALGUIEN),
  // El auto se sube a la vereda a 45 km/h contra uno. Primero va al lado (al aparecer en otro lado, la gente es otra).
  salta: con(async (alguien) => {
    const g = await (0, eval)(alguien)(20);
    if (!g) return {};
    const h0 = g.h + Math.PI;
    const pon = (d, v) => Object.assign(__car, { x: g.x - Math.sin(h0) * d, z: g.z + Math.cos(h0) * d, h: h0, vx: Math.sin(h0) * v, vz: -Math.cos(h0) * v, yaw: 0, rb: null });
    let de = [g.x, g.y, g.z];
    __toma.f = () => ({ de: [de[0] - Math.cos(h0) * 6.5, de[1] + 1.6, de[2] - Math.sin(h0) * 6.5], a: [de[0], de[1] + 0.8, de[2]], fov: 46 });
    const tira = await __tira(14, 110, { ancho: 260, columnas: 7, caja: { x: 0.1, y: 0, w: 0.8, h: 1 }, antes: () => (pon(17, 12.5), (de = [g.x, g.y, g.z])), cada: () => g.e + " " + g.v.toFixed(1) });
    __toma.f = null;
    return { tira, sigue: __gente.list.includes(g) };
  }, ALGUIEN),
  // Una moto que frena y arranca: tu auto se le pone adelante y después se va.
  moto: con(async () => {
    const M = () => __police.city.cars.filter((c) => c.kind === "moto" && c.slot?.g && c.state === "drive" && c.v > 4).sort((a, b) => Math.hypot(a.x - __car.x, a.z - __car.z) - Math.hypot(b.x - __car.x, b.z - __car.z));
    for (let i = 0; i < 1500 && !M().length; i++) await __cuadro();
    const m = M()[0];
    if (!m) return { motos: 0, autos: __police.city.cars.length };
    const s0 = Math.sin(m.h), c0 = -Math.cos(m.h);
    const pon = (d) => Object.assign(__car, { x: m.x + s0 * d, z: m.z + c0 * d, h: m.h, vx: 0, vz: 0, yaw: 0, rb: null });
    pon(22);
    __toma.f = () => { const s = Math.sin(m.h), c = Math.cos(m.h), y = m.y ?? 0; return { de: [m.x + s * 1.6 - c * 4.2, y + 1.2, m.z - c * 1.6 - s * 4.2], a: [m.x, y + 0.75, m.z], fov: 34 }; };
    for (let i = 0; i < 900 && m.v > 3; i++) await __cuadro();
    let fue = false;
    const tira = await __tira(16, 200, { ancho: 230, columnas: 8, caja: { x: 0.2, y: 0, w: 0.6, h: 1 }, cada: (k) => (k > 8 && !fue && ((fue = true), pon(-60)), (m.v * 3.6).toFixed(0) + " km/h pie " + (m.pie || 0).toFixed(1)) });
    __toma.f = null;
    return { tira, sigue: __police.city.cars.includes(m) };
  }),
  // El paso a nivel más cercano con barrera, desde el auto parado y desde el costado. EXTRA=&tren=1
  tren: con(async () => {
    for (let i = 0; i < 1500 && !__tren.pasos.some((q) => q.barrera); i++) await __cuadro();
    const q = __tren.pasos.filter((q) => q.barrera).sort((a, b) => Math.hypot(a.x - __car.x, a.z - __car.z) - Math.hypot(b.x - __car.x, b.z - __car.z))[0];
    if (!q) return { pasos: __tren.pasos.length };
    const b = q.brazos[0], dx = -b.lz, dz = b.lx, e = b.estorbo;
    Object.assign(__car, { x: e.x - dx * 14, z: e.z - dz * 14, h: Math.atan2(dx, -dz), vx: 0, vz: 0, yaw: 0, rb: null });
    for (let i = 0; i < 200; i++) await __cuadro();
    __tren.proximo = 0;
    for (let i = 0; i < 400 && !__tren.tren; i++) (__tren.proximo = Math.min(0, __tren.proximo)), await __cuadro();
    if (!__tren.tren) return { sinTren: true, q: { sinVia: q.sinVia, x: q.x - __car.x, z: q.z - __car.z, h: __car.h }, reloj: __tren.reloj };
    const y = b.y;
    __toma.f = () => ({ de: [e.x - dx * 11 + b.lx * -1.5, y + 2.6, e.z - dz * 11 + b.lz * -1.5], a: [q.x, y + 1.4, q.z], fov: 62 });
    const tira = await __tira(20, 1500, { ancho: 330, columnas: 5, cada: () => (__tren.tren ? (q.enVia - __tren.tren.s).toFixed(0) + " m" : "pasó") });
    __toma.f = null;
    return { tira, tipo: __tren.tren?.tipo, esperan: __police.city.cars.filter((c) => Math.hypot(c.x - q.x, c.z - q.z) < 40 && c.v < 0.3).length };
  }),
  // Te detienen: el agente se baja del patrullero (un auto del tránsito que hace de patrullero) y viene a la ventanilla.
  detenido: con(async () => {
    const A = () => __police.city.cars.filter((c) => c.half < 2.6 && c.kind !== "moto" && c.slot?.g && !c.tr && c.v < 9 && Math.hypot(c.x - __car.x, c.z - __car.z) < 140)[0];
    for (let i = 0; i < 900 && !A(); i++) await __cuadro();
    const c = A();
    if (!c) return {};
    const s = Math.sin(c.h), k = -Math.cos(c.h);
    Object.assign(__car, { x: c.x + s * 7, z: c.z + k * 7, h: c.h, vx: 0, vz: 0, yaw: 0, rb: null });
    for (let i = 0; i < 50; i++) await __cuadro();
    // Con el modelo de un patrullero, para ver la puerta.
    const F = __police.city.view;
    F.remove(c.slot);
    Object.assign(c, { cop: true, movil: "corolla", slot: F.add({ kind: "sedan", color: 0x16356f, cop: true, movil: "corolla", seed: 3 }) });
    for (let i = 0; i < 5; i++) await __cuadro();
    __police.held = 6;
    // Del lado de la puerta que se abre: la derecha del patrullero es (-k, s).
    __toma.f = () => { const l = __detencion.f?.lado || 1, y = __car.y || c.y || 0; return { de: [c.x - k * l * 5 - s * 2.6, y + 1.9, c.z + s * l * 5 - k * 2.6], a: [c.x + s * 2.2, y + 0.8, c.z + k * 2.2], fov: 56 }; };
    const tira = await __tira(16, 420, { ancho: 260, columnas: 8, cada: () => (__detencion.f?.e || "") + (__detencion.puerta ? " puerta " + __detencion.puerta.k.toFixed(1) : "") });
    c.cop = false;
    __toma.f = null;
    return { tira };
  }),
  pajaros: con(async () => {
    const P = __pajaros, c = __car;
    for (let i = 0; i < 2500 && !P.lista.some((b) => !b.vuela); i++) P.miraEn = Math.min(P.miraEn, P.reloj + 0.1), await __cuadro();
    const b = P.lista.find((b) => !b.vuela);
    if (!b) return { ninguno: true };
    const n = P.lista.length, dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, x = b.x, y = b.y, z = b.z;
    __toma.f = () => ({ de: [x - ux * 6 - uz * 3, y + 1.4, z - uz * 6 + ux * 3], a: [x, y + 0.9, z], fov: 46 });
    for (let i = 0; i < 20; i++) await __cuadro();
    const tira = await __tira(12, 130, { ancho: 300, columnas: 6, antes: () => Object.assign(c, { x: x - ux * 24, z: z - uz * 24, h: Math.atan2(ux, -uz), vx: ux * 12, vz: uz * 12, yaw: 0, rb: null }), cada: () => P.lista.filter((b) => b.vuela).length + " vuelan" });
    __toma.f = null;
    return { tira, n, especie: b.especie };
  }),
  lluvia: con(async () => ({ tira: await __tira(9, 260, { ancho: 420, columnas: 3 }) })),
  lluviaCapo: async (p) => { await p.keyboard.press("KeyC"); await p.waitForTimeout(900); const r = await p.evaluate(async () => ({ tira: await __tira(9, 260, { ancho: 420, columnas: 3 }) })); for (let i = 0; i < 3; i++) await p.keyboard.press("KeyC"), await p.waitForTimeout(150); return r; },
  // C: las cuatro cámaras seguidas.
  camara: con(async () => {
    const tecla = () => window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyC", bubbles: true }));
    let k = 0;
    const pasos = [];
    let u = null;
    const mide = () => { const c = __camera.position; if (u) pasos.push(+Math.hypot(c.x - u[0], c.y - u[1], c.z - u[2]).toFixed(2)); u = [c.x, c.y, c.z]; };
    let sigue = true;
    (async () => { while (sigue) { await __cuadro(); mide(); } })();
    const tira = await __tira(24, 90, { ancho: 260, columnas: 6, cada: (i) => (i % 8 === 1 && tecla(), "") });
    sigue = false;
    for (let i = 0; i < 1; i++) tecla();
    return { tira, saltoMayor: Math.max(...pasos) };
  }),
  atras: con(async () => {
    const t = (tipo) => window.dispatchEvent(new KeyboardEvent(tipo, { code: "KeyX", bubbles: true }));
    return { tira: await __tira(16, 60, { ancho: 260, columnas: 8, cada: (i) => (i === 1 && t("keydown"), i === 8 && t("keyup"), "") }) };
  }),
  // Una copa y la vereda, quietos.
  viento: con(async () => {
    const c = __car, s = Math.sin(c.h), k = Math.cos(c.h);
    __toma.f = () => ({ de: [c.x, c.y + 1.7, c.z], a: [c.x + s * 14 + k * 9, c.y + 5, c.z - k * 14 + s * 9], fov: 34 });
    for (let i = 0; i < 5; i++) await __cuadro();
    const A = [], g = Object.assign(document.createElement("canvas"), { width: 300, height: 168 }).getContext("2d", { willReadFrequently: true });
    for (let q = 0; q < 2; q++) { __draw(); g.drawImage(__renderer.domElement, 0, 0, 300, 168); A.push(g.getImageData(0, 0, 300, 168).data); const t = performance.now(); while (performance.now() - t < 700) await __cuadro(); }
    let d = 0;
    for (let i = 0; i < A[0].length; i += 4) d += Math.abs(A[0][i] - A[1][i]) > 8;
    const tira = await __tira(4, 700, { ancho: 480, columnas: 2 });
    __toma.f = null;
    return { tira, pixelesQueCambian: +((400 * d) / A[0].length).toFixed(1) + " %" };
  }),
  // Un control policial en la ruta: aparece adelante, el agente hace alto, se para al lado y da el pase. LUGAR de ruta de 80 o más.
  control: con(async () => {
    const V = __vida, P = __police, W = __world;
    P.on = true;
    V.options.controles = true;
    V.r = () => 0.1; // te toca parar
    let c = null;
    for (let i = 0; i < 1200 && !c; i++) {
      if (i % 20 === 0) c = V.ubicar(__car, { police: P, world: W });
      await __cuadro();
    }
    if (!c) return { sinLugar: true, e: P.straight(__car, 600)?.e && { rank: P.straight(__car, 600).e.rank, len: P.straight(__car, 600).e.len, speed: P.straight(__car, 600).e.speed } };
    V.control = c;
    V.reloj ??= 0;
    const lado = c.lane, h = Math.atan2(c.ux, -c.uz);
    let a = -190, v = 17, sigue = true, fase = 0;
    // Una ida suave hasta el agente; después se va.
    (async () => {
      let t = performance.now();
      while (sigue) {
        await __cuadro();
        const n = performance.now(), dt = Math.min(0.1, (n - t) / 1000);
        t = n;
        const falta = -2.5 - a;
        if (!fase) v = falta > 0.1 ? Math.min(v, Math.sqrt(2 * 2.4 * falta) + 0.15) : 0;
        if (!fase && c.quien === "pase" && v < 0.3) fase = 1;
        if (fase) v = Math.min(12, v + 2 * dt);
        a += v * dt;
        Object.assign(__car, { x: c.x + c.ux * a - c.uz * lado, z: c.z + c.uz * a + c.ux * lado, h, vx: c.ux * v, vz: c.uz * v, yaw: 0, rb: null });
      }
    })();
    for (let i = 0; i < 2000 && a < -32; i++) await __cuadro();
    const y = W.height(c.x, c.z);
    __toma.f = () => ({ de: [c.x - c.ux * 9 + c.uz * (c.w / 2 - 1.2), y + 1.9, c.z - c.uz * 9 - c.ux * (c.w / 2 - 1.2)], a: [c.x + c.ux * 1 - c.uz * (c.w / 2), y + 1, c.z + c.uz * 1 + c.ux * (c.w / 2)], fov: 50 });
    const tira = await __tira(20, 600, { ancho: 320, columnas: 5, cada: () => c.quien + " " + (v * 3.6).toFixed(0) + " km/h" });
    __toma.f = null;
    sigue = false;
    return { tira, patrullero: !!c.cop, d: c.cop && Math.hypot(c.cop.x - c.x, c.cop.z - c.z) };
  }),
  // Con la barrera baja: a 60 km/h la rompe; y después el auto queda parado arriba de la vía con el tren viniendo.
  rompe: con(async () => {
    const q = await __paso();
    if (!q) return { pasos: __tren.pasos.length };
    await __despeja();
    const b = q.brazos[0], dx = -b.lz, dz = b.lx, e = b.estorbo, h = Math.atan2(dx, -dz);
    const pon = (d, v) => Object.assign(__car, { x: e.x - dx * d, z: e.z - dz * d, h, vx: dx * v, vz: dz * v, yaw: 0, rb: null });
    pon(14, 0);
    if (!(await __viene(q))) return { sinTren: true };
    for (let i = 0; i < 2000 && q.baja < 1; i++) await __cuadro();
    const y = b.y;
    __toma.f = () => ({ de: [e.x + dx * 6.5 + b.lx * 3, y + 2.3, e.z + dz * 6.5 + b.lz * 3], a: [e.x - dx * 1.5, y + 0.9, e.z - dz * 1.5], fov: 62 });
    pon(13, 17);
    const tira = await __tira(10, 110, { ancho: 320, columnas: 5, cada: () => (Math.hypot(__car.vx, __car.vz) * 3.6).toFixed(0) + " km/h " + (b.roto ? "rota" : "") });
    __toma.f = null;
    return { tira, dano: __car.dmg ?? __car.damage };
  }),
  // A 25 km/h contra la barrera baja: frena ahí, no pasa.
  topa: con(async () => {
    const q = await __paso();
    if (!q) return { pasos: __tren.pasos.length };
    await __despeja();
    const b = q.brazos[0], dx = -b.lz, dz = b.lx, e = b.estorbo, h = Math.atan2(dx, -dz);
    const pon = (d, v) => Object.assign(__car, { x: e.x - dx * d, z: e.z - dz * d, h, vx: dx * v, vz: dz * v, yaw: 0, rb: null });
    pon(14, 0);
    if (!(await __viene(q))) return { sinTren: true };
    for (let i = 0; i < 2000 && q.baja < 1; i++) await __cuadro();
    const y = b.y;
    pon(9, 6.4);
    __toma.f = () => ({ de: [e.x + dx * 6.5 + b.lx * 3, y + 2.3, e.z + dz * 6.5 + b.lz * 3], a: [e.x - dx * 1.5, y + 0.9, e.z - dz * 1.5], fov: 62 });
    const tira = await __tira(10, 220, { ancho: 320, columnas: 5, cada: () => (Math.hypot(__car.vx, __car.vz) * 3.6).toFixed(0) + " km/h" });
    __toma.f = null;
    return { tira };
  }),
  // Tu auto parado arriba de la vía: el tren tiene que parar antes. Después, contra el costado del tren.
  via: con(async () => {
    const q = await __paso();
    if (!q) return { pasos: __tren.pasos.length };
    await __despeja();
    const b = q.brazos[0], dx = -b.lz, dz = b.lx, e = b.estorbo, h = Math.atan2(dx, -dz);
    Object.assign(__car, { x: e.x - dx * 14, z: e.z - dz * 14, h, vx: 0, vz: 0, yaw: 0, rb: null });
    if (!(await __viene(q))) return { sinTren: true };
    const T = __tren.tren;
    Object.assign(__car, { x: q.x, z: q.z, h, vx: 0, vz: 0, yaw: 0, rb: null });
    let salto = 0, u = [__car.x, __car.z];
    const s0 = Math.sin(h), y = b.y;
    __toma.f = () => ({ de: [q.x - dx * 13 + b.lx * 5, y + 3.2, q.z - dz * 13 + b.lz * 5], a: [q.x, y + 1, q.z], fov: 62 });
    const tira = await __tira(20, 1200, { ancho: 320, columnas: 5, cada: () => { const c = __car; salto = Math.max(salto, Math.hypot(c.x - u[0], c.z - u[1])); u = [c.x, c.z]; return __tren.tren ? "a " + (q.enVia - __tren.tren.s).toFixed(1) + " m, " + (__tren.tren.vel * 3.6).toFixed(0) + " km/h" : "pasó"; } });
    __toma.f = null;
    return { tira, seCorrio: salto, tipo: T.tipo, falta: __tren.tren && q.enVia - __tren.tren.s, vel: __tren.tren?.vel };
  }),
  // Se le cruza a la locomotora con ella a 6 m y a toda marcha: lo corre, no lo revolea.
  arrolla: con(async () => {
    const q = await __paso();
    if (!q) return { pasos: __tren.pasos.length };
    await __despeja();
    const b = q.brazos[0], dx = -b.lz, dz = b.lx, e = b.estorbo, h = Math.atan2(dx, -dz), y = b.y;
    Object.assign(__car, { x: e.x - dx * 14, z: e.z - dz * 14, h, vx: 0, vz: 0, yaw: 0, rb: null });
    if (!(await __viene(q))) return { sinTren: true };
    const T = __tren.tren, c = __car;
    for (let i = 0; i < 3000 && q.enVia - T.s > 9; i++) await __cuadro();
    __toma.f = () => ({ de: [q.x - dx * 15 + b.lx * 3, y + 6, q.z - dz * 15 + b.lz * 3], a: [q.x, y + 0.5, q.z], fov: 68 });
    let u = null, salto = 0, vmax = 0, alto = 0, y0 = c.y || 0;
    const tira = await __tira(20, 180, { ancho: 320, columnas: 5, antes: () => Object.assign(c, { x: q.x, z: q.z, h, vx: 0, vz: 0, yaw: 0, rb: null }), cada: () => { const p = __car, v = Math.hypot(p.vx, p.vz); if (u) salto = Math.max(salto, Math.hypot(p.x - u[0], p.z - u[1])); u = [p.x, p.z]; vmax = Math.max(vmax, v); alto = Math.max(alto, Math.abs((p.y || 0) - y0)); return "auto " + (v * 3.6).toFixed(0) + " tren " + ((__tren.tren?.vel || 0) * 3.6).toFixed(0); } });
    __toma.f = null;
    return { tira, saltoEntreCuadros: salto, vmax, alto, corrido: Math.hypot(__car.x - q.x, __car.z - q.z), dano: __car.dmg };
  }),
  // R: volver a la calle. Se mide lo que salta la cámara respecto del auto.
  reaparece: con(async () => {
    await __despeja();
    // La de atrás del auto (en capturas arranca con la del capó).
    const lejos = () => Math.hypot(__camera.position.x - __car.x, __camera.position.z - __car.z);
    for (let k = 0; k < 4 && !(lejos() > 4 && lejos() < 12); k++) { document.querySelector("#camera").click(); for (let i = 0; i < 50; i++) await __cuadro(); }
    const c0 = __car, s = Math.sin(c0.h), k = Math.cos(c0.h);
    Object.assign(__car, { x: c0.x + k * 9, z: c0.z + s * 9, h: c0.h + 1.9, vx: 0, vz: 0, yaw: 0, rb: null });
    for (let i = 0; i < 60; i++) await __cuadro();
    const tira = await __tira(15, 90, { ancho: 320, columnas: 5, cada: (i) => (i === 1 && window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyR", bubbles: true })), "") });
    return { tira };
  }),
  // El que maneja, de cerca: recta con ojeada a cada espejo, curva para cada lado, frenada y marcha atrás.
  conductor: con(async () => {
    let I = null;
    __scene.traverse((o) => (I = o.userData?.interior || I));
    if (!I) return { sinInterior: true };
    await __despeja();
    const c = __car, casos = [["recta", 12, 0, 0, 0], ["espejo izq", 12, 0, 0, 0, -0.1, false], ["espejo der", 12, 0, 0, 0, -0.1, true], ["izquierda", 9, -0.35, -6, 0], ["derecha", 9, 0.35, 6, 0], ["frena", 12, 0, 0, -8], ["atrás", -3, 0, 0, 0]];
    const anda = I.anda.bind(I);
    let caso = casos[0];
    I.anda = (p, dt, o) => { const [, v, steer, ay, ax, oj, der] = caso; I.ojeada = oj ?? 5; if (der !== undefined) I.derecha = der; return anda({ vx: Math.sin(p.h) * v, vz: -Math.cos(p.h) * v, h: p.h, steer, ay, ax }, dt, o); };
    const s = Math.sin(c.h), k = -Math.cos(c.h), y = __world.height(c.x, c.z);
    // Adelante y del lado del que maneja (la derecha es (-k, s)), a la altura del parabrisas.
    __toma.f = () => ({ de: [c.x + s * 2.9 + k * 0.75, y + 1.32, c.z + k * 2.9 - s * 0.75], a: [c.x + s * 0.2 + k * 0.33, y + 1.02, c.z + k * 0.2 - s * 0.33], fov: 24 });
    const tira = await __tira(casos.length * 2, 550, { ancho: 330, columnas: 7, cada: (i) => { const r = caso[0]; caso = casos[Math.min(casos.length - 1, (i + 1) >> 1)]; return r; } });
    I.anda = anda;
    __toma.f = null;
    return { tira };
  }),
  // Uno en bici, de costado y de tres cuartos. EXTRA=&bicis=1
  bici: con(async () => {
    const B = await __unaBici();
    if (!B) return { ninguna: true };
    __toma.f = () => { const s = Math.sin(B.h), k = -Math.cos(B.h); return { de: [B.x - k * 4.4 + s * 1.6, B.y + 1.4, B.z + s * 4.4 + k * 1.6].map((v, i) => v), a: [B.x, B.y + 0.9, B.z], fov: 34 }; };
    for (let i = 0; i < 20; i++) await __cuadro();
    const tira = await __tira(14, 140, { ancho: 240, columnas: 7, caja: { x: 0.2, y: 0, w: 0.6, h: 1 }, cada: () => (B.v * 3.6).toFixed(0) + " km/h" });
    __toma.f = null;
    return { tira, bicis: __bicis.lista.length };
  }),
  // El tránsito pasando a una bici: desde atrás y arriba.
  biciPasa: con(async () => {
    const C = __police.city, pasa = () => { for (const b of __bicis.lista) for (const c of C.cars) { const s = Math.sin(b.h), k = -Math.cos(b.h), dx = c.x - b.x, dz = c.z - b.z, a = dx * s + dz * k, l = dx * -k + dz * s; if (a < -6 && a > -18 && l < 1 && l > -4 && c.v > b.v + 1 && Math.cos(c.h - b.h) > 0.9) return [b, c]; } };
    let q = null;
    for (let i = 0; i < 6000 && !(q = pasa()); i++) { __bicis.miraEn = Math.min(__bicis.miraEn, __bicis.reloj); await __cuadro(); }
    if (!q) return { nadiePaso: true, bicis: __bicis.lista.length, autos: C.cars.length };
    const [b, c] = q;
    let menor = 9;
    __toma.f = () => { const s = Math.sin(b.h), k = -Math.cos(b.h); return { de: [b.x - s * 9 - k * 1.2, b.y + 4, b.z - k * 9 + s * 1.2], a: [b.x + s * 2, b.y + 0.6, b.z + k * 2], fov: 56 }; };
    const tira = await __tira(12, 300, { ancho: 300, columnas: 6, cada: () => { const s = Math.sin(b.h), k = -Math.cos(b.h), dx = c.x - b.x, dz = c.z - b.z; if (Math.abs(dx * s + dz * k) < 2.5) menor = Math.min(menor, Math.abs(dx * -k + dz * s) - c.wid - 0.3); return (c.v * 3.6).toFixed(0) + " km/h"; } });
    __toma.f = null;
    return { tira, lugar: menor };
  }),
  // Tu auto a 55 km/h derecho a una bici, sin frenar.
  biciSusto: con(async () => {
    const B = await __unaBici();
    if (!B) return { ninguna: true };
    await __despeja();
    // Vista del lado de la calle, un poco adelante.
    const h = B.h, s = Math.sin(h), k = -Math.cos(h), de = [B.x + s * 9 + k * 3.2, B.y + 1.8, B.z + k * 9 - s * 3.2];
    __toma.f = () => ({ de, a: [de[0] - s * 7 - k * 3, de[1] - 0.8, de[2] - k * 7 + s * 3], fov: 60 });
    const tira = await __tira(14, 150, { ancho: 260, columnas: 7, antes: () => Object.assign(__car, { x: B.x - s * 17, z: B.z - k * 17, h, vx: s * 14, vz: k * 14, yaw: 0, rb: null }), cada: () => (B.v * 3.6).toFixed(0) + " km/h" });
    __toma.f = null;
    return { tira, sigue: __bicis.lista.includes(B), cuenta: __bicis.cuenta };
  }),
  // Un perro echado contra el cordón y tu auto que viene pegado. EXTRA=&perros=1
  perro: con(async () => {
    const P = __perros;
    let q = null;
    for (let i = 0; i < 3000 && !q; i++) { P.miraEn = Math.min(P.miraEn, P.reloj); await __cuadro(); q = P.lista.find((a) => a.que === "echado" && Math.abs(a.off) < a.e.w / 2); if (!q && P.lista.length === P.max && i % 40 === 0) P.lista.length = 0; }
    if (!q) return { ninguno: true, hay: P.lista.length };
    const { e } = q, l = q.lado, h = Math.atan2(l * e.ux, -l * e.uz), s = Math.sin(h), k = -Math.cos(h), o = q.off, x = q.x, z = q.z, y = q.y;
    // La derecha del que viene por este lado es (-k, s).
    __toma.f = () => ({ de: [x + s * 5 + k * 1.6, y + 1.2, z + k * 5 - s * 1.6], a: [x - k * 0.4, y + 0.4, z + s * 0.4], fov: 40 });
    for (let i = 0; i < 60; i++) await __cuadro();
    const tira = await __tira(14, 170, { ancho: 250, columnas: 7, caja: { x: 0.12, y: 0, w: 0.76, h: 1 }, antes: () => Object.assign(__car, { x: x - s * 15 + k * 0.5, z: z - k * 15 - s * 0.5, h, vx: s * 9, vz: k * 9, yaw: 0, rb: null }), cada: () => q.que + " " + q.v.toFixed(1) });
    const camina = [];
    __toma.f = null;
    return { tira, sigue: P.lista.includes(q), corrido: Math.hypot(q.x - x, q.z - z), camina };
  }),
  perroCamina: con(async () => {
    const P = __perros;
    let q = null;
    for (let i = 0; i < 3000 && !q; i++) { P.miraEn = Math.min(P.miraEn, P.reloj); await __cuadro(); q = P.lista.find((a) => a.que === "camina" && a.v > 0.7); if (!q && P.lista.length === P.max && i % 200 === 0) P.lista.length = 0; }
    if (!q) return { ninguno: true, hay: P.lista.length };
    q.hasta = P.reloj + 2;
    const dir = q.lado;
    __toma.f = () => ({ de: [q.x + q.e.uz * dir * 3.4 + q.e.ux * 0.8, q.y + 0.9, q.z - q.e.ux * dir * 3.4 + q.e.uz * 0.8], a: [q.x, q.y + 0.35, q.z], fov: 32 });
    for (let i = 0; i < 6; i++) await __cuadro();
    let fue = false;
    const tira = await __tira(14, 330, { ancho: 250, columnas: 7, caja: { x: 0.12, y: 0, w: 0.76, h: 1 }, cada: (i) => (i === 7 && ((q.que = "echado"), (q.hasta = P.reloj + 60)), q.que + " " + q.v.toFixed(1)) });
    __toma.f = null;
    return { tira };
  }),
  // La bandera más cercana.
  bandera: con(async () => {
    const V = __camera.position.constructor, M = __camera.matrix.constructor;
    let mejor = null, d0 = 1e9, m = null;
    const n = { mallas: 0, banderas: 0 };
    __world.root?.updateMatrixWorld?.();
    __scene.traverse((o) => { if (o.name !== "banderas") return; n.mallas++; n.banderas += o.count; for (let k = 0; k < o.count; k++) { const A = new M(); o.getMatrixAt(k, A); o.updateWorldMatrix(true, false); A.premultiply(o.matrixWorld); const v = new V().setFromMatrixPosition(A), d = Math.hypot(v.x - __car.x, v.z - __car.z); if (d < d0) (d0 = d), (mejor = v), (m = A); } });
    if (!mejor) return n;
    const X = new V().setFromMatrixColumn(m, 0), L = Math.hypot(X.x, X.z) || 1, nx = -X.z / L, nz = X.x / L;
    __toma.f = () => ({ de: [mejor.x + X.x / 2 + nx * 9, mejor.y - 1.6, mejor.z + X.z / 2 + nz * 9], a: [mejor.x + X.x / 2, mejor.y - 0.8, mejor.z + X.z / 2], fov: 30 });
    for (let i = 0; i < 6; i++) await __cuadro();
    const q = __toma.f(), tira = await __tira(8, 260, { ancho: 400, columnas: 4 });
    __toma.f = null;
    return { tira, d: d0, camara: JSON.stringify(q), ...n };
  }),
  // La misma toma que otra escena (lo que devolvió en `camara`), para comparar versiones: CAMARA='{...}'
  fija: con(async (q) => {
    __toma.f = () => q;
    for (let i = 0; i < 6; i++) await __cuadro();
    const tira = await __tira(8, 260, { ancho: 400, columnas: 4 });
    __toma.f = null;
    return { tira };
  }, JSON.parse(process.env.CAMARA || "null")),
  // La barrera del peaje al pagar: baja detrás de uno y sube para el otro. LUGAR frente a un peaje, EXTRA=&vida=1
  peaje: con(async () => {
    let t = null;
    for (let i = 0; i < 1500 && !(t = __world.tolls()[0]); i++) await __cuadro();
    if (!t) return { peajes: 0 };
    // La vía más cercana, abierta y cerrada a mano con la velocidad del juego (que pase alguien es cuestión de suerte).
    const v = t.lanes[t.lanes.length >> 1], t0 = performance.now(), abre = () => { const s = ((performance.now() - t0) / 1000) % 3.6; return Math.max(0, Math.min(1, s < 1.8 ? s * 1.2 - 0.2 : 1.2 - (s - 1.8) * 1.2)); };
    Object.defineProperty(v, "open", { get: abre, set() {}, configurable: true });
    for (let k = 0; k < 40; k++) { const dx = t.x - __car.x, dz = t.z - __car.z, d = Math.hypot(dx, dz); if (d < 40) break; const a = Math.min(18, d - 30); Object.assign(__car, { x: __car.x + (dx / d) * a, z: __car.z + (dz / d) * a, vx: 0, vz: 0, yaw: 0, rb: null }); for (let i = 0; i < 8; i++) await __cuadro(); }
    const V = __camera.position.constructor, g = (x, y, z) => t.model.root.localToWorld(new V(x, y, z)).toArray();
    __toma.f = () => ({ de: g(v.off - v.back * 1.2, 2.3, -9.5 * v.back), a: g(v.off + v.back * 0.4, 1.2, -1.5 * v.back), fov: 52 });
    const tira = await __tira(16, 220, { ancho: 280, columnas: 8, cada: () => (100 * (v.open || 0)).toFixed(0) + " %" });
    __toma.f = null;
    return { tira };
  }),
};
