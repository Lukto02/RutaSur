// Herramientas para armar los lugares hechos a mano: lotes de geometría con color por vértice que terminan en una sola malla
// por material. Anda en node (las pruebas cuentan triángulos sin navegador).
//   k.cerca / k.lejos: Lote completo y Lote de lejos (caja o silueta: a lo sumo 1.500 triángulos y un solo dibujo).
//   lote.caja(x, y, z, w, h, d, color, o)      y: la base; o: { giro (grados), foco, mat }
//   lote.cilindro(x, y, z, r0, r1, h, color, o)     r0 abajo, r1 arriba; o.lados (12)
//   lote.torno(x, y, z, [[r, y], ...], color, o)    perfil girado, siempre de abajo hacia arriba (si no, sale dado vuelta)
//   lote.prisma([[x, z], ...], y, h, color, o)      planta cualquiera levantada
//   lote.malla(BufferGeometry, color, o)            lo que haga falta de three.js; o: { x, y, z, giro, escala }
//   lote.cartel(texto, x, y, z, w, h, o)            letras sobre un rectángulo que mira a -z (sin textura en node)
// mat: "mate" (el de siempre), "vidrio" (oscuro, prende ventanas de noche), "luz" (faroles y letras luminosas).
//      "ladrillo": como mate, con las hiladas dibujadas por píxel.
//      "suelo": pisos con dibujo por píxel (SOLADO), en metros del lugar; ahí `foco` es el solado y no alumbra.
// foco: 0 a 1, cuánto lo iluminan los reflectores de noche. No hay luces de verdad: es emisión en el sombreador.
import { panos } from "../barrios/panos.js";
import * as T from "three";
import { NIGHT } from "../vehiculos/models.js";
import { conCine } from "../graficos/cine.js";
import { floorLamps } from "../cielo/daylight.js";
import { reflejoCine } from "../barrios/vidrios.js";

const V = new T.Vector3(),
  C = new T.Color();
