// Dibuja lo que planea montana-plan.js: afloramientos, piedras y cantos en instancias por zonas, la malla de contención, los vados, y (en
// el lote de los muros) las cunetas y las alcantarillas. La roca es la del suelo (roca.js).
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { materialRoca } from "./roca.js";
import { rainUniforms } from "../cielo/rain.js";
import { texturaOlas } from "./agua-vista.js";
import { TIPOS } from "./muros.js";

const ZONA = 384;
// ------------------------------------------------------------------ formas (de 1 m de radio)
const azar = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** Prisma parado de contorno quebrado, sin la tapa de abajo: una laja o una columna. */
function prisma(r, lados, x, z, ancho, fondo, y0, y1, gira) {
  const pos = [],
    P = Array.from({ length: lados }, (_, k) => {
      const a = gira + ((k + 0.7 * r()) / lados) * Math.PI * 2,
        d = 0.8 + 0.3 * r();
      return [x + Math.cos(a) * ancho * d, z + Math.sin(a) * fondo * d];
    }),
    cae = (r() - 0.5) * 0.12,
    alto = ([u, v]) => y1 + (u - x) * cae + (v - z) * 0.07,
    m = [x, y1, z];
  for (let k = 0; k < lados; k++) {
    const a = P[k],
      b = P[(k + 1) % lados],
      A = [a[0], y0, a[1]],
      B = [b[0], y0, b[1]],
      // Arriba, un poco para adentro: el canto gastado.
      s = 0.93,
      C = [x + (b[0] - x) * s, alto(b), z + (b[1] - z) * s],
      D = [x + (a[0] - x) * s, alto(a), z + (a[1] - z) * s];
    pos.push(...A, ...C, ...B, ...A, ...D, ...C, ...m, ...C, ...D);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  return g;
}
/** Bocha o bloque: una esfera de pocas caras rebanada por planos al azar. */
function bloque(r, detalle, planos, { x = 0, y = 0, z = 0, R = 1, chato = 1, suave = false } = {}) {
  const g = new T.IcosahedronGeometry(1, detalle),
    p = g.attributes.position,
    N = Array.from({ length: planos }, () => {
      const a = r() * 6.283,
        h = r() * 2 - 1,
        c = Math.sqrt(1 - h * h);
      return [c * Math.cos(a), h, c * Math.sin(a), 0.62 + 0.3 * r()];
    }),
    v = new T.Vector3();
  for (let k = 0; k < p.count; k++) {
    v.fromBufferAttribute(p, k).normalize();
    let d = 1;
    for (const [a, b, c, h] of N) {
      const q = v.x * a + v.y * b + v.z * c;
      if (q > 0.05) d = Math.min(d, h / q);
    }
    p.setXYZ(k, x + v.x * d * R, y + v.y * d * R * chato, z + v.z * d * R);
  }
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  if (suave) {
    // Normales de la esfera, que es lo que da un canto rodado.
    const n = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) v.set(p.getX(k) - x, (p.getY(k) - y) / chato, p.getZ(k) - z).normalize().toArray(n, 3 * k);
    g.setAttribute("normal", new T.BufferAttribute(n, 3));
  }
  return g;
}
let formas = null;
export function formasDeRoca() {
  if (formas) return formas;
  const lisa = (list) => {
    const g = mergeGeometries(list);
    if (!g.attributes.normal) g.computeVertexNormals();
    return g;
  };
  const r = azar(29);
  // Lajas: cinco capas corridas, la de arriba más atrás; +z es para afuera de la ladera.
  let y = -0.35;
  const lajas = [];
  for (let k = 0; k < 5; k++) {
    const h = 0.16 + 0.22 * r();
    lajas.push(prisma(r, 7, (r() - 0.5) * 0.35, -0.12 * k + 0.16 * (r() - 0.5), 1.02 - 0.1 * k + 0.2 * r(), 0.8 - 0.07 * k, y - 0.02, y + h, r()));
    y += h;
  }
  const columnas = [];
  for (let k = 0; k < 9; k++) {
    const a = ((k % 5) - 2) * 0.42 + (k > 4 ? 0.2 : 0);
    columnas.push(prisma(r, 5, a, k > 4 ? -0.36 : 0.12, 0.27, 0.27, -0.4, 0.35 + 0.65 * r(), r() * 6));
  }
  formas = [
    lisa([bloque(r, 1, 7, { chato: 0.85 }), bloque(r, 1, 6, { x: 0.95, y: -0.1, z: -0.1, R: 0.62 }), bloque(r, 0, 4, { x: -0.8, y: -0.2, z: 0.25, R: 0.45 })]),
    lisa(lajas),
    lisa(columnas),
  ];
  formas.piedra = lisa([bloque(r, 0, 5, { chato: 0.72 })]);
  formas.canto = lisa([bloque(r, 1, 3, { chato: 0.6, suave: true })]);
  return formas;
}

