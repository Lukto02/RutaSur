// Relieve lejano por niveles: de donde terminan las teselas del juego hasta 25 km en Ultra (`lejos`, graficos.js). Trozos de un árbol
// de cuatro hijos (lod-malla.js): celdas de ~32 m hasta ~6 km y del doble cada vez que se duplica la distancia, con la foto
// Sentinel-2, el agua del mapa y el monte (cobertura) hasta 4,5 km. Los arma lod.worker.js; acá se eligen, se suben a la placa
// de a uno por cuadro y se sueltan.
//
// Es un ShaderMaterial y no un Lambert: toma el sol y el cielo de la escena, pero no las luces de la calle (nada de eso llega a 1 km),
// y así no se recompila cuando cambian de noche.
import { mesActual } from "./geologia.js";
import * as T from "three";
import { DEM_SOURCES } from "./dem.js";
import { VELO_GLSL } from "./aire.js";
import { nightUniforms } from "../cielo/daylight.js";
import { rainUniforms } from "../cielo/rain.js";
import { CELDAS, clave, contorno, elige, fundido, grilla, indices, lado, LADO } from "./lod-malla.js";

// ------------------------------------------------------------------ bruma
// La niebla de la escena (FogExp2) crece con el cuadrado de la distancia: con la densidad que hace falta para que se lea el aire a 1 km,
// a 4 km no queda nada. Con el relieve lejano la densidad va en negativo (al cuadrado da lo mismo) y eso le pone un techo que sube
// despacio: 0,2 a 2 km, 0,4 a 10 y 0,6 a 25. Con niebla o lluvia (densidad alta) el techo se va. Lo lee cualquier material de la
// escena por el trozo de three, así que el borde entre las teselas y el relieve lejano no se nota.
export const BRUMA = `
${VELO_GLSL}
vec4 brumaLejos(vec3 color,float densidad,float d){
  float r=abs(densidad),f=1.-exp(-r*r*d*d);
  if(densidad<0.){
    float techo=(.16+.6*(1.-exp(-d/18000.)))*clamp(r/.00032,.7,1.);
    f=min(f,mix(techo,1.,smoothstep(.0009,.002,r)));
    // El aire de lejos azula.
    color*=mix(vec3(1.),vec3(.62,.78,.95),smoothstep(300.,4500.,d)*(1.-smoothstep(.0009,.002,r)));
  }else{
    // Sin relieve por niveles (Alta para abajo), el mismo techo que la malla lejana de horizon.js: sin él la ladera de una tesela a 2 km
    // quedaba blanca y el cerro de atrás, más oscuro (RN 38, RP 65). Baja con la densidad, que en aire seco es menor (region.air).
    float cerrada=smoothstep(.0012,.003,r);
    f=min(f,mix(max((.5+.38*(1.-exp(-d/15000.)))*pow(clamp(r/.0009,.35,1.),1.6),veloAire(d,clamp(r/.0009,.4,1.))),1.,cerrada));
    color*=mix(vec3(1.),vec3(.62,.78,.95),smoothstep(1500.,6000.,d)*(1.-cerrada));
  }
  return vec4(color,f);
}`;
T.ShaderChunk.fog_pars_fragment = T.ShaderChunk.fog_pars_fragment.replace("uniform float fogDensity;", "uniform float fogDensity;" + BRUMA);
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		vec4 fogLejos = brumaLejos( fogColor, fogDensity, vFogDepth );
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogLejos.rgb, fogLejos.a );
	#else
		gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, smoothstep( fogNear, fogFar, vFogDepth ) );
	#endif
#endif
`;

// ------------------------------------------------------------------ materiales
const RECTAS = 25,
  comun = {
    solDir: { value: new T.Vector3(0, 1, 0) },
    solLuz: { value: new T.Color() },
    cieloLuz: { value: new T.Color() },
    pisoLuz: { value: new T.Color() },
    nieblaColor: { value: new T.Color() },
    nieblaDensidad: { value: 0.0003 },
    cieloBajo: { value: new T.Vector3(0.24, 0.48, 1.05) },
    cieloMedio: { value: new T.Vector3(0.075, 0.25, 0.85) },
    wet: rainUniforms.wet,
    teselas: { value: Array.from({ length: RECTAS }, () => new T.Vector4(0, 0, -1, -1)) },
  },
  LUZ = `
