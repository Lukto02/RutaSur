// Los lotes de cultivos.js, dibujados: un manto a la altura del cultivo con los surcos vistos de arriba, la pared de plantas en el borde de
// cada lote, plantas sueltas cerca de la calle, alambrado entre lotes e hileras de lo que está en pie todo el año (vid, olivo, frutales).
//
// Todo el manto, las paredes y los alambrados de media tesela van en una malla con un solo material: las vistas (CAPAS) son capas de una
// textura única, compartida por todas las teselas. El color y la capa van en `dato` (4 bytes por vértice); no es `color` a propósito: el
// pasto de Ultra (cine-pasto.js) toma lo verde con color por vértice como suelo y le crecían hojas encima.
import * as T from "three";
import { rainUniforms } from "../cielo/rain.js";
import { FENCE } from "../rutas/roadside-plan.js";
import { CAPAS, LADO, HILERAS, estado } from "./cultivos.js";

const N = 256,
  ALAMBRE = CAPAS.length,
  PARED = 3.2; // m de ancho que cubre una vista de costado
// Metros que cubre cada vista de arriba (cuántos surcos entran sale de lo que se siembra: maíz a 70 cm, soja a 52, trigo a 20).
const ANCHO = { surcos: 4.2, paja: 4, chala: 4.2, hoja: 4.2, cereal: 4, espiga: 4, maiz: 4.2, maizSeco: 4.2, girasol: 4.2, girasolSeco: 4.2, cana: 6, algodon: 5.4, huerta: 6, te: 7.2 };

// ------------------------------------------------------------------ las vistas
let semilla = 5;
const r = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const gris = (l, h = 70, s = 8) => `hsl(${h},${s}%,${l}%)`;
// Repite lo que se sale por un borde del otro lado: las vistas de arriba se repiten.
const envuelto = (g, x, y, R, f) => {
  for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) if (x + dx > -R && x + dx < N + R && y + dy > -R && y + dy < N + R) f(x + dx, y + dy);
};
const hoja = (g, x, y, largo, ancho, a, color) =>
  envuelto(g, x, y, largo, (u, v) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(u, v, largo / 2, ancho / 2, a, 0, 7);
    g.fill();
  });
const raya = (g, x, y, dx, dy, w, color) =>
  envuelto(g, x, y, Math.hypot(dx, dy) + w, (u, v) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(u, v);
    g.lineTo(u + dx, v + dy);
    g.stroke();
  });