const _m = new T.Matrix4(),
  _q = new T.Quaternion(),
  _e = new T.Euler(),
  _p = new T.Vector3(),
  _s = new T.Vector3(),
  _c = new T.Color();
function* instancias(group, geometry, material, items, escala, { far, sombra, tono, nombre }) {
  const zonas = new Map();
  for (const it of items) {
    const k = Math.floor(it.x / ZONA) + "," + Math.floor(it.z / ZONA);
    if (!zonas.has(k)) zonas.set(k, []);
    zonas.get(k).push(it);
  }
  for (const list of zonas.values()) {
    const mesh = new T.InstancedMesh(geometry, material, list.length);
    list.forEach((it, k) => {
      escala(it, _s);
      _m.compose(_p.set(it.x, it.y, it.z), _q.setFromEuler(_e.set(it.tilt || 0, it.yaw, it.roll || 0, "YXZ")), _s);
      mesh.setMatrixAt(k, _m);
      const [r, g, b] = tono(it.x, it.z);
      mesh.setColorAt(k, _c.setRGB(r * it.k, g * it.k, b * it.k));
    });
    mesh.name = nombre;
    mesh.castShadow = sombra;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.userData.cull = mesh.userData.shared = true; // la geometría es la misma en todas las teselas
    mesh.userData.far = far;
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
    group.add(mesh);
    yield true;
  }
}

