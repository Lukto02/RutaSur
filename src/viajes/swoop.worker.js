// Dibuja el viaje por satélite (swoop-plan.js) en su propio hilo: mientras el juego arma la zona nueva, el hilo
// principal se traba de a segundos y acá el movimiento sigue parejo.
import { orthoTile } from "../mapa/orthotile.js";
import { FADE, RISE, Swoop, Telon, landingAt, mascara, merc, plan, rising, timing } from "./swoop-plan.js";

let ctx,
  small, // copias chicas de la imagen, para desenfocarla barato
  small2,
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

// Las capas, de abajo para arriba. Sentinel-2 en cuadros (el país hasta z8 viene con el juego: el viaje arranca sin esperar a la
// red) y, donde se baja, dos recuadros de la ortofoto del IGN centrados en el lugar: con la pantalla entera eran 73 fotos y 45 MB por
// viaje. `z` del recuadro: mide lo que un cuadro de ese zoom (14,3: 1.600 m en Buenos Aires; 15,7: 620 m, los últimos metros).
// La clave es "capa/x/y" (en los recuadros, el centro); `px`: lado de la imagen que se pide.
const CAPAS = {};
for (let z = 4; z <= 14; z++) CAPAS[z] = { z };
CAPAS.p0 = { z: 14.3, px: 1024 };
CAPAS.p1 = { z: 15.7, px: 1024 };
const ORDEN = ["4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14"],
  RECUADROS = ["p0", "p1"];
