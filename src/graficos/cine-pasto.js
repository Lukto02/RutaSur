// Pasto con volumen alrededor de la cámara (sólo Ultra). Dos partes:
//
// 1. Un plano de lo que se ve desde arriba: cada pocos metros se dibuja lo quieto (terreno, calles, veredas, casas) con una
//    cámara que mira para abajo, en una textura de 96 m de lado que guarda el color de base, la altura y si ahí crece pasto.
//    Crece sólo donde lo de más arriba es suelo verde, así nunca sale sobre la calzada, la vereda ni adentro de una casa, y
//    no hay que preguntarle a ningún otro archivo dónde está cada cosa.
// 2. Las hojas: lotes de 3 m repetidos, con menos hojas y más anchas cuanto más lejos. La raíz, la altura y el color salen
//    del plano en el sombreador de vértices. Cada hoja se achica hasta desaparecer a su propia distancia: nada aparece de golpe.
import * as T from "three";
import { cine } from "./cine.js";
import { LAMP_GLSL, nightUniforms, region, regionUniforms } from "../cielo/daylight.js";
import { rainUniforms } from "../cielo/rain.js";
import { sampleClass } from "../mapa/cobertura.js";

export const LADO = 96, // m que cubre el plano
  RADIO = 44, // m hasta donde hay hojas
  LOTE = 3,
  LLENO = 6; // m con todas las hojas; de ahí en más, (LLENO / d)^CAE
export const N = 512;
const CAE = 1.4,
  POR_M2 = 170,
  CUBRE = 12, // de lado, en puntos: uno cada 8 m
  PASO = 5; // m que se anda antes de rehacer el plano

/** Qué parte de las hojas queda a `d` metros. El sombreador usa la inversa. */
export const quedan = (d) => Math.min(1, (LLENO / Math.max(d, 1e-3)) ** CAE);
// Distancia mínima de cada nivel: lleva sólo las hojas que a esa distancia todavía se ven.
export const NIVELES = [0, 9, 17, 28];
export const nivelDe = (d) => (d < NIVELES[1] ? 0 : d < NIVELES[2] ? 1 : d < NIVELES[3] ? 2 : 3);
/**
 * Lotes a dibujar: [i, j] por nivel. Entra el que tiene algo a menos de RADIO y adelante (cono de medio ángulo `medio` alrededor
 * de (fx, fz), con el largo de un lote de margen). cb(nivel, i, j).
 */
export function lotes(x, z, fx, fz, medio, cb) {
  const r = LOTE * 0.75, // medio lote en diagonal, más lo que se inclinan
    c = Math.cos(medio),
    s = Math.sin(medio);
  for (let i = Math.floor((x - RADIO) / LOTE); i <= Math.floor((x + RADIO) / LOTE); i++)
    for (let j = Math.floor((z - RADIO) / LOTE); j <= Math.floor((z + RADIO) / LOTE); j++) {
      const dx = (i + 0.5) * LOTE - x,
        dz = (j + 0.5) * LOTE - z,
        d = Math.hypot(dx, dz);
      if (d - r > RADIO) continue;
      const a = dx * fx + dz * fz,
        b = Math.abs(dx * fz - dz * fx);
      // Distancia al borde del cono: positiva afuera.
      if (d > r && b * c - a * s > r) continue;
      cb(nivelDe(Math.max(0, d - LOTE * 0.72)), i, j);
    }
}

/** Lotes del plano en los que crece algo: `d`, un byte cada cuatro por lote desde (i0, j0). Lo que no se sabe, se dibuja. */
export const hay = (mapa, i, j) => {
  if (!mapa) return true;
  const a = i - mapa.i0,
    b = j - mapa.j0;
  return a < 0 || b < 0 || a >= LADO_MAPA || b >= LADO_MAPA || mapa.d[(b * LADO_MAPA + a) * 4] > 0;
};
export const LADO_MAPA = LADO / LOTE + 1;

// ------------------------------------------------------------ el plano desde arriba
// Cuánto pasto tiene, como mínimo, el campo de cada bioma (biomes.js); los que no están, 0,8.
const RALO = { monte: 0.35, estepa: 0.42, puna: 0.32, altosAndes: 0.31 };
const VERT = `varying vec3 vW; varying vec2 vU;
#ifdef USE_COLOR
varying vec3 vC;
#endif
uniform mat3 uvT;
void main(){
  vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz;
#ifdef FOTO
  vU=(uvT*vec3(uv,1.)).xy;
#endif
#ifdef USE_COLOR
  vC=color;
#endif
  gl_Position=projectionMatrix*viewMatrix*w; }`;