uniform vec3 solDir,solLuz,cieloLuz,pisoLuz,nieblaColor; uniform float nieblaDensidad,wet;${BRUMA}
vec3 conBruma(vec3 c,float d){ vec4 b=brumaLejos(nieblaColor,nieblaDensidad,d); return mix(c,b.rgb,b.a); }`;
const suelo = new T.ShaderMaterial({
  name: "relieve lejano",
  uniforms: {
    ...comun,
    mapa: { value: null },
    mapaArriba: { value: null },
    arriba: { value: new T.Vector3(0, 0, 1) }, // corrimiento y escala de la uv en la foto del nivel de arriba
    medida: { value: new T.Vector4() }, // lado (m), falda (m), y entre qué distancias se funde con el de arriba
    nace: { value: 0 },
    tapa: { value: 0 },
  },
  vertexShader: `
attribute vec2 alt; attribute vec4 nor;
uniform vec4 medida; uniform float nace;
varying vec2 vUv; varying vec3 vPos,vNor; varying float vFunde,vLejos;
void main(){
  vUv=position.xy/${CELDAS}.;
  vec4 w=modelMatrix*vec4(vUv.x*medida.x,0.,vUv.y*medida.x,1.);
  float d=distance(cameraPosition.xz,w.xz);
  vFunde=max(smoothstep(medida.z,medida.w,d),nace);
  // Curvatura de la Tierra con refracción normal: d² / (2 · 6.371 km) · 0,87.
  w.y+=mix(alt.x,alt.y,vFunde)-position.z*medida.y-d*d/14.65e6;
  vec2 n=mix(nor.xy,nor.zw,vFunde);
  vNor=vec3(n.x,sqrt(max(0.,1.-dot(n,n))),n.y);
  vPos=w.xyz;
  vec4 v=viewMatrix*w;
  vLejos=-v.z;
  gl_Position=projectionMatrix*v;
}`,
  fragmentShader: `
uniform sampler2D mapa,mapaArriba; uniform vec3 arriba,cieloBajo,cieloMedio; uniform float tapa; uniform vec4 teselas[${RECTAS}];
varying vec2 vUv; varying vec3 vPos,vNor; varying float vFunde,vLejos;${LUZ}
float azar(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ruido(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(azar(i),azar(i+vec2(1,0)),f.x),mix(azar(i+vec2(0,1)),azar(i+1.),f.x),f.y); }
void main(){
  vec4 c=mix(texture2D(mapa,vUv),texture2D(mapaArriba,arriba.xy+vUv*arriba.z),vFunde);
  if(tapa>0.) for(int k=0;k<${RECTAS};k++){ vec4 r=teselas[k]; if(vPos.x>r.x&&vPos.x<r.z&&vPos.z>r.y&&vPos.z<r.w) discard; }
  vec3 N=normalize(vNor);
  // La foto tiene 8 m por píxel: cerca, manchas de matas y piedras.
  float cerca=1.-smoothstep(1800.,4500.,vLejos);
  if(cerca>0.) c.rgb*=1.+cerca*(.34*ruido(vPos.xz/11.)+.2*ruido(vPos.xz/27.+7.)-.27)*(1.-c.a);
  vec3 luz=solLuz*max(dot(N,solDir),0.)+mix(pisoLuz,cieloLuz,.5*N.y+.5);
  vec3 col=c.rgb*(1.-.3*wet*(1.-c.a))*luz*.31831;
  if(c.a>.01){
    // El agua de lejos (agua-vista.js, con las olas ya promediadas): su color y el cielo, más cuanto más al ras.
    vec3 V=normalize(cameraPosition-vPos);
    // Turbia (marrón: el Paraná, el Plata): refleja menos cielo y más cálido, igual que de cerca.
    float turbia=smoothstep(.005,.04,c.r-c.b),nv=max(V.y,0.);
    nv=mix(nv,sqrt(nv*nv+.055),turbia);
    float F=min(.02+.98*pow(1.-nv,5.),.6)*.9,arr=nv*.5+.12;
    vec3 cielo=mix(cieloBajo,cieloMedio,smoothstep(0.,.28,arr));
    cielo=mix(cielo,dot(cielo,vec3(.3,.59,.11))*vec3(.93,1.,1.08),.5);
    cielo=mix(cielo,dot(cielo,vec3(.3,.59,.11))*vec3(.9,.96,1.03),turbia);
    vec3 H=normalize(solDir+V);
    col=mix(col,c.rgb*luz*.31831*(1.-F)+cielo*F*.82+solLuz*.02*pow(max(H.y,0.),60.),smoothstep(.25,.75,c.a));
  }
  gl_FragColor=vec4(conBruma(col,vLejos),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
});
suelo.fog = false;

