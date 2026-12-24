// Cómo se ve la roca: los trozos de sombreador que comparten el suelo (world.js), las piedras y los afloramientos (montana-vista.js),
// así una piedra apoyada en un corte es de la misma roca que el corte. Los datos (tipo, colores, estratos, nieve), en geologia.js.
//
// Antes, pasando ~46° el suelo era un color con ruido: de cerca, plastilina. Ahora hay una textura de roca partida (bloques facetados,
// grietas y grano) puesta en los tres planos, con su relieve, y una columna de capas que buza y ondula: es la misma en toda la zona,
// así un estrato sigue de un corte al otro y en la ladera de enfrente. Las dos texturas llevan mipmaps: de lejos no titilan.
import * as T from "three";
import { BANDA, BUZ, COLUMNA, columnaDeCapas, enNumeros, LADERA_SUR, LARGO, lineaDeNieve, mesActual, VUELTA } from "./geologia.js";
import { dibujo } from "../graficos/graficos.js";
import { snowline } from "./nieve.js";

export const METROS = 9; // lo que tapa la textura de roca
/** Roca partida, n × n que se repite: r, g pendiente (a la derecha y arriba), b hueco (0) o al aire (1), a tono. */
export function texelesDeRoca(n = 512) {
  const alto = new Float32Array(n * n),
    tono = new Float32Array(n * n),
    luz = new Float32Array(n * n).fill(1);
  let s = 97;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // Tres tamaños de bloque (~1,8 m, 60 cm, 18 cm): cada celda es una cara plana, corrida e inclinada a su manera.
  for (const [c, peso, junta] of [[5, 1, 0.09], [15, 0.36, 0.1], [47, 0.09, 0.16]]) {
    const q = Array.from({ length: c * c }, () => [0.14 + 0.72 * r(), 0.14 + 0.72 * r(), r() - 0.5, (r() - 0.5) * 1.7, (r() - 0.5) * 1.7, r(), r()]);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        // Los bloques, más anchos que altos y con el borde quebrado por la capa anterior.
        const p = y * n + x,
          u = (x / n) * c + alto[p] * 0.25,
          v = (y / n) * c + tono[p] * 0.2,
          a = Math.floor(u),
          b = Math.floor(v);
        let d1 = 9,
          d2 = 9,
          m = null,
          o = null,
          du = 0,
          dv = 0;
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const k = q[((b + j + 2 * c) % c) * c + ((a + i + 2 * c) % c)],
              eu = u - a - i - k[0],
              ev = v - b - j - k[1],
              e = eu + 0.25 * ev,
              d = e * e + 1.69 * ev * ev;
            if (d < d1) (d2 = d1), (o = m), (d1 = d), (m = k), (du = eu), (dv = ev);
            else if (d < d2) (d2 = d), (o = k);
          }
        // Pocas juntas están abiertas; en las demás sólo cambia la cara.
        const abierta = Math.max(0, Math.min(1, ((((m[6] + o[6]) * 7.3) % 1) - 0.45) * 3)),
          borde = Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) / junta);
        alto[p] += (peso * (m[2] + m[3] * du + m[4] * dv - 0.45 * abierta * (1 - borde))) / 1.6;
        luz[p] *= 1 - (peso > 0.3 ? 0.75 : 0.45) * (0.15 + 0.85 * abierta) * (1 - borde) ** 2;
        tono[p] += (m[5] - 0.5) * peso * 0.7;
      }
  }
  const out = new Uint8Array(n * n * 4),
    at = (x, y) => alto[((y + n) % n) * n + ((x + n) % n)],
    k8 = (v) => Math.round(255 * Math.min(1, Math.max(0, v)));
  // La pendiente media de una cara ronda 0,5: con la altura en unidades de bloque grande (1,8 m).
  const k = (n / 5) * 0.5;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const p = y * n + x;
      out[4 * p] = k8(0.5 + 0.25 * k * (at(x + 1, y) - at(x - 1, y)));
      out[4 * p + 1] = k8(0.5 + 0.25 * k * (at(x, y + 1) - at(x, y - 1)));
      out[4 * p + 2] = k8(luz[p]);
      out[4 * p + 3] = k8(0.5 + 0.6 * tono[p] + 0.12 * (r() - 0.5));
    }
  return out;
}
const textura = (data, w, h) => {
  const t = new T.DataTexture(data, w, h);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  return t;
};
let texturas = null;
/** Los uniforms de las dos texturas (las mismas para todo el juego). */
export function uniformesDeRoca() {
  if (!texturas) {
    const col = Uint8Array.from(columnaDeCapas(), (v) => Math.round(255 * v));
    texturas = { rocaTex: { value: textura(texelesDeRoca(), 512, 512) }, rocaCol: { value: textura(col, COLUMNA, 1) },
      rocaEscalas: { get value() { return dibujo.chico < 1 ? 1 : 2; } } }; // Baja y Muy baja: un solo tamaño de bloque
  }
  return texturas;
}