// Alfa: la altura. Rojo: el del color más 2 por el alto del pasto en centímetros; 0 es que ahí no crece.
const FRAG = `varying vec3 vW; varying vec2 vU; uniform vec4 region; uniform float ralo; uniform sampler2D cubre; uniform vec2 caja;
#ifdef USE_COLOR
varying vec3 vC;
#endif
#ifdef FOTO
uniform sampler2D foto; uniform vec3 liso; uniform float conFoto; uniform float paja;
#endif
const vec3 L=vec3(.3,.59,.11);
void main(){
  vec4 o=vec4(0.,0.,0.,vW.y);
#ifndef NADA
  vec3 nn=cross(dFdx(vW),dFdy(vW)); float ny=abs(nn.y)/max(length(nn),1e-9);
  // El color del pasto de la calle (roadMat, world.js): la media de su textura por el de la región.
  vec3 base=vec3(.138,.166,.064)*region.rgb;
  base=mix(base,vec3(1.08,1.,.68)*dot(base,L),region.w*2.5);
  float alto=0.; vec3 c=base;
  vec3 cu=texture2D(cubre,(vW.xz-caja)/${LADO.toFixed(1)}+.5).rgb; float urbano=smoothstep(.6,.95,cu.r);
#ifdef FOTO
  vec3 f=mix(liso,texture2D(foto,vU).rgb,conFoto);
  float lum=dot(f,vec3(.2126,.7152,.0722)),tl=pow(lum+1e-4,.85)*.8;
  f*=min(tl,.3)/max(lum,1e-4);
  // Cuánto de pasto hay en la foto: lo verde y lo amarillento. El cemento y la tierra pelada, no.
  float verde=(f.g-max(f.r,f.b))/max(f.g,.001)*5.+.35,seco=((f.g-f.b)/max(f.g,.001)-.3)*4.*smoothstep(1.4,1.2,f.r/max(f.g,.001));
  float k=max(clamp(max(verde,seco),0.,1.),1.-conFoto);
  f.b=min(f.b,f.g*.55);
  c=mix(base,f*(vec3(1.)+(region.rgb-1.)*.5),.72);
  c*=clamp(dot(c,L),.06,.2)/max(dot(c,L),.001);
  // En el campo casi todo tiene pasto aunque la foto (de invierno, o de 8 m por píxel) lo dé pardo; en la estepa, ralo.
  k=max(max(k,paja),ralo*(1.-urbano)*(1.-.6*cu.g)*smoothstep(.42,.3,lum));
  if(k>.3&&ny>.78) alto=mix(mix(95.,150.,min(paja*1.5,1.)),32.,urbano)*(.5+.5*k);
#elif defined(VERDE)
  // Los parches de pasto y monte del mapa base (coverMat, world.js): son vegetación siempre, del color del bioma. En las
  // sierras es paja y tapa el terreno entero: por color no pasaba y la ruta quedaba sin una hoja.
  c=vec3(.138,.166,.064)*clamp(vC/vec3(.2197,.3049,.1022),.4,1.8);
  if(ny>.74) alto=mix(80.,28.,urbano)*(1.-.35*cu.g);
#else
#ifdef USE_COLOR
  if(vC.g>vC.r*1.05&&vC.g>vC.b*1.45&&vC.g>.12&&ny>.8) alto=mix(62.,26.,urbano);
#endif
#endif
  alto*=step(cu.b,.5); // en la playa no crece pasto
  if(alto>0.) o.rgb=vec3(min(c.r,.99)+2.*max(1.,floor(alto+.5)),c.gb);
#endif
  gl_FragColor=o; }`;