const fondo = (g, c) => ((g.fillStyle = c), g.fillRect(0, 0, N, N));
// Surcos a lo largo de x: el centro de la fila k de n.
const fila = (k, n) => ((k + 0.5) * N) / n;
function tierra(g, l = 62) {
  fondo(g, gris(l, 30, 6));
  for (let k = 0; k < 1500; k++) hoja(g, r() * N, r() * N, 2 + r() * 4, 1.5 + r() * 2, r() * 3, gris(l - 14 + r() * 28, 30, 6));
}
const ARRIBA = {
  surcos(g) {
    tierra(g);
    for (let k = 0; k < 6; k++) {
      const s = g.createLinearGradient(0, fila(k, 6) - 21, 0, fila(k, 6) + 21);
      s.addColorStop(0, "rgba(0,0,0,.0)");
      s.addColorStop(0.4, "rgba(0,0,0,.34)");
      s.addColorStop(0.62, "rgba(255,240,215,.22)");
      s.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = s;
      g.fillRect(0, fila(k, 6) - 21, N, 42);
    }
  },
  paja(g) {
    tierra(g, 56);
    for (let k = 0; k < 2600; k++) raya(g, r() * N, r() * N, (r() - 0.5) * 22, (r() - 0.5) * 7, 1 + r(), gris(52 + r() * 42, 46, 12));
    for (let k = 0; k < 20; k++) for (let x = 0; x < N; x += 4) hoja(g, x + r() * 3, fila(k, 20) + (r() - 0.5) * 2, 3, 3, 0, gris(74 + r() * 20, 46, 12));
  },
  chala(g) {
    tierra(g, 54);
    for (let k = 0; k < 900; k++) raya(g, r() * N, r() * N, (r() - 0.5) * 40, (r() - 0.5) * 26, 1.5 + 2.5 * r(), gris(54 + r() * 40, 44, 12));
    for (let k = 0; k < 6; k++) for (let x = 0; x < N; x += 11) hoja(g, x + r() * 6, fila(k, 6) + (r() - 0.5) * 4, 5, 5, 0, gris(80 + r() * 15, 44, 14));
  },
  hoja(g) {
    fondo(g, gris(34, 60, 8));
    for (let c = 0; c < 3; c++)
      for (let k = 0; k < 8; k++)
        for (let x = 0; x < N; x += 5) hoja(g, x + r() * 6, fila(k, 8) + (r() - 0.5) * (30 - 7 * c), 9 + 5 * r(), 7 + 4 * r(), r() * 3, gris(46 + 15 * c + r() * 18));
  },
  cereal(g) {
    fondo(g, gris(44, 66, 8));
    for (let k = 0; k < 20; k++) for (let x = 0; x < N; x += 2) raya(g, x, fila(k, 20) + (r() - 0.5) * 7, (r() - 0.5) * 9, (r() - 0.5) * 12, 1.2, gris(50 + r() * 42));
  },
  espiga(g) {
    fondo(g, gris(50, 46, 14));
    for (let k = 0; k < 20; k++)
      for (let x = 0; x < N; x += 2.4) hoja(g, x, fila(k, 20) + (r() - 0.5) * 10, 6 + 5 * r(), 2 + r(), 0.5 + (r() - 0.5) * 1.6, gris(60 + r() * 36, 44, 12));
  },
  maiz(g, seco) {
    fondo(g, gris(seco ? 40 : 26, seco ? 40 : 70, 10));
    for (let k = 0; k < 6; k++)
      for (let x = 0; x < N; x += 12) {
        const cx = x + r() * 5,
          cy = fila(k, 6) + (r() - 0.5) * 5;
        // Hojas arqueadas que tapan el entresurco, con la nervadura clara.
        for (let n = 0; n < 7; n++) {
          const a = r() * 6.28,
            L = 13 + 16 * r(),
            l = (seco ? 58 : 44) + r() * 30;
          raya(g, cx, cy, Math.cos(a) * L, Math.sin(a) * L, seco ? 2.4 : 4.4, gris(l, seco ? 42 : 76, 10));
          raya(g, cx, cy, Math.cos(a) * L * 0.8, Math.sin(a) * L * 0.8, 0.9, gris(l + 16, 60, 8));
        }
        for (let n = 0; n < 4; n++) raya(g, cx, cy, (r() - 0.5) * 13, (r() - 0.5) * 13, 1.5, `hsl(44,${seco ? 14 : 34}%,${72 + r() * 14}%)`); // la panoja
      }
  },
  maizSeco: (g) => ARRIBA.maiz(g, true),
  girasol(g, seco) {
    fondo(g, seco ? "hsl(34,16%,24%)" : "hsl(84,30%,15%)");
    const planta = (k, x) => {
      const cx = x + (r() - 0.5) * 6,
        cy = fila(k, 6) + (r() - 0.5) * 8;
      for (let n = 0; n < 6; n++) {
        const a = n + r();
        hoja(g, cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 19, seco ? 7 : 13, a, seco ? `hsl(36,24%,${28 + r() * 16}%)` : `hsl(${84 + 10 * r()},38%,${20 + r() * 13}%)`);
      }
      // Los capítulos miran todos para el mismo lado: el disco, corrido hacia el borde de los pétalos.
      if (!seco) hoja(g, cx + 5, cy, 17, 16, 0, `hsl(${44 + 5 * r()},92%,${46 + 7 * r()}%)`);
      hoja(g, cx + (seco ? 5 : 7), cy, seco ? 14 : 8, seco ? 12 : 9, 0, seco ? `hsl(28,30%,${16 + 8 * r()}%)` : "hsl(30,55%,20%)");
    };
    for (let k = 0; k < 6; k++) for (let x = 0; x < N; x += 21.33) planta(k, x + 10);
  },
  girasolSeco: (g) => ARRIBA.girasol(g, true),
  cana(g) {
    fondo(g, gris(30, 74, 10));
    for (let k = 0; k < 4; k++)
      for (let n = 0; n < 420; n++) raya(g, r() * N, fila(k, 4) + (r() - 0.5) * 42, (r() - 0.5) * 34, (r() - 0.5) * 44, 1.3 + 1.4 * r(), gris(44 + r() * 42, 74, 10));
  },
  algodon(g) {
    fondo(g, "hsl(24,20%,26%)");
    for (let k = 0; k < 6; k++)
      for (let n = 0; n < 150; n++) hoja(g, r() * N, fila(k, 6) + (r() - 0.5) * 32, 8, 5, r() * 3, `hsl(${40 + 30 * r()},22%,${26 + r() * 16}%)`);
    for (let k = 0; k < 6; k++) for (let n = 0; n < 95; n++) hoja(g, r() * N, fila(k, 6) + (r() - 0.5) * 30, 5 + 4 * r(), 5 + 3 * r(), 0, `hsl(48,14%,${76 + r() * 12}%)`);
  },
  huerta(g) {
    fondo(g, "hsl(28,24%,27%)");
    for (let k = 0; k < 4; k++)
      for (const o of [-14, 0, 14])
        for (let x = 0; x < N; x += 14) {
          const cx = x + r() * 3,
            cy = fila(k, 4) + o;
          for (let n = 0; n < 6; n++) hoja(g, cx + Math.cos(n) * 3.5, cy + Math.sin(n) * 3.5, 10, 6, n, `hsl(${84 + 14 * r()},38%,${25 + r() * 22}%)`);
          hoja(g, cx, cy, 5, 5, 0, `hsl(80,40%,${46 + r() * 8}%)`);
        }
  },
  te(g) {
    fondo(g, gris(20, 70, 10));
    for (let k = 0; k < 4; k++) {
      // Mesa de poda: la hilera es una faja plana y tupida; entre hileras queda un pasillo angosto.
      for (let n = 0; n < 1500; n++) hoja(g, r() * N, fila(k, 4) + (r() - 0.5) * 50, 4 + 3 * r(), 3, r() * 3, gris(52 + r() * 34, 76, 10));
    }
  },
};
// De costado, con fondo transparente. x: de 0 a N, y: 0 abajo. Las plantas se envuelven a lo largo.
const COSTADO = {
  _hoja(g) {
    for (let n = 0; n < 26; n++) raya(g, (n * N) / 26 + r() * 5, 0, (r() - 0.5) * 12, 150, 2.4, gris(34, 60, 10));
    for (let n = 0; n < 900; n++) {
      const y = 18 + 215 * r() ** 0.8;
      hoja(g, r() * N, y, 19 + 9 * r(), 14 + 7 * r(), r() * 3, gris(26 + (y / N) * 48 + r() * 16));
    }
  },
  _cereal(g, espiga) {
    for (let n = 0; n < 520; n++) {
      const x = r() * N,
        h = N * (0.72 + 0.24 * r()),
        dx = (r() - 0.5) * 24,
        l = 34 + r() * 26;
      for (let k = 0; k < 5; k++) raya(g, x + (dx * k) / 5, (h * k) / 5, dx / 5, h / 5, espiga ? 1.7 : 2.5, gris(l + k * 7, espiga ? 46 : 70, espiga ? 13 : 9));
      if (espiga) hoja(g, x + dx, h - 10, 27, 6, 1.35 + (r() - 0.5) * 0.7, gris(68 + r() * 26, 44, 13));
    }
  },
  _espiga: (g) => COSTADO._cereal(g, true),
  _maiz(g, seco) {
    for (let k = 0; k < 15; k++) {
      const x = ((k + 0.5) * N) / 15 + (r() - 0.5) * 5;
      raya(g, x, 0, 0, N * 0.9, 4, gris(seco ? 56 : 46, seco ? 42 : 72, 12));
      for (let n = 0; n < 9; n++) {
        // Hoja arqueada: sube, se dobla y cuelga.
        const y = N * (0.1 + 0.085 * n) + r() * 6,
          s = n % 2 ? 1 : -1,
          L = 21 + 13 * r(),
          l = 30 + n * 5 + r() * 12;
        raya(g, x, y, s * L * 0.55, 17, 5.5, gris(l, seco ? 42 : 76, 11));
        raya(g, x + s * L * 0.55, y + 17, s * L * 0.5, seco ? -26 : -11, 4, gris(l + 7, seco ? 42 : 76, 11));
      }
      if (seco || k % 2) hoja(g, x + 5, N * 0.48, 11, 27, 0.2, seco ? gris(74, 44, 16) : gris(60, 66, 12));
      for (let n = 0; n < 5; n++) raya(g, x, N * 0.88, (n - 2) * 4, 25, 1.8, `hsl(44,${seco ? 14 : 32}%,72%)`);
    }
  },
  _maizSeco: (g) => COSTADO._maiz(g, true),
  _girasol(g, seco) {
    for (let k = 0; k < 11; k++) {
      const x = ((k + 0.5) * N) / 11 + (r() - 0.5) * 7,
        y1 = N * (0.8 + 0.08 * r());
      raya(g, x, 0, 0, y1, 4, seco ? "hsl(34,25%,30%)" : "hsl(84,30%,30%)");
      for (let n = 0; n < 9; n++) {
        const y = N * (0.12 + 0.072 * n),
          s = n % 2 ? 1 : -1;
        hoja(g, x + s * 11, y - (seco ? 6 : 0), seco ? 12 : 24, seco ? 15 : 17, s * 0.5, seco ? `hsl(34,24%,${22 + r() * 14}%)` : `hsl(${84 + 9 * r()},38%,${15 + n * 1.8 + r() * 8}%)`);
      }
      if (seco) hoja(g, x + 6, y1 - 6, 23, 13, -0.5, "hsl(28,32%,17%)");
      else {
        for (let n = 0; n < 14; n++) hoja(g, x + Math.cos(n * 0.45) * 11, y1 + Math.sin(n * 0.45) * 12, 13, 5, n * 0.45, `hsl(${45 + 5 * r()},94%,${45 + 9 * r()}%)`);
        hoja(g, x, y1, 15, 16, 0, "hsl(28,55%,17%)");
      }
    }
  },
  _girasolSeco: (g) => COSTADO._girasol(g, true),
  _cana(g) {
    // Al pie, hojas secas y cañas de atrás en sombra: con aire entre los tallos parecía un cerco de palos.
    for (let k = 0; k < 190; k++) raya(g, r() * N, 0, (r() - 0.5) * 26, N * (0.3 + 0.35 * r()), 5.5, `hsl(${48 + 24 * r()},18%,${22 + r() * 20}%)`);
    for (let k = 0; k < 40; k++) raya(g, r() * N, 0, (r() - 0.5) * 14, N * 0.62, 3.2, `hsl(${50 + 20 * r()},16%,${38 + r() * 20}%)`);
    for (let n = 0; n < 420; n++) {
      const x = r() * N,
        y = N * (0.22 + 0.5 * r()),
        s = r() < 0.5 ? -1 : 1,
        l = 28 + (y / N) * 44 + r() * 14;
      raya(g, x, y, s * 9, 34, 3, gris(l, 74, 10));
      raya(g, x + s * 9, y + 34, s * 17, 12, 2.6, gris(l + 6, 74, 10));
      raya(g, x + s * 26, y + 46, s * 10, -13, 1.8, gris(l + 9, 74, 10));
    }
  },
  _algodon(g) {
    for (let k = 0; k < 24; k++) {
      const x = r() * N;
      raya(g, x, 0, (r() - 0.5) * 16, N * 0.86, 3, "hsl(22,25%,24%)");
    }
    for (let n = 0; n < 420; n++) hoja(g, r() * N, N * (0.14 + 0.76 * r()), 17, 12, r() * 3, `hsl(${35 + 35 * r()},24%,${19 + r() * 16}%)`);
    for (let n = 0; n < 130; n++) hoja(g, r() * N, N * (0.2 + 0.7 * r()), 16 + 6 * r(), 14, 0, `hsl(48,14%,${72 + r() * 14}%)`);
  },
  _chala(g) {
    for (let k = 0; k < 30; k++) raya(g, r() * N, 0, (r() - 0.5) * 36, N * (0.45 + 0.5 * r()), 7, gris(58 + r() * 26, 44, 12));
  },
  _huerta(g) {
    for (let k = 0; k < 9; k++)
      for (let n = 0; n < 26; n++) hoja(g, ((k + 0.5) * N) / 9 + (r() - 0.5) * 24, N * (0.06 + 0.84 * r()), 27, 14, (r() - 0.5) * 2.4, `hsl(${82 + 14 * r()},36%,${20 + r() * 24}%)`);
  },
};
// Alambrado entre lotes: 10 m con dos postes, varillas y cinco hilos.
function alambre(g) {
  for (const y of [40, 85, 130, 175, 222]) raya(g, 0, y, N, 0, 2.2, "hsl(210,3%,48%)");
  for (const x of [26, 77, 179, 230]) raya(g, x, 24, 0, 204, 2.6, "hsl(32,12%,42%)");
  for (const x of [0, 128]) raya(g, x, 0, 0, 246, 7, "hsl(30,16%,33%)");
}