// ------------------------------------------------------------------ malla de contención
let red = null;
function materialRed() {
  if (red) return red;
  const S = 256,
    ctx = document.createElement("canvas").getContext("2d");
  ctx.canvas.width = ctx.canvas.height = S;
  ctx.fillStyle = "rgba(150,152,150,0.02)"; // el fondo, del color del alambre: si no, las mipmaps salen negras
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = "rgb(168,170,168)";
  // Triple torsión: hexágonos de 32 × 32 px, 8 × 10 cm.
  const h = 32;
  for (let j = 0; j < S / h; j++)
    for (let i = 0; i <= S / h; i++) {
      const x = i * h + (j % 2 ? h / 2 : 0),
        y = j * h;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h * 0.5);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.5);
      ctx.lineTo(x - h / 2, y + h);
      ctx.moveTo(x, y + h * 0.5);
      ctx.lineTo(x + h / 2, y + h);
      ctx.stroke();
    }
  const map = new T.CanvasTexture(ctx.canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  red = new T.MeshLambertMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  red.userData.local = false;
  red.customProgramCacheKey = () => "redTalud";
  red.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec2 redUV;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n redUV=uv*.8;");
    s.fragmentShader =
      "varying vec2 redUV;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
 { // Cables cada 3 m y, donde se cruzan, el anclaje con su placa.
   vec2 q=abs(fract(redUV/3.+.5)-.5)*3.,aa=fwidth(redUV)*.7+.004;
   float cable=max(1.-smoothstep(.012,.012+aa.x,q.x),1.-smoothstep(.012,.012+aa.y,q.y))*min(1.,.03/max(aa.x,aa.y));
   float placa=(1.-smoothstep(.1,.1+aa.x,q.x))*(1.-smoothstep(.1,.1+aa.y,q.y));
   diffuseColor=mix(diffuseColor,vec4(.2,.2,.19,1.),max(cable,placa));
   diffuseColor.a*=1.-smoothstep(120.,190.,length(vViewPosition)); }`,
      );
  };
  return red;
}

// ------------------------------------------------------------------ vados
let vado = null;
function materialVado() {
  if (vado) return vado;
  vado = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  vado.userData.local = false;
  vado.customProgramCacheKey = () => "vado";
  const olas = { value: null },
    cielo = { get value() { return globalThis.__sky?.material?.uniforms?.horizon?.value ?? _p.set(0.24, 0.48, 1.05); } };
  vado.onBeforeCompile = (s) => {
    olas.value ??= texturaOlas();
    Object.assign(s.uniforms, { vadoOlas: olas, vadoCielo: cielo, rainTime: rainUniforms.rainTime });
    s.vertexShader = "attribute vec4 vado; varying vec4 vVado; varying vec3 vadoP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vVado=vado; vadoP=position;");
    s.fragmentShader =
      "varying vec4 vVado; varying vec3 vadoP; uniform sampler2D vadoOlas; uniform vec3 vadoCielo; uniform float rainTime;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 { // vado: metros desde el eje del agua a lo largo de la ruta, desde el eje de la ruta, medio ancho del agua, y medio ancho de la losa
   // (negativo: sin losa, el camino es de tierra).
   vec2 p=vVado.xy; float losa=abs(vVado.w);
   vec3 m1=texture2D(vadoOlas,vadoP.xz/7.).rgb,m2=texture2D(vadoOlas,vadoP.zx/1.9).rgb;
   float borde=abs(p.x)+(m1.r-.5)*2.6+(m2.g-.5)*.8;
   float agua=(1.-smoothstep(vVado.z-.35,vVado.z+.1,borde))*step(.05,vVado.z),mojado=1.-smoothstep(vVado.z+.2,vVado.z+1.7,borde);
   // Hormigón con juntas cada 4 m, manchado de barro; en la tierra, sólo piedra lavada.
   float junta=1.-smoothstep(.02,.05,abs(fract(p.y/4.+.5)-.5)*4.);
   vec3 c=diffuseColor.rgb*(.7+.6*m2.b*.4+.35*m1.g)*(1.-.45*junta*step(0.,vVado.w));
   float canto=smoothstep(losa,losa-.25,abs(p.x)+(vVado.w<0.?(m1.g-.5)*3.+(m2.r-.5)*1.5:(m2.r-.5)*.12));
   c*=mix(1.,.45,mojado);
   // La lámina corre de un lado al otro de la calzada.
   vec2 q=vec2(p.x/3.1,p.y/4.3-rainTime*.32);
   vec3 w1=texture2D(vadoOlas,q).rgb,w2=texture2D(vadoOlas,q*2.7+vec2(.3,-rainTime*.21)).rgb;
   vec3 V=normalize(cameraPosition-vadoP); vec2 n=((w1.rg-.5)+(w2.rg-.5)*.7)*.5;
   float F=.03+.9*pow(1.-max(dot(normalize(vec3(n.x,1.,n.y)),V),0.),4.);
   float espuma=smoothstep(.55,.95,w1.b*.6+w2.b*.6)*.35;
   c=mix(c,c*.75+vec3(.02,.03,.025),agua); c=mix(c,vec3(.72,.75,.74),espuma*agua);
   diffuseColor.rgb=c*(1.-F*agua); diffuseColor.a=max(canto,agua);
   totalEmissiveRadiance+=mix(vec3(dot(vadoCielo,vec3(.3,.59,.11))),vadoCielo,.35)*F*agua*.75; }`,
      );
  };
  return vado;
}

/**
 * o: { plan (montana-plan.js), group, geo, tono(x, z): [r, g, b] que multiplica el color de la roca,
 * height(x, z), suelo(x, z), muro: Batch de los muros, color: el de las piedras de los muros }. Generador.
 */