class Plano {
  x = Infinity;
  z = Infinity;
  y = 0;
  constructor() {
    this.rt = new T.WebGLRenderTarget(N, N, { type: T.FloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false });
    this.rt.texture.colorSpace = T.NoColorSpace;
    this.cam = new T.OrthographicCamera(-LADO / 2, LADO / 2, LADO / 2, -LADO / 2, 0.1, 160);
    this.cam.up.set(0, 0, -1);
    this.scene = new T.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    // Lo que dice el satélite (World.cover, píxeles de 10 m) en la misma ventana: r, construido; g, pelado o agua.
    this.cubre = new T.DataTexture(new Uint8Array(CUBRE * CUBRE * 4), CUBRE, CUBRE);
    this.cubre.minFilter = this.cubre.magFilter = T.LinearFilter;
    this.comunes = { region: regionUniforms.grassRegion, cubre: { value: this.cubre }, caja: { value: new T.Vector2() }, ralo: { value: 0.8 }, uvT: { value: new T.Matrix3() } };
    const m = (defines, vertexColors = false, mas = {}) =>
      new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines, vertexColors, uniforms: { ...this.comunes, ...mas }, side: T.DoubleSide, blending: T.NoBlending, toneMapped: false });
    this.nada = m({ NADA: "" });
    this.color = m({}, true);
    this.verde = m({ VERDE: "" }, true);
    this.suelo = (mat, paja) => {
      const u = m({ FOTO: "" }, false, { foto: { value: mat.map }, liso: { value: mat.color }, conFoto: { value: mat.map ? 1 : 0 }, paja: { value: paja }, uvT: { value: mat.map ? (mat.map.updateMatrix(), mat.map.matrix) : new T.Matrix3() } });
      return u;
    };
    // Resumen por lote, para no mandar a la placa las hojas de lo que es calle, vereda o casa.
    this.chico = new T.WebGLRenderTarget(LADO_MAPA, LADO_MAPA, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false, depthBuffer: false });
    this.chico.texture.colorSpace = T.NoColorSpace;
    this.origen = new T.Vector2();
    const q = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        blending: T.NoBlending,
        uniforms: { plano: { value: this.rt.texture }, origen: { value: this.origen } },
        vertexShader: "void main(){ gl_Position=vec4(position.xy,0.,1.); }",
        fragmentShader: `uniform highp sampler2D plano; uniform vec2 origen;
void main(){
  // origen: esquina del primer lote, en puntos del plano. La fila del plano va al revés que z.
  vec2 a=origen+floor(gl_FragCoord.xy)*${((LOTE * N) / LADO).toFixed(1)}; float m=0.;
  for(int j=0;j<=16;j++) for(int i=0;i<=16;i++){
    vec2 t=floor(a+vec2(float(i),float(j)));
    if(min(t.x,t.y)<0.||max(t.x,t.y)>${(N - 1).toFixed(1)}) m=1.;
    else m=max(m,step(2.,texelFetch(plano,ivec2(t.x,${(N - 1).toFixed(1)}-t.y),0).r));
  }
  gl_FragColor=vec4(m); }`,
      }),
    );
    q.frustumCulled = false;
    this.escenaChica = new T.Scene();
    this.escenaChica.add(q);
    this.vacia = new T.BufferGeometry();
    this.pool = [];
    this.suelos = new WeakMap();
  }
  /** Las mallas quietas que tocan el cuadrado: las de las teselas y lo grande que otros agregan a la escena. */
  junta(world, scene) {
    const out = [],
      R = LADO * 0.71,
      { x, z } = this,
      esfera = new T.Sphere();
    const ve = (m, suelta) => {
      if (!m.visible) return;
      if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && m.geometry?.attributes.position) {
        const mat = [].concat(m.material)[0];
        if ((!mat.transparent || mat.userData.piso) && mat.visible !== false && !mat.isShaderMaterial) {
          if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
          esfera.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld);
          if (Math.hypot(esfera.center.x - x, esfera.center.z - z) < esfera.radius + R && !(suelta && esfera.radius > 900)) out.push(m);
        }
      }
      for (const h of m.children) ve(h, suelta);
    };
    for (const t of world.tiles.values()) ve(t.group, false);
    // Pistas, hitos, terminales: cuelgan de la escena. El cielo, el horizonte (radios de km) y los autos no cuentan.
    const deTesela = new Set([...world.tiles.values()].map((t) => t.group));
    for (const o of scene.children) if (!deTesela.has(o) && !o.userData.pasto && !o.isLight && o !== globalThis.__coche) ve(o, true);
    return out;
  }
  cobertura(world) {
    const M = CUBRE + 2,
      c = new Uint8Array(M * M),
      px = LADO / CUBRE,
      d = this.cubre.image.data;
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) c[j * M + i] = world.cover(this.x + (i - 0.5) * px - LADO / 2, this.z + (j - 0.5) * px - LADO / 2);
    for (let j = 0; j < CUBRE; j++)
      for (let i = 0; i < CUBRE; i++) {
        // Promedio de 3 × 3: la calle sola también viene como construida y la banquina de una ruta no es ciudad.
        let casas = 0,
          pelado = 0;
        for (let v = 0; v < 3; v++)
          for (let u = 0; u < 3; u++) {
            const k = c[(j + v) * M + i + u];
            if (k === 50) casas++;
            else if (k === 60 || k === 80) pelado++;
          }
        d[(j * CUBRE + i) * 4] = (casas / 9) * 255;
        d[(j * CUBRE + i) * 4 + 1] = (pelado / 9) * 255;
        // La arena de la playa (agua.js): el satélite la mezcla con lo de al lado y en Mar del Plata había pasto hasta el agua.
        const ax = this.x + (i + 0.5) * px - LADO / 2,
          az = this.z + (j + 0.5) * px - LADO / 2;
        // Lo marcado como agua (80) tampoco: ahí entran los salares y el lecho de un río, donde el pajonal de la Puna mandaba igual.
        const t = world.tile?.(ax, az),
          k = t?.marcada;
        d[(j * CUBRE + i) * 4 + 2] = k && sampleClass(k.classes, k.n, t.X, t.Z, world.size, ax, az) === 80 ? 255 : (t?.terrain?.agua?.pinta(ax, az)[0] || 0) * 255;
      }
    this.cubre.needsUpdate = true;
  }
  dibuja(renderer, scene, world, x, y, z) {
    const paso = LADO / N;
    this.x = Math.round(x / paso) * paso;
    this.z = Math.round(z / paso) * paso;
    this.y = y;
    this.comunes.caja.value.set(this.x, this.z);
    this.cobertura(world);
    this.comunes.ralo.value = RALO[region.id] ?? 0.8;
    const mallas = this.junta(world, scene);
    this.scene.children.length = 0;
    mallas.forEach((m, n) => {
      const q = (this.pool[n] ??= Object.assign(new T.Mesh(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false, frustumCulled: true })),
        mat = [].concat(m.material)[0];
      q.geometry = m.geometry;
      q.matrixWorld.copy(m.matrixWorld);
      // Los pisos que se mezclan (mezcla-suelo.js) van uno arriba del otro por orden y no por altura: el manto queda unos cm más alto que el talud, y
      // mirando sólo la altura le crecía pasto en parches de borde recto.
      if (mat.userData.piso) q.matrixWorld.elements[13] += (m.renderOrder + 4.4) * 1.2;
      const clave = Object.hasOwn(mat, "customProgramCacheKey") ? mat.customProgramCacheKey() : "";
      if (clave.startsWith("suelo") || mat.userData.terreno) {
        let s = this.suelos.get(mat);
        if (!s || s.foto !== mat.map) {
          s?.m.dispose();
          this.suelos.set(mat, (s = { foto: mat.map, m: this.suelo(mat, world.tile(this.x, this.z)?.biome?.paja?.[1] ?? 0) }));
        }
        q.material = s.m;
      } else if (clave.startsWith("pastoBioma")) q.material = this.verde;
      else q.material = !mat.map && mat.vertexColors && m.geometry.attributes.color ? this.color : this.nada;
      this.scene.children.push(q);
    });
    this.cam.position.set(this.x, y + 60, this.z);
    this.cam.lookAt(this.x, y, this.z);
    this.cam.updateMatrixWorld();
    const antes = renderer.getRenderTarget(),
      color = renderer.getClearColor(new T.Color()),
      alfa = renderer.getClearAlpha(),
      auto = renderer.autoClear;
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(0, 0);
    renderer.autoClear = true;
    renderer.render(this.scene, this.cam);
    this.resume(renderer);
    renderer.autoClear = auto;
    renderer.setClearColor(color, alfa);
    renderer.setRenderTarget(antes);
    // Que no queden agarradas las mallas de una tesela que se va.
    for (const q of this.scene.children) q.geometry = this.vacia;
    this.scene.children.length = 0;
    return mallas.length;
  }
  resume(renderer) {
    const i0 = Math.floor((this.x - LADO / 2) / LOTE),
      j0 = Math.floor((this.z - LADO / 2) / LOTE);
    this.origen.set(i0 * LOTE - this.x + LADO / 2, j0 * LOTE - this.z + LADO / 2).multiplyScalar(N / LADO);
    renderer.setRenderTarget(this.chico);
    renderer.render(this.escenaChica, this.cam);
    // Llega uno o dos cuadros después, sin esperar a la placa; mientras tanto vale el anterior.
    const d = new Uint8Array(LADO_MAPA * LADO_MAPA * 4),
      turno = (this.turno = (this.turno || 0) + 1);
    renderer
      .readRenderTargetPixelsAsync(this.chico, 0, 0, LADO_MAPA, LADO_MAPA, d)
      .then(() => turno >= (this.mapa?.turno || 0) && (this.mapa = { i0, j0, d, turno }))
      .catch(() => (this.mapa = null));
  }
}

