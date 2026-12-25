// ¿El ruido de cuatro esquinas juntas (graficos/ruido-glsl.js) da la misma imagen que el de esquinas sueltas? En la misma página y el mismo instante cambia el
// texto en todos los materiales de la escena, dibuja con uno y con el otro y cuenta los puntos distintos. De día, de noche y con lluvia, cuatro rumbos.
// Control: dos veces seguidas con el mismo texto, que tiene que dar cero.
//   GPU=1 TURNOS_GPU=5 [CALIDAD=alta] [CAPTURAS=carpeta] node survey/ruido-imagen.mjs nombre,lat,lon[,mes] ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const { PUERTO = 5197, CALIDAD = "alta", CAPTURAS } = process.env;
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [nombre, lat, lon, mes] = l.split(","), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), errores = new Set();
  p.on("pageerror", (e) => errores.add(e.message));
  p.on("console", (m) => /error/i.test(m.type() + m.text()) && !/Failed to load resource/.test(m.text()) && errores.add(m.text().slice(0, /NaN en/.test(m.text()) ? 6000 : 300)));
  try {
    await p.goto(`http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=14&policia=0&trafico=0${mes ? "&mes=" + mes : ""}`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent && !__world.pending.size, undefined, { timeout: 280000, polling: 500 });
    await p.waitForTimeout(6000);
    // Vigía: qué dato del auto deja de ser un número primero, y cómo estaba el cuadro anterior.
    await p.evaluate(() => {
      const plano = (o, n = 0, k = "", out = {}) => {
        for (const i in o) {
          const v = o[i];
          if (typeof v === "number") out[k + i] = v;
          else if (v && typeof v === "object" && n < 2 && Object.keys(v).length < 60) plano(v, n + 1, k + i + ".", out);
        }
        return out;
      };
      // Los que ya eran NaN de entrada no cuentan.
      const ya = new Set(Object.entries(plano(__car)).filter(([, v]) => Number.isNaN(v)).map(([k]) => k));
      let antes = "", hora = performance.now();
      const mira = () => {
        const t = performance.now(), e = plano(__car), mal = Object.keys(e).filter((k) => Number.isNaN(e[k]) && !ya.has(k));
        const otro = (globalThis.__traffic?.cars || []).find((q) => Number.isNaN(q.x + q.z + q.h + q.vx + q.vz + (q.yaw || 0)));
        if (otro && !globalThis.__otroMal) (globalThis.__otroMal = 1), console.error("error NaN en tránsito " + JSON.stringify(plano(otro)) + " estado " + otro.state + " " + otro.kind + " · el propio " + JSON.stringify({ x: __car.x, vx: __car.vx }));
        if (mal.length) return console.error("error NaN en " + mal.join(" ") + " · dt " + (t - hora).toFixed(0) + " · antes " + antes);
        antes = JSON.stringify(e);
        hora = t;
        requestAnimationFrame(mira);
      };
      mira();
    });
    const sombreadores = await p.evaluate(async () => {
      const { ruidoGLSL } = await import("/src/graficos/ruido-glsl.js"), S = (globalThis.__ruido = { viejo: false, mats: new Set(), tocados: new Set() });
      const suelto = (n) => `float h_${n}(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ${n}(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h_${n}(i),h_${n}(i+vec2(1,0)),f.x),mix(h_${n}(i+vec2(0,1)),h_${n}(i+1.),f.x),f.y); }`;
      S.toma = () => __scene.traverse((o) => {
        for (const m of [].concat(o.material || [])) {
          if (S.mats.has(m)) continue;
          S.mats.add(m);
          const antes = m.onBeforeCompile, clave = m.customProgramCacheKey;
          m.onBeforeCompile = function (s, r) {
            antes.call(this, s, r);
            if (S.viejo) for (const n of ["roadNoise", "groundNoise", "paintN", "wetNoise", "nieveR"]) { const t = ruidoGLSL(n); if (s.fragmentShader.includes(t)) (s.fragmentShader = s.fragmentShader.replace(t, () => suelto(n))), S.tocados.add(m.name + "|" + n); }
          };
          m.customProgramCacheKey = function () { return clave.call(this) + (S.viejo ? "|ruido-suelto" : ""); };
        }
      });
      S.pone = (v) => { S.viejo = v; for (const m of S.mats) m.needsUpdate = true; };
      return 0;
    });
    for (const [momento, hora, lluvia] of [["dia", 14, false], ["noche", 22, false], ["lluvia", 14, true]]) {
      const r = await p.evaluate(async ({ hora, lluvia, fotos }) => {
        const S = __ruido, R = __renderer, gl = R.getContext(), c = __car, { x, z, h: h0 } = c, cuadros = async (n) => { for (let i = 0; i < n; i++) { Object.assign(c, { x, z, vx: 0, vz: 0, yaw: 0, steer: 0 }); await new Promise(requestAnimationFrame); } };
        __lluvia(lluvia), __setHour(hora);
        await cuadros(40);
        // Que esté la sombra de esta hora, y los dos juegos de programas.
        for (let k = 0; k < 400 && __scene.children.some((o) => o.isSpotLight && o.castShadow) !== (hora === 22); k++) await cuadros(5);
        S.toma();
        for (const v of [true, false]) { S.pone(v); R.shadowMap.needsUpdate = true; __draw(); }
        const lee = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); const a = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
        const dibuja = (v) => { S.pone(v); R.shadowMap.needsUpdate = true; __draw(); return lee(); };
        const dif = (A, B) => { let n = 0, max = 0, dos = 0; for (let i = 0; i < A.length; i += 4) { const e = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (e) n++; if (e > 2) dos++; if (e > max) max = e; } return { n, dos, max }; };
        const foto = () => { const t = R.domElement; return t.toDataURL("image/png"); }, out = [];
        for (let k = 0; k < 4; k++) {
          c.h = h0 + (k * Math.PI) / 2;
          await cuadros(60);
          S.toma();
          // El reloj quieto: el pasto de Ultra mueve el viento con la hora de cada dibujo, y dos iguales ya daban distinto.
          const reloj = performance.now, quieta = performance.now();
          performance.now = () => quieta;
          dibuja(true); // calienta
          const A = dibuja(true), A2 = dibuja(true), fa = fotos && k === 0 && foto(), B = dibuja(false), fb = fotos && k === 0 && foto();
          performance.now = reloj;
          out.push({ control: dif(A, A2), cambio: dif(A, B), fa, fb });
        }
        c.h = h0;
        return { out, total: gl.drawingBufferWidth * gl.drawingBufferHeight, tocados: S.tocados.size };
      }, { hora, lluvia, fotos: !!CAPTURAS });
      console.log(`${nombre} ${CALIDAD} ${momento}: ` + r.out.map(({ control: c, cambio: d }) => `${d.n} puntos distintos (${d.dos} por más de 2, el mayor ${d.max}; control ${c.n}, ${c.max})`).join(" · ") + ` de ${r.total}; ${r.tocados} sombreadores con ruido cambiado`);
      for (const [k, x] of [["suelto", r.out[0].fa], ["junto", r.out[0].fb]]) if (x) writeFileSync(`${CAPTURAS}/${nombre}-${CALIDAD}-${momento}-${k}.png`, Buffer.from(x.split(",")[1], "base64"));
    }
  } catch (e) { console.log(nombre, "FALLÓ", e.message.slice(0, 300)); }
  console.log("  errores: " + ([...errores].join(" | ") || "ninguno"));
  await p.close();
}
await b.close();
process.exit();