let vistas = null;
/** La textura con todas las vistas; se pinta una sola vez, cediendo entre una y otra. */
export function* vistasSteps() {
  if (vistas) return vistas;
  const capas = CAPAS.length + 1,
    datos = new Uint8Array(N * N * 4 * capas),
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = N;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  for (let c = 0; c < capas; c++) {
    semilla = 77 + c * 131;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, N, N);
    if (c < LADO) ARRIBA[CAPAS[c]](g);
    else c === ALAMBRE ? alambre(g) : COSTADO[CAPAS[c]](g);
    const d = g.getImageData(0, 0, N, N).data;
    if (c >= LADO) {
      // El color de lo transparente, el medio de la vista: con negro, los niveles chicos de la textura oscurecían los bordes.
      let R = 0,
        G = 0,
        B = 0,
        n = 0;
      for (let p = 0; p < d.length; p += 4) if (d[p + 3] > 200) (R += d[p]), (G += d[p + 1]), (B += d[p + 2]), n++;
      for (let p = 0; p < d.length; p += 4) if (d[p + 3] < 60) (d[p] = R / n), (d[p + 1] = G / n), (d[p + 2] = B / n);
      // Las paredes, oscuras al pie: es la sombra de las plantas entre ellas.
      if (c !== ALAMBRE) for (let y = 0; y < N; y++) for (let x = 0, k = 0.42 + 0.58 * Math.min(1, y / (N * 0.6)); x < N; x++) for (let q = 0; q < 3; q++) d[4 * (y * N + x) + q] *= k;
    }
    datos.set(d, c * N * N * 4);
    yield;
  }
  if (vistas) return vistas; // otra tesela la pintó mientras tanto
  vistas = new T.DataArrayTexture(datos, N, N, capas);
  vistas.colorSpace = T.SRGBColorSpace;
  vistas.wrapS = T.RepeatWrapping;
  vistas.wrapT = T.RepeatWrapping;
  vistas.magFilter = T.LinearFilter;
  vistas.minFilter = T.LinearMipmapLinearFilter;
  vistas.generateMipmaps = true;
  vistas.anisotropy = 8;
  vistas.needsUpdate = true;
  return vistas;
}
let mats = null;
export function materiales() {
  if (mats) return mats;
  const hace = (planta) => {
    const m = new T.MeshLambertMaterial({ side: T.DoubleSide, polygonOffset: !planta, polygonOffsetFactor: -1, polygonOffsetUnits: -6 });
    m.userData.local = false; // compartido entre teselas
    m.onBeforeCompile = (s) => {
      s.uniforms.vistas = { value: vistas };
      s.uniforms.reloj = rainUniforms.rainTime;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\nattribute vec4 dato; ${planta ? "attribute vec4 lugar; attribute vec2 talla;" : "attribute vec2 cuv;"}\nuniform float reloj; varying vec3 vVista; varying vec3 vTono;`)
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal=vec3(0.,1.,0.);")
        .replace("#include <begin_vertex>", `vec3 transformed=position; vTono=pow(dato.rgb,vec3(2.2)); float vistaN=floor(dato.a*255.+.5);
${planta ? `{ float a=lugar.w; vec2 t=talla; transformed=lugar.xyz+vec3(position.x*t.x*cos(a),position.y*t.y,position.x*t.x*sin(a));
  // El viento peina las puntas en olas que cruzan el lote.
  float o=sin(dot(lugar.xz,vec2(.11,.07))+reloj*1.6)*.6+sin(dot(transformed.xz,vec2(.9,.6))+reloj*3.1)*.4;
  transformed.x+=o*position.y*position.y*min(.12,t.y*.07);
  vVista=vec3(position.x*t.x/${PARED.toFixed(1)}+fract(lugar.x*.37),position.y,vistaN); }` : "vVista=vec3(cuv,vistaN);"}`);
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform mediump sampler2DArray vistas; varying vec3 vVista; varying vec3 vTono;")
        .replace("#include <map_fragment>", `{ float c=floor(vVista.z+.5); vec4 t=texture(vistas,vec3(vVista.xy,c));
  // De costado, el recorte se afirma con la distancia: con el corte fijo, de lejos las plantas se deshacían.
  if(c>${(LADO - 0.5).toFixed(1)}){ if((t.a-.42)/max(fwidth(t.a),.0001)+.5<.5) discard; }
  diffuseColor.rgb*=t.rgb*vTono*1.25; }`)
        // Tupido, la luz de adentro rebota: sin esto los surcos a contraluz salían negros.
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=1.12;")
        // Siempre para arriba, de los dos lados. Sin `normal` en la geometría three no declara vNormal (la da por plana).
        .replace("#include <normal_fragment_begin>", "vec3 normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 nonPerturbedNormal=normal;");
    };
    m.customProgramCacheKey = () => "cultivo" + planta;
    return m;
  };
  return (mats = { manto: hace(false), planta: hace(true) });
}

// ------------------------------------------------------------------ calles
// Desde el eje hasta donde empieza el campo: el alambrado de roadside.js y un poco más.
export const retiro = (q) => (q[5] === "minor" || q[5] === "service" || q[5] === "track" ? q[4] / 2 + 5.5 : Math.max(FENCE[q[5]] || 0, q[4] / 2 + 6) + 1.5);
/** Grilla de tramos para preguntar por el más metido: metido(x, z) → { d: cuánto se mete en el retiro (positivo: adentro), nx, nz }. */
export function calles(roads, lineas = []) {
  const C = 64,
    grilla = new Map();
  const suma = (a, b, u, v, R) => {
    const t = [a, b, u, v, R],
      p = R + 24;
    for (let i = Math.floor((Math.min(a, u) - p) / C); i <= Math.floor((Math.max(a, u) + p) / C); i++)
      for (let j = Math.floor((Math.min(b, v) - p) / C); j <= Math.floor((Math.max(b, v) + p) / C); j++) {
        const k = i * 100003 + j;
        grilla.has(k) ? grilla.get(k).push(t) : grilla.set(k, [t]);
      }
  };
  for (const q of roads) suma(q[0], q[1], q[2], q[3], retiro(q));
  for (const l of lineas) for (let k = 1; k < l.length; k++) suma(l[k - 1][0], l[k - 1][1], l[k][0], l[k][1], 9);
  return (x, z) => {
    let mejor = null;
    for (const [a, b, u, v, R] of grilla.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) || []) {
      const dx = u - a,
        dz = v - b,
        t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1))),
        nx = x - a - dx * t,
        nz = z - b - dz * t,
        l = Math.hypot(nx, nz),
        d = R - l;
      if (!mejor || d > mejor.d) mejor = { d, nx: nx / (l || 1), nz: nz / (l || 1) };
    }
    return mejor;
  };
}

// ------------------------------------------------------------------ manto
const rgb8 = (hex, k = 1) => [((hex >> 16) & 255) * k, ((hex >> 8) & 255) * k, (hex & 255) * k].map((v) => Math.min(255, v));
/** Malla que crece: posición, vista y dato por vértice. */
class Lote {
  p = [];
  u = [];
  d = [];
  i = [];
  v(x, y, z, u, v, c, capa) {
    this.p.push(x, y, z);
    this.u.push(u, v);
    this.d.push(c[0], c[1], c[2], capa);
    return this.p.length / 3 - 1;
  }
  malla(mat) {
    const g = new T.BufferGeometry(),
      n = this.p.length / 3;
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("cuv", new T.BufferAttribute(new Float32Array(this.u), 2));
    g.setAttribute("dato", new T.BufferAttribute(new Uint8Array(this.d), 4, true));
    g.setIndex(new T.BufferAttribute(n < 65536 ? new Uint16Array(this.i) : new Uint32Array(this.i), 1));
    g.computeBoundingSphere();
    return quieta(new T.Mesh(g, mat));
  }
}
function quieta(m, far) {
  m.receiveShadow = true;
  m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
  m.userData.cull = true;
  m.userData.cultivo = true;
  if (far) m.userData.far = far;
  return m;
}
const CELDA = 14,
  ESTIRA = 11; // celdas que un lote puede crecer para llegar a la calle (con la ruta a 45° de los lotes la cuña es grande)
/**
 * Hasta dónde llega de verdad un lote: su rectángulo y, contra una calle que no va justo en el rumbo de los lotes, la cuña que queda hasta el
 * alambrado, si se llega sin cruzar nada y no es de otro. Devuelve (lote, u, v) => bool. o: { lotes, metido, lejos, X, Z, S } como mantoSteps.
 */
export function alcance({ lotes: { lotes, ca, sa }, metido, lejos, X, Z, S }) {
  const de = new Map(),
    B = 10,
    clave = (u, v) => Math.floor(u / B) * 100003 + Math.floor(v / B),
    adentro = (q, u, v) => u >= q.u0 && u <= q.u1 && v >= q.v0 && v <= q.v1;
  for (const q of lotes) for (let u = Math.floor(q.u0 / B); u <= Math.floor(q.u1 / B); u++) for (let v = Math.floor(q.v0 / B); v <= Math.floor(q.v1 / B); v++) if (adentro(q, (u + 0.5) * B, (v + 0.5) * B)) de.set(u * 100003 + v, q);
  return (q, u, v) => {
    if (adentro(q, u, v)) return true;
    const k = clave(u, v),
      otro = de.get(k);
    if (otro === q) return true;
    if (otro) return false;
    const a = Math.min(q.u1, Math.max(q.u0, u)),
      b = Math.min(q.v1, Math.max(q.v0, v)),
      D = Math.hypot(u - a, v - b),
      P = (t) => {
        const s = a + (u - a) * t,
          w = b + (v - b) * t;
        return [X + S / 2 + s * ca - w * sa, Z + S / 2 + s * sa + w * ca];
      };
    if (D > CELDA * ESTIRA || lejos(...P(1)) > 150) return false;
    for (let t = 0, n = Math.ceil(D / 9); t <= n; t++) if ((metido(...P(t / n))?.d ?? -99) > 0.5) return false;
    de.set(k, q);
    return true;
  };
}
// Si un cuadro de esquinas k (en P) tiene algo adentro del retiro de una calle. Los 2 m son para las curvas: el retiro sobra 5 desde el asfalto.
function cruza(metido, P, k) {
  const malo = (x, z) => (metido(x, z)?.d ?? -9) > 2,
    [a, b, c, d] = k.map((q) => [P[3 * q], P[3 * q + 2]]),
    en = (s, t) => malo((a[0] * (1 - s) + b[0] * s) * (1 - t) + (d[0] * (1 - s) + c[0] * s) * t, (a[1] * (1 - s) + b[1] * s) * (1 - t) + (d[1] * (1 - s) + c[1] * s) * t);
  for (let s = 0; s <= 1; s += 0.25) for (let t = 0; t <= 1; t += 0.25) if (en(s, t)) return true;
  return false;
}
const VERDE = [0.84, 0.97, 0.8]; // lo que crece, más oscuro y más verde que el tono de la ficha: el sol del mediodía lo lava
const MAX_PLANTAS = 15000;
const COPA = CAPAS.indexOf("te"),
  HOJA = CAPAS.indexOf("_hoja");

/**
 * Arma las mallas de los lotes en pasos. o: { lotes (lotear), estados [estado por lote], X, Z, S, suelo(x, z), metido (calles), fijo(x, z): si ahí
 * no va nada, lejos(x, z): metros a la calle más cercana, alambrados: si van cercos entre lotes, alcanza: lo de `alcance` }. Un estado con
 * `copa: { h, tono, desde(x, z) }` es un monte frutal: donde `desde` da verdadero no hay árboles sueltos sino las copas, como un manto alto.
 * Devuelve { mallas, celdas, plantas, cercos: [[x, z, u, v]] }.
 */
export function* mantoSteps(o) {
  yield* vistasSteps();
  const M = materiales(),
    { X, Z, S, suelo, metido } = o,
    { lotes, ca, sa, siembra } = o.lotes,
    cx = X + S / 2,
    cz = Z + S / 2,
    plantas = [],
    cercos = [];
  let celdas = 0;
  const m = new Lote(); // una sola malla por tesela: en cuartos eran hasta 16 dibujos
  const mundo = (u, v) => [cx + u * ca - v * sa, cz + u * sa + v * ca];
  for (let k = 0; k < lotes.length; k++) {
    const L = lotes[k],
      E = o.estados[k];
    if (o.alambrados) {
      // De un solo lado por eje: el del otro lo pone el lote vecino.
      for (const [a, b] of [[[L.u0, L.v0], [L.u1, L.v0]], [[L.u0, L.v0], [L.u0, L.v1]]]) {
        if (L.corte === (a[0] === b[0] ? "u" : "v")) continue; // el corte de la cosecha: es el mismo lote
        const largo = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = Math.max(1, Math.round(largo / 10));
        for (let q = 0; q < n; q++) {
          const A = mundo(a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n),
            B = mundo(a[0] + ((b[0] - a[0]) * (q + 1)) / n, a[1] + ((b[1] - a[1]) * (q + 1)) / n),
            mx = (A[0] + B[0]) / 2,
            mz = (A[1] + B[1]) / 2;
          if ([A, B, [mx, mz]].some(([x, z]) => x < X || z < Z || x > X + S || z > Z + S || (metido(x, z)?.d ?? -1) > -0.5 || o.fijo(x, z))) continue;
          const c = [186, 178, 168],
            ya = suelo(...A),
            yb = suelo(...B),
            v = m.v(A[0], ya, A[1], 0, 0, c, ALAMBRE);
          m.v(B[0], yb, B[1], 1, 0, c, ALAMBRE);
          m.v(B[0], yb + 1.25, B[1], 1, 0.98, c, ALAMBRE);
          m.v(A[0], ya + 1.25, A[1], 0, 0.98, c, ALAMBRE);
          m.i.push(v, v + 1, v + 2, v, v + 2, v + 3);
          cercos.push([A[0], A[1], B[0], B[1]]);
        }
      }
    }
    yield;
    if (!E || !E.capa) continue;
    // Callejón de 3 m de cada lado.
    const mu = Math.max(1, Math.round((L.u1 - L.u0 - 6) / CELDA)),
      mv = Math.max(1, Math.round((L.v1 - L.v0 - 6) / CELDA)),
      du = (L.u1 - L.u0 - 6) / mu,
      dv = (L.v1 - L.v0 - 6) / mv,
      X1 = o.alcanza && L.lejos < 170 ? Math.min(ESTIRA, Math.ceil(Math.max(mu, mv) * 0.7) + 2) : 0,
      u0 = L.u0 + 3 - X1 * du,
      v0 = L.v0 + 3 - X1 * dv,
      nu = mu + 2 * X1,
      nv = mv + 2 * X1,
      propia = (i, j) => (i >= X1 && i < nu - X1 && j >= X1 && j < nv - X1) || (o.alcanza ? o.alcanza(L, u0 + (i + 0.5) * du, v0 + (j + 0.5) * dv) : false),
      capa = CAPAS.indexOf(E.capa),
      lado = CAPAS.indexOf("_" + E.capa),
      esc = ANCHO[E.capa],
      tono = E.etapa === "verde" && !E.copa ? VERDE : [1, 1, 1],
      pinta = (hex, k) => rgb8(hex, k).map((c, n) => Math.round(c * tono[n])),
      alLargo = L.u1 - L.u0 >= L.v1 - L.v0,
      // De arriba se ve el manto un poco más abajo que las puntas.
      alto = Math.max(0.07, E.h * (E.capa === "te" ? 0.96 : 0.8)),
      base = 0.94 + 0.12 * L.u,
      W = nu + 1,
      P = new Float32Array(W * (nv + 1) * 3),
      vale = new Uint8Array(W * (nv + 1)),
      tope = Math.min(du, dv) * 0.52;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        let [x, z] = mundo(u0 + i * du, v0 + j * dv);
        const p = j * W + i;
        // El borde de la tesela lo comparten las dos: cada una llega justo hasta ahí.
        if (x < X - du || z < Z - du || x > X + S + du || z > Z + S + du) continue;
        x = Math.min(X + S, Math.max(X, x));
        z = Math.min(Z + S, Math.max(Z, z));
        // Contra una calle en diagonal los vértices van al retiro justo: el lote termina derecho y no en escalera.
        let q = metido(x, z);
        if (q && Math.abs(q.d) < tope) (x += q.nx * q.d), (z += q.nz * q.d), (q = metido(x, z));
        if (q && q.d > 0.3) continue;
        if (o.fijo(x, z)) continue;
        vale[p] = 1;
        P[3 * p] = x;
        P[3 * p + 1] = suelo(x, z);
        P[3 * p + 2] = z;
      }
      if (j % 8 === 7) yield;
    }
    const hay = new Uint8Array(nu * nv); // 1 sembrado, 2 copas
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const p = j * W + i;
        if (!vale[p] || !vale[p + 1] || !vale[p + W] || !vale[p + W + 1]) continue;
        const [x, z] = mundo(u0 + (i + 0.5) * du, v0 + (j + 0.5) * dv);
        // Con una calle angosta las esquinas quedan una de cada lado, las dos en regla, y la celda pasaba por arriba de la calzada.
        if (o.lejos(x, z) < 32 && cruza(metido, P, [p, p + 1, p + W + 1, p + W])) continue;
        if (siembra(Math.min(S / 2 - 1, Math.max(1 - S / 2, x - cx)), Math.min(S / 2 - 1, Math.max(1 - S / 2, z - cz))) && propia(i, j)) hay[j * nu + i] = E.copa?.desde(x, z) ? 2 : 1;
      }
    const id = new Map();
    const ve = (p, i, j, cab, y, copa) => {
      const key = p * 4 + cab * 2 + copa;
      if (id.has(key)) return id.get(key);
      const a = u0 + i * du,
        b = v0 + j * dv,
        // Cabeceras: las primeras pasadas van atravesadas.
        [s, t] = alLargo !== !!cab ? [a, b] : [b, a],
        // El lote no crece parejo: manchones de 30 a 80 m.
        mancha = 1 + 0.09 * Math.sin(P[3 * p] * 0.071 + L.u * 9) * Math.sin(P[3 * p + 2] * 0.053 + L.v * 7) + 0.05 * Math.sin(P[3 * p] * 0.021 + P[3 * p + 2] * 0.017);
      const n = m.v(P[3 * p], P[3 * p + 1] + y, P[3 * p + 2], s / (copa ? ANCHO.te : esc), t / (copa ? ANCHO.te : esc), copa ? rgb8(E.copa.tono, base * mancha) : pinta(E.tono, base * mancha * (E.copa ? 0.74 : 1)), copa ? COPA : capa);
      id.set(key, n);
      return n;
    };
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        if (!hay[j * nu + i]) continue;
        celdas++;
        const p = j * W + i,
          copa = hay[j * nu + i] === 2 ? 1 : 0,
          cab = !E.copa && (alLargo ? i <= X1 || i >= nu - 1 - X1 : j <= X1 || j >= nv - 1 - X1) && (alLargo ? mu : mv) > 5 ? 1 : 0,
          y = copa ? E.copa.h * 0.9 : alto,
          a = ve(p, i, j, cab, y, copa),
          b = ve(p + 1, i + 1, j, cab, y, copa),
          c = ve(p + W, i, j + 1, cab, y, copa),
          d = ve(p + W + 1, i + 1, j + 1, cab, y, copa);
        m.i.push(a, c, b, b, c, d);
        // Pared de plantas donde termina.
        const H = copa ? E.copa.h : E.h,
          igual = (i, j) => hay[j * nu + i] === copa + 1;
        if (copa || (lado > 0 && E.h > 0.28))
          for (const [q, A, B] of [[i > 0 && igual(i - 1, j), p, p + W], [i < nu - 1 && igual(i + 1, j), p + 1, p + W + 1], [j > 0 && igual(i, j - 1), p, p + 1], [j < nv - 1 && igual(i, j + 1), p + W, p + W + 1]]) {
            if (q) continue;
            const largo = Math.hypot(P[3 * B] - P[3 * A], P[3 * B + 2] - P[3 * A + 2]) / PARED,
              col = copa ? rgb8(E.copa.tono, base) : pinta(E.tono, base),
              lc = copa ? HOJA : lado,
              v = m.v(P[3 * A], P[3 * A + 1], P[3 * A + 2], 0, 0, col, lc);
            m.v(P[3 * B], P[3 * B + 1], P[3 * B + 2], largo, 0, col, lc);
            m.v(P[3 * B], P[3 * B + 1] + H, P[3 * B + 2], largo, 0.98, col, lc);
            m.v(P[3 * A], P[3 * A + 1] + H, P[3 * A + 2], 0, 0.98, col, lc);
            m.i.push(v, v + 1, v + 2, v, v + 2, v + 3);
          }
        // Plantas sueltas que asoman del manto, cerca de la calle.
        if (lado > 0 && !E.copa && E.h > 0.1) {
          const mx = (P[3 * p] + P[3 * p + 3 * W + 3]) / 2,
            mz = (P[3 * p + 2] + P[3 * p + 3 * W + 5]) / 2,
            lejos = o.lejos(mx, mz);
          if (lejos < 52) plantas.push({ lejos, L, E, lado, i, j, nu, cab, mx, mz, y: P[3 * p + 1], col: pinta(E.tono, base), u: u0 + i * du, v: v0 + j * dv, du, dv, alLargo });
        }
      }
    yield;
  }
  // Primero lo de más cerca, hasta el tope.
  plantas.sort((a, b) => a.lejos - b.lejos);
  const zonas = new Map(),
    LARGO = 4.6;
  let total = 0,
    s = 9;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const q of plantas) {
    if (total >= MAX_PLANTAS) break;
    s = 1 + Math.floor((Math.abs(q.mx * 13.7 + q.mz * 7.3) % 1e6) * 2000);
    const alLargo = q.alLargo !== !!q.cab,
      paso = q.E.h > 1 ? 1.4 : 1.04,
      [A, B] = alLargo ? [q.du, q.dv] : [q.dv, q.du],
      n = Math.round(A / LARGO);
    for (let b = paso / 2; b < B; b += paso)
      for (let a = 0; a < n; a++) {
        const al = ((a + azar()) * A) / n,
          [u, v] = alLargo ? [q.u + al, q.v + b] : [q.u + b, q.v + al];
        const x = cx + u * ca - v * sa,
          z = cz + u * sa + v * ca,
          m = metido(x, z);
        // Media planta para cada lado de su centro: que ninguna punta se salga del lote.
        if ((m && m.d > -LARGO / 2) || x < X || z < Z || x > X + S || z > Z + S) continue;
        const k = Math.floor(x / 512) + "," + Math.floor(z / 512);
        let zona = zonas.get(k);
        if (!zona) zonas.set(k, (zona = { lugar: [], talla: [], dato: [] }));
        // Una de cada cuatro, atravesada: mirando a lo largo del surco las otras quedan de canto.
        const giro = Math.atan2(sa, ca) + (alLargo ? 0 : Math.PI / 2) + (azar() < 0.25 ? 1.1 : 0) + (azar() - 0.5) * 0.12,
          k2 = 0.86 + 0.28 * azar();
        zona.lugar.push(x, suelo(x, z), z, giro);
        zona.talla.push(LARGO * (0.8 + 0.3 * azar()), q.E.h * (0.92 + 0.2 * azar()));
        zona.dato.push(...q.col.map((c) => Math.min(255, c * k2)), q.lado);
        total++;
      }
    if (total % 600 < 40) yield;
  }
  const mallas = [];
  if (m.i.length) mallas.push(m.malla(M.manto));
  yield;
  for (const { lugar, talla, dato } of zonas.values()) {
    const g = new T.InstancedBufferGeometry(),
      n = lugar.length / 4;
    g.setAttribute("position", new T.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("lugar", new T.InstancedBufferAttribute(new Float32Array(lugar), 4));
    g.setAttribute("talla", new T.InstancedBufferAttribute(new Float32Array(talla), 2));
    g.setAttribute("dato", new T.InstancedBufferAttribute(new Uint8Array(dato), 4, true));
    g.instanceCount = n;
    const caja = new T.Box3();
    for (let k = 0; k < n; k++) caja.expandByPoint(new T.Vector3(lugar[4 * k], lugar[4 * k + 1], lugar[4 * k + 2]));
    g.boundingSphere = caja.expandByScalar(3).getBoundingSphere(new T.Sphere());
    g.boundingBox = caja;
    const m = quieta(new T.Mesh(g, M.planta), 130);
    m.userData.plantas = true;
    mallas.push(m);
    yield;
  }
  return { mallas, celdas, plantas: total, cercos };
}
export { HILERAS, estado };