export function* dibujarMontana({ plan, group, geo, tono, height, suelo, muro, color }) {
  const F = formasDeRoca(),
    mat = (lejos, liso = false) => materialRoca({ geo, lejos, liso, clave: liso ? "L" : "" });
  if (plan.afloran.length)
    yield* instancias(group, F[geo.forma], mat([380, 560]), plan.afloran, (a, s) => s.set(a.r * a.largo, a.r * a.alto, a.r), { far: 560, sombra: true, tono, nombre: "afloramientos" });
  const grandes = plan.piedras.filter((p) => p.r >= 0.16),
    chicas = plan.piedras.filter((p) => p.r < 0.16),
    forma = (p, s) => ((p.y += p.r * 0.22), s.set(p.r * 1.15, p.r, p.r * 0.9));
  if (grandes.length) yield* instancias(group, F.piedra, mat([150, 250]), grandes, forma, { far: 250, sombra: true, tono, nombre: "derrumbe" });
  if (chicas.length) yield* instancias(group, F.piedra, mat([45, 85]), chicas, forma, { far: 85, sombra: false, tono, nombre: "piedras sueltas" });
  if (plan.cantos.length) {
    // Los cantos vienen de todo el cerro: más grises que la roca del lugar.
    const gris = (x, z) => tono(x, z).map((v) => 0.55 * v + 0.5);
    yield* instancias(group, F.canto, mat([110, 200], true), plan.cantos, (p, s) => ((p.y += p.r * 0.1), s.set(p.r * 1.2, p.r, p.r)), { far: 200, sombra: false, tono: gris, nombre: "cantos" });
  }
  // La red, colgada de la ladera.
  if (plan.mallas.length) {
    const pos = [],
      uv = [],
      idx = [];
    for (const filas of plan.mallas) {
      let u = 0;
      filas.forEach((g, k) => {
        const n = g.length;
        if (k) u += Math.hypot(g[0][0] - filas[k - 1][0][0], g[0][2] - filas[k - 1][0][2]);
        let v = 0;
        g.forEach((p, m) => {
          if (m) v += Math.hypot(p[0] - g[m - 1][0], p[1] - g[m - 1][1], p[2] - g[m - 1][2]);
          const at = pos.length / 3;
          pos.push(...p);
          uv.push(u / 0.8, v / 0.8);
          if (k && m) idx.push(at, at - 1, at - n, at - 1, at - n - 1, at - n);
        });
      });
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // Las normales de una red dan lo mismo de los dos lados: hacia arriba y afuera.
    const n = g.attributes.normal;
    for (let k = 0; k < n.count; k++) if (n.getY(k) < 0) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k));
    quieta(group, g, materialRed(), "malla de contención", 260);
    yield true;
  }
  // Cunetas: una V empedrada (o de hormigón) sobre la que ya cava el relieve.
  for (const { tipo, puntos: plano } of plan.cunetas) {
    const m = 100 * TIPOS[tipo],
      tono = tipo === "hormigon" ? 0x8d897f : color,
      // Cada 2 m: con el paso del plan (4 m) la ladera asomaba por el medio de la losa.
      puntos = plano.flatMap((p, k) => {
        const n = plano[k + 1];
        if (!n) return [p];
        const h = { ...p };
        for (const q of ["x", "z", "nx", "nz", "hw", "y"]) h[q] = (p[q] + n[q]) / 2;
        return [p, h];
      });
    let u = 0;
    const corte = (q, k) => {
      const punta = Math.min(1, (Math.min(k, puntos.length - 1 - k) + 0.4) / 2);
      return [1.28, 2.05, 2.75].map((o, n) => {
        const x = q.x + q.nx * (q.hw + o),
          z = q.z + q.nz * (q.hw + o);
        // El borde de la ladera, apenas adentro: la malla del suelo lo tapa sin dientes.
        const y = Math.max(suelo(x, z), suelo(x - q.nz, z + q.nx), suelo(x + q.nz, z - q.nx), Math.min(height(x, z), suelo(x, z) + 0.12));
        return [x, y + (n === 1 ? 0.03 : 0.07) * punta - (1 - punta) * 0.1, z];
      });
    };
    let a = corte(puntos[0], 0);
    for (let k = 1; k < puntos.length; k++) {
      const b = corte(puntos[k], k),
        L = Math.hypot(b[1][0] - a[1][0], b[1][2] - a[1][2]);
      for (const n of [0, 1]) {
        const w = n * 0.85;
        muro.tri(a[n], b[n], b[n + 1], tono, [u, m + w, u + L, m + w, u + L, m + w + 0.85]);
        muro.tri(a[n], b[n + 1], a[n + 1], tono, [u, m + w, u + L, m + w + 0.85, u, m + w + 0.85]);
      }
      u += L;
      a = b;
    }
    yield true;
  }
  yield* cruces({ plan, group, height, suelo, muro, color });
}
function quieta(group, g, material, nombre, far) {
  g.computeBoundingSphere();
  const mesh = new T.Mesh(g, material);
  mesh.name = nombre;
  mesh.receiveShadow = true;
  mesh.userData.far = far;
  mesh.userData.cull = true;
  mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
  group.add(mesh);
  return mesh;
}