function material(o, noche) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.hitoNoche = NIGHT;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float foco; varying float vFoco;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vFoco=foco;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float hitoNoche; varying float vFoco;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vFoco*hitoNoche*" + noche + ";");
  };
  m.customProgramCacheKey = () => "hito" + noche;
  return m;
}
/** Solados del material "suelo" (van en `foco`). Los dameros A y B, girados como las diagonales de la plaza de Escobar. */
export const SOLADO = { pasto: 0, grava: 1, gris: 2, dameroA: 3, dameroB: 4, dameroZ: 5, losa: 6, follaje: 7 };
function suelo() {
  // A dos caras: las hojas ("follaje") son de un triángulo solo. El revés lleva la misma luz, si no salían negras de abajo.
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, shadowSide: T.BackSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -5 }); // corrido: sin ortofoto, el verde del parque está unos cm abajo y desde lejos se mezclaban
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float foco; varying float vFoco; varying vec3 vPiso;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vFoco=foco; vPiso=position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
varying float vFoco; varying vec3 vPiso;
float azarP(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*43.7); }
float ruidoP(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(azarP(i),azarP(i+vec2(1,0)),f.x),mix(azarP(i+vec2(0,1)),azarP(i+1.),f.x),f.y); }
float juntaP(vec2 q,float lado,float ancho,float px){ vec2 d=abs(fract(q/lado+.5)-.5)*lado; float a=max(ancho,px); return (1.-smoothstep(a*.5,a*1.2,min(d.x,d.y)))*min(1.,ancho/a); }`)
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n if(vFoco>6.5&&!gl_FrontFacing) normal=-normal;")
      .replace("#include <color_fragment>", `#include <color_fragment>
{ int c=int(vFoco+.5); vec2 q=vPiso.xz+200.; float px=max(length(dFdx(q)),length(dFdy(q))), fino=1.-smoothstep(.03,.25,px); vec3 k=diffuseColor.rgb;
  if(c==0){ float g=ruidoP(q*.16)*.5+ruidoP(q*.7)*.5; k*=.72+.5*g; k=mix(k,k*vec3(1.35,1.12,.8),smoothstep(.55,.9,ruidoP(q*.31+9.))*.45); k*=mix(1.,.72+.56*ruidoP(q*vec2(31.,27.)),fino); k*=mix(1.,.88+.24*ruidoP(q*4.3),1.-smoothstep(.2,1.,px)); }
  else if(c==1){ vec2 g=q*15.,n=floor(g); float d1=9.,d2=9.,t=.5; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 m=n+vec2(i,j); vec2 r=m+.2+.6*vec2(azarP(m),azarP(m+37.))-g; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; t=azarP(m+71.); } else d2=min(d2,d); } k*=mix(1.,(.72+.56*t)*mix(.5,1.08,smoothstep(.02,.22,sqrt(d2)-sqrt(d1))),fino)*(.85+.3*ruidoP(q*.8)); }
  else if(c==7){ vec2 h=vec2(vPiso.x+vPiso.z,vPiso.y*1.3+vPiso.x*.4-vPiso.z*.3); k*=mix(1.,.35+.75*ruidoP(h*31.)+.55*ruidoP(h*14.+7.),1.-smoothstep(.04,.3,px))*(.8+.4*ruidoP(h*2.7)); }
  else { if(c==3) q=mat2(.6,-.8,.8,.6)*q; if(c==4) q=mat2(.57,.82,-.82,.57)*q;
    vec2 t=floor(q/.4);
    if(c>=3&&c<=5){ vec2 d=floor(t*.5); float b=mod(d.x+d.y,2.); k=mix(k,vec3(.16,.09,.08),b*.3); if(mod(t.x,4.)==0.&&mod(t.y+t.x*.5,4.)==0.) k=mix(k,vec3(.36,.31,.27),.7*mix(1.,.4,smoothstep(.3,1.2,px))); }
    k*=.9+.2*mix(.5,azarP(t),fino)+.12*(ruidoP(q*.5)-.5);
    k*=1.-.4*juntaP(q,.4,.012,px); k*=1.-.12*juntaP(q,.1,.02,px)*fino;
    if(c==6) k*=1.-.45*juntaP(q,3.,.035,px); }
  diffuseColor.rgb=k; }`);
  };
  m.customProgramCacheKey = () => "hito-suelo";
  return m;
}
// Ladrillo visto: hiladas de 7,5 cm trabadas que se funden de lejos, con manchones de tono. El color es el del vértice.
function ladrillo() {
  const m = material({}, "0.55*vec3(1.,.86,.66)"),
    antes = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    antes(s);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vLad; varying vec3 vLadN;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vLad=position; vLadN=normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vLad; varying vec3 vLadN;\nfloat azarL(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*43.7); }").replace("#include <color_fragment>", `#include <color_fragment>
{ vec2 q=vec2(dot(vLad.xz,vec2(-vLadN.z,vLadN.x))+200.,vLad.y+9.), b=q/vec2(.25,.075); b.x+=.5*mod(floor(b.y),2.);
  float px=max(length(dFdx(q)),length(dFdy(q))), fino=1.-smoothstep(.012,.05,px); vec2 f=fract(b), g=q/vec2(2.3,1.1), i=floor(g), u=fract(g); u*=u*(3.-2.*u);
  float mancha=mix(mix(azarL(i),azarL(i+vec2(1.,0.)),u.x),mix(azarL(i+vec2(0.,1.)),azarL(i+1.),u.x),u.y);
  diffuseColor.rgb*=.86+.24*mancha;
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*(.72+.5*azarL(floor(b))),vec3(.36,.3,.25),max(step(f.x,.05),step(f.y,.15))*.75),fino); }`);
  };
  m.customProgramCacheKey = () => "hito-ladrillo";
  return m;
}
export const MATERIALES = {
  ladrillo: ladrillo(),
  suelo: floorLamps(suelo(), { cesped: false }), // de noche recibe los charcos de luz de los faroles
  mate: material({}, "0.55*vec3(1.,.86,.66)"),
  vidrio: conCine(material({}, "vec3(2.6,2.1,1.3)"), reflejoCine, "vidrio"), // en Ultra refleja el cielo
  luz: material({}, "vec3(1.6,1.4,1.05)"),
};

export class Lote {
  constructor() {
    this.partes = new Map(); // mat → { pos, nor, col, foco }
    this.carteles = [];
  }
  get triangulos() {
    let n = this.carteles.length * 2;
    for (const p of this.partes.values()) n += p.pos.length / 9;
    return n;
  }
  get dibujos() {
    return this.partes.size + this.carteles.length;
  }
  malla(geo, color, { x = 0, y = 0, z = 0, giro = 0, escala = 1, mat = "mate", foco = 0 } = {}) {
    if (!MATERIALES[mat]) throw Error("material desconocido: " + mat);
    if (!this.partes.has(mat)) this.partes.set(mat, { pos: [], nor: [], col: [], foco: [] });
    const p = this.partes.get(mat),
      g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    const a = (-giro * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a),
      { position: P, normal: N } = g.attributes;
    C.set(color);
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i).multiplyScalar(escala);
      p.pos.push(x + V.x * c + V.z * s, y + V.y, z - V.x * s + V.z * c);
      V.fromBufferAttribute(N, i);
      p.nor.push(V.x * c + V.z * s, V.y, -V.x * s + V.z * c);
      p.col.push(C.r, C.g, C.b);
      p.foco.push(foco);
    }
    if (g !== geo) g.dispose();
    geo.dispose();
    return this;
  }
  caja(x, y, z, w, h, d, color, o) {
    return this.malla(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, { ...o, x, y, z });
  }
  cilindro(x, y, z, r0, r1, h, color, { lados = 12, ...o } = {}) {
    return this.malla(new T.CylinderGeometry(r1, r0, h, lados).translate(0, h / 2, 0), color, { ...o, x, y, z });
  }
  torno(x, y, z, perfil, color, { lados = 16, ...o } = {}) {
    return this.malla(new T.LatheGeometry(perfil.map(([r, h]) => new T.Vector2(r, h)), lados), color, { ...o, x, y, z });
  }
  prisma(planta, y, h, color, o) {
    const f = new T.Shape(planta.map(([x, z]) => new T.Vector2(x, -z)));
    return this.malla(new T.ExtrudeGeometry(f, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), color, { ...o, y });
  }
  cartel(texto, x, y, z, w, h, { giro = 0, fondo = null, color = "#fff", fuente = "700 90px sans-serif", luz = 0 } = {}) {
    this.carteles.push({ texto, x, y, z, w, h, giro, fondo, color, fuente, luz });
    return this;
  }
  /** Las mallas terminadas. sombra: si la hacen y la reciben. */
  mallas(sombra) {
    const out = [];
    for (const [mat, p] of this.partes) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p.pos, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(p.nor, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(p.col, 3));
      g.setAttribute("foco", new T.Float32BufferAttribute(p.foco, 1));
      g.computeBoundingSphere();
      const m = new T.Mesh(g, MATERIALES[mat]);
      m.castShadow = m.receiveShadow = sombra;
      out.push(m);
    }
    if (this.panos) out.push(panos(this.panos, { sombra }));
    if (typeof document !== "undefined")
      for (const q of this.carteles) {
        const W = Math.min(512, Math.round((128 * q.w) / q.h)),
          lienzo = Object.assign(document.createElement("canvas"), { width: W, height: 128 }),
          t = lienzo.getContext("2d");
        if (q.fondo) (t.fillStyle = q.fondo), t.fillRect(0, 0, W, 128);
        t.font = q.fuente;
        t.textAlign = "center";
        t.textBaseline = "middle";
        t.fillStyle = q.color;
        t.fillText(q.texto, W / 2, 68, W - 12);
        const map = new T.CanvasTexture(lienzo);
        map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = 4;
        const m = new T.Mesh(new T.PlaneGeometry(q.w, q.h), new T.MeshLambertMaterial({ map, transparent: !q.fondo, alphaTest: q.fondo ? 0 : 0.4, emissive: q.luz ? 0xffffff : 0, emissiveMap: q.luz ? map : null, emissiveIntensity: q.luz }));
        m.position.set(q.x, q.y, q.z);
        m.rotation.y = Math.PI - (q.giro * Math.PI) / 180;
        m.userData.cartel = true;
        out.push(m);
      }
    return out;
  }
}
// Topes por lugar: la placa es una Intel integrada.
export const TOPE = { triangulos: 30000, dibujos: 6, lejosTriangulos: 1500, lejosDibujos: 1 };
export const nuevoKit = (hito, altura = () => 0) => ({ cerca: new Lote(), lejos: new Lote(), hito, altura });
