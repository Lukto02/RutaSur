import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
// Cuánta memoria de video pide el juego y quién la pide (texturas y buffers), hasta que se pierde el contexto:
//   GPU=1 PUERTO=5197 node survey/memoria-gpu.mjs lat lon [segundos]
// Suma lo que se sube con texImage2D/texStorage2D/bufferData (lo borrado con deleteTexture/deleteBuffer se
// resta) y lo agrupa por la primera línea del juego en la pila (fuera de three). Cuenta también los
// renderbuffers (el MSAA de post.js, por muestras). Al final, el inventario por dueño: cada objeto de GL vivo
// con la malla y el material que lo usan (mapas, uniforms, `userData.shader`), las sombras y post.js; lo que
// no aparece en ningún lado sale como "sin dueño" (destinos internos de three o algo que no se liberó).
import { chromium } from "playwright";

const [lat, lon, seg = 70] = process.argv.slice(2);
const browser = await chromium.launch({
  // REGISTRO=1 (con DEBUG=pw:browser) muestra en stderr lo que escribe el proceso de la GPU de Chromium: por
  // qué se pierde el contexto (dispositivo quitado, memoria, demasiados contextos).
  args: [
    ...(process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"]),
    ...(process.env.REGISTRO ? ["--enable-logging=stderr", `--v=${+process.env.REGISTRO - 1}`] : []),
    // ARGS="--disable-accelerated-2d-canvas ..." para probar banderas de Chromium.
    ...(process.env.ARGS ? process.env.ARGS.split(" ") : []),
  ],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
await p.addInitScript(() => {
  Error.stackTraceLimit = 80;
  const m = (globalThis.__memGpu = { vivo: 0, pico: 0, porQuien: {}, linea: [], perdido: null, grandes: [], t0: performance.now() });
  const tam = new WeakMap();
  const quien = () => {
    const l = new Error().stack.split("\n").slice(2);
    const f = l.find((x) => !/three|node_modules|memoria-gpu|<anonymous>/.test(x)) || l[0] || "?";
    return f.replace(/^\s*at\s*/, "").replace(/https?:\/\/[^/]+\//, "").replace(/\?[^:]*/, "");
  };
  // Lo vivo por objeto de GL (para el inventario por dueño del final: survey/memoria-gpu.mjs → `porDueño`).
  m.objetos = new Map();
  const sumar = (obj, bytes, tipo = "textura", dim = "") => {
    const antes = tam.get(obj);
    if (antes) (m.vivo -= antes.b), (m.porQuien[antes.q] -= antes.b);
    const q = quien();
    m.objetos.set(obj, { b: bytes, tipo, dim });
    tam.set(obj, { b: bytes, q });
    m.vivo += bytes;
    m.porQuien[q] = (m.porQuien[q] || 0) + bytes;
    m.pico = Math.max(m.pico, m.vivo);
  };
  const bpp = (gl, fmt, type) => {
    if (type === gl.FLOAT || fmt === gl.RGBA32F) return 16;
    if (type === gl.HALF_FLOAT || fmt === gl.RGBA16F) return 8;
    if (fmt === gl.DEPTH_COMPONENT24 || fmt === gl.DEPTH_COMPONENT32F || fmt === gl.DEPTH24_STENCIL8) return 4;
    return 4;
  };
  for (const C of [WebGL2RenderingContext]) {
    const P = C.prototype;
    const unidad = new WeakMap(); // contexto → textura enlazada (aprox.: la última)
    const bind = P.bindTexture;
    P.bindTexture = function (t, tex) {
      unidad.set(this, tex);
      return bind.call(this, t, tex);
    };
    const ti = P.texImage2D;
    P.texImage2D = function (...a) {
      const tex = unidad.get(this);
      let w, h;
      if (a.length >= 8) (w = a[3]), (h = a[4]);
      else (w = a[5]?.width || a[5]?.videoWidth || 0), (h = a[5]?.height || a[5]?.videoHeight || 0);
      if (tex && a[1] === 0) sumar(tex, w * h * 4 * 1.33, "textura", `${w}×${h}`);
      if (w * h >= 2048 * 1024 && m.grandes.length < 60)
        m.grandes.push(`${Math.round((performance.now() - m.t0) / 1000)} s ${w}×${h} ${a[5]?.constructor?.name || "datos"} ${quien()}`);
      return ti.apply(this, a);
    };
    const ts = P.texStorage2D;
    P.texStorage2D = function (t, lv, fmt, w, h) {
      const tex = unidad.get(this);
      if (tex) sumar(tex, w * h * bpp(this, fmt) * (lv > 1 ? 1.33 : 1), "textura", `${w}×${h}`);
      if (w * h >= 2048 * 1024 && m.grandes.length < 60)
        m.grandes.push(`${Math.round((performance.now() - m.t0) / 1000)} s ${w}×${h} storage ${quien()}`);
      return ts.call(this, t, lv, fmt, w, h);
    };
    const ts3 = P.texStorage3D;
    P.texStorage3D = function (t, lv, fmt, w, h, d) {
      const tex = unidad.get(this);
      if (tex) sumar(tex, w * h * d * bpp(this, fmt) * (lv > 1 ? 1.33 : 1), "textura", `${w}×${h}×${d}`);
      return ts3.call(this, t, lv, fmt, w, h, d);
    };
    // Renderbuffers (el MSAA de post.js, profundidades): ancho × alto × bytes × muestras.
    let rb = null;
    const brb = P.bindRenderbuffer;
    P.bindRenderbuffer = function (t, r) {
      rb = r;
      return brb.call(this, t, r);
    };
    const rbs = P.renderbufferStorage;
    P.renderbufferStorage = function (t, fmt, w, h) {
      if (rb) sumar(rb, w * h * bpp(this, fmt), "renderbuffer", `${w}×${h}`);
      return rbs.call(this, t, fmt, w, h);
    };
    const rbm = P.renderbufferStorageMultisample;
    P.renderbufferStorageMultisample = function (t, s, fmt, w, h) {
      if (rb) sumar(rb, w * h * bpp(this, fmt) * Math.max(1, s), "renderbuffer", `${w}×${h}×${s}`);
      return rbm.call(this, t, s, fmt, w, h);
    };
    const bufs = new WeakMap();
    const bb = P.bindBuffer;
    P.bindBuffer = function (t, b) {
      bufs.set(this, { ...(bufs.get(this) || {}), [t]: b });
      return bb.call(this, t, b);
    };
    const bd = P.bufferData;
    P.bufferData = function (t, d, ...r) {
      const b = bufs.get(this)?.[t];
      if (b) sumar(b, typeof d === "number" ? d : d?.byteLength || 0, "buffer");
      return bd.call(this, t, d, ...r);
    };
    for (const del of ["deleteTexture", "deleteBuffer", "deleteRenderbuffer"]) {
      const f = P[del];
      P[del] = function (o) {
        const x = o && tam.get(o);
        if (x) (m.vivo -= x.b), (m.porQuien[x.q] -= x.b), tam.delete(o), m.objetos.delete(o);
        return f.call(this, o);
      };
    }
  }
  setInterval(() => m.linea.push([Math.round((performance.now() - m.t0) / 1000), Math.round(m.vivo / 1048576)]), 3000);
  addEventListener("webglcontextlost", () => (m.perdido ??= Math.round((performance.now() - m.t0) / 1000)), true);
});
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "alta"}`, { timeout: 180000 });
const fin = Date.now() + seg * 1000;
while (Date.now() < fin) {
  await p.waitForTimeout(3000);
  if (await p.evaluate(() => globalThis.__memGpu.perdido).catch(() => null)) break;
}
const r = await p.evaluate(() => globalThis.__memGpu);
// Texturas de la escena por tamaño, con quién las usa (nombre del objeto o de sus padres, tipo de material).
const tex = await p.evaluate(() => {
  const vistos = new Map();
  const nombre = (o) => {
    for (let x = o; x; x = x.parent) if (x.name) return x.name;
    return o.type;
  };
  globalThis.__scene?.traverse((o) => {
    for (const mat of [o.material].flat().filter(Boolean)) {
      const cands = Object.values(mat).concat(Object.values(mat.uniforms || {}).map((u) => u?.value));
      for (const t of cands) {
        if (!t?.isTexture) continue;
        const im = t.image || {};
        const w = im.width || 0, h = im.height || 0, d = im.depth || 1;
        const e = vistos.get(t) || { mb: (w * h * d * 4 * (t.generateMipmaps ? 1.33 : 1)) / 1048576, dim: `${w}×${h}${d > 1 ? "×" + d : ""}`, de: new Set(), n: 0 };
        e.de.add(`${nombre(o)}/${mat.type}`);
        e.n++;
        vistos.set(t, e);
      }
    }
  });
  const l = [...vistos.values()];
  return { total: Math.round(l.reduce((s, e) => s + e.mb, 0)), cuantas: l.length, top: l.sort((a, b) => b.mb - a.mb).slice(0, 20).map((e) => `${e.mb.toFixed(0).padStart(5)} MB ${e.dim} ×${e.n} ${[...e.de].slice(0, 3).join(", ")}`) };
}).catch((e) => ({ total: "?", cuantas: 0, top: [String(e)] }));
console.log(`texturas en la escena: ${tex.cuantas}, unos ${tex.total} MB`);
for (const x of tex.top) console.log("  " + x);
// Inventario por dueño: cada objeto de GL vivo (lo que se subió y no se borró) buscado por las texturas y
// los destinos de render que conoce three (materiales, uniforms, `userData.shader` de onBeforeCompile,
// sombras, post.js), con el nombre del objeto que la usa. Lo que no aparece en ningún lado es "sin dueño".
const inv = await p
  .evaluate(() => {
    const m = globalThis.__memGpu,
      R = globalThis.__renderer;
    if (!R || !m.objetos) return null;
    const dueno = new Map(); // objeto de GL → etiqueta
    const nombre = (o) => {
      const l = [];
      for (let x = o; x && l.length < 3; x = x.parent) if (x.name) l.push(x.name);
      return l.join(" < ") || o.type;
    };
    const tex = (t, quien) => {
      if (!t?.isTexture) return;
      const gl = R.properties.get(t).__webglTexture;
      if (gl && !dueno.has(gl)) dueno.set(gl, quien);
    };
    const destino = (rt, quien) => {
      if (!rt?.isRenderTarget) return;
      for (const t of rt.textures || [rt.texture]) tex(t, quien);
      tex(rt.depthTexture, quien + " (profundidad)");
      const pr = R.properties.get(rt);
      for (const k of ["__webglColorRenderbuffer", "__webglDepthRenderbuffer", "__webglDepthbuffer"])
        for (const b of [pr[k]].flat()) if (b && !dueno.has(b)) dueno.set(b, quien + " (" + k.replace("__webgl", "") + ")");
    };
    const valores = (obj, quien) => {
      for (const v of Object.values(obj || {})) {
        const x = v?.value ?? v;
        for (const y of [x].flat()) {
          tex(y, quien);
          destino(y, quien);
        }
      }
    };
    globalThis.__scene.traverse((o) => {
      const q = nombre(o);
      for (const mat of [o.material].flat().filter(Boolean)) {
        const qm = `${q} [${mat.type}${mat.name ? " " + mat.name : ""}]`;
        valores(mat, qm);
        valores(mat.uniforms, qm);
        valores(mat.userData?.shader?.uniforms, qm + " (onBeforeCompile)");
        valores(mat.userData?.uniforms, qm + " (userData)");
      }
      if (o.isLight && o.shadow?.map) destino(o.shadow.map, "sombra de " + (o.name || o.type));
    });
    tex(globalThis.__scene.background, "fondo");
    tex(globalThis.__scene.environment, "entorno");
    const post = globalThis.__post;
    if (post)
      for (const [k, v] of Object.entries(post)) {
        for (const y of [v].flat()) destino(y, "post." + k);
        if (v?.uniforms) valores(v.uniforms, "post." + k);
      }
    const grupos = new Map(),
      sin = new Map(),
      porTipo = {};
    for (const [gl, o] of m.objetos) {
      porTipo[o.tipo] = (porTipo[o.tipo] || 0) + o.b;
      if (o.tipo === "buffer") continue;
      const q = dueno.get(gl);
      const tabla = q ? grupos : sin,
        // Las mallas sin nombre ("Mesh [MeshLambertMaterial]") se separan por tamaño: si no, el barrio, la
        // ortofoto y el atlas regional quedaban en un solo renglón.
        k = q ? q.replace(/\d+/g, "#") + (/^Mesh /.test(q) ? " " + o.dim : "") : o.tipo + " " + o.dim;
      const e = tabla.get(k) || { b: 0, n: 0, dims: new Set() };
      e.b += o.b;
      e.n++;
      e.dims.add(o.dim);
      tabla.set(k, e);
    }
    const lista = (t, n) =>
      [...t]
        .sort((a, b) => b[1].b - a[1].b)
        .slice(0, n)
        .map(([k, e]) => `${String(Math.round(e.b / 1048576)).padStart(5)} MB ×${e.n} ${[...e.dims].slice(0, 3).join(" ")} ${k}`);
    const mb = (b) => Math.round(b / 1048576);
    return {
      porTipo: Object.fromEntries(Object.entries(porTipo).map(([k, b]) => [k, mb(b)])),
      conDueno: mb([...grupos.values()].reduce((s, e) => s + e.b, 0)),
      sinDueno: mb([...sin.values()].reduce((s, e) => s + e.b, 0)),
      grupos: lista(grupos, 30),
      sin: lista(sin, 15),
    };
  })
  .catch((e) => ({ error: String(e) }));
if (inv?.error) console.log("inventario:", inv.error);
else if (inv) {
  console.log("por tipo (MB):", JSON.stringify(inv.porTipo), "| texturas y destinos con dueño", inv.conDueno, "MB, sin dueño", inv.sinDueno, "MB");
  for (const x of inv.grupos) console.log("  dueño " + x);
  for (const x of inv.sin) console.log("  sin dueño " + x);
}
console.log(`contexto perdido: ${r.perdido ? "a los " + r.perdido + " s" : "no"}; pico ${Math.round(r.pico / 1048576)} MB; ahora ${Math.round(r.vivo / 1048576)} MB`);
console.log("s→MB: " + r.linea.map(([s, mb]) => `${s}:${mb}`).join(" "));
for (const g of r.grandes) console.log("grande: " + g);
const top = Object.entries(r.porQuien).sort((a, b) => b[1] - a[1]).slice(0, 15);
for (const [q, b] of top) console.log(`${String(Math.round(b / 1048576)).padStart(6)} MB  ${q}`);
await browser.close();