// ------------------------------------------------------------ las hojas
function hojas() {
  const total = POR_M2 * LOTE * LOTE,
    pos = new Float32Array(total * 15),
    raiz = new Float32Array(total * 20);
  let s = 4711;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // Matas: las hojas salen de a grupos de unas 7 de un mismo pie, abiertas en abanico.
  let mx = 0,
    mz = 0,
    ma = 0;
  const orden = [];
  for (let n = 0; n < total; n++) {
    if (n % 7 === 0) (mx = r()), (mz = r()), (ma = r() * 6.28);
    const a = ma + (n % 7) * 0.9 + r() * 0.6,
      d = 0.018 * r();
    orden.push([(mx + Math.cos(a) * d + 1) % 1, (mz + Math.sin(a) * d + 1) % 1, a, r(), r()]);
  }
  // El orden de llegada decide cuáles quedan lejos: al azar.
  orden.sort((a, b) => a[4] - b[4]);
  orden.forEach(([x, z, a, azar], n) => {
    [
      [-1, 0],
      [1, 0],
      [-0.8, 0.5],
      [0.8, 0.5],
      [0, 1],
    ].forEach(([lado, t], k) => {
      pos.set([lado, t, azar], (n * 5 + k) * 3);
      raiz.set([x, z, (n + 0.5) / total, a], (n * 5 + k) * 4);
    });
  });
  const P = new T.BufferAttribute(pos, 3),
    R = new T.BufferAttribute(raiz, 4);
  return NIVELES.map((d0, k) => {
    const n = Math.min(total, Math.ceil(total * quedan(d0)) + 1),
      ix = [];
    for (let h = 0; h < n; h++) {
      const v = h * 5;
      if (k < 2) ix.push(v, v + 1, v + 2, v + 2, v + 1, v + 3, v + 2, v + 3, v + 4);
      else ix.push(v, v + 1, v + 4);
    }
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", P);
    g.setAttribute("raiz", R);
    g.setAttribute("normal", new T.BufferAttribute(new Float32Array(total * 15), 3));
    g.setIndex(new T.BufferAttribute(new Uint32Array(ix), 1));
    const tope = Math.ceil((Math.PI * (RADIO + LOTE) ** 2) / LOTE ** 2);
    g.setAttribute("lote", new T.InstancedBufferAttribute(new Float32Array(tope * 2), 2).setUsage(T.DynamicDrawUsage));
    g.instanceCount = 0;
    return g;
  });
}
export const RUIDO = `float pH(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float pN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(pH(i),pH(i+vec2(1,0)),f.x),mix(pH(i+vec2(0,1)),pH(i+1.),f.x),f.y); }
`;
/** También los usa el terreno (cine-suelo.js): donde hay hojas, el suelo de abajo va de su color. */
export const u = {
  plano: { value: null },
  centro: { value: new T.Vector2() },
  reloj: { value: 0 },
  viento: { value: 1 },
  auto: { value: new T.Vector4(0, 0, 0, 1) },
};
function material() {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide });
  m.name = "pasto";
  m.customProgramCacheKey = () => "cine-pasto";
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, nightUniforms, u, { mojado: rainUniforms.wet });
    s.vertexShader =
      `attribute vec4 raiz; attribute vec2 lote; uniform highp sampler2D plano; uniform vec2 centro; uniform float reloj, viento, mojado; uniform vec4 auto_;
varying vec4 vHoja; varying vec3 vFarol;
${LAMP_GLSL}${RUIDO}vec3 hojaPos, hojaNor;
void hoja(){
  float lado=position.x,t=position.y,azar=position.z,rango=raiz.z;
  // Cada lote corre las raíces en redondo: repetidos no se nota.
  vec2 w=(lote+fract(raiz.xy+vec2(pH(lote),pH(lote+91.7))))*${LOTE.toFixed(1)};
  vec2 q=(w-centro)/${LADO.toFixed(1)}+.5;
  vec4 p=texelFetch(plano,ivec2(clamp(vec2(q.x,1.-q.y),0.,.9999)*${N.toFixed(1)}),0);
  vHoja=vec4(0.); vFarol=vec3(0.); hojaNor=vec3(0.,1.,0.);
  hojaPos=vec3(w.x,p.a-1.,w.y);
  float clase=floor(p.r*.5);
  if(clase<.5) return;
  vec3 c=vec3(p.r-2.*clase,p.gb);
  float d=distance(cameraPosition,vec3(w.x,p.a,w.y));
  float corte=min(${LLENO.toFixed(1)}*pow(rango,${(-1 / CAE).toFixed(4)}),${RADIO.toFixed(1)}*(.42+.58*fract(azar*53.1)));
  float crece=1.-smoothstep(.72,1.,d/corte);
  // Manchones: alto y ralo en un lado, corto y tupido en otro.
  float m=pN(w*.55)*.6+pN(w*1.9+7.)*.4,H=clase*.01*(.35+1.1*m*m*1.6)*(.6+.75*azar)*crece*.6*(1.-.45*smoothstep(18.,44.,d));
  if(fract(azar*37.7)>.45+1.1*m) H*=.45;
  vec2 au=w-auto_.xy; au=vec2(au.x*auto_.w+au.y*auto_.z,-au.x*auto_.z+au.y*auto_.w);
  H*=mix(.1,1.,smoothstep(0.,.25,max(abs(au.x)-.85,abs(au.y)-2.1)));
  if(H<.012) return;
  // Viento: rachas que corren por el campo y el temblor de cada hoja.
  float racha=sin(w.x*.21+w.y*.13-reloj*1.35)*.5+sin(w.x*.083-w.y*.19-reloj*.8+2.)*.5;
  float sopla=(.22+.3*racha+.08*sin(reloj*5.3+azar*40.+w.x*2.))*viento;
  float a=raiz.w+azar*2.;
  vec2 dir=vec2(cos(a),sin(a)),cae=dir*(.18+.55*fract(azar*7.3))+vec2(.8,.35)*sopla;
  float ancho=(.0045+.0035*fract(azar*13.1))*pow(max(d,4.)/4.,.92);
  hojaPos=vec3(w.x,p.a-.01,w.y)+vec3(-dir.y,0.,dir.x)*lado*ancho+vec3(cae.x,0.,cae.y)*H*t*t+vec3(0.,H*(t-.18*t*t*dot(cae,cae)),0.);
  hojaNor=normalize(vec3(-dir.y*lado*.35+dir.x*.3,1.,dir.x*lado*.35+dir.y*.3));
  // Color: el del suelo, más oscuro al pie y más claro en la punta; algunas hojas, secas.
  float seca=smoothstep(.72,.95,fract(azar*91.3)+.25*(pN(w*.13)-.5));
  c=mix(c,vec3(1.25,1.,.55)*dot(c,vec3(.3,.59,.11))*1.25,seca*.75);
  c*=.8+.45*fract(azar*5.7);
  float cerca=1.-smoothstep(12.,40.,d);
  vHoja=vec4(c*1.12*mix(1.08,mix(.66,1.5,t),.3+.7*cerca)*(1.-.25*mojado),t);
  if(night>0.) vFarol=lampLight(hojaPos);
}
` +
      s.vertexShader
        .replace("#include <beginnormal_vertex>", "hoja(); vec3 objectNormal=hojaNor;")
        .replace("#include <begin_vertex>", "vec3 transformed=hojaPos;");
    s.uniforms.auto_ = u.auto;
    s.fragmentShader =
      "varying vec4 vHoja; varying vec3 vFarol;\n" +
      s.fragmentShader
        .replace("#include <color_fragment>", "diffuseColor.rgb=vHoja.rgb; totalEmissiveRadiance+=vHoja.rgb*vFarol*.7;")
        // La normal no se da vuelta en la cara de atrás: la hoja se ilumina como el suelo del que sale.
        .replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;")
        // Contraluz: mirando hacia el sol, la hoja deja pasar la luz y se prende amarilla verdosa.
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
#if NUM_SUN_LIGHTS > 0
 { float k=pow(max(dot(-normalize(vViewPosition),sunLights[0].direction),0.),4.);
   reflectedLight.directDiffuse*=1.+vec3(2.1,2.,.8)*k*(.25+.75*vHoja.a); }
