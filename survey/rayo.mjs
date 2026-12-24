// Qué hay en un píxel de la captura: carga el punto como captura.mjs y tira un rayo desde la cámara
// por cada píxel pedido (coordenadas de la captura de 1100 × 640). Imprime objeto, material, clave del
// programa, la distancia y el punto. Agente gráficos.
// Uso: PUERTO=5197 GPU=1 CALIDAD=alta node survey/rayo.mjs lat lon rumbo x,y [x,y...]
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
const [lat, lon, rumbo, ...px] = process.argv.slice(2);
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.error(e.message));
// Errores de compilación de shaders (three los manda a console.error).
p.on("console", (m) => m.type() === "error" && /THREE|shader/i.test(m.text()) && console.error(m.text().slice(0, 1500)));
const q = (process.env.CALIDAD ? "&calidad=" + process.env.CALIDAD : "") + (process.env.HORA ? "&hora=" + process.env.HORA : "");
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}${q}`, { timeout: 120000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 150000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 1000 * (process.env.ORTO || 60) }).catch(() => console.error("SIN ORTOFOTO"));
await p.waitForTimeout(6000);
if (process.env.SALIDA) {
  await p.keyboard.press("KeyH");
  await p.waitForTimeout(800);
  await p.screenshot({ path: process.env.SALIDA, type: "jpeg", quality: 88 });
}
// ALTO=1 (biomas): la vista aérea de survey/biomas-capturas.mjs (H, F y la rueda a media altura), para los
// píxeles de las capturas `-alto.jpg`.
if (process.env.ALTO) {
  await p.keyboard.press("KeyH");
  await p.waitForTimeout(700);
  await p.keyboard.press("KeyF");
  await p.mouse.move(550, 320);
  for (let k = 0; k < 3; k++) await p.mouse.wheel(0, -300);
  await p.waitForTimeout(2500);
  if (process.env.SALIDA_ALTO) await p.screenshot({ path: process.env.SALIDA_ALTO, type: "jpeg", quality: 88 });
}
// INFO="expresión": se imprime su valor (JSON).
if (process.env.INFO) console.log(JSON.stringify(await p.evaluate(process.env.INFO)));
const out = await p.evaluate((px) => {
  const ray = new globalThis.__Raycaster(),
    cam = globalThis.__camera;
  return px.map((s) => {
    const [x, y] = s.split(",").map(Number);
    ray.setFromCamera({ x: (x / 1100) * 2 - 1, y: 1 - (y / 640) * 2 }, cam);
    const hits = ray.intersectObjects(globalThis.__scene.children, true).filter((h) => h.object.visible);
    // Qué tapa el sol en ese punto (lo que hace la sombra): un rayo desde el primer impacto hacia el sol.
    let sol = null;
    globalThis.__scene.traverse((o) => {
      // El sol es un SunLight (three r187): su dirección es la posición, sin target.
      if (o.isLight && o.shadow && o.castShadow && !o.isSpotLight && hits[0]) {
        const d = o.position.clone().normalize();
        ray.set(hits[0].point.clone().addScaledVector(d, 0.05), d);
        const h = ray.intersectObjects(globalThis.__scene.children, true).filter((h) => h.object.visible && h.object.castShadow)[0];
        if (h) {
          const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
          sol = { d: +h.distance.toFixed(1), y: +h.point.y.toFixed(2), mat: m?.type, key: m?.customProgramCacheKey?.().slice(0, 40), color: m?.color?.getHexString(), inst: h.instanceId };
          // Si es una instancia: dónde está (mundo y pantalla), su escala y el tronco más cercano
          // (InstancedMesh con la textura de corteza): una mata suelta queda lejos de todo tronco.
          if (h.instanceId != null) {
            const M = new h.object.matrixWorld.constructor();
            h.object.getMatrixAt(h.instanceId, M);
            M.premultiply(h.object.matrixWorld);
            const P = h.point.clone().setFromMatrixPosition(M),
              S = h.point.clone().setFromMatrixScale(M),
              Q = P.clone().project(cam);
            sol.pos = P.toArray().map((v) => +v.toFixed(1));
            sol.escala = S.toArray().map((v) => +v.toFixed(2));
            sol.pantalla = [Math.round(((Q.x + 1) / 2) * 1100), Math.round(((1 - Q.y) / 2) * 640)];
            const T = new h.object.matrixWorld.constructor();
            let best = Infinity;
            globalThis.__scene.traverse((t) => {
              if (!t.isInstancedMesh || !/corteza/.test(t.material?.map?.image?.src || "")) return;
              for (let k = 0; k < t.count; k++) {
                t.getMatrixAt(k, T);
                T.premultiply(t.matrixWorld);
                const B = h.point.clone().setFromMatrixPosition(T);
                best = Math.min(best, Math.hypot(B.x - P.x, B.z - P.z));
              }
            });
            sol.tronco = +best.toFixed(1);
          }
        } else sol = "sin nada";
      }
    });
    return [
      s + (sol ? " sol " + JSON.stringify(sol) : ""),
      hits.slice(0, 3).map((h) => {
        const o = h.object,
          m = Array.isArray(o.material) ? o.material[h.face?.materialIndex || 0] : o.material;
        const chain = [];
        for (let a = o; a && chain.length < 4; a = a.parent) chain.push(a.name || a.type);
        return {
          d: +h.distance.toFixed(1),
          y: +h.point.y.toFixed(2),
          obj: chain.join("<"),
          mat: m?.type,
          key: m?.customProgramCacheKey?.().slice(0, 60),
          map: !!m?.map,
          env: m?.envMapIntensity,
          metal: m?.metalness,
          rough: m?.roughness,
          inst: h.instanceId,
          // Color por vértice de la cara (los shaders de calle eligen la rama por este color).
          vcolor: h.face && o.geometry.attributes.color ? [0, 1, 2].map((j) => +o.geometry.attributes.color.getComponent(h.face.a, j).toFixed(3)) : undefined,
          order: o.renderOrder,
          transparent: m?.transparent,
        };
      }),
    ];
  });
}, px);
for (const [s, h] of out) console.log(s, JSON.stringify(h));
await browser.close();
