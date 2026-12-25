// Lo de la calle que cuesta encontrar andando, puesto al lado del auto en el juego y con foto de cerca (gente-cerca.mjs espera a que aparezca; esto lo trae).
//   GPU=1 node survey/calle-viva.mjs carpeta nombre,lat,lon,hora pedido pedido …
// Pedidos: bus:urbano-bajo · bus:o405:puertas · truck:hormigonero (sale a la calle con ese modelo y anda) · tropa:guanaco (una tropa de esa especie a unos
// metros) · moto (la que pase). LADO=grados desde donde se lo mira (35: adelante a la derecha; 145: atrás). CUADROS=2: otra foto a los 1,5 s. JUEGO=1: además,
// una desde la cámara del auto.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [dir, lugar, ...pedidos] = process.argv.slice(2),
  [n, lat, lon, hora = 13] = lugar.split(",");
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }),
  p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.log(n, "ERR", (e.stack || e.message).slice(0, 700)));
p.on("console", (m) => /Shader Error|ERROR:|GL_INVALID/.test(m.text()) && console.log(n, m.text().slice(0, 400)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "alta"}&hora=${hora}&policia=0&gente=1&bicis=1&perros=1&animales=1${process.env.EXTRA || ""}`, { waitUntil: "commit", timeout: 90000 });
await p.waitForFunction(() => globalThis.__world && globalThis.__car && globalThis.__traffic?.graph && !__world.pending.size, undefined, { timeout: 200000 }).catch(() => console.log(n, "sin terminar de cargar"));
await p.waitForTimeout(6000);
await p.evaluate(() => {
  const c = __camera, f = c.updateProjectionMatrix.bind(c);
  c.updateProjectionMatrix = () => {
    const o = globalThis.__mirar;
    if (o) {
      const h = (o.h || 0) + o.lado, d = o.d;
      c.position.set(o.o.x + Math.sin(o.o.h + o.lado) * d, (o.o.y || 0) + o.alto, o.o.z - Math.cos(o.o.h + o.lado) * d);
      c.lookAt(o.o.x, (o.o.y || 0) + o.mira, o.o.z);
      c.updateMatrixWorld();
    }
    f();
  };
});
// BUSCAR="lat,lon;lat,lon": los lotes de la ruta (un altar cada 10 km) se buscan viajando por esos lugares hasta que haya uno, de ser posible con gente.
const viajes = (process.env.BUSCAR || "").split(";").filter(Boolean);
for (const q of pedidos) {
  const [kind, modelo, extra] = q.split(":");
  if (kind === "costado" && viajes.length) {
    const hay = () => p.evaluate(async (que) => {
      const { quienes } = await import("/src/rutas/lugarenos.js"), s = [...__world.tiles.values()].flatMap((t) => t.costados || []);
      return { cuales: s.map((q) => q.costado).join(" "), de: s.filter((q) => q.costado === que).length, con: s.filter((q) => q.costado === que && quienes(q, __gente.hora).length).length };
    }, modelo);
    let h = await hay();
    for (const v of viajes) {
      if (h.con) break;
      await p.evaluate(([a, b]) => __viajar(a, b), v.split(",").map(Number));
      await p.waitForTimeout(5000);
      console.log(n, q, v, JSON.stringify((h = await hay())));
    }
  }
  const r = await p.evaluate(async ([kind, modelo, extra, lado]) => {
    const M = await import("/src/vehiculos/models.js"), me = __car, city = __traffic;
    globalThis.__parkedNear = 220;
    const { dibujo } = await import("/src/graficos/graficos.js");
    dibujo.v = (dibujo.v || 0) + 1; // que reparta los estacionados de nuevo: si no, de cerca son siluetas
    // vista: lo que se ve jugando, sin mover la cámara; con cuántos hay de cada cosa a menos de 120 m.
    if (kind === "vista") {
      globalThis.__mirar = null;
      await new Promise((f) => setTimeout(f, 12000));
      const D = (l) => l.filter((q) => Math.hypot(q.x - me.x, q.z - me.z) < 120), G = D(__gente.list), tipos = {};
      for (const g of G) tipos[g.tipo || "camina"] = (tipos[g.tipo || "camina"] || 0) + 1;
      const autos = {};
      for (const c of D(city.cars)) autos[c.taxi ? "taxi" : c.kind] = (autos[c.taxi ? "taxi" : c.kind] || 0) + 1;
      return { gente: G.length, tipos, autos, bicis: D(__bicis.lista).length };
    }
    if (kind === "tropa" || kind === "ave") {
      // Fuera de la ruta no hay por dónde buscar: al medio del tramo de campo más cercano, mirando para donde siga más.
      const { sobre, adelante } = await import("/src/rutas/animales.js");
      if (!sobre(city.graph, me)) {
        const e = [...city.graph.near(me.x, me.z, 400)].filter((e) => e.rural && e.rank >= 2).sort((a, b) => Math.hypot(a.ax - me.x, a.az - me.z) - Math.hypot(b.ax - me.x, b.az - me.z))[0];
        if (e) for (const s of [1, -1]) {
          Object.assign(me, { x: (e.ax + e.bx) / 2, z: (e.az + e.bz) / 2, h: Math.atan2(e.ux * s, -e.uz * s), vx: 0, vz: 0 });
          if (adelante(city.graph, me, 640)) break;
        }
        await new Promise((f) => setTimeout(f, 6000));
      }
    }
    if (kind === "tropa") {
      const A = __animales;
      A.view.set = ((f) => (l) => f.call(A.view, l, __camera.position))(A.view.set.bind ? Object.getPrototypeOf(A.view).set : A.view.set);
      for (let i = 0; i < 400 && A.tropa?.especie !== modelo; i++) (A.tropa = null), A.traer(__world, city.graph, me);
      const a = A.lista[0];
      if (A.tropa?.especie !== modelo) return { nada: A.tropa?.especie || "sin tropa", region: A.region };
      // El auto, por la ruta hasta 45 m antes: a medio kilómetro el terreno es otro, más grueso, y parecían flotar.
      const g = A.tropa;
      Object.assign(me, { x: g.x - g.ux * 45, z: g.z - g.uz * 45, h: Math.atan2(g.ux, -g.uz), vx: 0, vz: 0 });
      A.antes = { x: me.x, z: me.z };
      globalThis.__mirar = { o: a, lado, d: 6.5, alto: 1.7, mira: 0.8 };
      await new Promise((f) => setTimeout(f, 9000));
      return { especie: a.especie, n: A.lista.length, region: A.region, d: Math.hypot(a.x - me.x, a.z - me.z) | 0 };
    }
    // ave:carancho: una bandada de ésas en la banquina de adelante. ave:jote: planeando.
    if (kind === "ave") {
      const P = __pajaros, r = P.r;
      for (let i = 0; i < 4000 && !P.lista.some((b) => b.especie === modelo); i++) P.reset(), P.bandada(__world, city.graph, me, 0);
      const a = P.lista.find((b) => b.especie === modelo);
      if (!a) return { nada: "no salió ninguno" };
      globalThis.__mirar = { o: a, lado, d: a.planea ? 5 : 2.6, alto: a.planea ? -7 : 0.8, mira: 0.2 };
      a.temple = 0; // que no se vaya
      return { especie: modelo, n: P.lista.length, d: Math.hypot(a.x - me.x, a.z - me.z) | 0, y: +a.y.toFixed(1), piso: +__world.height(a.x, a.z).toFixed(1), yo: +__world.height(me.x, me.z).toFixed(1) };
    }
    // gente:barre, gente:escuela, bici:reparto, taxi: el más cercano al auto de los que hay. costado:altar: lo que haya junto a la ruta, y quién.
    // rival: un auto de adelante se vuelve el de la picada, sale la policía de verdad (dos móviles, picadas.huir) y se lo sigue. SEGUIR=30: s, contando.
    if (kind === "rival") {
      const { lanePoint } = await import("/src/transito/city.js"); // antes de elegirlo: en la espera corren cuadros y la picada lo suelta
      const c = city.cars.filter((q) => (q.kind === "sedan" || q.kind === "hatch") && !q.cop && q.state === "drive" && q.route[0].e.rank >= 2).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
      if (!c || !__picadas.preparar(c, { city, p: me })) return { nada: "sin auto" };
      const r = c.route[0];
      let van = 0;
      for (const atras of [28, 45]) {
        const q = { e: r.e, dir: r.dir, lane: r.lane, t0: 0, t1: r.e.len }, t = c.t - atras;
        if (t > 3 && !city.cars.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 1)) void 0;
        if (t > 3) { const k = city.spawnCop(q, t); if (k) (k.hunt = true), van++; }
      }
      __police.on = true;
      __picadas.huir({ city, police: __police, p: me });
      globalThis.__cayo = null;
      globalThis.__mirar = { o: c, lado: Math.PI - 0.5, d: 11, alto: 3.4, mira: 0.8 };
      globalThis.__rival = c;
      return { modelo: c.slot?.g?.model?.name, van, activos: __police.active.length, caza: !!__police.caza };
    }
    if (kind === "costado") {
      const s = [...__world.tiles.values()].flatMap((t) => t.costados || []).filter((s) => s.costado === modelo).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
      if (!s.length) return { nada: "no hay" };
      const { quienes } = await import("/src/rutas/lugarenos.js"), c = s.find((q) => quienes(q, __gente.hora).length) || s[0];
      globalThis.__quieto = [c.x, c.z];
      const o = { x: c.x, z: c.z, h: 0, y: __world.height(c.x, c.z) };
      const y = me;
      y.x = c.x + 14; y.z = c.z + 14; y.vx = y.vz = 0;
      await new Promise((f) => setTimeout(f, 4000));
      const g = __lugarenos.gente.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) < 12);
      globalThis.__mirar = { o: g[0] || o, lado: g[0] ? lado + Math.PI : lado, d: 5, alto: 1.8, mira: 1 };
      return { hay: s.length, gente: g.length, d: Math.hypot(c.x - me.x, c.z - me.z) | 0 };
    }
    if (kind === "gente" || kind === "bici" || kind === "taxi") {
      const de = () => (kind === "gente" ? __gente.list.filter((q) => q.tipo === modelo) : kind === "bici" ? __bicis.lista.filter((q) => modelo !== "reparto" || q.reparto) : city.cars.filter((q) => q.taxi && (!modelo || q.slot?.g?.model?.name === modelo)));
      if (modelo === "escuela") {
        // Al lado de la escuela más cercana: la gente se junta sólo si está a menos de cien metros.
        const h = [...__world.tiles.values()].flatMap((t) => [...(t.neighborhood?.cells?.values() || [])].flatMap((c) => c.houses || [])).filter((h) => h.school && h.publico !== "biblioteca").sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
        if (!h) return { nada: "ni una escuela cargada" };
        const e = [...city.graph.near(h.x, h.z, 80)].filter((e) => e.len > 12).sort((a, b) => d2(a, h) - d2(b, h))[0];
        function d2(e, h) { const t = Math.max(0, Math.min(e.len, (h.x - e.ax) * e.ux + (h.z - e.az) * e.uz)); return Math.hypot(h.x - e.ax - e.ux * t, h.z - e.az - e.uz * t); }
        const t = e && (h.x - e.ax) * e.ux + (h.z - e.az) * e.uz;
        if (e) Object.assign(me, { x: e.ax + e.ux * (t - 30), z: e.az + e.uz * (t - 30), h: Math.atan2(e.ux, -e.uz), vx: 0, vz: 0 });
        await new Promise((f) => setTimeout(f, 8000));
      }
      let l = de();
      for (let i = 0; i < 90 && !l.length; i++) {
        await new Promise((f) => setTimeout(f, 1000));
        if (kind === "gente" && i % 3 === 2 && i < 80) __gente.clear();
        // Andan pocas y duran: se reparten de nuevo, con lo mismo que usa el juego, hasta que salga una de ésas.
        if (kind === "bici" && i % 6 === 5) {
          const { lanePoint } = await import("/src/transito/city.js"), B = __bicis;
          for (let k = 0; k < 200 && !de().length; k++) {
            if (B.lista.length > 2) B.lista.length = 0;
            B.reparte({ world: __world, city, p: me, lluvia: 0, ojo: { x: me.x, z: me.z, fx: Math.sin(me.h), fz: -Math.cos(me.h) }, lanePoint });
          }
        }
        if (kind === "taxi") city.librea && (city.centro = 1);
        l = de();
      }
      if (!l.length) {
        const r = { nada: "ninguno en 90 s", taxis: city.cars.filter((q) => q.taxi).length };
        if (kind === "bici") Object.assign(r, { bicis: __bicis.lista.length, nacieron: __bicis.ids, reloj: __bicis.reloj, max: __bicis.max, onda: city.onda });
        if (modelo === "escuela") {
          // Por qué no: si la gente no ve la escuela, o si frente a la puerta no hay lugar en la vereda.
          const G = __gente, tipos = {};
          for (const q of G.list) tipos[q.tipo || "camina"] = (tipos[q.tipo || "camina"] || 0) + 1;
          Object.assign(r, { hora: G.hora, escuelas: G.escuelas?.length, zona: G.zona, tipos, campo: G.campo, veces: 0, me: [me.x | 0, me.z | 0], cerca: [] });
          for (const h of (G.escuelas || []).slice(0, 2)) {
            r.cerca.push([h.x | 0, h.z | 0, [...city.graph.near(h.x, h.z, 60)].map((e) => {
              const s = -(h.x - e.ax) * e.uz + (h.z - e.az) * e.ux > 0 ? 1 : -1, t = (h.x - e.ax) * e.ux + (h.z - e.az) * e.uz, l = G.lado(e, s);
              return `${e.kind} t ${t.toFixed(0)}/${e.len.toFixed(0)} a ${Math.abs(-(h.x - e.ax) * e.uz + (h.z - e.az) * e.ux).toFixed(0)} ${G.transitable(e, s) ? "vereda" : "no"} ` + [-10, -6, -2, 2, 6, 10].map((k) => G.carriles(l, Math.floor((t + k) / 1.5)).toString(2)).join(",");
            }).join(" | ")]);
            for (let i = 0; i < 200; i++) G.enEscuela(h, me, null, true, 0, -1) && r.veces++;
          }
        }
        return r;
      }
      const c = l.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
      globalThis.__mirar = { o: c, lado, d: kind === "taxi" ? 6 : 3.8, alto: 1.7, mira: 0.8 };
      return { hay: l.length, modelo: c.slot?.g?.model?.name, d: Math.hypot(c.x - me.x, c.z - me.z) | 0 };
    }
    if (kind === "moto") {
      const l = city.cars.filter((c) => c.kind === "moto").sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)), c = l[+modelo || 0];
      if (!c) return null;
      globalThis.__mirar = { o: c, lado, d: 3.6, alto: 1.6, mira: 0.9 };
      return { modelo: c.slot?.g?.model?.name, d: Math.hypot(c.x - me.x, c.z - me.z) | 0 };
    }
    const antes = M.FOR_KIND[kind];
    M.FOR_KIND[kind] = [modelo];
    const E = [...city.graph.near(me.x, me.z, 130)].filter((e) => e.len > 45 && !e.dead && e.w > 6.5 && !e.metro).sort((a, b) => Math.hypot(a.ax - me.x, a.az - me.z) - Math.hypot(b.ax - me.x, b.az - me.z));
    const { lanePoint } = await import("/src/transito/city.js");
    let c = null;
    for (const e of E) {
      const dir = e.oneway || 1, r = { e, dir, lane: 0, t0: 0, t1: e.len }, t = e.len * 0.4, pt = lanePoint(r, t, __world, {});
      if (city.cars.some((o) => Math.hypot(o.x - pt.x, o.z - pt.z) < 14) || Math.hypot(me.x - pt.x, me.z - pt.z) < 12) continue;
      if ((c = city.spawn(r, t, pt, kind))) break;
    }
    M.FOR_KIND[kind] = antes;
    if (!c) return null;
    c.v = 4;
    if (extra === "puertas") {
      const k = { x: c.x, z: c.z, h: c.h };
      const d = city.drive;
      city.drive = function (a, ...z) { if (a !== c) return d.call(this, a, ...z); Object.assign(c, k, { v: 0, vx: 0, vz: 0, puertas: 1, dwell: 5 }); };
    }
    globalThis.__mirar = { o: c, lado, d: 0.62 * c.len + 4, alto: 2.4, mira: 1.3 };
    return { modelo: c.slot?.g?.model?.name || c.slot?.g?.mesh?.name, len: +c.len.toFixed(2), d: Math.hypot(c.x - me.x, c.z - me.z) | 0 };
  }, [kind, modelo, extra, (+(process.env.LADO || 35) * Math.PI) / 180]);
  console.log(n, q, JSON.stringify(r));
  if (!r || r.nada) continue;
  for (let i = 0; i < +(process.env.CUADROS || 1); i++) {
    await p.waitForTimeout(i ? +(process.env.CADA || 1500) : 2600);
    if (kind === "rival") console.log("   ", JSON.stringify(await p.evaluate(() => { const K = __police.caza, c = __rival; return { v: Math.round(c.v * 3.6), caza: !!K, cayo: !!K?.cayo, van: (K?.cops || []).map((q) => Math.round(Math.hypot(q.x - c.x, q.z - c.z))), hunt: __police.cops.filter((q) => q.hunt).length, nivel: __police.level }; })));
    await p.screenshot({ path: `${dir}/${n}-${q.replace(/:/g, "-")}${i || ""}.jpg`, quality: 88, type: "jpeg" });
  }
  if (process.env.JUEGO) {
    await p.evaluate(() => (globalThis.__mirar = null));
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${dir}/${n}-${q.replace(/:/g, "-")}-juego.jpg`, quality: 88, type: "jpeg" });
  }
}
await b.close();
process.exit();