function* cruces({ plan, group, height, suelo, muro, color }) {
  const pos = [],
    col = [],
    dat = [],
    idx = [],
    gris = new T.Color(0x9c978c),
    tierra = new T.Color(0x8d7f6b);
  for (const c of plan.cruces) {
    if (c.que === "vado") {
      const W = c.ancho / 2,
        losa = c.tierra ? W + 1.6 : W + 2.6,
        n = Math.ceil(losa / 0.8),
        m = Math.ceil((c.hw + 0.6) / 0.8),
        at = pos.length / 3,
        q = c.tierra ? tierra : gris;
      for (let i = -n; i <= n; i++)
        for (let j = -m; j <= m; j++) {
          const a = (i / n) * losa,
            b = (j / m) * (c.tierra ? c.hw : c.hw + 0.25),
            x = c.x + c.dx * a - c.dz * b,
            z = c.z + c.dz * a + c.dx * b;
          pos.push(x, height(x, z) + 0.035, z);
          col.push(q.r, q.g, q.b);
          dat.push(a, b, c.seco ? 0 : W * 0.8, c.tierra ? -losa : losa);
          if (i > -n && j > -m) {
            const k = pos.length / 3 - 1,
              F = 2 * m + 1;
            idx.push(k, k - 1, k - F, k - 1, k - F - 1, k - F);
          }
        }
      void at;
    } else {
      // Alcantarilla: a cada lado, el cabezal de piedra con la boca, atravesado al arroyo.
      for (const s of [-1, 1]) {
        const nx = -c.dz * s,
          nz = c.dx * s,
          o = c.hw + 2.1,
          P = (a, y, e = 0) => [c.x + nx * (o + e) + c.dx * a, y, c.z + nz * (o + e) + c.dz * a],
          y1 = height(c.x + nx * c.hw, c.z + nz * c.hw) - 0.12,
          y0 = Math.min(c.agua - 0.4, y1 - 1.1),
          w = 1.7,
          cara = (a, b, cc, d, tono = color, m = 100) => {
            const u = Math.hypot(b[0] - a[0], b[2] - a[2]),
              v = Math.max(0.3, Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]));
            muro.tri(a, b, cc, tono, [0, m, u, m, u, m + v]);
            muro.tri(a, cc, d, tono, [0, m, u, m + v, 0, m + v]);
          };
        if (y1 - y0 > 6) continue;
        cara(P(-w, y0), P(w, y0), P(w, y1), P(-w, y1));
        cara(P(-w, y1), P(w, y1), P(w, y1, -0.45), P(-w, y1, -0.45));
        // Aletas que abren hacia el arroyo, bajando.
        for (const t of [-1, 1]) cara(P(t * w, y0), P(t * (w + 1.1), y0, 1.3), P(t * (w + 1.1), Math.min(y1, y0 + 0.5), 1.3), P(t * w, y1));
        const boca = Math.min(0.75, (y1 - y0) * 0.36);
        cara(P(-0.8, y0, 0.03), P(0.8, y0, 0.03), P(0.8, y0 + 2 * boca, 0.03), P(-0.8, y0 + 2 * boca, 0.03), 0x0b0b0a);
      }
    }
    yield true;
  }
  if (!pos.length) return;
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setAttribute("vado", new T.Float32BufferAttribute(dat, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  quieta(group, g, materialVado(), "vados", 420).renderOrder = 3;
  void suelo;
}

/** El tono del lugar según la foto satelital: qué color tiene ahí el cerro respecto de la roca de la ficha. img: la imagen de la tesela. */
export function tonoDeFoto(img, { X, Z, S }, geo) {
  if (!img || !geo.foto) return () => [1, 1, 1];
  const n = 48;
  let d;
  try {
    const ctx = new OffscreenCanvas(n, n).getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, n, n);
    d = ctx.getImageData(0, 0, n, n).data;
  } catch {
    return () => [1, 1, 1];
  }
  const base = new T.Color(geo.color),
    c = new T.Color(),
    lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b,
    L = lum(base.r, base.g, base.b);
  return (x, z) => {
    const a = Math.min(n - 1, Math.max(0, Math.floor(((x - X) / S) * n))),
      b = Math.min(n - 1, Math.max(0, Math.floor(((z - Z) / S) * n))),
      p = 4 * (b * n + a);
    c.setRGB(d[p] / 255, d[p + 1] / 255, d[p + 2] / 255, T.SRGBColorSpace);
    const l = Math.max(0.01, lum(c.r, c.g, c.b)),
      // Lo verde es lo que crece encima, no la roca.
      k = geo.foto * (1 - Math.min(1, Math.max(0, ((c.g - Math.max(c.r, c.b)) / c.g) * 6)));
    return [c.r, c.g, c.b].map((v, q) => 1 + (((v / l) * L) / [base.r, base.g, base.b][q] - 1) * k);
  };
}
