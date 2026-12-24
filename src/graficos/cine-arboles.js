// Las copas y los troncos en Ultra (cine.js): hojas finas en ramitas, cada una con su inclinación, luz que las atraviesa a contraluz,
// viento y corteza con relieve. Misma geometría, instancias y sombras que en los demás perfiles.
import * as T from "three";

let hojas = null,
  tumbo = null;
const reloj = { get value() { return (performance.now() / 1000) % 3600; } };
/** Dos lienzos con el mismo dibujo: el color de cada hoja y, en el otro, para dónde está volcada (r, g). */
function dibuja() {
  if (hojas) return;
  const S = 1024,
    lienzo = () => {
      const c = document.createElement("canvas").getContext("2d");
      c.canvas.width = c.canvas.height = S;
      return c;
    },
    a = lienzo(),
    b = lienzo();
  b.fillStyle = "rgb(128,128,128)";
  b.fillRect(0, 0, S, S);
  let s = 90210;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hoja = (x, y, ang, L, luz) => {
    const W = L * (0.3 + 0.16 * r()),
      tx = Math.floor(128 + 120 * (r() * 2 - 1)),
      ty = Math.floor(150 + 100 * (r() * 2 - 1)),
      h = 74 + r() * 30,
      sat = 12 + r() * 18;
    for (const c of [a, b]) {
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(L * 0.25, -W, L * 0.7, -W * 0.8, L, 0);
      c.bezierCurveTo(L * 0.7, W * 0.8, L * 0.25, W, 0, 0);
      c.fillStyle = c === a ? `hsl(${h},${sat}%,${luz}%)` : `rgb(${tx},${ty},128)`;
      c.fill();
      if (c === a) {
        // Media hoja en penumbra y la nervadura clara.
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(L * 0.25, W, L * 0.7, W * 0.8, L, 0);
        c.fillStyle = `hsla(${h + 8},${sat}%,${luz * 0.72}%,.55)`;
        c.fill();
        c.strokeStyle = `hsla(${h - 10},${sat}%,${Math.min(92, luz * 1.2)}%,.6)`;
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(L * 0.95, 0);
        c.stroke();
      }
      c.restore();
    }
  };
  // Ramitas del centro hacia afuera, de atrás (oscuras) para adelante (claras).
  for (let n = 0; n < 150; n++) {
    const capa = n / 150,
      t = r() * Math.PI * 2,
      d0 = 400 * Math.sqrt(r()) * (0.88 + 0.12 * Math.cos(t * 5)),
      dir = t + (r() - 0.5) * 1.6,
      largo = 90 + 70 * r();
    let x = S / 2 + Math.cos(t) * d0 - Math.cos(dir) * largo * 0.5,
      y = S / 2 + Math.sin(t) * d0 - Math.sin(dir) * largo * 0.5,
      a0 = dir;
    a.strokeStyle = "hsl(45,14%,34%)";
    a.lineWidth = 3;
    a.beginPath();
    a.moveTo(x, y);
    const pasos = 7;
    for (let k = 0; k <= pasos; k++) {
      a0 += (r() - 0.5) * 0.3;
      x += (Math.cos(a0) * largo) / pasos;
      y += (Math.sin(a0) * largo) / pasos;
      a.lineTo(x, y);
    }
    a.stroke();
    x -= Math.cos(a0) * largo;
    y -= Math.sin(a0) * largo;
    for (let k = 0; k <= pasos; k++) {
      x += (Math.cos(a0) * largo) / pasos;
      y += (Math.sin(a0) * largo) / pasos;
      if (Math.hypot(x - S / 2, y - S / 2) > 470) break;
      const luz = 40 + 26 * capa + 16 * r() + (S / 2 - y) * 0.015;
      for (const lado of [-1, 1]) hoja(x, y, a0 + lado * (0.6 + 0.6 * r()), 30 + 24 * r(), luz);
    }
  }
  const tex = (c, srgb) => {
    const q = new T.CanvasTexture(c.canvas);
    if (srgb) q.colorSpace = T.SRGBColorSpace;
    q.anisotropy = 4;
    return q;
  };
  hojas = tex(a, true);
  tumbo = tex(b, false);
}
const pon = (f, de, a) => {
  if (!f.includes(de)) console.warn("cine-arboles: falta el ancla", de);
  return f.replace(de, a);
};
export function hojasCine(shader) {
  dibuja();
  Object.assign(shader.uniforms, { hojasFinas: { value: hojas }, hojasTumbo: { value: tumbo }, cineReloj: reloj });
  // Viento: la copa entera se mece y cada ramillete tiembla aparte. En unidades de la mata (radio 1).
  shader.vertexShader =
    "uniform float cineReloj;\n" +
    pon(
      shader.vertexShader,
      "#include <project_vertex>",
      `#ifdef USE_INSTANCING
 { vec2 b=instanceMatrix[3].xz; float r=sin(b.x*.21+b.y*.13-cineReloj*1.35)*.5+sin(b.x*.083-b.y*.19-cineReloj*.8+2.)*.5,c=float(gl_VertexID/6);
   transformed.xz+=vec2(.022,.012)*(1.+1.4*r)*(1.+transformed.y);
   transformed+=vec3(sin(cineReloj*2.9+c*1.7+b.x),sin(cineReloj*3.7+c*2.3+b.y),sin(cineReloj*3.3+c*.9))*.011*(1.+r); }
#endif
#include <project_vertex>`,
    );
  let f = "uniform sampler2D hojasFinas, hojasTumbo;\n" + shader.fragmentShader;
  f = pon(f, "#include <map_fragment>", "vec4 sampledDiffuseColor=texture2D(hojasFinas,vMapUv); diffuseColor*=sampledDiffuseColor;");
  f = f.replace("length(dFdy(vMapUv))) * 256.)", "length(dFdy(vMapUv))) * 420.)");
  f = pon(f, "vec3 nonPerturbedNormal = normal;", "vec3 nonPerturbedNormal = normal;\nnormal=normalize(normal+vec3(texture2D(hojasTumbo,vMapUv).rg*2.-1.,.1)*.75);");
  shader.fragmentShader = pon(
    f,
    "#include <lights_fragment_end>",
    `#include <lights_fragment_end>
#if NUM_SUN_LIGHTS > 0
 { // Contraluz: la hoja iluminada de atrás se ve amarilla verdosa, sobre todo mirando hacia el sol.
   vec3 L=sunLights[0].direction,V=normalize(vViewPosition);
   float k=pow(max(dot(-V,L),0.),3.),atras=max(-dot(nonPerturbedNormal,L),0.);
   reflectedLight.directDiffuse+=directLight.color*RECIPROCAL_PI*diffuseColor.rgb*vec3(1.35,1.2,.4)*(.3*atras+1.1*k);
   float nh=max(dot(normal,normalize(L+V)),0.);
   reflectedLight.directDiffuse+=directLight.color*.018*pow(nh,14.)*max(dot(normal,L),0.); }
#endif`,
  );
}
/** Relieve de la corteza, de la luminancia de su textura. */
export function cortezaCine(shader) {
  shader.fragmentShader = pon(
    shader.fragmentShader,
    "#include <normal_fragment_maps>",
    `#include <normal_fragment_maps>
 { float h=dot(texture2D(map,vMapUv).rgb,vec3(.333))*.16*(1.-smoothstep(10.,40.,length(vViewPosition)));
   vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1);
   vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); normal=normalize(abs(det)*normal-g+normal*1e-9); }`,
  );
}
let matas = null;
/** Mata de pasto de 512 px: hojas finas que se abren y caen, tupidas al pie y ralas en el contorno. */
function matasFinas() {
  if (matas) return matas;
  const S = 512,
    c = document.createElement("canvas").getContext("2d");
  c.canvas.width = c.canvas.height = S;
  let s = 1313;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const n = 330;
  for (let k = 0; k < n; k++) {
    const cap = k / n,
      lado = r() < 0.5 ? -1 : 1,
      abre = lado * (1 - cap) ** 0.6 * (0.35 + 0.65 * r()),
      h = S * (0.3 + 0.66 * r()) * (1 - 0.12 * Math.abs(abre)),
      x0 = S / 2 + abre * S * 0.13 + (r() - 0.5) * S * 0.12,
      x1 = S / 2 + abre * S * 0.48,
      cx = x0 + (x1 - x0) * 0.42,
      cy = S - h * 0.8,
      y1 = S - h * (1 - 0.18 * Math.abs(abre)),
      w = 2 + 2.6 * r(),
      luz = 48 + 22 * cap + 18 * r(),
      g = c.createLinearGradient(0, S, 0, S - h);
    g.addColorStop(0, `hsl(66,9%,${luz * 0.5}%)`);
    g.addColorStop(0.35, `hsl(62,9%,${luz * 0.85}%)`);
    g.addColorStop(1, `hsl(52,${6 + r() * 12}%,${Math.min(94, luz * 1.12)}%)`);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x0 - w, S);
    c.quadraticCurveTo(cx - w * 0.8, cy, x1, y1);
    c.quadraticCurveTo(cx + w * 0.8, cy + w, x0 + w, S);
    c.fill();
    // Espiga en algunas de las paradas.
    if (Math.abs(abre) < 0.4 && r() < 0.16) {
      c.fillStyle = `hsl(44,18%,${72 + r() * 16}%)`;
      for (let q = 0; q < 9; q++) {
        c.beginPath();
        c.ellipse(x1 + (r() - 0.5) * 5 + abre * q, y1 + q * 5, 1.7, 5, abre * 0.6, 0, 6.29);
        c.fill();
      }
    }
  }
  matas = new T.CanvasTexture(c.canvas);
  matas.colorSpace = T.SRGBColorSpace;
  matas.anisotropy = 4;
  return matas;
}
/** Las matas de campo.js: dibujo fino, viento desde el pie y contraluz. */
export function matasCine(shader) {
  Object.assign(shader.uniforms, { matasFinas: { value: matasFinas() }, cineReloj: reloj });
  shader.vertexShader =
    "uniform float cineReloj;\n" +
    pon(
      shader.vertexShader,
      "#include <project_vertex>",
      `#ifdef USE_INSTANCING
 { vec2 b=instanceMatrix[3].xz; float r=sin(b.x*.21+b.y*.13-cineReloj*1.35)*.5+sin(b.x*.083-b.y*.19-cineReloj*.8+2.)*.5;
   transformed.xz+=vec2(.07,.03)*(.5+r+.25*sin(cineReloj*4.1+b.x*3.+position.x*4.))*vMapUv.y*vMapUv.y; }
#endif
#include <project_vertex>`,
    );
  let f = "uniform sampler2D matasFinas;\n" + shader.fragmentShader;
  f = pon(
    f,
    "#include <map_fragment>",
    `vec4 sampledDiffuseColor=texture2D(matasFinas,vMapUv); diffuseColor*=sampledDiffuseColor; diffuseColor.rgb*=vec3(1.3,1.22,1.4);
diffuseColor.a*=1.+.14*max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*512.));`,
  );
  shader.fragmentShader = pon(
    f,
    "#include <lights_fragment_end>",
    `#include <lights_fragment_end>
#if NUM_SUN_LIGHTS > 0
 { float k=pow(max(dot(-normalize(vViewPosition),sunLights[0].direction),0.),3.);
   reflectedLight.directDiffuse+=directLight.color*RECIPROCAL_PI*diffuseColor.rgb*vec3(1.3,1.15,.5)*1.1*k*vMapUv.y; }
#endif`,
  );
}
let yuyos = null;
/** Franja de yuyos que se repite de costado (barrio.js): 512 × 256. */
function yuyosFinos() {
  if (yuyos) return yuyos;
  const W = 512,
    H = 256,
    c = document.createElement("canvas").getContext("2d");
  c.canvas.width = W;
  c.canvas.height = H;
  let s = 777;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 420; k++) {
    const cap = k / 420,
      x = r() * W,
      // Manchones: el alto cambia a lo ancho de la franja y la silueta no queda pareja.
      m = 0.55 + 0.45 * Math.sin((x / W) * 6.28 * 2 + 1) * Math.sin((x / W) * 6.28 * 3),
      h = H * (0.22 + 0.72 * r() ** 1.4 * m),
      cae = (r() - 0.5) * 90,
      w = 1.6 + 2.2 * r(),
      luz = 50 + 18 * cap + 14 * r(),
      hue = r() < 0.25 ? 46 : 68 + 26 * r();
    for (const dx of [-W, 0, W]) {
      const g = c.createLinearGradient(0, H, 0, H - h);
      g.addColorStop(0, `hsl(${hue},12%,${luz * 0.5}%)`);
      g.addColorStop(1, `hsl(${hue},16%,${luz * 1.1}%)`);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x + dx - w, H);
      c.quadraticCurveTo(x + dx + cae * 0.2 - w, H - h * 0.7, x + dx + cae, H - h);
      c.quadraticCurveTo(x + dx + cae * 0.2 + w, H - h * 0.65, x + dx + w, H);
      c.fill();
    }
  }
  yuyos = new T.CanvasTexture(c.canvas);
  yuyos.colorSpace = T.SRGBColorSpace;
  yuyos.wrapS = T.RepeatWrapping;
  yuyos.anisotropy = 4;
  return yuyos;
}
/** Los yuyos de barrio.js: hoja fina y luz de suelo (de costado al sol bajo quedaban amarillos y lisos como cartón). */
export function yuyosCine(shader) {
  shader.uniforms.yuyosFinos = { value: yuyosFinos() };
  let f = "uniform sampler2D yuyosFinos;\n" + shader.fragmentShader;
  f = pon(
    f,
    "#include <map_fragment>",
    `vec4 sampledDiffuseColor=texture2D(yuyosFinos,vMapUv); diffuseColor*=sampledDiffuseColor;
diffuseColor.a*=1.+.35*max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*512.));`,
  );
  shader.fragmentShader = pon(
    f,
    "#include <normal_fragment_maps>",
    "#include <normal_fragment_maps>\n normal=normalize(normal*.25+(viewMatrix*vec4(0.,1.,0.,0.)).xyz);",
  );
}
