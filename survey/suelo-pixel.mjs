// Qué hay en unos píxeles de la vista del juego y cómo se pinta (para el suelo oscuro de los taludes):
// objeto, material, si tiene mapa, normal de la cara en el mundo, y el estado de la ortofoto de la tesela.
//   node survey/suelo-pixel.mjs lugar "px,py px,py ..."     (lugar de survey/biomas-lugares.mjs)
import { chromium } from "playwright";
import { LUGARES } from "./biomas-lugares.mjs";

const [name, pts = "550,500", port = process.env.PUERTO || 5194] = process.argv.slice(2);
const place = LUGARES[name];
const pixels = pts.split(" ").map((s) => s.split(",").map(Number));
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
  // Sin la recarga de vite (otros agentes editan archivos todo el tiempo): el socket de HMR no conecta.
  await p.addInitScript(() => {
    const W = WebSocket;
    globalThis.WebSocket = function (u, proto) {
      if (String(proto).includes("vite")) return { addEventListener() {}, removeEventListener() {}, send() {}, close() {}, readyState: 0 };
      return new W(u, proto);
    };
  });
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      await p.goto(`http://localhost:${port}/?lat=${place.ll[0]}&lon=${place.ll[1]}&rumbo=${place.rumbo}`, { timeout: 180000 });
      await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords")?.textContent, undefined, { timeout: 240000 });
      await p.evaluate(() => (globalThis.__marca = 1));
      await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(5000);
      if (process.env.SOMBRAOFF) await p.evaluate((k) => (globalThis.__sombraOff = k), process.env.SOMBRAOFF);
      if (process.env.LISTAR) await p.evaluate(() => (globalThis.__listar = 1));
      if (process.env.SINSOMBRA) await p.evaluate(() => (globalThis.__sinSombra = 1));
      if (process.env.OCULTAR) await p.evaluate((k) => (globalThis.__ocultar = k), process.env.OCULTAR);
      await p.keyboard.press("KeyH");
      await p.waitForTimeout(700);
      const info = await p.evaluate(async (pixels) => {
        if (!globalThis.__marca) throw new Error("recargó");
        const T = await import("/node_modules/.vite/deps/three.js");
        const scene = globalThis.__scene,
          cam = globalThis.__camera,
          w = globalThis.__world,
          t = w.tile(cam.position.x, cam.position.z);
        const land = t?.group?.children?.[0];
        const out = {
          ortho: t && { ortho: !!t.ortho, keys: Object.keys(t).join(","), map: !!land?.material?.map, img: land?.material?.map?.image && [land.material.map.image.width, land.material.map.image.height] },
        };
        // OCULTAR=wall: esconde lo que tiene userData.wall (para ver qué queda detrás).
        // SINSOMBRA=1: sin sombras proyectadas (para saber si lo oscuro es sombra).
        if (globalThis.__sinSombra) scene.traverse((o) => o.isLight && (o.castShadow = false));
        if (globalThis.__ocultar) scene.traverse((o) => o.userData[globalThis.__ocultar] && (o.visible = false));
        // LISTAR=1: lo que hace sombra con userData.far, agrupado por material (cuántas mallas e instancias).
        // SOMBRAOFF=texto: sin sombra para las mallas "far" cuya clave de LISTAR contiene el texto.
        const farKey = (o) => {
          const m = o.material;
          return [m.type, m.name, m.map ? "map" : "", "aT" + m.alphaTest, m.transparent ? "tr" : "", o.customDepthMaterial ? "cdm" : "", m.side, o.geometry.attributes.position.count + "v"].join(" ");
        };
        if (globalThis.__sombraOff) scene.traverse((o) => o.isMesh && o.userData.far && farKey(o).includes(globalThis.__sombraOff) && (o.castShadow = false));
        if (globalThis.__listar) {
          const g = new Map();
          scene.traverse((o) => {
            if (!o.isMesh || !o.castShadow || !o.userData.far) return;
            const m = o.material,
              k = [m.type, m.name, m.map ? "map" : "", "aT" + m.alphaTest, m.transparent ? "tr" : "", o.customDepthMaterial ? "cdm" : "", m.side, o.geometry.attributes.position.count + "v"].join(" ");
            const e = g.get(k) || { mallas: 0, inst: 0, far: o.userData.far };
            e.mallas++;
            e.inst += o.count || 1;
            g.set(k, e);
          });
          out.far = Object.fromEntries(g);
        }
        const ray = new T.Raycaster();
        out.hits = pixels.map(([px, py]) => {
          ray.setFromCamera(new T.Vector2((px / 1100) * 2 - 1, -(py / 640) * 2 + 1), cam);
          const h = ray.intersectObjects(scene.children, true).find((h) => h.object.visible);
          if (!h) return [px, py, "nada"];
          const o = h.object,
            chain = [];
          for (let q = o; q && chain.length < 4; q = q.parent) chain.push(q.name || q.type);
          const nrm = h.face ? h.face.normal.clone().transformDirection(o.matrixWorld) : null;
          const m = Array.isArray(o.material) ? o.material[h.face?.materialIndex || 0] : o.material;
          return {
            px: [px, py],
            d: +h.distance.toFixed(1),
            obj: chain.join("<"),
            land: o === land,
            mat: m?.type,
            color: m?.color?.getHexString(),
            map: !!m?.map,
            vc: !!m?.vertexColors,
            side: m?.side,
            n: nrm && nrm.toArray().map((v) => +v.toFixed(2)),
            y: +h.point.y.toFixed(2),
            attrs: Object.keys(o.geometry.attributes).join(","),
            verts: o.geometry.attributes.position.count,
            ud: [o.userData, o.parent?.userData, o.parent?.parent?.userData].map((u) => Object.keys(u || {}).join("|")).join(" / "),
            box: (o.geometry.computeBoundingBox(), [o.geometry.boundingBox.min, o.geometry.boundingBox.max].map((v) => v.toArray().map(Math.round))),
            tri: h.face && [h.face.a, h.face.b, h.face.c].map((k) => [0, 1, 2].map((c) => +o.geometry.attributes.position.array[3 * k + c].toFixed(1))),
            // Qué tapa el sol en ese punto: rayo hacia la luz direccional, primer objeto que hace sombra.
            sombra: (() => {
              const L = globalThis.__sun;
              if (!L) return "sin luz";
              const dir = L.position.clone().normalize();
              const r2 = new T.Raycaster(h.point.clone().addScaledVector(dir, 0.05), dir, 0, 2000);
              const s = r2.intersectObjects(scene.children, true).find((q) => q.object.castShadow && q.object.visible);
              if (!s) return { sol: dir.toArray().map((v) => +v.toFixed(2)) };
              const c = [];
              for (let q = s.object; q && c.length < 4; q = q.parent) c.push(q.name || q.type);
              s.object.geometry.computeBoundingBox();
              const bb = s.object.geometry.boundingBox;
              return { d: +s.distance.toFixed(1), obj: c.join("<"), ud: Object.keys(s.object.userData).join("|"), mat: s.object.material?.type, land: s.object === land, verts: s.object.geometry.attributes.position.count, box: [bb.min, bb.max].map((v) => v.toArray().map(Math.round)), y: +s.point.y.toFixed(1), sol: dir.toArray().map((v) => +v.toFixed(2)) };
            })(),
            biomeGroup: o.parent === t?.biome?.group || o.parent?.parent === t?.biome?.group,
          };
        });
        return out;
      }, pixels);
      console.log(JSON.stringify(info, null, 1));
      if (process.env.FOTO) await p.waitForTimeout(500), await p.screenshot({ path: process.env.FOTO, type: "jpeg", quality: 80 });
      break;
    } catch (e) {
      console.log("otra vez:", e.message.split("\n")[0]);
    }
  }
} finally {
  await browser.close();
}
