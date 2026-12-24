// Dibuja el viaje por satélite (swoop-plan.js) en su propio hilo: mientras el juego arma la zona nueva, el hilo
// principal se traba de a segundos y acá el movimiento sigue parejo.
import { orthoTile } from "../mapa/orthotile.js";
import { FADE, RISE, Swoop, landingAt, merc, plan, rising, timing } from "./swoop-plan.js";

let ctx,
  small, // copia chica de la imagen, para desenfocarla barato
  W = 1,
  H = 1,
  k = 1,
  run = null,
  last = 0,
  medido = 0,
  timer = 0;
const tiles = new Map(); // "capa/x/y" → { img, at } | "pide" | "no"
const fallas = new Map(); // clave → veces que falló
// Cada servidor con sus lugares: cuando el IGN se colgaba ocupaba los 14 que había y frenaba al satélite, que contesta en 1 s.
const lugares = { ign: 5, eox: 8, casa: 8 };
const flights = new Map(); // clave → { quien, corte }
let queue = []; // { key, id, x, y, rank }: 0 lo que se ve, 1 el destino, 2 mejoras de lo que se ve
const raf = self.requestAnimationFrame?.bind(self) || ((f) => setTimeout(() => f(performance.now()), 16));
// El mismo reloj que el hilo principal: los dos mueven su cámara con la misma cuenta.
const epoch = () => (performance.timeOrigin + performance.now()) / 1000;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  soft = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));