// Matas de copas: una tarjeta que mira a la cámara, con el contorno pintado acá (izquierda, frondosa; derecha, en punta).
function copas() {
  const S = 128,
    c = document.createElement("canvas"),
    x = c.getContext("2d");
  c.width = 2 * S;
  c.height = S;
  let q = 977;
  const r = () => (q = (q * 16807) % 2147483647) / 2147483647,
    hoja = (px, py, w, claro) => {
      x.fillStyle = `rgba(${claro},${claro},${claro},.92)`;
      x.beginPath();
      x.ellipse(px, py, w, w * (0.6 + 0.4 * r()), r() * 3.2, 0, 6.3);
      x.fill();
    };
  // Frondosa: cinco copas de distinto alto que se pisan; más oscura abajo.
  for (const [cx, alto, ancho] of [[26, 0.72, 25], [100, 0.66, 26], [62, 0.95, 29], [43, 0.84, 22], [84, 0.82, 23]])
    for (let k = 0; k < 420; k++) {
      const a = r() * 6.283,
        d = Math.sqrt(r()),
        ry = (alto * S) / 2,
        px = cx + Math.cos(a) * d * ancho,
        py = S - ry + Math.sin(a) * d * ry;
      if (px > 2 && px < S - 2) hoja(px, Math.min(S - 1, py), 2 + 3 * r(), Math.round(95 + 125 * (1 - py / S) + 35 * r()));
    }
  // En punta: siete conos.
  for (const [cx, alto] of [[14, 0.7], [118, 0.66], [32, 0.86], [98, 0.9], [50, 0.98], [80, 0.8], [65, 0.92]])
    for (let k = 0; k < 330; k++) {
      const h = r() ** 1.5,
        w = 15 * (1 - h) + 1.5,
        px = S + cx + (r() * 2 - 1) * w,
        py = S - h * alto * S;
      if (px > S + 2 && px < 2 * S - 2) hoja(px, py, 1.5 + 2 * r(), Math.round(85 + 105 * h + 40 * r()));
    }
  const t = new T.CanvasTexture(c);
  t.anisotropy = 2;
  return t;
}
const arbol = new T.ShaderMaterial({
  name: "monte lejano",
  alphaToCoverage: true,
  uniforms: { ...comun, copas: { value: null }, alcance: { value: 4500 }, crece: { value: 1 }, desde: { value: 0 } },
  vertexShader: `
attribute vec3 sitio; attribute vec4 tinte; attribute vec2 porte;
uniform float alcance,crece,desde;
varying vec2 vUv,vDib; varying vec3 vTinte,vLado; varying float vLejos;
void main(){
  vec4 w=modelMatrix*vec4(sitio,1.);
  vec2 q=cameraPosition.xz-w.xz; float d=length(q); q/=max(d,.01);
  // Se achican de a una antes de irse; entran de a una entre 800 y 1300 m, esté o no cargada la tesela.
  float corte=alcance*(1.-.5*tinte.a),k=(1.-smoothstep(corte*.86,corte,d))*crece*smoothstep(desde+300.*tinte.a,desde+300.*tinte.a+200.,d);
  float alto=porte.x*25.5,ancho=max(23.,alto*1.5);
  vec3 lado=vec3(q.y,0.,-q.x);
  w.xyz+=lado*position.x*ancho*mix(.6,1.,k)*step(.001,k)+vec3(0.,(position.y*alto*1.08-.8)*k-d*d/14.65e6-(1.-k)*2.,0.);
  vUv=vec2(position.x+.5,position.y);
  float da=step(.5,fract(sitio.x*.37));
  vDib=vec2((mix(vUv.x,1.-vUv.x,da)+step(.5,porte.y))*.5,vUv.y);
  vTinte=tinte.rgb*tinte.rgb*(.3*tinte.rgb+.7)*(.86+.34*fract(sitio.z*.71));
  vLado=lado;
  vec4 v=viewMatrix*w; vLejos=-v.z;
  gl_Position=projectionMatrix*v;
}`,
  fragmentShader: `
uniform sampler2D copas; varying vec2 vUv,vDib; varying vec3 vTinte,vLado; varying float vLejos;${LUZ}
void main(){
  vec4 t=texture2D(copas,vDib);
  if(t.a<.3) discard;
  // Lejos el promedio de la textura adelgaza la mata: se compensa.
  float a=clamp((t.a-.3)*2.2,0.,1.);
  vec3 N=normalize(vLado*(vUv.x-.5)*1.5+vec3(0.,.25+.9*vUv.y,0.)+cross(vLado,vec3(0.,1.,0.))*-.45);
  vec3 luz=solLuz*(.18+.82*max(dot(N,solDir),0.))+mix(pisoLuz,cieloLuz,.5*N.y+.5);
  gl_FragColor=vec4(conBruma(vTinte*t.r/max(t.a,.3)*1.55*(1.-.2*wet)*luz*.31831,vLejos),a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
});
arbol.fog = false;

// ------------------------------------------------------------------ trozos
const REFLEJO = new T.Color();
const EN_CURSO = 6, // pedidos a la vez
  GUARDADOS = 25, // los que no se usan y quedan por si se vuelve
  MONTE = 4500, // m
  // Desde acá entran las matas. Depende sólo de la distancia: cuando miraba si la tesela estaba cargada, el borde entre una
  // cargada y otra que no se veía como una línea recta de monte (Siete Lagos).
  DENTRO = 800;
const nada = () => {};
/** Suelta el arreglo de la página cuando ya está en la placa. */
const suelta = function () {
  this.array = null;
};
export class Lejos {
  /** crea(): el trabajador (las pruebas ponen otro). */
  constructor(scene, { crea = () => new Worker(new URL("./lod.worker.js", import.meta.url), { type: "module" }), fuentes = DEM_SOURCES } = {}) {
    this.scene = scene;
    this.crea = crea;
    this.fuentes = fuentes;
    this.trozos = new Map(); // clave → { estado, malla, monte, tex, ... }
    this.radio = 0;
    this.lista = false;
    this.id = 0;
    this.enCurso = new Map();
    this.llegadas = [];
    this.fallas = new Map();
    this.previa = null; // el mundo al que se viaja y lo suyo que ya llegó
    this.turno = 0;
  }
  get activo() {
    return this.radio > 0;
  }
  arranca() {
    if (this.group) return;
    this.pos = new T.BufferAttribute(grilla(), 3);
    this.idx = new T.BufferAttribute(indices(), 1);
    this.plano = new T.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3);
    this.planoIdx = new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
    arbol.uniforms.copas.value ??= copas();
    arbol.side = T.DoubleSide;
    this.group = new T.Group();
    this.group.name = "relieve lejano";
    this.group.matrixAutoUpdate = false;
    // Dos mallas vacías: al sumarse el grupo a la escena, main.js compila de fondo sus dos programas.
    for (const m of [suelo, arbol]) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", this.plano);
      g.setDrawRange(0, 0);
      const x = new T.Mesh(g, m);
      x.frustumCulled = false;
      x.raycast = nada;
      this.group.add(x);
    }
    this.scene.add(this.group);
    this.worker = this.crea();
    this.apuro = false;
    this.worker.onmessage = ({ data }) => this.llega(data);
    this.worker.onerror = (e) => console.warn("relieve lejano", e.message);
    this.worker.postMessage({ fuentes: this.fuentes, mes: mesActual() });
  }
  /** Radio en metros; 0 lo apaga y suelta todo. */
  pon(radio) {
    if (radio === this.radio) return;
    this.radio = radio;
    if (!radio) this.dispose();
  }
  dispose() {
    for (const k of [...this.trozos.keys()]) this.tira(k);
    this.worker?.terminate();
    this.worker = null;
    this.group?.removeFromParent();
    this.group?.children.forEach((m) => m.geometry.dispose());
    this.group = null;
    this.enCurso.clear();
    this.llegadas.length = 0;
    this.fallas.clear();
    this.previa = null;
    this.lista = false;
    this.de = null;
  }
  tira(k) {
    const t = this.trozos.get(k);
    if (!t) return;
    this.trozos.delete(k);
    for (const m of [t.malla, t.monte]) if (m) (m.removeFromParent(), m.geometry.dispose());
    t.tex?.dispose();
  }
  llega(data) {
    const k = this.enCurso.get(data.id),
      P = this.previa,
      mio = P && data.id >= P.id; // de los pedidos para el mundo que viene
    if (data.monte !== undefined) {
      // El monte llega después que su trozo.
      if (data.monte?.sitio.length) (mio ? P.monte : this.llegadas).push(data);
      return;
    }
    if (k === undefined) return;
    this.enCurso.delete(data.id);
    if (data.error) {
      const n = (this.fallas.get(k)?.n || 0) + 1;
      this.fallas.set(k, { n, hasta: performance.now() + Math.min(60000, 3000 * 2 ** n) });
      if (mio) this.adelanta();
      return;
    }
    this.fallas.delete(k);
    if (mio) {
      P.suelo.set(k, { ...data, clave: k });
      this.adelanta();
    } else this.llegadas.push({ ...data, clave: k });
  }
  /** Al empezar un viaje: se arma lo del mundo que viene mientras cargan sus teselas. null: el viaje se dejó. */
  prepara(world) {
    this.previa = null;
    if (!world || !this.radio) return;
    this.arranca();
    this.fallas.clear();
    this.previa = { world, id: this.id + 1, suelo: new Map(), monte: [] };
    this.apura(true);
    this.adelanta();
  }
  adelanta() {
    const P = this.previa,
      w = P.world;
    if (w.dead) return void (this.previa = null);
    this.pide(elige(w.x, w.z, this.radio / w.size, (k) => P.suelo.has(k), () => false).pedir, w.size, () => false);
  }
  /** ¿Hay teselas del juego cargando? Las bajadas de lejos les dejan lugar (lod.worker.js). */
  apura(si) {
    if (this.apuro === si) return;
    this.apuro = si;
    this.worker.postMessage({ apuro: si });
  }
  /** Manda al trabajador lo que falta, de a EN_CURSO. */
  pide(lista, metros, ya) {
    const ahora = performance.now(),
      yendo = new Set(this.enCurso.values());
    for (const p of lista) {
      if (this.enCurso.size >= EN_CURSO) break;
      if (yendo.has(p.clave) || ya(p.clave) || this.fallas.get(p.clave)?.hasta > ahora) continue;
      const id = ++this.id;
      this.enCurso.set(id, p.clave);
      this.worker.postMessage({ id, z: p.z, x: p.x, y: p.y, metros });
    }
  }
  /** Una llegada a la placa: ~1 ms. */
  arma(data, metros) {
    if (data.monte) {
      // Un bucle y no un find: una función de acá adentro que nombre `data` la deja viva, con sus 300 KB, mientras viva onBeforeRender.
      let t = null;
      for (const q of this.trozos.values()) if (q.id === data.id) t = q;
      if (!t) return;
      const g = new T.InstancedBufferGeometry(),
        { sitio, tinte, porte } = data.monte;
      g.setAttribute("position", this.plano);
      g.setIndex(this.planoIdx);
      for (const [n, a, w, norm] of [["sitio", sitio, 3, false], ["tinte", tinte, 4, true], ["porte", porte, 2, true]]) g.setAttribute(n, new T.InstancedBufferAttribute(a, w, norm).onUpload(suelta));
      g.instanceCount = t.cuantas = tinte.length / 4;
      g.boundingSphere = new T.Sphere(new T.Vector3(t.metros / 2, (t.min + t.max) / 2, t.metros / 2), Math.hypot(t.metros * 0.72, (t.max - t.min) / 2 + 30));
      const m = (t.monte = new T.Mesh(g, arbol));
      m.raycast = nada;
      m.matrixAutoUpdate = false;
      m.matrix.copy(t.malla.matrix);
      m.matrixWorld.copy(m.matrix);
      m.visible = false;
      m.renderOrder = 1;
      t.crece = this.lista ? 0 : 1;
      m.onBeforeRender = () => {
        const u = arbol.uniforms;
        u.crece.value = t.crece;
        arbol.uniformsNeedUpdate = true;
      };
      this.group.add(m);
      return;
    }
    const [z, x, y] = data.clave.split("/").map(Number),
      S = lado(z) * metros,
      g = new T.BufferGeometry();
    g.setAttribute("position", this.pos);
    g.setAttribute("alt", new T.BufferAttribute(data.alt, 2).onUpload(suelta));
    g.setAttribute("nor", new T.BufferAttribute(data.nor, 4, true).onUpload(suelta));
    g.setIndex(this.idx);
    const falda = 40 * lado(z);
    g.boundingSphere = new T.Sphere(new T.Vector3(S / 2, (data.min + data.max - falda) / 2, S / 2), Math.hypot(S * 0.7072, (data.max - data.min + falda) / 2 + 50));
    const tex = new T.DataTexture(data.tex, data.px, data.px);
    tex.colorSpace = T.SRGBColorSpace;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    tex.onUpdate = () => {
      tex.image.data = null;
      tex.onUpdate = null;
    };
    const m = new T.Mesh(g, suelo),
      t = { id: data.id, z, x, y, malla: m, tex, min: data.min, max: data.max, metros, nace: this.lista ? 1 : 0, visto: this.turno };
    m.raycast = nada;
    m.matrixAutoUpdate = false;
    m.visible = false;
    m.renderOrder = -2;
    const medida = new T.Vector4(),
      arriba = new T.Vector3();
    m.onBeforeRender = () => {
      const u = suelo.uniforms,
        p = this.trozos.get(clave(z - 1, x >> 1, y >> 1)),
        [a, b] = fundido(z);
      // Sin el de arriba (o en el nivel más grueso) no hay con qué fundirse.
      u.mapa.value = tex;
      u.mapaArriba.value = p?.tex || tex;
      u.arriba.value = p ? arriba.set((x & 1) / 2, (y & 1) / 2, 0.5) : arriba.set(0, 0, 1);
      u.medida.value = medida.set(lado(z) * t.metros, falda, a * t.metros, b * t.metros);
      u.nace.value = t.nace;
      u.tapa.value = t.tapado ? 1 : 0;
      suelo.uniformsNeedUpdate = true;
    };
    this.trozos.set(data.clave, t);
    this.ubica(t);
    this.group.add(m);
    if (this.renderer?.initTexture) this.renderer.initTexture(tex);
  }
  ubica(t) {
    const w = this.de;
    t.metros = w.size;
    t.malla.matrix.makeTranslation((t.x * lado(t.z) - w.x) * w.size, 0, (t.y * lado(t.z) - w.z) * w.size);
    for (const m of [t.malla, t.monte]) if (m) (m.matrix.copy(t.malla.matrix), m.matrixWorld.copy(m.matrix));
  }
  /** En cada cuadro. camera, el mundo (world.js), hasta dónde llegan los árboles de las teselas, y los segundos del cuadro. */
  update(camera, world, limite, dt) {
    if (!this.radio) return;
    this.arranca();
    // Viajando: los pedidos son para el mundo que viene.
    if (this.previa?.world.dead) this.previa = null;
    if (this.previa && this.previa.world !== world) return;
    if (this.de !== world) {
      // Otro mundo: otro origen y otra escala. Lo de lejos se tira solo (elige); lo que sirve se corre.
      const vale = this.de && Math.abs(world.size / this.de.size - 1) < 1e-4;
      if (this.de && !vale) for (const k of [...this.trozos.keys()]) this.tira(k);
      this.de = world;
      for (const t of this.trozos.values()) this.ubica(t);
      this.lista = false;
      this.ultima = null;
      this.llegadas.length = 0;
      if (this.previa) this.llegadas.push(...this.previa.suelo.values(), ...this.previa.monte);
      this.previa = null;
    }
    this.apura(world.pending?.size > 0);
    const metros = world.size,
      u = world.x + camera.position.x / metros,
      v = world.z + camera.position.z / metros;
    this.turno++;
    // De a una por cuadro andando; de a cuatro mientras se carga.
    for (let k = 0; k < (this.lista ? 1 : 6) && this.llegadas.length; k++) {
      this.arma(this.llegadas.shift(), metros);
      this.ultima = null;
    }
    const n = world.tiles.size,
      a = this.ultima;
    if (!a || a.n !== n || Math.hypot(u - a.u, v - a.v) * metros > 25 || (this.turno & 31) === 0) {
      this.ultima = { u, v, n };
      const e = elige(u, v, this.radio / metros, (k) => this.trozos.has(k), (i, j) => world.tiles.has(i + "," + j));
      this.dibujar = e.dibujar;
      const van = new Set();
      for (const d of e.dibujar) {
        const t = this.trozos.get(d.clave);
        van.add(t);
        t.tapado = d.tapado;
      }
      for (const t of this.trozos.values()) t.malla.visible = van.has(t);
      for (const k of e.usados) {
        const t = this.trozos.get(k);
        if (t) t.visto = this.turno;
      }
      const armando = new Set(this.llegadas.map((l) => l.clave));
      this.pide(e.pedir, metros, (k) => armando.has(k));
      this.falta = e.pedir.filter((p) => !this.fallas.has(p.clave)).length;
      if (!this.falta && !this.llegadas.length) this.lista = true;
      // Lo que hace rato no se usa.
      const viejos = [...this.trozos].filter(([, t]) => t.visto < this.turno).sort((p, q) => p[1].visto - q[1].visto);
      for (let k = 0; k < viejos.length - GUARDADOS; k++) this.tira(viejos[k][0]);
    }
    // Lo recién llegado se despliega desde la forma del nivel de arriba; el monte crece.
    for (const t of this.trozos.values()) {
      if (t.nace > 0 && t.malla.visible) t.nace = Math.max(0, t.nace - dt / 1.2);
      if (!t.monte) continue;
      const S = metros,
        cx = Math.max(t.x * S - u * S, 0, u * S - (t.x + 1) * S),
        cy = Math.max(t.y * S - v * S, 0, v * S - (t.y + 1) * S),
        d = Math.hypot(cx, cy),
        visible = (t.monte.visible = d < MONTE && !(Math.hypot(Math.max(Math.abs(t.x * S - u * S), Math.abs((t.x + 1) * S - u * S)), Math.max(Math.abs(t.y * S - v * S), Math.abs((t.y + 1) * S - v * S))) < DENTRO));
      if (t.crece < 1 && visible) t.crece = Math.min(1, t.crece + dt / 1.5);
      // Las que se quedan hasta esta distancia van primero en la lista.
      t.monte.geometry.instanceCount = Math.ceil(t.cuantas * Math.min(1, Math.max(0, (1 - d / MONTE) * 2)));
    }
    let k = 0;
    const R = comun.teselas.value;
    for (const t of world.tiles.values()) if (k < RECTAS && Number.isFinite(t?.X)) R[k++].set(t.X, t.Z, t.X + metros, t.Z + metros);
    for (; k < RECTAS; k++) R[k].set(0, 0, -1, -1);
    arbol.uniforms.alcance.value = MONTE;
    arbol.uniforms.desde.value = Math.min(limite, DENTRO);
  }
  /** La luz de la escena: el sol, el hemisferio, la niebla y el cielo de main.js. */
  luz({ sun, hemi, fog, sky }) {
    if (sun) {
      comun.solDir.value.copy(sun.position).normalize();
      comun.solLuz.value.copy(sun.color).multiplyScalar(sun.visible === false ? 0 : sun.intensity);
    }
    if (hemi) {
      comun.cieloLuz.value.copy(hemi.color).multiplyScalar(hemi.intensity);
      comun.pisoLuz.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
      // El cielo que reflejan los demás materiales (scene.environment, el 0,2 de cine-post.js): sin él, la ladera a la sombra
      // era más oscura que la de la tesela de al lado.
      const k = 0.2 * Math.PI * (1 - 0.9 * (nightUniforms.night?.value || 0));
      comun.cieloLuz.value.add(REFLEJO.setRGB(0.9 * k, k, 1.12 * k));
      comun.pisoLuz.value.add(REFLEJO.setRGB(0.62 * k, 0.6 * k, 0.55 * k));
    }
    if (fog) {
      comun.nieblaColor.value.copy(fog.color);
      comun.nieblaDensidad.value = fog.density;
    }
    if (sky) {
      comun.cieloBajo.value.copy(sky.horizon.value);
      comun.cieloMedio.value.copy(sky.middle.value);
    }
  }
  /** Para medir: trozos vivos y MB en la placa. */
  get cuenta() {
    let monte = 0,
      vis = 0;
    for (const t of this.trozos.values()) ((monte += t.cuantas || 0), (vis += t.malla.visible));
    const n = this.trozos.size;
    return { trozos: n, visibles: vis, faltan: this.falta, matas: monte, MB: +((n * (256 * 256 * 4 * 1.33 + (LADO * LADO + contorno().length) * 12) + monte * 18) / 1e6).toFixed(1) };
  }
}
