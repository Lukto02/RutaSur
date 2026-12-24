// Montañas en el horizonte. El juego dibuja el terreno hasta ~1 km y después todo era cielo: en
// Bariloche la cordillera del otro lado del Nahuel Huapi, en Mendoza los Andes y en Córdoba las
// sierras no aparecían (foto br1, Costanera 12 de Octubre). Con el relieve Terrarium a z9 (~230 m
// por píxel) se calcula, para cada rumbo, el ángulo más alto que ocupa el terreno entre 1,2 y 90 km
// (con la curvatura de la Tierra y la refracción) y se dibuja como fondo, detrás de todo lo demás.
// Va en tres capas por distancia (hasta 8 km, hasta 25 km y el resto) para que las sierras de
// adelante tapen a las de atrás con menos bruma, y con nieve arriba de la línea de nieve de la
// latitud. Datos: Mapzen Terrain (Terrarium), SRTM y otros.
import * as T from "three";
import { region, setRegion } from "../cielo/daylight.js";
import { dibujo } from "../graficos/graficos.js";
import { Lejos } from "./lod.js";
import { snowline } from "./nieve.js";
import { capaGruesa, enCapa, lineaDeNieve, mesActual, nieve } from "./geologia.js";
import { biome, biomeOf } from "../vegetacion/biomes.js";
import { suelo } from "./lod-malla.js";

const Z = 9,
  N = 1 << Z,
  COLUMNS = 720,
  RADIUS = 1800,
  BOTTOM = (-4 * Math.PI) / 180;
const LAYERS = [
  { max: 90000, color: [0.4, 0.48, 0.6] },
  { max: 25000, color: [0.4, 0.46, 0.5] },
  { max: 8000, color: [0.43, 0.46, 0.42] },
];
// Cuánto las tapa la bruma, 0 a 1. Esto va después de colorspace_fragment: sin linearToOutputTexel, en Baja (que dibuja derecho a la
// pantalla) la bruma salía gris oscura.
const TAPA = { value: 0 };
const conBruma = (fog) => (sh) => {
  Object.assign(sh.uniforms, { tapaBruma: TAPA, colorBruma: { value: fog?.color ?? new T.Color() } });
  sh.fragmentShader = "uniform float tapaBruma; uniform vec3 colorBruma;\n" + sh.fragmentShader.replace("#include <fog_fragment>", "gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(colorBruma,1.)).rgb,tapaBruma);");
};
// Tinte de la hora del día (daylight.js lo mueve): el material es sin luz y de noche las sierras
// brillaban celestes. Lo comparten todas las capas (también las que se rearman al moverse).
export const HORIZON_TINT = new T.Color(1, 1, 1);
// Azul de la distancia (foto c3 de las Altas Cumbres: la sierra a ~10 km es celeste oscura, no blanca; tanda 16).
const HAZE = [0.64, 0.75, 0.86],
  SNOW = [0.93, 0.95, 0.98];
const tiles = new Map();
// Relieve lejano: hasta 7 km, cada 120 m.
const FAR = 7000,
  FAR_STEP = 120;

