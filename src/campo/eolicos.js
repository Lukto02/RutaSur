// Aerogeneradores reales de todo el país (public/campo/eolicos.json, survey/osm-campo.py: posición, altura del buje, rotor y cota). Un solo
// dibujo con los de hasta 26 km a la redonda: giran en el sombreador de vértices y no cuestan nada por cuadro en el procesador.
//
// La cámara corta a 2,8 km (menos en Ultra): lo de más lejos se dibuja achicado hacia el ojo, en la misma línea de vista, que en la pantalla es
// lo mismo. La bruma es propia: con la de la escena, que tapa el corte del suelo a poco más de 1 km, no se verían.
import * as T from "three";
import { nightUniforms } from "../cielo/daylight.js";
import { rainUniforms } from "../cielo/rain.js";

export const ALCANCE = 26000;
const N = 16384, // teselas z14
  TIERRA2 = 12742000 / 0.87; // dos radios, con la refracción
let datos = null;
const bajar = () =>
  (datos ??= fetch("/campo/eolicos.json")
    .then((r) => (r.ok ? r.json() : { v: [] }))
    .then((d) => d.v)
    .catch(() => ((datos = null), [])));

const fx = (lon) => ((lon + 180) / 360) * N,
  fz = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N;
/** Los que están a menos de `R` m de (x, z): [{ x, z, buje, rotor, cota, d, n }], el más cercano primero. mundo: { x, z, size } de World. */
export function cerca(lista, mundo, x, z, R = ALCANCE) {
  const out = [];
  lista.forEach(([lat, lon, buje, rotor, cota], n) => {
    const a = (fx(lon) - mundo.x) * mundo.size,
      b = (fz(lat) - mundo.z) * mundo.size,
      d = Math.hypot(a - x, b - z);
    if (d < R) out.push({ x: a, z: b, buje, rotor, cota, d, n });
  });
  return out.sort((a, b) => a.d - b.d);
}
/** Ángulo (tangente) del cerro más alto que hay entre el ojo y algo a `d` metros en el rumbo az; capas: el perfil de horizon.js. */
export function tapado(capas, az, d) {
  let t = -1;
  if (!capas) return t;
  const n = capas[0].angle.length,
    c = ((Math.round((az / (2 * Math.PI)) * n) % n) + n) % n;
  for (const q of capas) if (q.dist[c] > 0 && q.dist[c] < d * 0.93) t = Math.max(t, Math.tan(q.angle[c]));
  return t;
}