const f = (v) => (Number.isInteger(v) ? v + "." : String(v));
/** rocaCara(p absoluto, normal, derivadas): color; deja en rocaG hacia dónde sube el relieve (mundo). */
export const ROCA_GLSL = `
uniform sampler2D rocaTex, rocaCol; uniform vec3 rocaO; uniform float rocaForma, rocaEscalas;
vec3 rocaG=vec3(0.);
float enCapa(vec3 q){ return q.y+q.x*${f(BUZ[0])}+q.z*${f(BUZ[1])}+14.*sin(q.x/170.)*cos(q.z/230.)+5.*sin((q.x+q.z)/71.); }
// est: cuánto se le ven los estratos. sucio: 0 a 1, chorreaduras.
vec3 rocaCara(vec3 q, vec3 N, vec3 dx, vec3 dy, vec3 c1, vec3 c2, float est){
  vec3 w=abs(N); w*=w; w*=w; w/=w.x+w.y+w.z; w=max(w-.12,0.); w/=w.x+w.y+w.z;
  // Lajas: bloques bajos y largos; columnas: parados.
  vec2 e=rocaForma<.5?vec2(1.):rocaForma<1.5?vec2(.62,1.25):vec2(1.25,.42);
  vec4 t=vec4(0.); vec3 g=vec3(0.); float lejos=0.;
  // Cada tamaño se va antes de medir pocos píxeles: de lejos se veía la cuadrícula de la textura. Quedan las capas.
  float px=length(abs(dx)+abs(dy));
  for(int k=0;k<2;k++){
    float s=k==0?${f(1 / METROS)}:${f(1 / (METROS * 5.7))},a=k==0?1.-smoothstep(.12,.5,px):.8*(1.-smoothstep(.7,2.6,px)); if(a<=0.||(k==1&&rocaEscalas<2.)) continue; vec2 m=e*s;
    lejos+=a;
    // Un plano que casi no pesa no se lee: en una cara cualquiera mandan uno o dos.
    if(w.x>0.){ vec4 A=textureGrad(rocaTex,q.zy*m,dx.zy*m,dy.zy*m); t+=A*w.x*a; g+=a*w.x*vec3(0.,A.g-.5,A.r-.5); }
    if(w.z>0.){ vec4 B=textureGrad(rocaTex,q.xy*m+.37,dx.xy*m,dy.xy*m); t+=B*w.z*a; g+=a*w.z*vec3(B.r-.5,B.g-.5,0.); }
    if(w.y>0.){ vec4 C=textureGrad(rocaTex,q.xz*s,dx.xz*s,dy.xz*s); t+=C*w.y*a; g+=a*w.y*vec3(C.r-.5,0.,C.g-.5); }
  }
  t=(t+vec4(.5,.5,.93,.54)*(1.8-lejos))/1.8;
  float h=enCapa(q),hx=dx.y+dot(dx.xz,vec2(${f(BUZ[0])},${f(BUZ[1])})),hy=dy.y+dot(dy.xz,vec2(${f(BUZ[0])},${f(BUZ[1])}));
  vec4 fina=textureGrad(rocaCol,vec2(h/${f(LARGO)}+(t.a-.5)*.004,.5),vec2(hx/${f(LARGO)},0.),vec2(hy/${f(LARGO)},0.));
  vec4 gruesa=textureGrad(rocaCol,vec2(h/${f(LARGO * 8)},.5),vec2(hx/${f(LARGO * 8)},0.),vec2(hy/${f(LARGO * 8)},0.));
  float parada=smoothstep(.02,.2,1.-abs(N.y));
  g.y+=(fina.g-.5)*1.7*est*parada;
  rocaG=g*2.;
  vec3 c=mix(c1,c2,clamp(mix(gruesa.a,fina.a,.4),0.,1.)*mix(.35,1.,est));
  c*=1.+est*((gruesa.r-.5)*.8+(fina.r-.5)*.75);
  c*=mix(1.,.35+.65*fina.b,est*parada);
  c*=(.1+.98*t.b)*(.5+.95*t.a);
  // Chorreaduras del agua y barniz oscuro, para abajo.
  float ch=.54; if(px<1.2&&est<1.) ch=textureGrad(rocaTex,vec2(q.x+q.z,q.y*.09)/13.,vec2(dx.x+dx.z,dx.y*.09)/13.,vec2(dy.x+dy.z,dy.y*.09)/13.).a;
  c*=1.-.38*mix(.12,smoothstep(.5,.72,ch),1.-smoothstep(.3,1.2,px))*parada*(1.-.5*est);
  return c;
}
`;
export const NIEVE_GLSL = `
uniform float nieveL;
float nieveH(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float nieveR(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(nieveH(i),nieveH(i+vec2(1,0)),f.x),mix(nieveH(i+vec2(0,1)),nieveH(i+1.),f.x),f.y); }
// Como nieve() de geologia.js, más las manchas chicas: el borde del manto es a parches, no una línea. Lejos, donde la mancha mide
// menos que un píxel, queda el promedio.
float nieveK(vec3 q, vec3 N, vec3 dx, vec3 dy){
  float h=q.y-nieveL+${f(LADERA_SUR * 1.4)}*N.z+45.*sin(q.x/210.+1.3*sin(q.z/330.))*cos(q.z/260.);
  if(h<-${f(BANDA)}) return 0.;
  float k=smoothstep(-${f(BANDA)},${f(BANDA)},h),cae=1.-smoothstep(.32,.5,1.-N.y);
  float px=length(abs(dx.xz)+abs(dy.xz)),ve=1.-smoothstep(1.,6.,px);
  if(ve>0.){
    float m=nieveR(q.xz/7.3)*.45+nieveR(q.xz/2.1+9.)*.33+nieveR(q.xz/.6)*.22*(1.-smoothstep(.1,.6,px))+.11*smoothstep(.1,.6,px);
    // La mitad más alta del ruido se tapa última.
    k=mix(k,smoothstep(m-.09,m+.09,k*1.3-.15),ve);
  }
  return k*cae;
}
`;
/** La normal con el relieve de la roca, para después de \`normal_fragment_maps\`. k: cuánto. */
export const RELIEVE_GLSL = `
 { vec3 rg=rocaG; if(dot(rg,rg)>1e-5){ vec3 rn=normalize((vec4(normal,0.)*viewMatrix).xyz); rg-=rn*dot(rg,rn);
   normal=normalize(normal-(viewMatrix*vec4(rg,0.)).xyz*1.1); } }
`;
// La nieve del mes y el origen de los metros absolutos (módulo VUELTA): uno para todo el mundo, lo pone world.js al arrancar.
export const nieveUniforms = { nieveL: { value: 9000 }, rocaO: { value: new T.Vector3() } };
export function ponerNieve(lat, x0, z0) {
  nieveUniforms.nieveL.value = lineaDeNieve(lat, mesActual(), snowline(lat));
  nieveUniforms.rocaO.value.set(((x0 % VUELTA) + VUELTA) % VUELTA, 0, ((z0 % VUELTA) + VUELTA) % VUELTA);
}
// ?montana=0: sin roca nueva ni piedras (para medir lo que cuestan).
export const PRENDIDA = !globalThis.location || new URLSearchParams(globalThis.location.search).get("montana") !== "0";
export const coloresDe = (geo) => {
  const v = enNumeros(geo);
  return { rocaA: new T.Color(v[0], v[1], v[2]), rocaB: new T.Color(v[3], v[4], v[5]), rocaK: new T.Vector3(v[6], PRENDIDA ? v[7] : 9, v[8]) };
};