#endif`,
        );
  };
  return m;
}

export class Pasto {
  constructor(scene) {
    this.scene = scene;
    this.plano = new Plano();
    this.grupo = new T.Group();
    this.grupo.name = "pasto";
    this.grupo.userData.pasto = true;
    this.grupo.matrixAutoUpdate = false;
    const mat = material();
    this.mallas = hojas().map((g) => {
      const m = new T.Mesh(g, mat);
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
      m.name = "pasto";
      this.grupo.add(m);
      return m;
    });
    u.plano.value = this.plano.rt.texture;
    this.stats = { hojas: 0, lotes: 0, planos: 0, mallas: 0 };
    this.t0 = performance.now();
    scene.add(this.grupo);
  }
  // Justo antes de dibujar la escena (three llama a scene.onBeforeRender antes de juntar las mallas y subir sus atributos).
  cuadro(renderer, camera) {
    const world = this.world,
      auto = globalThis.__car,
      t = performance.now();
    if (!world?.tiles.size || !camera.isPerspectiveCamera || t - (this.ultimo || 0) < 2) return;
    this.ultimo = t;
    const e = camera.matrixWorld.elements,
      [x, y, z] = [e[12], e[13], e[14]],
      piso = world.height(x, z);
    this.grupo.visible = y - piso < 30 && !world.tile(x, z)?.group.userData.dead;
    if (!this.grupo.visible) return;
    let fx = -e[8],
      fz = -e[10];
    const h = Math.hypot(fx, fz) || 1;
    (fx /= h), (fz /= h);
    // El plano va corrido hacia adelante. Se rehace al andar unos metros, y cada segundo por lo que se haya armado.
    const px = x + fx * 2,
      pz = z + fz * 2,
      P = this.plano;
    if (Math.hypot(px - P.x, pz - P.z) > PASO || t - this.hecho > 2500) {
      const c0 = performance.now();
      this.stats.mallas = P.dibuja(renderer, this.scene, world, px, piso, pz);
      this.stats.ms = performance.now() - c0;
      this.stats.planos++;
      this.hecho = t;
      u.centro.value.set(P.x, P.z);
    }
    u.reloj.value = ((t - this.t0) / 1000) % 3600;
    u.viento.value = 0.8 + 0.9 * Math.max(rainUniforms.wet.value, rainUniforms.soplo.value, 0);
    if (auto) u.auto.value.set(auto.x, auto.z, Math.sin(auto.h || 0), Math.cos(auto.h || 0));
    // Medio ángulo horizontal, abierto si la cámara mira para abajo.
    const v = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom,
      medio = h < 0.75 ? Math.PI : Math.min(Math.PI, Math.atan(v * camera.aspect) / h + 0.08),
      n = NIVELES.map(() => 0),
      datos = this.mallas.map((m) => m.geometry.attributes.lote);
    lotes(x, z, fx, fz, medio >= Math.PI / 2 ? Math.PI : medio, (k, i, j) => {
      if (!hay(P.mapa, i, j)) return;
      if (n[k] * 2 + 1 < datos[k].array.length) (datos[k].array[n[k] * 2] = i), (datos[k].array[n[k]++ * 2 + 1] = j);
    });
    this.stats.hojas = 0;
    this.mallas.forEach((m, k) => {
      m.geometry.instanceCount = n[k];
      m.visible = n[k] > 0;
      datos[k].clearUpdateRanges();
      datos[k].addUpdateRange(0, n[k] * 2);
      datos[k].needsUpdate = true;
      this.stats.hojas += (n[k] * m.geometry.index.count) / (k < 2 ? 9 : 3);
    });
    this.stats.lotes = n.join();
  }
}
let unico = null;
/** Desde World.cull: lo arma la primera vez que Ultra está prendido y lo apaga al salir. */
export function pasto(world) {
  if (!cine.on) {
    if (unico) unico.grupo.visible = false;
    return;
  }
  const { scene } = world;
  if (!unico) {
    unico = globalThis.__pasto = new Pasto(scene);
    const antes = scene.onBeforeRender;
    scene.onBeforeRender = function (renderer, s, camera, rt) {
      antes?.call(this, renderer, s, camera, rt);
      if (cine.on && camera === globalThis.__camera) unico.cuadro(renderer, camera);
    };
  }
  unico.world = world;
}