// Las capas, de abajo para arriba. De lejos, Sentinel-2 (el país hasta z8 viene con el juego: el viaje arranca sin esperar a la
// red); de cerca, la ortofoto del IGN: primero cuadros grandes de zoom 14 (con seis se cubre la pantalla donde la cámara espera) y
// recién llegando los de zoom 15. La clave es "capa/x/y"; `px`: lado de la imagen que se pide.
const CAPAS = {};
for (let z = 4; z <= 14; z++) CAPAS[z] = { z };
CAPAS.o14 = { z: 14, px: 1024 };
CAPAS.o15 = { z: 15, px: 1024 };
const ORDEN = ["4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "o14", "o15"];
const DE_CASA = { 4: [3, 6, 8, 11], 5: [7, 12, 17, 22], 6: [18, 22, 35, 44], 7: [37, 45, 71, 88], 8: [75, 90, 143, 175] };
function url(id, x, y, intento = 0) {
  const { z, px } = CAPAS[id],
    c = DE_CASA[id];
  if (px) return orthoTile(z, x, y, intento ? px / 2 : px);
  if (c && !intento && x >= c[0] && x <= c[1] && y >= c[2] && y <= c[3]) return `/mapa/${z}-${x}-${y}.jpg`;
  return `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`;
}
// La ortofoto de algunas ciudades (la de la Capital) es mucho más oscura que Sentinel-2 y que el juego: entraba como un
// parche negro. Se aclara una vez, al llegar, con la misma ganancia en toda la zona para que no se note la unión.
const gains = new Map();
let probe;
function lighten(img, id, x, y) {
  const { z, px } = CAPAS[id];
  if (!px) return img;
  const zone = (x >> (z - 11)) + "/" + (y >> (z - 11));
  probe ||= new OffscreenCanvas(24, 24).getContext("2d", { willReadFrequently: true });
  probe.drawImage(img, 0, 0, 24, 24);
  const d = probe.getImageData(0, 0, 24, 24).data;
  let black = 0;
  for (let i = 0; i < d.length; i += 4) black += d[i] + d[i + 1] + d[i + 2] < 10;
  if (black) img = holes(img);
  if (!gains.has(zone)) {
    let sum = 0,
      n = 0;
    // Sin contar lo que no tiene foto.
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 24) (sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11), n++;
    if (n < 60) return img;
    gains.set(zone, clamp(96 / (sum / n), 1, 1.9));
  }
  const gain = gains.get(zone);
  if (gain < 1.08) return img;
  const c = new OffscreenCanvas(img.width, img.height),
    g = c.getContext("2d");
  g.filter = `brightness(${gain})`;
  g.drawImage(img, 0, 0);
  img.close();
  return c.transferToImageBitmap();
}
// Al vuelo del IGN le faltan fotos y vienen en negro: esos bloques quedan transparentes y se ve el satélite de abajo.
function holes(img) {
  const { width: w, height: h } = img,
    c = new OffscreenCanvas(w, h),
    g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer);
  for (let y = 0; y < h; y += 8)
    for (let x = 0; x < w; x += 8) {
      let empty = true;
      for (let j = y; empty && j < Math.min(h, y + 8); j += 2)
        for (let i = x; i < Math.min(w, x + 8); i += 2)
          if ((d[j * w + i] & 0xf8f8f8) !== 0) {
            empty = false;
            break;
          }
      if (empty) g.clearRect(x, y, 8, 8);
    }
  img.close();
  return c.transferToImageBitmap();
}
// Las fotos quedan guardadas en el disco: el IGN no deja que el navegador las recuerde y cada viaje las pedía de nuevo.
// `caches` no existe sin https (jugando por la red local): ahí se baja siempre.
const GUARDA = "vuelo-1";
let guardadas = 0;
const caja = self.caches?.open(GUARDA).catch(() => null) || Promise.resolve(null);
async function baja(u, signal, guarda) {
  const c = guarda && (await caja),
    ya = c && (await c.match(u).catch(() => null));
  if (ya) return ya.blob();
  const r = await fetch(u, { signal, priority: "high" });
  if (!r.ok || !/image/.test(r.headers.get("content-type"))) throw Error("sin foto");
  const b = await r.blob();
  if (c) {
    c.put(u, new Response(b, { headers: { "content-type": b.type } })).catch(() => {});
    // Unos 60 MB como mucho: cada tanto se van las más viejas.
    if (++guardadas % 60 === 0) c.keys().then((l) => l.slice(0, Math.max(0, l.length - 700)).forEach((q) => c.delete(q))).catch(() => {});
  }
  return b;
}
function pump() {
  if (!queue.length) return;
  const usa = { ign: 0, eox: 0, casa: 0 };
  for (const f of flights.values()) usa[f.quien]++;
  queue.sort((a, b) => a.rank - b.rank);
  const quedan = [];
  for (const q of queue) {
    const { key, id, x, y } = q,
      n = fallas.get(key) || 0,
      u = url(id, x, y, n);
    if (!u) {
      tiles.set(key, "no");
      continue;
    }
    const quien = CAPAS[id].px ? "ign" : u[0] === "/" ? "casa" : "eox";
    if (usa[quien] >= lugares[quien]) {
      quedan.push(q);
      continue;
    }
    usa[quien]++;
    const corte = new AbortController(),
      tarde = setTimeout(() => corte.abort(), quien === "ign" ? 9000 : 12000);
    flights.set(key, { quien, corte });
    baja(u, corte.signal, quien !== "casa")
      .then(createImageBitmap)
      .then((img) => {
        if (tiles.get(key) !== "pide") return img.close();
        tiles.set(key, { img: lighten(img, id, x, y), at: performance.now() });
      })
      .catch(() => {
        if (corte.sobra) return void tiles.delete(key);
        // Otras dos oportunidades, a la mitad de tamaño: el servidor del IGN a veces corta.
        tiles.set(key, "no");
        fallas.set(key, n + 1);
        if (run && n < 2) setTimeout(() => tiles.get(key) === "no" && tiles.delete(key), 600);
      })
      .finally(() => (clearTimeout(tarde), flights.delete(key), pump()));
  }
  queue = quedan;
}
function each(z, cx, cy, zoom, f) {
  const n = 2 ** z,
    s = 256 * 2 ** (zoom - z),
    x0 = Math.floor(cx * n - W / 2 / s),
    x1 = Math.floor(cx * n + W / 2 / s),
    y0 = Math.floor(cy * n - H / 2 / s),
    y1 = Math.floor(cy * n + H / 2 / s);
  for (let y = Math.max(0, y0); y <= Math.min(n - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(n - 1, x1); x++) f(x, y, (x - cx * n) * s + W / 2, (y - cy * n) * s + H / 2, s);
}
const exact = (zoom) => String(Math.max(4, Math.min(14, Math.round(zoom + 0.25))));
// Lo que hace falta para que se vea bien. Los niveles de a dos: pidiendo todos, un viaje bajaba 500 cuadros y no llegaba ninguno a tiempo.
const needs = (zoom) => {
  const l = [zoom > 13.6 ? "14" : zoom > 11.6 ? "12" : zoom > 9.4 ? "10" : exact(Math.min(8, zoom))];
  if (zoom > 13.9) l.push("o14");
  if (zoom > 16.2) l.push("o15");
  return l;
};
function ask(id, x, y, zoom, rank) {
  each(CAPAS[id].z, x, y, zoom, (i, j) => {
    const key = id + "/" + i + "/" + j,
      t = tiles.get(key);
    wanted?.add(key);
    if (t === "pide" && rank < 2) {
      const q = queue.find((q) => q.key === key);
      if (q && q.rank > rank) q.rank = rank;
    }
    if (t) return;
    tiles.set(key, "pide");
    queue.push({ key, id, x: i, y: j, rank });
  });
}
let wanted = null;
function want(x, y, zoom, rank) {
  for (const id of needs(zoom)) ask(id, x, y, zoom, rank);
}
// En cada cuadro: lo que quedó atrás sin bajar no se pide más.
function follow(v) {
  if (queue.length) {
    const ve = {};
    queue = queue.filter((q) => {
      if (q.rank === 1) return true;
      const z = CAPAS[q.id].z;
      ve[q.id] ||= needs(v.z).includes(q.id) || (q.rank === 2 && exact(v.z) === q.id) ? 1 : 2;
      const n = 2 ** z,
        s = 256 * 2 ** (v.z - z),
        ok = ve[q.id] === 1 && Math.abs((q.x + 0.5 - v.x * n) * s) < W / 2 + s && Math.abs((q.y + 0.5 - v.y * n) * s) < H / 2 + s;
      if (!ok) tiles.delete(q.key);
      return ok;
    });
  }
  want(v.x, v.y, v.z, 0);
  // Con la red libre, el nivel justo.
  if (!queue.length && Math.abs(v.speed || 0) < 1.5) ask(exact(v.z), v.x, v.y, v.z, 2);
}
/** Qué parte de la pantalla tapa una capa ya puesta (0 a 1). */
function cover(id, v) {
  let a = 0,
    n = 0;
  each(CAPAS[id].z, v.x, v.y, v.z, (i, j) => {
    n++;
    if (tiles.get(id + "/" + i + "/" + j)?.img) a++;
  });
  return n ? a / n : 0;
}
// Cuántas veces se estira en promedio cada píxel de las fotos que se ven (survey/viaje-nitido.mjs).
function nitidez(v) {
  let sum = 0;
  for (let a = 0.5; a < 8; a++)
    for (let b = 0.5; b < 5; b++) {
      let best = 64;
      for (const id of ORDEN) {
        const z = CAPAS[id].z,
          n = 2 ** z,
          s = 256 * 2 ** (v.z - z),
          t = tiles.get(id + "/" + Math.floor(v.x * n + ((a / 8 - 0.5) * W) / s) + "/" + Math.floor(v.y * n + ((b / 5 - 0.5) * H) / s));
        if (t?.img) best = Math.min(best, Math.max(1, (s * k) / t.img.width));
      }
      sum += best;
    }
  self.__nitidez = { z: v.z, x: sum / 40 };
}
// El satélite mide 8 m por píxel: de cerca, sin la ortofoto, eran cuadrados. Se achica hasta unos dos píxeles por cada uno de los suyos, se
// empareja ahí (barato) y se vuelve a estirar: queda fuera de foco, no pixelado.
let soft2;
function smooth(v) {
  const estira = 2 ** (v.z - 14) * k;
  if (estira < 1.6 || cover("o14", v) === 1) return;
  const f = Math.max(1, estira / 2),
    w = Math.ceil((W * k) / f),
    h = Math.ceil((H * k) / f);
  soft2 ||= new OffscreenCanvas(1, 1);
  if (soft2.width !== w || soft2.height !== h * 2) (soft2.width = w), (soft2.height = h * 2);
  const s = soft2.getContext("2d", { alpha: false });
  s.filter = "none";
  s.drawImage(ctx.canvas, 0, 0, W * k, H * k, 0, 0, w, h);
  s.filter = "blur(1.3px)";
  s.drawImage(soft2, 0, 0, w, h, 0, h, w, h);
  ctx.globalAlpha = 1;
  ctx.drawImage(soft2, 1, h + 1, w - 2, h - 2, 0, 0, W, H);
}
function draw(v, now) {
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#0b1520";
  ctx.fillRect(0, 0, W, H);
  const top = +exact(v.z),
    puede = needs(v.z);
  for (const id of ORDEN) {
    const { z, px } = CAPAS[id];
    if (px ? !puede.includes(id) : z > top) continue;
    if (id === "o14") smooth(v);
    each(z, v.x, v.y, v.z, (i, j, px, py, s) => {
      const t = tiles.get(id + "/" + i + "/" + j);
      if (!t?.img) return;
      ctx.globalAlpha = Math.min(1, (now - t.at) / 320);
      ctx.drawImage(t.img, px - 0.4, py - 0.4, s + 0.8, s + 0.8);
    });
  }
  // De rápido, la misma imagen repetida un poco más grande, como un barrido hacia el centro.
  const q = clamp((Math.abs(v.speed) - 2) / 5);
  if (q > 0.05)
    for (const e of [1.03, 1.07]) {
      ctx.globalAlpha = 0.3 * q;
      ctx.drawImage(ctx.canvas, 0, 0, W * k, H * k, (W * (1 - e)) / 2, (H * (1 - e)) / 2, W * e, H * e);
    }
  // Fuera de foco mientras se funde con el juego: la imagen achicada en dos pasos y vuelta a estirar.
  if (v.blur > 0.02) {
    const w = Math.ceil(W / 4),
      h = Math.ceil(H / 4),
      s = small.getContext("2d", { alpha: false });
    if (small.width !== w || small.height !== h * 2) (small.width = w), (small.height = h * 2);
    s.drawImage(ctx.canvas, 0, 0, W * k, H * k, 0, 0, w, h);
    s.drawImage(small, 0, 0, w, h, 0, h, w / 2, h / 2);
    ctx.globalAlpha = Math.min(1, v.blur);
    ctx.drawImage(small, 0.5, h + 0.5, w / 2 - 1, h / 2 - 1, 0, 0, W, H);
  }
  ctx.globalAlpha = 1;
  if (v.dark > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    g.addColorStop(0, `rgba(6,12,20,${0.12 * v.dark})`);
    g.addColorStop(1, `rgba(6,12,20,${0.82 * v.dark})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  // El destino, mientras se baja.
  if (v.goal > 0) {
    const s = 256 * 2 ** v.z,
      [gx, gy] = run.to || run.p.b,
      x = (gx - v.x) * s + W / 2,
      y = (gy - v.y) * s + H / 2,
      b = (now / 1400) % 1;
    ctx.globalAlpha = v.goal;
    ctx.strokeStyle = `rgba(213,250,72,${0.8 * (1 - b)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, 12 + 40 * b, 0, 7);
    ctx.stroke();
    ctx.fillStyle = "#d5fa48";
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
// El destino en las alturas por las que se pasa, primero donde la cámara espera.
function destino(b) {
  for (const z of [15.4, 13.5, 11.5, 9.6, 16.9]) want(...b, z, 1);
}
function start(p, v) {
  run.p = p;
  run.swoop = new Swoop(p, v);
  run.swoop.eta = run.eta;
}
function frame(now) {
  if (!run) return;
  timer = raf(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0),
    time = epoch();
  last = now;
  let v;
  const up = run.t0 === undefined ? null : rising(Math.max(0, time - run.t0));
  if (run.land) {
    // Llegando: la misma cuenta que la cámara del juego (main.js, plunge).
    const t = time - run.land.t0;
    v = landingAt(run.land, run.to, t);
    const f = (t - run.land.in) / (run.land.out - run.land.in);
    // Más allá de la fundida ya no se ve.
    if (f > 1.6) return void (run = null);
    v.blur = 1.1 * soft((f + 0.35) / 0.9);
    v.dark = 1 - soft(f + 0.9);
    v.goal = 1 - soft((f + 0.6) / 0.6);
  } else if (up !== null && up > run.p.start) {
    // Subiendo con la cámara del juego.
    const f = (FADE[1] - up) / (FADE[1] - FADE[0]);
    v = { x: run.p.a[0], y: run.p.a[1], z: up, blur: 1 - soft(f / 0.9), dark: soft(f - 0.4), goal: 0, speed: 0 };
  } else {
    if (run.t0 !== undefined) {
      run.t0 = undefined;
      run.swoop.v = (RISE * Math.LN2) / run.p.rho;
      run.tick = time;
    }
    // Sin la foto de cerca se espera más arriba, donde el satélite todavía se ve bien.
    run.swoop.sharp = run.swoop.z < 13.5 || cover("o14", run.swoop) > 0.6;
    v = run.swoop.advance(dt);
    v.dark = run.tick ? soft(time - run.tick + 0.53) : 1;
    v.goal = soft((v.s - run.p.top) * 2 + 0.5);
    v.blur = 0;
    if (!run.told && v.s > run.p.top * 0.5) {
      run.told = true;
      postMessage({ type: "pan" });
    }
    const l = run.to && v.arriving;
    if (l) {
      run.land = timing({ ...l, t0: time });
      postMessage({ type: "land", land: run.land });
    }
  }
  follow(v);
  pump();
  draw(v, now);
  if (now - medido > 200) (medido = now), nitidez(v);
}
onmessage = ({ data: d }) => {
  if (d.canvas) {
    ctx = d.canvas.getContext("2d", { alpha: false });
    small = new OffscreenCanvas(1, 1);
  }
  if (d.size) {
    [W, H, k] = d.size;
    ctx.canvas.width = Math.round(W * k);
    ctx.canvas.height = Math.round(H * k);
  }
  // De antemano: lo que se va a ver al salir de acá o al llegar allá.
  if (d.warm && !run) {
    // Las fotos de cerca pesan 4 MB cada una: quedan las últimas.
    let many = [...tiles.keys()].filter((key) => key[0] === "o").length - 24;
    for (const [key, t] of tiles)
      if (t === "no" || (t.img && key[0] === "o" && many-- > 0)) {
        t.img?.close();
        tiles.delete(key);
      }
    fallas.clear();
    destino(merc(...d.warm));
    pump();
  }
  if (d.plan) {
    const p = d.plan;
    run = { t0: d.rise, eta: 15 };
    start(p, 0.2);
    last = performance.now();
    queue = [];
    fallas.clear();
    for (const [key, t] of tiles) if (t === "no" || (t === "pide" && !flights.has(key))) tiles.delete(key);
    wanted = new Set();
    // Lo que se va a ver, pedido de antemano: la salida y el destino en cada altura.
    // Y los cuadros del país que vienen con el juego, de fondo: sin red todavía hay algo que ver.
    for (const z of [5, 7]) for (const c of [p.a, p.b]) want(...c, z, 0);
    want(...p.a, p.start, 0);
    destino(p.b);
    // Lo que se estaba bajando para otro lugar deja libre la conexión.
    for (const [key, f] of flights) if (!wanted.has(key)) (f.corte.sobra = true), f.corte.abort();
    wanted = null;
    pump();
    cancelAnimationFrame?.(timer);
    timer = raf(frame);
  }
  if (run && d.eta !== undefined) run.eta = run.swoop.eta = d.eta;
  // El juego está listo: el centro justo del auto (puede quedar a una cuadra de lo pedido).
  if (run && d.land) {
    run.to = d.land;
    run.swoop.ready = true;
  }
  // Se arrepintió: desde donde está, de vuelta.
  if (run && d.back) {
    const { x, y, z } = run.swoop,
      v = run.swoop.v;
    run.t0 = undefined;
    start(plan({ x, y, zoom: z }, { lat: d.back[0], lon: d.back[1] }, W, false), Math.min(v, 0.5));
  }
  if (d.stop) {
    run = null;
    // Queda lo de lejos para el próximo viaje; lo de cerca se suelta.
    for (const [key, t] of tiles)
      if (!(+key.split("/")[0] <= 8) || tiles.size > 300) {
        t.img?.close();
        tiles.delete(key);
      }
    queue = [];
    for (const f of flights.values()) (f.corte.sobra = true), f.corte.abort();
  }
};