const DE_CASA = { 4: [3, 6, 8, 11], 5: [7, 12, 17, 22], 6: [18, 22, 35, 44], 7: [37, 45, 71, 88], 8: [75, 90, 143, 175] };
function url(id, x, y, intento = 0) {
  const { z, px } = CAPAS[id],
    c = DE_CASA[id];
  // Siempre JPEG: con huecos el servidor mandaba PNG de 2 MB en vez de 300 kB. Lo que falta viene en blanco (`revisa`).
  if (px) return orthoTile(z, x * 2 ** z - 0.5, y * 2 ** z - 0.5, intento ? px / 2 : px)?.replace("image/vnd.jpeg-png&transparent=true", "image/jpeg");
  if (c && !intento && x >= c[0] && x <= c[1] && y >= c[2] && y <= c[3]) return `/mapa/${z}-${x}-${y}.jpg`;
  return `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`;
}
// Los colores de una imagen: promedio de rojo, verde y azul, sin contar lo negro, lo blanco ni lo transparente. null si casi no hay.
let probe;
function media(pinta) {
  probe ||= new OffscreenCanvas(24, 24).getContext("2d", { willReadFrequently: true });
  probe.clearRect(0, 0, 24, 24);
  pinta(probe);
  const d = probe.getImageData(0, 0, 24, 24).data,
    sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const q = d[i] + d[i + 1] + d[i + 2];
    if (d[i + 3] > 200 && q > 24 && q < 740) n++, (sum[0] += d[i]), (sum[1] += d[i + 1]), (sum[2] += d[i + 2]);
  }
  return n < 60 ? null : sum.map((q) => q / n);
}
// La ortofoto de algunas ciudades (la de la Capital) es mucho más oscura que Sentinel-2: el recuadro se notaba. Se lleva al color del
// satélite que tapa, los dos recuadros con la misma ganancia, y se le esfuman los bordes. Una sola vez, cuando ya está el satélite.
const gains = new Map(); // "x/y" → [r, g, b]
function acomoda(t, id, x, y, now) {
  const lugar = x + "/" + y,
    { z } = CAPAS[id],
    lado = 1 / 2 ** z,
    otro = tiles.get("p0/" + lugar);
  let g = gains.get(lugar);
  if (!g) {
    // La ganancia la da el grande; el chico lo espera si está por llegar.
    if (id === "p1" && (otro === "pide" || otro?.img) && now - t.at < 3000) return;
    const n = 2 ** 14,
      x0 = (x - lado / 2) * n,
      y0 = (y - lado / 2) * n,
      s = 24 / (lado * n);
    let falta = false;
    const abajo = media((c) => {
      for (let j = Math.floor(y0); j < y0 + lado * n; j++)
        for (let i = Math.floor(x0); i < x0 + lado * n; i++) {
          const q = tiles.get("14/" + i + "/" + j)?.img;
          if (q) c.drawImage(q, (i - x0) * s, (j - y0) * s, s, s);
          else falta = true;
        }
    });
    if (falta && now - t.at < 2500) return;
    const suya = media((c) => c.drawImage(t.img, 0, 0, 24, 24)),
      meta = abajo || [96, 96, 96];
    if (suya) {
      // El brillo, entero; el tono, un tercio: del todo, el pasto y las sombras se iban al violeta.
      const luz = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11,
        l = luz(meta) / luz(suya);
      g = suya.map((q, i) => clamp(l * (meta[i] / q / l) ** 0.33, 0.6, 2.4));
    } else g = [1, 1, 1];
    gains.set(lugar, g);
  }
  const w = t.img.width,
    c = new OffscreenCanvas(w, w),
    k = c.getContext("2d"),
    top = Math.max(...g);
  k.filter = `brightness(${top})`;
  k.drawImage(t.img, 0, 0);
  k.filter = "none";
  k.globalCompositeOperation = "multiply";
  k.fillStyle = `rgb(${g.map((q) => Math.round((255 * q) / top))})`;
  k.fillRect(0, 0, w, w);
  // `multiply` pinta también lo transparente: los huecos quedaban blancos.
  k.globalCompositeOperation = "destination-in";
  k.drawImage(t.img, 0, 0);
  k.filter = "none";
  t.img.close();
  t.img = esfuma(c, w).transferToImageBitmap();
  t.listo = true;
  t.at = now;
}
// El borde de un recuadro. La ortofoto tiene 1,5 m por píxel y el satélite de alrededor, 8: con sólo transparentarla quedaba un disco nítido en medio
// de lo borroso. Pierde foco hacia afuera, hasta el del satélite, y recién ahí se va.
function esfuma(c, w) {
  const out = new OffscreenCanvas(w, w),
    g = out.getContext("2d"),
    una = new OffscreenCanvas(w, w),
    u = una.getContext("2d"),
    disco = (k, lleno, nada) => {
      const r = k.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      for (let i = 0; i <= 12; i++) r.addColorStop(i / 12, `rgba(0,0,0,${1 - soft((i / 12 - lleno) / (nada - lleno))})`);
      k.globalCompositeOperation = "destination-in";
      k.fillStyle = r;
      k.fillRect(0, 0, w, w);
      k.globalCompositeOperation = "source-over";
    };
  for (const [foco, lleno, nada] of [[w / 190, 2, 3], [w / 420, 0.45, 0.8], [0, 0.22, 0.6]]) {
    u.clearRect(0, 0, w, w);
    u.filter = foco ? `blur(${foco}px)` : "none";
    u.drawImage(c, 0, 0);
    u.filter = "none";
    if (lleno < 1) disco(u, lleno, nada);
    g.drawImage(una, 0, 0);
  }
  disco(g, 0.5, 0.98);
  return out;
}
// Al vuelo del IGN le faltan fotos (vienen en negro). Y a veces, al azar, el servidor falla y manda pedazos en blanco (como en
// ortho.worker.js): la misma foto pedida de nuevo viene entera. `malos` marca esos bloques de 8 px;
// `falla` y `negro` los cuentan.
function revisa(img) {
  const { width: w, height: h } = img,
    g = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true }),
    n = Math.ceil(w / 8),
    malos = new Uint8Array(n * Math.ceil(h / 8));
  g.drawImage(img, 0, 0);
  const d = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer);
  let falla = 0,
    negro = 0;
  for (let y = 0; y < h; y += 8) {
    let sigue = 0;
    for (let x = 0; x <= w; x += 8) {
      let white = x < w,
        black = x < w;
      for (let j = y; (white || black) && j < Math.min(h, y + 8); j += 2)
        for (let i = x; i < Math.min(w, x + 8); i += 2) {
          const q = d[j * w + i];
          if ((q & 0xf8f8f8) !== 0) black = false;
          if ((q & 0xf8f8f8) !== 0xf8f8f8) white = false;
        }
      if (black) negro++, (malos[(y / 8) * n + x / 8] = 1);
      // Un techo blanco no es un hueco: hacen falta seis bloques seguidos.
      if (white) sigue++;
      else {
        if (sigue > 5) (falla += sigue), malos.fill(1, (y / 8) * n + x / 8 - sigue, (y / 8) * n + x / 8);
        sigue = 0;
      }
    }
  }
  return { malos, n, falla, negro };
}
// Los bloques malos quedan transparentes, con el borde esfumado, y se ve el satélite de abajo.
function holes(img, { malos, n }) {
  const c = new OffscreenCanvas(img.width, img.height),
    g = c.getContext("2d"),
    m = new OffscreenCanvas(n, n),
    k = m.getContext("2d");
  k.filter = "blur(1px)";
  k.beginPath();
  malos.forEach((q, i) => q && k.rect((i % n) - 2, Math.floor(i / n) - 2, 5, 5));
  k.fill();
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "destination-out";
  g.drawImage(m, 0, 0, n * 8, n * 8);
  img.close();
  return c.transferToImageBitmap();
}
/** Un recuadro de ortofoto. Si vino con huecos se pide otra vez (hasta dos) y queda la mejor; la fallada no se guarda. */
async function foto(u, signal) {
  let img, r;
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((ok) => setTimeout(ok, 500 * i));
    try {
      const v = i ? u + "&reintento=" + i : u,
        b = await baja(v, signal),
        q = await createImageBitmap(b),
        s = revisa(q);
      if (!s.falla) guarda(u, b);
      // Igual que antes: ahí termina el vuelo, no es una falla.
      const igual = r && Math.abs(s.falla - r.falla) < 0.01 * s.malos.length;
      if (!r || s.falla < r.falla) img?.close(), ([img, r] = [q, s]);
      else q.close();
      if (igual) break;
    } catch (e) {
      if (!r) throw e;
      break;
    }
    if (!r.falla) break;
  }
  return r.falla || r.negro ? holes(img, r) : img;
}
// Las fotos quedan guardadas en el disco: el IGN no deja que el navegador las recuerde y cada viaje las pedía de nuevo.
// `caches` no existe sin https (jugando por la red local): ahí se baja siempre.
const GUARDA = "vuelo-2";
self.caches?.delete("vuelo-1").catch(() => {}); // las de la pantalla entera
let guardadas = 0;
const caja = self.caches?.open(GUARDA).catch(() => null) || Promise.resolve(null);
async function baja(u, signal) {
  const ya = await (await caja)?.match(u).catch(() => null);
  if (ya) return ya.blob();
  const r = await fetch(u, { signal, priority: "high" });
  if (!r.ok || !/image/.test(r.headers.get("content-type"))) throw Error("sin foto");
  return r.blob();
}
async function guarda(u, b) {
  const c = await caja;
  if (!c || (await c.match(u).catch(() => null))) return;
  c.put(u, new Response(b, { headers: { "content-type": b.type } })).catch(() => {});
  // Unos 60 MB como mucho: cada tanto se van las más viejas.
  if (++guardadas % 60 === 0) c.keys().then((l) => l.slice(0, Math.max(0, l.length - 700)).forEach((q) => c.delete(q))).catch(() => {});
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
    (quien === "ign"
      ? foto(u, corte.signal)
      : baja(u, corte.signal).then((b) => (quien === "eox" && guarda(u, b), createImageBitmap(b)))
    )
      .then((img) => {
        if (tiles.get(key) !== "pide") return img.close();
        tiles.set(key, { img, at: performance.now() });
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
const needs = (zoom) => [zoom > 13.6 ? "14" : zoom > 11.6 ? "12" : zoom > 9.4 ? "10" : exact(Math.min(8, zoom))];
function ask(id, x, y, zoom, rank) {
  const una = (i, j) => {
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
  };
  if (CAPAS[id].px) una(x, y);
  else each(CAPAS[id].z, x, y, zoom, una);
}
// La ortofoto de un lugar donde se baja (o del que se sale).
const recuadros = (b) => RECUADROS.forEach((id) => ask(id, ...b, 0, 1));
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
      for (const c of run?.lugares || [])
        for (const id of RECUADROS) {
          const s = 256 * 2 ** v.z,
            t = tiles.get(id + "/" + c.join("/")),
            q = 2 ** (8 + v.z - CAPAS[id].z); // el lado en pantalla
          if (t?.listo && Math.abs((v.x - c[0]) * s + (a / 8 - 0.5) * W) < q * 0.35 && Math.abs((v.y - c[1]) * s + (b / 5 - 0.5) * H) < q * 0.35) best = Math.min(best, Math.max(1, (q * k) / t.img.width));
        }
      sum += best;
    }
  self.__nitidez = { z: v.z, x: sum / 40 };
}
// Una foto lejana estirada (o el satélite, que mide 8 m por píxel, de cerca) eran cuadrados. Se achica hasta unos dos píxeles por cada uno
// de los suyos, se empareja ahí (barato) y se vuelve a estirar: queda fuera de foco, no pixelado. z: el nivel de lo dibujado.
let soft2;
function smooth(ctx, v, z) {
  const estira = 2 ** (v.z - z) * k;
  if (estira < 1.4) return;
  const f = Math.max(1, estira / 2),
    w = Math.ceil((W * k) / f),
    h = Math.ceil((H * k) / f);
  soft2 ||= new OffscreenCanvas(1, 1);
  if (soft2.width !== w || soft2.height !== h * 2) (soft2.width = w), (soft2.height = h * 2);
  const s = soft2.getContext("2d", { alpha: false });
  s.filter = "none";
  s.drawImage(ctx.canvas, 0, 0, W * k, H * k, 0, 0, w, h);
  s.filter = `blur(${Math.min(2, estira)}px)`;
  s.drawImage(soft2, 0, 0, w, h, 0, h, w, h);
  ctx.globalAlpha = soft((estira - 1.4) / 0.6);
  ctx.drawImage(soft2, 1, h + 1, w - 2, h - 2, 0, 0, W, H);
  ctx.globalAlpha = 1;
}
// Desenfoque parejo de `r` px: se achica a un tercio (a un cuarto se notaba la trama), se desenfoca ahí y se estira. Con borde de más, para que no entre negro.
function desenfoca(r) {
  const p = Math.ceil(r),
    w = Math.ceil(W / 3),
    h = Math.ceil(H / 3);
  for (const c of [small, small2]) if (c.width !== w + 2 * p || c.height !== h + 2 * p) (c.width = w + 2 * p), (c.height = h + 2 * p);
  const a = small.getContext("2d", { alpha: false }),
    b = small2.getContext("2d", { alpha: false });
  a.imageSmoothingQuality = "medium";
  a.drawImage(ctx.canvas, 0, 0, W * k, H * k, 0, 0, w + 2 * p, h + 2 * p);
  a.drawImage(ctx.canvas, 0, 0, W * k, H * k, p, p, w, h);
  b.filter = `blur(${r / 3}px)`;
  b.drawImage(small, 0, 0);
  ctx.globalAlpha = Math.min(1, r / 2);
  ctx.drawImage(small2, p, p, w, h, 0, 0, W, H);
  ctx.globalAlpha = 1;
}
const telon = new Telon();
let capa, tapa;
/** Deja de `c` lo que dicen las esquinas de los cuadros. */
function recorta(c, esquinas, cuadros) {
  const [x0, y0, , px, py, s] = cuadros[0],
    [x1, y1] = cuadros.at(-1),
    n = 8,
    nx = x1 - x0 + 1,
    ny = y1 - y0 + 1,
    a = mascara(esquinas, x0, y0, nx, ny, n),
    d = new ImageData(nx * n, ny * n);
  for (let i = 0; i < a.length; i++) d.data[i * 4 + 3] = a[i];
  tapa.width = nx * n;
  tapa.height = ny * n;
  tapa.getContext("2d").putImageData(d, 0, 0);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(tapa, px, py, nx * s, ny * s);
  c.globalCompositeOperation = "source-over";
}
function draw(v, now, dt) {
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#0b1520";
  ctx.fillRect(0, 0, W, H);
  // Desde el nivel más fino que ya tapa todo; encima, los que están entrando (Telon, swoop-plan.js).
  const top = +exact(v.z);
  let hay = [];
  for (const id of ORDEN) {
    if (+id > top) break;
    const l = [],
      cuadros = [];
    each(CAPAS[id].z, v.x, v.y, v.z, (i, j, px, py, s) => {
      const key = id + "/" + i + "/" + j,
        t = tiles.get(key);
      if (t?.img) l.push([t, px, py, s]);
      cuadros.push([i, j, t?.img ? 1 : t === "no" && fallas.get(key) > 2 ? -1 : 0, px, py, s]);
    });
    const e = telon.paso(id, cuadros, dt, hay.length > 0);
    if (e.todo) hay = [];
    if (l.length && e.abre > 0) hay.push({ z: +id, l, e, cuadros });
  }
  hay.forEach(({ z, l, e, cuadros }, i) => {
    const pinta = (g) => {
      for (const [t, px, py, s] of l) g.drawImage(t.img, px - 0.4, py - 0.4, s + 0.8, s + 0.8);
      // Sólo los dos últimos: es lo que se ve.
      if (i >= hay.length - 2) smooth(g, v, z);
    };
    if (e.abre >= 1 && e.parejo) return pinta(ctx);
    // Entrando: se arma aparte sobre lo que ya hay y se funde.
    const c = capa.getContext("2d");
    if (capa.width !== ctx.canvas.width || capa.height !== ctx.canvas.height) (capa.width = ctx.canvas.width), (capa.height = ctx.canvas.height);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = "copy";
    c.drawImage(ctx.canvas, 0, 0);
    c.globalCompositeOperation = "source-over";
    c.setTransform(k, 0, 0, k, 0, 0);
    pinta(c);
    if (!e.parejo) recorta(c, e.esquinas, cuadros);
    ctx.globalAlpha = e.abre;
    ctx.drawImage(capa, 0, 0, W, H);
    ctx.globalAlpha = 1;
  });
  // La ortofoto espera al satélite de abajo: sola, era una mancha nítida en medio de lo borroso. Con cuadros que no llegan, unos segundos.
  const lista = run.lugares.some((c) => tiles.get("p0/" + c.join("/"))?.listo);
  if (lista) run.espera = (run.espera || 0) + dt;
  if (lista && (telon.abierto("14") || run.espera > 6)) run.cerca = Math.min(1, (run.cerca || 0) + dt / 0.7);
  for (const c of run.lugares)
    for (const id of RECUADROS) {
      const t = tiles.get(id + "/" + c.join("/")),
        s = 2 ** (8 + v.z - CAPAS[id].z),
        m = 256 * 2 ** v.z;
      if (!t?.img) continue;
      if (!t.listo) acomoda(t, id, ...c, now);
      if (!t.listo || s < 40 || !run.cerca) continue;
      ctx.globalAlpha = soft((now - t.at) / 700) * soft((s - 40) / 80) * soft(run.cerca);
      ctx.drawImage(t.img, (c[0] - v.x) * m + W / 2 - s / 2, (c[1] - v.y) * m + H / 2 - s / 2, s, s);
    }
  // De rápido, la misma imagen repetida un poco más grande, como un barrido hacia el centro.
  const q = clamp((Math.abs(v.speed) - 2) / 5);
  if (q > 0.05)
    for (const e of [1.03, 1.07]) {
      ctx.globalAlpha = 0.3 * q;
      ctx.drawImage(ctx.canvas, 0, 0, W * k, H * k, (W * (1 - e)) / 2, (H * (1 - e)) / 2, W * e, H * e);
    }
  // Fuera de foco mientras se funde con el juego.
  if (v.blur > 0.02) desenfoca(10 * Math.min(1, v.blur));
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
  // El juego aparece del centro para afuera: en los bordes, vistas desde arriba, las torres se acuestan y no coinciden con la foto.
  if (v.abre > 0) {
    const R = Math.hypot(W, H) / 2,
      ancho = 2.2,
      g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, R);
    for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(0,0,0,${soft((v.abre * (1 + ancho) - i / 10) / ancho)})`);
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
  }
}
// El destino en las alturas por las que se pasa, primero donde la cámara espera.
function destino(b) {
  recuadros(b);
  for (const z of [15.4, 13.5, 11.5, 9.6]) want(...b, z, 1);
}
function start(p, v) {
  run.p = p;
  run.lugares = run.t0 === undefined ? [p.b] : [p.a, p.b];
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
    v.blur = soft((f + 0.55) / 0.95);
    v.abre = clamp(f);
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
    run.swoop.sharp = run.swoop.z < 13.5 || (!!tiles.get("p0/" + run.p.b.join("/"))?.img && run.cerca > 0);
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
  draw(v, now, dt);
  if (now - medido > 200) (medido = now), nitidez(v);
}
onmessage = ({ data: d }) => {
  if (d.canvas) {
    ctx = d.canvas.getContext("2d");
    small = new OffscreenCanvas(1, 1);
    small2 = new OffscreenCanvas(1, 1);
    capa = new OffscreenCanvas(1, 1);
    tapa = new OffscreenCanvas(1, 1);
  }
  if (d.size) {
    [W, H, k] = d.size;
    ctx.canvas.width = Math.round(W * k);
    ctx.canvas.height = Math.round(H * k);
  }
  // De antemano: lo que se va a ver al salir de acá o al llegar allá.
  if (d.warm && !run) {
    // Las fotos de cerca pesan 4 MB cada una: quedan las últimas.
    let many = [...tiles.keys()].filter((key) => key[0] === "p").length - 12;
    for (const [key, t] of tiles)
      if (t === "no" || (t.img && key[0] === "p" && many-- > 0)) {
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
    telon.olvida();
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
    if (d.rise !== undefined) recuadros(p.a);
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