// Medidas de un rotor de 126 m (Vestas V126, de los más comunes acá); los demás, a escala. parte: 0 torre (y de 0 a 1), 1 góndola, 2 palas
// (en radios), 3 baliza.
function geometria() {
  const p = [],
    n = [],
    q = [],
    ix = [];
  const v = (x, y, z, a, b, c, parte) => (p.push(x, y, z), n.push(a, b, c), q.push(parte), q.length - 1);
  const L = 12;
  for (let k = 0; k <= L; k++) {
    const a = (k / L) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a);
    v(c * 2.2, 0, s * 2.2, c, 0, s, 0);
    v(c * 1.45, 0.99, s * 1.45, c, 0, s, 0);
    if (k) ix.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k, 2 * k - 1, 2 * k + 1);
  }
  const caja = (x0, x1, y0, y1, z0, z1) => {
    for (const [e, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const A = [[x0, x1], [y0, y1], [z0, z1]],
        N3 = [0, 0, 0],
        f = (e + 1) % 3,
        g = (e + 2) % 3;
      N3[e] = s;
      const k = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => {
        const w = [0, 0, 0];
        w[e] = A[e][s > 0 ? 1 : 0];
        w[f] = A[f][i];
        w[g] = A[g][j];
        return v(...w, ...N3, 1);
      });
      ix.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    }
  };
  caja(-2, 2, -2, 2.2, -3.2, 9);
  // El buje: una nariz de seis lados.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2,
      b = ((k + 1) / 6) * Math.PI * 2;
    const i = v(Math.cos(a) * 1.9, Math.sin(a) * 1.9, -3.2, Math.cos(a), Math.sin(a), -0.5, 1);
    v(Math.cos(b) * 1.9, Math.sin(b) * 1.9, -3.2, Math.cos(b), Math.sin(b), -0.5, 1);
    v(0, 0, -6.2, 0, 0, -1, 1);
    ix.push(i, i + 1, i + 2);
  }
  // Tres palas: cuerda máxima al 22 % del largo, la punta fina, con torsión.
  const C = [[0.02, 0.018, 0], [0.09, 0.022, 0.1], [0.22, 0.036, 0.3], [0.5, 0.022, 0.12], [0.8, 0.013, 0.04], [1, 0.004, 0]];
  for (let b = 0; b < 3; b++) {
    const g = (b * Math.PI * 2) / 3,
      cg = Math.cos(g),
      sg = Math.sin(g);
    let antes = null;
    for (const [r, w, t] of C) {
      const f = [-0.32, 0.68].map((k) => {
        const x = k * w * Math.cos(t),
          z = k * w * Math.sin(t) - 0.07;
        return v(x * cg - r * sg, x * sg + r * cg, z, -Math.sin(t) * cg, -Math.sin(t) * sg, -Math.cos(t), 2);
      });
      if (antes) ix.push(antes[0], antes[1], f[0], f[0], antes[1], f[1]);
      antes = f;
    }
  }
  const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => v(a, b, 0, 0, 1, 0, 3));
  ix.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  const g = new T.InstancedBufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(p), 3));
  g.setAttribute("normal", new T.BufferAttribute(new Float32Array(n), 3));
  g.setAttribute("parte", new T.BufferAttribute(new Float32Array(q), 1));
  g.setIndex(ix);
  return g;
}
const VERT = `attribute float parte; attribute vec4 lugar, forma; uniform float reloj, tope;
varying vec3 vN; varying float vL, vTan, vPiso, vParte; varying vec2 vUv;
void main(){
  float esc=forma.y/126., gordo=1.; vec3 p=position, n=normal; vec3 pie=lugar.xyz; vUv=position.xy; vParte=parte; vPiso=forma.w;
  float L0=length(pie+vec3(0.,forma.x,0.)-cameraPosition);
  // De muy lejos la torre mide menos de un punto: se dibuja apenas más gruesa para que no titile.
  gordo=max(1.,L0*.00042/(1.8*esc));
  if(parte<.5) p=vec3(p.x*esc*gordo,p.y*forma.x,p.z*esc*gordo);
  else if(parte<1.5) p=p*esc+vec3(0.,forma.x,0.);
  else if(parte<2.5){
    float a=reloj*1.18*(126./forma.y)*step(.04,fract(forma.z*7.13))+forma.z,c=cos(a),s=sin(a);
    vec2 pala=p.xy; p.xy=mat2(c,s,-s,c)*pala*forma.y*.5; p.z=p.z*forma.y*.5; p.y+=forma.x; n.xy=mat2(c,s,-s,c)*n.xy; }
  float cy=cos(lugar.w),sy=sin(lugar.w);
  p.xz=mat2(cy,sy,-sy,cy)*p.xz; n.xz=mat2(cy,sy,-sy,cy)*n.xz;
  vec3 w=pie+p;
  if(parte>2.5){ // baliza: siempre de frente, y nunca menos de un par de puntos
    w=pie+vec3(0.,forma.x+3.2*esc,0.); vec3 f=normalize(w-cameraPosition),d=normalize(cross(f,vec3(0.,1.,0.))),u=cross(d,f);
    w+=(d*position.x+u*position.y)*max(.7,L0*.0021)-f*3.; }
  vec3 d=w-cameraPosition; float L=length(d); vL=L; vTan=d.y/max(1.,length(d.xz)); vN=n;
  if(L>tope) d*=tope*(1.+.12*(1.-tope/L))/L;
  gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+d,1.);
}`;
const FRAG = `uniform vec3 sol, cielo, piso, bruma, dir; uniform float noche, vista, reloj;
varying vec3 vN; varying float vL, vTan, vPiso, vParte; varying vec2 vUv;
#include <common>
void main(){
  if(vTan<vPiso) discard; // atrás de un cerro
  float ve=exp(-pow(vL/vista,1.4)); if(ve<.02) discard;
  if(vParte>2.5){
    float r=length(vUv); if(r>1.||noche<.05) discard;
    float late=smoothstep(.2,.75,sin(reloj*2.4)*.5+.5);
    gl_FragColor=vec4(mix(bruma,vec3(5.,.12,.05)*(.12+late),noche*sqrt(ve)*(1.-r*r)),1.);
  }else{
    vec3 n=normalize(vN); if(!gl_FrontFacing&&vParte>1.5) n=-n;
    float l=vParte>1.5?abs(dot(n,dir)):max(0.,dot(n,dir));
    vec3 c=vec3(.8,.81,.81)*(sol*l+mix(piso,cielo,n.y*.5+.5))*RECIPROCAL_PI;
    gl_FragColor=vec4(mix(bruma,c,ve),1.);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Eolicos {
  lista = [];
  cercanos = [];
  constructor(world) {
    this.world = world;
    this.lugar = null;
    bajar().then((v) => (this.lista = v));
  }
  update(x, z) {
    if (!this.lista.length) return;
    const ahora = performance.now(),
      capas = globalThis.__horizon?.capas;
    // Al andar 700 m, al llegar otro perfil del horizonte y, cada dos segundos, si hay uno cerca (la tesela que llega trae el suelo exacto).
    if (this.lugar && capas === this.capas && Math.hypot(x - this.lugar[0], z - this.lugar[1]) < 700 && !(this.cercanos[0]?.d < 3500 && ahora > this.luego)) return;
    this.lugar = [x, z];
    this.capas = capas;
    this.luego = ahora + 2000;
    this.cercanos = cerca(this.lista, this.world, x, z);
    this.rearma(x, z);
  }
  rearma(x, z) {
    const n = this.cercanos.length;
    if (!n) {
      if (this.malla) this.malla.visible = false;
      return;
    }
    if (!this.malla) this.crea();
    let g = this.malla.geometry;
    if (!g.attributes.lugar || g.attributes.lugar.count < n) {
      g.dispose();
      g = this.malla.geometry = geometria();
      const m = Math.max(48, Math.ceil(n * 1.3));
      g.setAttribute("lugar", new T.InstancedBufferAttribute(new Float32Array(m * 4), 4));
      g.setAttribute("forma", new T.InstancedBufferAttribute(new Float32Array(m * 4), 4));
    }
    this.cercanos.forEach((q, k) => {
      const t = q.d < 3500 ? this.world.tile(q.x, q.z) : null;
      q.y = t ? t.height(q.x, q.z) - 0.3 : q.cota - (q.d * q.d) / TIERRA2;
      const u = (q.n * 0.61803) % 1;
      // Todos mirando al viento (del oeste, con unos grados de diferencia).
      g.attributes.lugar.setXYZW(k, q.x, q.y, q.z, Math.PI / 2 - 0.25 + (u - 0.5) * 0.2);
      g.attributes.forma.setXYZW(k, q.buje, q.rotor, u * 6.283, q.d > 1500 ? tapado(this.capas, Math.atan2(q.x - x, -(q.z - z)), q.d) : -1);
    });
    g.attributes.lugar.needsUpdate = g.attributes.forma.needsUpdate = true;
    g.instanceCount = n;
    this.malla.visible = true;
  }
  crea() {
    const u = { reloj: rainUniforms.rainTime, noche: nightUniforms.night };
    for (const k of ["sol", "cielo", "piso", "bruma"]) u[k] = { value: new T.Color() };
    Object.assign(u, { dir: { value: new T.Vector3(0, 1, 0) }, vista: { value: 15000 }, tope: { value: 2300 } });
    const m = (this.malla = new T.Mesh(geometria(), new T.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide })));
    m.name = "eolicos";
    m.frustumCulled = false;
    m.userData.sonda = false;
    m.userData.pasto = true; // el plano del pasto de Ultra no la mira
    m.onBeforeRender = (renderer, scene, camera) => {
      const s = globalThis.__sun,
        h = globalThis.__hemi,
        densa = Math.abs(scene.fog?.density || 0);
      if (s) u.sol.value.copy(s.color).multiplyScalar(s.intensity), u.dir.value.copy(s.position).normalize();
      if (h) u.cielo.value.copy(h.color).multiplyScalar(h.intensity), u.piso.value.copy(h.groundColor).multiplyScalar(h.intensity);
      if (scene.fog) u.bruma.value.copy(scene.fog.color);
      // Con tiempo claro se ven a 15 km; con lluvia o niebla manda la de la escena.
      u.vista.value = densa > 0.00115 ? Math.max(500, 2.4 / densa) : 15000;
      u.tope.value = camera.far * 0.82;
    };
    this.world.scene.add(m);
  }
  /** Las torres chocan. */
  obstacles(x, z, R, out) {
    for (const q of this.cercanos) {
      if (q.d > 2500) break;
      if (Math.abs(q.x - x) < R + 3 && Math.abs(q.z - z) < R + 3) out.push([q.x, q.z, q.x, q.z, (2.2 * q.rotor) / 126]);
    }
  }
  hit(x, z) {
    return this.cercanos.some((q) => q.d < 2500 && Math.hypot(q.x - x, q.z - z) < 4.5);
  }
  dispose() {
    this.malla?.removeFromParent();
    this.malla?.geometry.dispose();
    this.malla?.material.dispose();
  }
}