/**
 * Material de las piedras y los afloramientos: roca con el mismo sombreador que el suelo. El color de la instancia trae el tono del
 * lugar (la foto); con la distancia cada una se hunde en el piso antes de cortarse. o: { geo, lejos: [desde, hasta] }.
 */
export function materialRoca({ geo, lejos, liso = false, clave = "" }) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: false });
  m.userData.local = true;
  m.customProgramCacheKey = () => "rocaSuelta" + clave;
  m.onBeforeCompile = (s) => {
    const { rocaA, rocaB, rocaK } = coloresDe(geo),
      corte = new T.Vector2();
    Object.assign(s.uniforms, uniformesDeRoca(), nieveUniforms, {
      rocaForma: { value: geo.forma }, rocaA: { value: rocaA }, rocaB: { value: rocaB }, rocaK: { value: rocaK },
      rocaLejos: { get value() { return corte.set(lejos[0], lejos[1]).multiplyScalar(dibujo.chico); } }, // con el corte de World.cull
    });
    s.vertexShader =
      "varying vec3 rocaP; varying vec3 rocaNo; uniform vec2 rocaLejos;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 { vec3 pie=instanceMatrix[3].xyz; float azar=fract(pie.x*.37+pie.z*.73);
   float van=1.-smoothstep(rocaLejos.x,rocaLejos.y,length(pie.xz-cameraPosition.xz)+(azar-.5)*(rocaLejos.y-rocaLejos.x)*.6);
   transformed*=van; }
 rocaP=(instanceMatrix*vec4(transformed,1.)).xyz; rocaNo=normalize(mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));`,
      );
    s.fragmentShader =
      "varying vec3 rocaP; varying vec3 rocaNo; uniform vec3 rocaA, rocaB, rocaK;\n" +
      ROCA_GLSL +
      NIEVE_GLSL +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#ifdef USE_COLOR
 vec3 tonoFoto=vColor.rgb;
#else
 vec3 tonoFoto=vec3(1.);
#endif
 { vec3 dx=dFdx(rocaP),dy=dFdy(rocaP),N=normalize(rocaNo);
   vec3 c=rocaCara(rocaP+rocaO,N,dx,dy,rocaA*tonoFoto,rocaB*tonoFoto,rocaK.x${liso ? "*.15" : ""});
   ${liso ? "rocaG*=.35;" : ""}
   float nv=nieveK(rocaP+rocaO,N,dx,dy); c=mix(c,vec3(.5,.53,.59),nv); rocaG*=1.-nv;
   diffuseColor.rgb=c; }`,
        )
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + RELIEVE_GLSL);
  };
  return m;
}