function tile(x, y) {
  const key = x + "/" + y;
  if (!tiles.has(key)) {
    if (tiles.size > 40) tiles.delete(tiles.keys().next().value);
    tiles.set(
      key,
      fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${x}/${y}.png`)
        .then((r) => (r.ok ? r.blob() : Promise.reject(Error("Terrarium " + r.status))))
        .then(createImageBitmap)
        .then((img) => {
          const ctx = new OffscreenCanvas(256, 256).getContext("2d");
          ctx.drawImage(img, 0, 0);
          img.close();
          const d = ctx.getImageData(0, 0, 256, 256).data,
            h = new Float32Array(256 * 256);
          for (let p = 0; p < h.length; p++) h[p] = d[4 * p] * 256 + d[4 * p + 1] + d[4 * p + 2] / 256 - 32768;
          return h;
        })
        .catch(() => {
          tiles.delete(key);
          return null;
        }),
    );
  }
  return tiles.get(key);
}

export { snowline };

/**
 * Perfil del horizonte: para cada uno de `columns` rumbos (desde el norte, en sentido horario),
 * por capa, el ángulo más alto (rad) del terreno, a qué distancia está y su altura.
 * sample(lat, lon) da la altura o null. eye: altura absoluta del ojo. Con `out` (de una llamada
 * anterior) y from/to se calcula sólo esa parte de las columnas: el juego lo reparte en varios
 * cuadros para no trabarse (~80 ms todo junto). desde: a cuántos metros empieza a mirar.
 */
export function profile(sample, lat, lon, eye, columns = COLUMNS, out = null, from = 0, to = columns, desde = 1200) {
  const kx = 111320 * Math.cos((lat * Math.PI) / 180);
  out ??= LAYERS.map(() => ({
    angle: new Float32Array(columns).fill(BOTTOM),
    dist: new Float32Array(columns),
    elev: new Float32Array(columns),
  }));
  for (let c = from; c < to; c++) {
    const az = (c / columns) * 2 * Math.PI,
      sn = Math.sin(az),
      cs = Math.cos(az);
    for (let d = desde; d <= 90000; d *= 1.018) {
      const h = sample(lat + (d * cs) / 111320, lon + (d * sn) / kx);
      if (h == null) continue;
      // Curvatura con refracción normal (k = 0,13): baja d² / (2 · 6.371 km) · 0,87.
      const a = Math.atan2(h - eye - ((d * d) / 12742000) * 0.87, d);
      LAYERS.forEach((layer, k) => {
        if (d <= layer.max && a > out[k].angle[c]) {
          out[k].angle[c] = a;
          out[k].dist[c] = d;
          out[k].elev[c] = h;
        }
      });
    }
  }
  return out;
}

const smooth = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));
// Parte de la tesela que es ciudad (WorldCover 50), una de cada 64.
const construido = (cls) => {
  let n = 0;
  for (let k = 0; k < cls.length; k += 64) n += cls[k] === 50;
  return (64 * n) / cls.length;
};
export class Horizon {
  constructor(scene) {
    this.group = new T.Group();
    // Sin renderOrder en el grupo: three.js ordena primero por el del grupo y las montañas
    // quedaban antes que el cielo, que las tapaba. Cada malla lleva el suyo (-5 a -3; el cielo -10).
    scene.add(this.group);
    // Relieve lejano (datos): la malla del terreno real de ±FAR m alrededor, con la misma tesela z9,
    // debajo de las teselas cargadas (que la tapan: el fragmento se descarta adentro de ellas). Antes,
    // pasando la última tesela el piso era el pie liso de las sierras (copina3): un plano.
    this.scene = scene;
    this.far = null;
    this.rects = Array.from({ length: 25 }, () => new T.Vector4(0, 0, -1, -1));
    this.center = null;
    this.armando = false;
    // Con mucha distancia de dibujo, el relieve de verdad hasta 25 km (lod.js) en vez de la malla de ±FAR y las capas pintadas cercanas.
    this.lod = new Lejos(scene);
    this.densidad = null;
    this.antes = 0;
  }
  // main.js espera esto al llegar de un viaje.
  get busy() {
    return this.armando || (this.lod.activo && !this.lod.lista);
  }
  // Se llama en cada cuadro con la cámara y su latitud y longitud; se recalcula cada 2 km.
  update(camera, lat, lon, world) {
    this.group.position.copy(camera.position);
    // Bioma de la tesela donde está la cámara: el tinte de la banquina y la transparencia del aire (daylight.js).
    if (world?.tiles) {
      const S = world.size;
      for (const t of world.tiles.values())
        if (camera.position.x >= t?.X && camera.position.x < t.X + S && camera.position.z >= t.Z && camera.position.z < t.Z + S) {
          setRegion(t.biome);
          break;
        }
      // Con tiempo claro, en la altura seca se ven los cerros de atrás: la niebla de siempre los dejaba blancos a 1 km.
      const fog = this.scene.fog;
      if (fog && fog.density < 0.00095) fog.density *= region.air;
    }
    this.lejos(camera, world);
    // Teselas cargadas cerca (el relieve lejano no se dibuja adentro).
    if (world?.tiles && this.far?.visible) {
      let k = 0;
      const S = world.size;
      for (const t of world.tiles.values())
        if (k < this.rects.length && Number.isFinite(t?.X) && Math.hypot(t.X + S / 2 - camera.position.x, t.Z + S / 2 - camera.position.z) < 6000)
          // Justo hasta el borde: con 1 m menos de cada lado, entre dos teselas asomaba una franja verde de 2 m que cruzaba la
          // 9 de Julio (se veía desde arriba, al bajar la cámara; survey/franja.mjs).
          this.rects[k++].set(t.X - 0.01, t.Z - 0.01, t.X + S + 0.01, t.Z + S + 0.01);
      for (; k < this.rects.length; k++) this.rects[k].set(0, 0, -1, -1);
    }
    if (this.armando || !Number.isFinite(lat)) return;
    // Se compara en latitud y longitud: al viajar a otra ciudad el mundo cambia de origen.
    // También al pasar a la vista aérea: el ojo 150 m más arriba ve otro perfil.
    const c = this.center,
      eye = camera.position.y;
    if (
      c &&
      c[3] === this.lod.radio &&
      Math.abs(eye - c[2]) < 150 &&
      Math.hypot((lat - c[0]) * 111320, (lon - c[1]) * 111320 * Math.cos((lat * Math.PI) / 180)) < 2000
    )
      return;
    this.armando = true;
    const radio = this.lod.radio;
    this.at = [camera.position.x, camera.position.z];
    this.build(lat, lon, eye)
      .then((ok) => ok && (this.center = [lat, lon, eye, radio]))
      .finally(() => (this.armando = false));
  }
  /** main.js, al empezar a cargar otro lugar (o null si se dejó el viaje). */
  prepara(world) {
    this.lod.pon(this.alcance());
    this.lod.prepara(world);
  }
  // ?lejano=0: sin relieve lejano, para medir su costo.
  alcance() {
    return /[?&]lejano=0/.test(globalThis.location?.search || "") ? 0 : dibujo.lejos || 0;
  }
  // El relieve por niveles (lod.js) y lo que cambia con él: hasta dónde ve la cámara y cuánta bruma hay.
  lejos(camera, world) {
    const L = this.lod;
    if (!world?.tiles?.size) return;
    L.pon(this.alcance());
    const far = L.activo ? 40000 : 2800;
    if (camera.far !== far) {
      camera.far = far;
      camera.updateProjectionMatrix();
    }
    const agua = world.lejana?.group;
    if (agua) agua.visible = !L.lista;
    if (!L.activo) {
      if (globalThis.__post?.cine) globalThis.__post.cine.limpio = 1;
      if (this.far) this.far.visible = true;
      // Desde un poco más que la bruma de siempre de cada distancia de dibujo (graficos.js).
      const base = { 340: 0.0034, 560: 0.0016 }[dibujo.limite] || 0.0012;
      TAPA.value = smooth(base * 1.1, Math.max(0.0045, base * 1.5), Math.abs(this.scene.fog?.density || 0));
      return;
    }
    const now = performance.now(),
      dt = Math.min(0.1, (now - this.antes) / 1000),
      fog = this.scene.fog;
    this.antes = now;
    L.renderer = world.renderer;
    if (fog && fog.density > 0) {
      // En ciudad las casas se cortan a 1,7 km y las tapa la bruma de siempre; en el campo no hay nada que tapar.
      let casas = 0;
      for (const t of world.tiles.values()) {
        if (!t.cover) continue;
        const d = Math.hypot(t.X + world.size / 2 - camera.position.x, t.Z + world.size / 2 - camera.position.z);
        if (d < world.size) casas = Math.max(casas, (t.construido ??= construido(t.cover.classes)) * Math.min(1, 2 - (2 * d) / world.size));
      }
      const ciudad = smooth(0.12, 0.5, casas),
        seco = 0.6 + 0.4 * region.air,
        claro = Math.min(fog.density, 0.00032 * seco + 0.0004 * ciudad),
        // La lluvia y la niebla mandan, entrando de a poco.
        quiere = claro + (fog.density - claro) * smooth(0.0009, 0.0015, fog.density);
      this.densidad = this.densidad == null ? quiere : this.densidad + (quiere - this.densidad) * Math.min(1, dt / 2);
      fog.density = this.densidad;
      // La bruma con rayos de sol de Ultra (cine-post.js) taparía ella sola el 40 % a 900 m: en el campo, menos.
      const cine = globalThis.__post?.cine;
      if (cine) cine.limpio = (cine.limpio ?? 1) + (0.4 * seco * (1 - ciudad) + ciudad - (cine.limpio ?? 1)) * Math.min(1, dt / 2);
    }
    // Lo pintado de más allá no lleva la niebla de la escena: con lluvia asomaba celeste entre las nubes.
    for (const m of this.group.children) m.visible = !(Math.abs(fog?.density) > 0.0012);
    // En negativo: con el techo de lod.js.
    if (fog && L.lista) fog.density = -Math.abs(fog.density);
    L.luz({ sun: globalThis.__sun, hemi: globalThis.__hemi, fog, sky: globalThis.__sky?.material?.uniforms });
    L.update(camera, world, dibujo.limite || 1700, dt);
    if (this.far) this.far.visible = !L.lista;
  }
  async build(lat, lon, eye) {
    const kx = 111320 * Math.cos((lat * Math.PI) / 180);
    const fx = (lo) => ((lo + 180) / 360) * N,
      fy = (la) => {
        const r = (la * Math.PI) / 180;
        return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * N;
      };
    const x0 = Math.floor(fx(lon - 90000 / kx)),
      x1 = Math.floor(fx(lon + 90000 / kx)),
      y0 = Math.floor(fy(lat + 90000 / 111320)),
      y1 = Math.floor(fy(lat - 90000 / 111320));
    const data = new Map();
    const wanted = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) wanted.push([x, y]);
    await Promise.all(wanted.map(async ([x, y]) => data.set(x + "/" + y, await tile(x, y))));
    if (![...data.values()].some(Boolean)) return false;
    const sample = (la, lo) => {
      const X = fx(lo) * 256 - 0.5,
        Y = fy(la) * 256 - 0.5;
      const at = (px, py) => {
        const h = data.get(Math.floor(px / 256) + "/" + Math.floor(py / 256));
        return h ? h[(py & 255) * 256 + (px & 255)] : null;
      };
      const a = Math.floor(X),
        b = Math.floor(Y),
        u = X - a,
        v = Y - b;
      const p = at(a, b),
        q = at(a + 1, b),
        r = at(a, b + 1),
        s = at(a + 1, b + 1);
      if (p == null || q == null || r == null || s == null) return null;
      return (p * (1 - u) + q * u) * (1 - v) + (r * (1 - u) + s * u) * v;
    };
    let layers = null;
    // Con el relieve de lod.js se pinta sólo lo que está más allá.
    const radio = this.lod.radio;
    for (let c = 0; c < COLUMNS; c += 90) {
      layers = profile(sample, lat, lon, eye, COLUMNS, layers, c, c + 90, radio ? radio * 0.85 : 1200);
      await new Promise((ok) => setTimeout(ok));
    }
    const line = lineaDeNieve(lat, mesActual(), snowline(lat));
    if (!radio) this.farMesh(sample, lat, lon, line);
    for (const m of this.group.children) m.geometry.dispose();
    this.group.clear();
    if (radio) layers.length = 1;
    this.capas = layers; // eolicos.js: qué cerro tapa lo de atrás
    layers.forEach((layer, k) => this.group.add(this.mesh(layer, LAYERS[k].color, line, eye, k)));
    return true;
  }
  // Malla del relieve lejano: grilla de FAR_STEP m hasta ±FAR m de donde estaba la cámara al armarla,
  // en coordenadas del mundo (x al este, z al sur, y la altura real con la curvatura de la Tierra).
  farMesh(sample, lat, lon, line) {
    // ?lejano=0: sin relieve lejano (para medir su costo: URL_EXTRA=lejano=0 node survey/rendimiento.mjs ...).
    if (globalThis.location && new URLSearchParams(globalThis.location.search).get("lejano") === "0") return;
    const [cx, cz] = this.at,
      kx = 111320 * Math.cos((lat * Math.PI) / 180),
      M = Math.round((2 * FAR) / FAR_STEP),
      pos = new Float32Array((M + 1) * (M + 1) * 3),
      col = new Float32Array(pos.length),
      H = new Float32Array((M + 1) * (M + 1));
    for (let b = 0; b <= M; b++)
      for (let a = 0; a <= M; a++) {
        const dx = -FAR + a * FAR_STEP,
          dz = -FAR + b * FAR_STEP;
        const h = sample(lat - dz / 111320, lon + dx / kx);
        H[b * (M + 1) + a] = h ?? NaN;
      }
    // Huecos (fuera de las teselas bajadas): el vecino más cercano de la fila.
    for (let q = 0; q < H.length; q++) if (Number.isNaN(H[q])) H[q] = Number.isNaN(H[q - 1]) ? 0 : H[q - 1];
    const c = new T.Color();
    // La tierra y la roca de cada zona (biomes.js, geologia.js), cada ~2 km: las sierras de lejos salían verdes en la Puna y en Cuyo.
    const paso = 16,
      zonas = new Map(),
      zona = (a, b) => {
        const k = Math.round(a / paso) + "," + Math.round(b / paso);
        if (!zonas.has(k)) {
          const p = [Math.min(M, Math.round(a / paso) * paso), Math.min(M, Math.round(b / paso) * paso)],
            o = biomeOf(biome(lat - (-FAR + p[1] * FAR_STEP) / 111320, lon + (-FAR + p[0] * FAR_STEP) / kx, H[p[1] * (M + 1) + p[0]]));
          zonas.set(k, { v: suelo(o), seco: ["monte", "estepa", "puna", "altosAndes"].includes(o.id) ? 0.6 : 0 });
        }
        return zonas.get(k);
      };
    for (let b = 0; b <= M; b++)
      for (let a = 0; a <= M; a++) {
        const q = b * (M + 1) + a,
          dx = -FAR + a * FAR_STEP,
          dz = -FAR + b * FAR_STEP,
          d2 = dx * dx + dz * dz;
        pos.set([cx + dx, H[q] - (d2 / 12742000) * 0.87, cz + dz], 3 * q);
        // Pasto seco en lo llano, tierra y roca en lo empinado, nieve arriba de la línea de nieve.
        const gx = (H[b * (M + 1) + Math.min(M, a + 1)] - H[b * (M + 1) + Math.max(0, a - 1)]) / (2 * FAR_STEP),
          gz = (H[Math.min(M, b + 1) * (M + 1) + a] - H[Math.max(0, b - 1) * (M + 1) + a]) / (2 * FAR_STEP),
          s = Math.min(1, Math.hypot(gx, gz) / 0.6);
        const rgb = H[q] <= 0 ? [0.2, 0.34, 0.4] : region.rock != null
          ? [0.5 + 0.06 * s, 0.48 + 0.04 * s, 0.31 + 0.14 * s] // pajonal y granito (sierras)
          : [0.36 + 0.14 * s, 0.4 + 0.02 * s, 0.25 + 0.1 * s];
        c.setRGB(rgb[0], rgb[1], rgb[2], T.SRGBColorSpace);
        if (H[q] > 0) {
          const { v, seco } = zona(a, b),
            ny = 1 / Math.hypot(gx, 1, gz),
            // A 120 m por celda la pendiente sale lavada: la roca entra antes que de cerca.
            roca = Math.min(1, Math.max(0, (1 - ny - v[22] * 0.55) / 0.1)),
            [cual, tono] = capaGruesa(enCapa(cx + dx, H[q], cz + dz)),
            w = cual * (0.35 + 0.65 * v[21]),
            l = 0.96 * (1 + v[21] * (tono - 0.5) * 0.8),
            nv = nieve(cx + dx, H[q], cz + dz, -gx * ny, ny, -gz * ny, line);
          ["r", "g", "b"].forEach((n, k) => {
            c[n] += (v[k] * 0.85 - c[n]) * seco;
            c[n] += ((v[15 + k] + (v[18 + k] - v[15 + k]) * w) * l - c[n]) * roca;
            c[n] += ([0.5, 0.53, 0.59][k] - c[n]) * nv;
          });
        }
        col.set([c.r, c.g, c.b], 3 * q);
      }
    const idx = [];
    for (let b = 0; b < M; b++)
      for (let a = 0; a < M; a++) {
        const p = b * (M + 1) + a;
        idx.push(p, p + M + 1, p + 1, p + 1, p + M + 1, p + M + 2);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    if (!this.far) {
      const mat = new T.MeshLambertMaterial({ vertexColors: true, fog: false });
      const fog = this.scene.fog;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.nearRects = { value: this.rects };
        shader.uniforms.hazeColor = { value: fog?.color ?? new T.Color(0xb9cfe4) };
        shader.uniforms.hazeDensity = { get value() { return Math.abs(fog?.density ?? 0.0009); } };
        shader.vertexShader = "varying vec3 farPos;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n farPos=(modelMatrix*vec4(position,1.)).xyz;");
        shader.fragmentShader =
          "varying vec3 farPos; uniform vec4 nearRects[25]; uniform vec3 hazeColor; uniform float hazeDensity;\n" +
          shader.fragmentShader
            .replace("void main() {", "void main() {\n for(int k=0;k<25;k++){ vec4 r=nearRects[k]; if(farPos.x>r.x&&farPos.x<r.z&&farPos.z>r.y&&farPos.z<r.w) discard; }")
            .replace(
              "#include <fog_fragment>",
              // La bruma de la escena (FogExp2) hasta el borde de las teselas y, más allá, la de las sierras
              // del horizonte (no llega a tapar todo: el relieve se sigue viendo a 8 km).
              "float farD=length(farPos-cameraPosition); float farC=smoothstep(.0012,.003,hazeDensity),farF=min(1.-exp(-pow(hazeDensity*farD,2.)),mix(.5+.38*(1.-exp(-farD/15000.)),1.,farC));\n gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(hazeColor*mix(vec3(1.),vec3(.62,.78,.95),smoothstep(1500.,6000.,farD)*(1.-farC)),1.)).rgb,farF);", // farC: con lluvia, polvo o nieve la bruma tapa todo, como en lod.js
            );
      };
      this.far = new T.Mesh(g, mat);
      this.far.frustumCulled = false;
      this.far.userData.farRelief = true;
      this.far.raycast = () => {}; // los rayos del juego (y de las pruebas) son para lo cercano
      this.far.renderOrder = -2;
      this.scene.add(this.far);
    } else {
      this.far.geometry.dispose();
      this.far.geometry = g;
    }
  }
  mesh({ angle, dist, elev }, base, line, eye, k) {
    const pos = [],
      col = [],
      idx = [];
    const mix = (c, f) => c.map((v, i) => v + (HAZE[i] - v) * f);
    const color = new T.Color();
    const push = (x, y, z, rgb) => {
      pos.push(x, y, z);
      color.setRGB(rgb[0], rgb[1], rgb[2], T.SRGBColorSpace);
      col.push(color.r, color.g, color.b);
    };
    for (let c = 0; c <= COLUMNS; c++) {
      const i = c % COLUMNS,
        az = (i / COLUMNS) * 2 * Math.PI,
        x = Math.sin(az) * RADIUS,
        z = -Math.cos(az) * RADIUS;
      const top = angle[i],
        d = dist[i] || 1,
        haze = 0.38 + 0.46 * (1 - Math.exp(-d / 22000)); // a 7 km, parecido al relieve lejano (farF)
      // Nieve desde donde la ladera cruza la línea de nieve hasta la cresta.
      const snow =
        elev[i] > line ? Math.max(BOTTOM, Math.min(top, Math.atan2(line - eye - ((d * d) / 12742000) * 0.87, d))) : top;
      const rock = mix(base, haze),
        white = mix(SNOW, haze * 0.7);
      // El pie de la capa, igual que la ladera (gráficos): más claro (bruma + 0,1) quedaba entre el
      // fin del terreno y las sierras una franja lisa blanco-celeste que parecía un lago (copina3).
      // Hasta 14° abajo: desde lo alto (viaductos de Copina, 600 m sobre el valle) quedaba una franja blanca entre el
      // relieve lejano y el pie de las sierras.
      push(x, Math.tan(BOTTOM * 3.5) * RADIUS, z, rock);
      push(x, Math.tan(snow) * RADIUS, z, rock);
      push(x, Math.tan(snow) * RADIUS, z, elev[i] > line ? white : rock);
      push(x, Math.tan(top) * RADIUS, z, elev[i] > line ? white : rock);
      if (c < COLUMNS) {
        const a = c * 4,
          b = a + 4;
        idx.push(a, b, a + 1, b, b + 1, a + 1, a + 2, b + 2, a + 3, b + 2, b + 3, a + 3);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color: HORIZON_TINT,
        vertexColors: true,
        fog: false,
        depthTest: false,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    m.material.onBeforeCompile = conBruma(this.scene.fog);
    m.renderOrder = -5 + k;
    m.frustumCulled = false;
    return m;
  }
}
