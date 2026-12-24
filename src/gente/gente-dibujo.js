// La gente de gente.js, dibujada: figuras originales armadas por código (nadie en particular), instanciadas y con el paso
// en el sombreador. Dos mallas con el mismo material: la de cerca (~1500 triángulos, con sombra) y la de lejos (~500), así
// que son a lo sumo cuatro dibujos: cerca, lejos y la sombra de los de cerca en cada cascada (post.js).
//
// Todo lo opcional (mochila, bolsa, gorra, pollera, abrigo, pelo largo, paraguas) está en la geometría y cada persona dice
// qué lleva (`partes`): lo que no lleva se junta en un punto. Los colores van por persona; la geometría dice qué es cada
// cosa (`tono`) y qué hueso la mueve.
import * as T from "three";
import { floorLamps } from "../cielo/daylight.js";
import { VISTA } from "./gente.js";
import { PASO_GLSL } from "./paso.js";

const CERCA = 26; // m
const HUESO = { tronco: 0, musloI: 1, piernaI: 2, musloD: 3, piernaD: 4, brazoI: 5, manoI: 6, brazoD: 7, manoD: 8, cabeza: 9 };
const TONO = { piel: 0, arriba: 1, abajo: 2, pelo: 3, zapato: 4, cosas: 5, tela: 6, manga: 7, canilla: 8, camisa: 9, ojo: 10, cierre: 11 };
const PARTE = { largo: 1, pollera: 2, gorra: 3, mochila: 4, bolsa: 5, paraguas: 6, abrigo: 7, corto: 8, celular: 9, chaleco: 10 };

// Cuerpo de anillos: rings = [[x, y, z, rx, rz], ...] de abajo hacia arriba, n lados; tapas en las puntas.
class Molde {
  p = [];
  nm = [];
  h = [];
  pieza(pos, idx, hueso, tono, parte = 0) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const N = g.attributes.normal.array;
    for (const i of idx) {
      this.p.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);
      this.nm.push(N[3 * i], N[3 * i + 1], N[3 * i + 2]);
      this.h.push(hueso, tono, parte);
    }
  }
  tubo(rings, n, hueso, tono, parte = 0, tapas = 3) {
    const pos = [],
      idx = [];
    for (const [x, y, z, rx, rz] of rings)
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.5) / n) * 2 * Math.PI;
        pos.push(x + rx * Math.sin(a), y, z + rz * Math.cos(a));
      }
    for (let r = 0; r + 1 < rings.length; r++)
      for (let k = 0; k < n; k++) {
        const a = r * n + k,
          b = r * n + ((k + 1) % n);
        idx.push(a, b, b + n, a, b + n, a + n);
      }
    for (const [bit, r, up] of [[1, 0, 0], [2, rings.length - 1, 1]]) {
      if (!(tapas & bit)) continue;
      const c = pos.length / 3,
        [x, y, z] = rings[r];
      pos.push(x, y, z);
      for (let k = 0; k < n; k++) {
        const a = r * n + k,
          b = r * n + ((k + 1) % n);
        up ? idx.push(c, a, b) : idx.push(c, b, a);
      }
    }
    this.pieza(pos, idx, hueso, tono, parte);
  }
  // Caja con la tapa de arriba más chica (k) si hace falta.
  caja(x0, x1, y0, y1, z0, z1, hueso, tono, parte = 0, k = 1) {
    const mx = (x0 + x1) / 2,
      mz = (z0 + z1) / 2,
      v = [];
    for (const [y, s] of [[y0, 1], [y1, k]]) for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) v.push([mx + (x - mx) * s, y, mz + (z - mz) * s]);
    // Cada cara con sus vértices, para que queden planas.
    for (const f of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) this.pieza(f.flatMap((i) => v[i]), [0, 1, 2, 0, 2, 3], hueso, tono, parte);
  }
  geometria() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.nm, 3));
    g.setAttribute("hueso", new T.Float32BufferAttribute(this.h, 3));
    return g;
  }
}

/** Una persona de 1,74 m mirando a -z, con los pies en y = 0 y los brazos caídos. fina: la de cerca. */
export function figura(fina = true) {
  const m = new Molde(),
    H = HUESO,
    C = TONO,
    P = PARTE,
    n = fina ? 10 : 5,
    b = fina ? 7 : 4;
  const pick = (rings, k = 2) => (fina ? rings : rings.filter((_, i) => i === 0 || i === rings.length - 1 || i % k === 0));
  // Tronco: cadera, cintura, pecho, hombros.
  m.tubo(pick([[0, 0.8, 0.004, 0.06, 0.06], [0, 0.87, 0.005, 0.15, 0.104], [0, 0.92, 0.005, 0.163, 0.116], [0, 0.97, 0, 0.155, 0.108]]), n, H.tronco, C.abajo, 0, 1);
  m.tubo(pick([[0, 0.93, 0, 0.166, 0.118], [0, 1.06, -0.004, 0.148, 0.104], [0, 1.2, -0.004, 0.163, 0.116], [0, 1.32, 0, 0.18, 0.118], [0, 1.4, 0.004, 0.17, 0.1], [0, 1.45, 0.006, 0.12, 0.078], [0, 1.475, 0.006, 0.064, 0.062]]), n, H.tronco, C.arriba);
  m.tubo([[0, 1.45, 0.006, 0.05, 0.052], [0, 1.55, -0.004, 0.046, 0.05]], b, H.cabeza, C.piel, 0, 0);
  // Cabeza: mentón, pómulos, frente.
  m.tubo(
    pick([[0, 1.512, -0.03, 0.03, 0.036], [0, 1.535, -0.016, 0.054, 0.07], [0, 1.585, -0.004, 0.069, 0.089], [0, 1.64, 0, 0.074, 0.096], [0, 1.695, 0.004, 0.068, 0.09], [0, 1.735, 0.006, 0.043, 0.058]]),
    n, H.cabeza, C.piel,
  );
  // Pelo: un casco que baja por la nuca; el corto y el largo.
  const pelo = (parte, nuca, ancho) => {
    const pos = [],
      idx = [],
      R = fina ? 5 : 3,
      N = fina ? 14 : 7;
    for (let r = 0; r <= R; r++)
      for (let k = 0; k <= N; k++) {
        const a = (k / N) * 2 * Math.PI,
          c = Math.cos(a), // 1 en la nuca, -1 en la frente: la cara queda despejada hasta las orejas
          t = Math.min(1, Math.max(0, (c + 0.5) / 0.75)),
          y0 = 1.7 - (1.7 - nuca) * t * t * (3 - 2 * t),
          // De la punta a las sienes, derecho; de ahí para arriba, un domo por afuera del cráneo.
          q0 = Math.asin((Math.max(y0, 1.68) - 1.68) / 0.088),
          q = q0 + (Math.PI / 2 - q0) * (Math.max(0, r - 1) / (R - 1)),
          y = r ? 1.68 + 0.088 * Math.sin(q) : y0,
          w = r ? Math.cos(q) : Math.cos(q0);
        pos.push(0.082 * ancho * w * Math.sin(a), y, 0.006 + 0.107 * ancho * w * c);
      }
    for (let r = 0; r < R; r++)
      for (let k = 0; k < N; k++) {
        const a = r * (N + 1) + k;
        idx.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1);
      }
    m.pieza(pos, idx, H.cabeza, C.pelo, parte);
  };
  pelo(P.corto, 1.57, 1);
  pelo(P.largo, 1.41, 1.06);
  m.tubo([[0, 1.685, 0.004, 0.093, 0.118], [0, 1.74, 0.006, 0.086, 0.109], [0, 1.785, 0.008, 0.05, 0.064]], n, H.cabeza, C.cosas, P.gorra, 2);
  if (fina) {
    // Visera, nariz, ojos y cejas.
    m.caja(-0.055, 0.055, 1.687, 1.698, -0.19, -0.08, H.cabeza, C.cosas, P.gorra);
    m.tubo([[0, 1.598, -0.093, 0.014, 0.016], [0, 1.638, -0.09, 0.007, 0.01]], 4, H.cabeza, C.piel);
    for (const s of [-1, 1]) {
      m.caja(s * 0.027 - 0.011, s * 0.027 + 0.011, 1.64, 1.65, -0.0925, -0.08, H.cabeza, C.ojo);
      m.caja(s * 0.028 - 0.016, s * 0.028 + 0.016, 1.662, 1.668, -0.0925, -0.08, H.cabeza, C.pelo);
      m.tubo([[s * 0.074, 1.6, 0.006, 0.008, 0.016], [s * 0.08, 1.645, 0.01, 0.008, 0.02]], 4, H.cabeza, C.piel);
    }
    m.caja(-0.018, 0.018, 1.565, 1.57, -0.0885, -0.07, H.cabeza, C.ojo);
  }
  for (const s of [-1, 1]) {
    // Adelante es -z: la derecha, +x.
    const brazo = s < 0 ? H.brazoI : H.brazoD,
      mano = s < 0 ? H.manoI : H.manoD,
      muslo = s < 0 ? H.musloI : H.musloD,
      pierna = s < 0 ? H.piernaI : H.piernaD,
      x = (a) => s * a;
    m.tubo(pick([[x(0.226), 1.1, 0, 0.042, 0.045], [x(0.213), 1.22, 0, 0.047, 0.052], [x(0.193), 1.35, 0, 0.053, 0.06], [x(0.17), 1.42, 0.002, 0.045, 0.054], [x(0.125), 1.456, 0.004, 0.03, 0.045]]), b, brazo, C.arriba, 0, 2);
    m.tubo(pick([[x(0.235), 0.875, -0.012, 0.03, 0.033], [x(0.232), 1.0, -0.004, 0.037, 0.04], [x(0.226), 1.13, 0, 0.041, 0.044]]), b, mano, C.manga, 0, 2);
    m.tubo(fina ? [[x(0.236), 0.765, -0.03, 0.013, 0.026], [x(0.238), 0.82, -0.024, 0.02, 0.041], [x(0.24), 0.885, -0.012, 0.022, 0.027]] : [[x(0.236), 0.77, -0.028, 0.016, 0.034], [x(0.24), 0.885, -0.012, 0.022, 0.028]], fina ? 6 : 4, mano, C.piel);
    m.tubo(pick([[x(0.088), 0.46, -0.004, 0.056, 0.062], [x(0.088), 0.64, 0, 0.07, 0.078], [x(0.086), 0.82, 0.004, 0.083, 0.095], [x(0.08), 0.91, 0.004, 0.07, 0.085]]), b, muslo, C.abajo, 0, 3);
    if (s > 0) m.caja(0.198, 0.272, 0.74, 0.885, -0.08, -0.068, mano, C.ojo, P.celular);
    m.tubo(pick([[x(0.09), 0.07, 0.012, 0.041, 0.046], [x(0.09), 0.28, 0.012, 0.05, 0.058], [x(0.088), 0.4, 0.004, 0.051, 0.057], [x(0.088), 0.5, -0.004, 0.053, 0.059]]), b, pierna, C.canilla, 0, 2);
    // Zapato: capellada y suela.
    if (fina) {
      m.caja(x(0.09) - 0.044, x(0.09) + 0.044, 0, 0.055, -0.165, 0.075, pierna, C.zapato, 0, 0.9);
      m.caja(x(0.09) - 0.04, x(0.09) + 0.04, 0.05, 0.105, -0.075, 0.068, pierna, C.zapato, 0, 0.8);
    } else m.caja(x(0.09) - 0.043, x(0.09) + 0.043, 0, 0.085, -0.155, 0.07, pierna, C.zapato, 0, 0.8);
  }
  // Pollera, faldón del abrigo con su cierre.
  m.tubo([[0, 0.46, 0, 0.225, 0.2], [0, 0.7, 0, 0.195, 0.16], [0, 0.98, 0, 0.158, 0.112]], n, H.tronco, C.abajo, P.pollera, 0);
  m.tubo(pick([[0, 0.72, 0, 0.195, 0.158], [0, 0.9, 0, 0.18, 0.138], [0, 1.06, 0, 0.168, 0.122], [0, 1.28, 0, 0.19, 0.13], [0, 1.4, 0.004, 0.184, 0.11], [0, 1.485, 0.01, 0.075, 0.078]]), n, H.tronco, C.arriba, P.abrigo, 0);
  if (fina) {
    m.caja(-0.008, 0.008, 0.74, 1.42, -0.139, -0.1, H.tronco, C.cierre, P.abrigo);
    // Cuello.
    m.tubo([[0, 1.45, 0.008, 0.085, 0.085], [0, 1.52, 0.014, 0.068, 0.072]], 8, H.tronco, C.arriba, P.abrigo, 0);
  }
  // Bandas de la campera refractaria (agentes.js).
  for (const y of fina ? [1.08, 1.27] : [1.2]) m.tubo([[0, y, -0.003, 0.172, 0.124], [0, y + 0.05, -0.003, 0.178, 0.126]], n, H.tronco, C.camisa, P.chaleco, 0);
  // Mochila con sus tiras; bolsa de compras en la mano izquierda.
  m.caja(-0.13, 0.13, 1.03, 1.4, 0.1, 0.235, H.tronco, C.cosas, P.mochila, 0.86);
  if (fina) for (const s of [-1, 1]) m.caja(s * 0.105 - 0.018, s * 0.105 + 0.018, 1.08, 1.44, -0.137, -0.105, H.tronco, C.cosas, P.mochila);
  m.caja(-0.31, -0.17, 0.46, 0.76, -0.14, 0.09, H.manoI, C.cosas, P.bolsa, 0.92);
  // Paraguas: derecho sobre la mano levantada, que va fija al cuerpo.
  m.tubo([[0.08, 1.2, -0.292, 0.008, 0.008], [0.08, 2.02, -0.292, 0.007, 0.007]], 4, H.tronco, C.ojo, P.paraguas);
  m.tubo([[0.08, 1.84, -0.292, 0.54, 0.54], [0.08, 1.95, -0.292, 0.4, 0.4], [0.08, 2.02, -0.292, 0.2, 0.2], [0.08, 2.04, -0.292, 0.01, 0.01]], 8, H.tronco, C.tela, P.paraguas, 0);
  return m.geometria();
}

const PARS = /* glsl */ `
attribute vec3 hueso;
attribute vec4 iAnda;    // fase, velocidad, pose + gesto, cabeza
attribute vec4 iArriba;  // color, manga corta
attribute vec4 iAbajo;   // color, pantalón corto
attribute vec4 iPiel;    // color, partes
attribute vec4 iPelo;    // color, semilla
attribute vec4 iCosas;   // color, paraguas (hex)
uniform float reloj;
${PASO_GLSL}
vec3 gx(vec3 p, vec3 c, float a){ float s=sin(a), k=cos(a); p-=c; return c+vec3(p.x, p.y*k-p.z*s, p.y*s+p.z*k); }
vec3 gy(vec3 p, float a){ float s=sin(a), k=cos(a); return vec3(p.x*k+p.z*s, p.y, p.z*k-p.x*s); }
// El celular (9) aparece con su pose; lo demás, con la ropa.
bool lleva(float parte){ if(parte>8.5&&parte<9.5) return floor(iAnda.z)==3. && fract(iAnda.z)>.5; return parte<.5 || mod(floor(iPiel.w/exp2(parte-1.)+.001),2.)>.5; }
// Lo que gira cada hueso (rad, + hacia adelante): x, el de la raíz (cadera u hombro); y, el del codo o la rodilla.
vec2 giro(float h){
  float f=iAnda.x, v=iAnda.y, pose=floor(iAnda.z), g=fract(iAnda.z)*1.02, t=reloj+iPelo.w*6.28;
  float corre=pasoCorre(v), A=min(.33*v,.45)+.27*corre;
  if(h<4.5) return pasoPierna(pasoPie(fract(f/6.28319+(h<2.5?0.:.5)),v),pasoAlto(f,v));
  bool der=h>6.5;
  // Cada brazo va con la pierna del otro lado, y el codo se abre atrás y se cierra adelante.
  float o=(der?0.:3.14159)-.25, va=cos(f+o);
  vec2 q=vec2(.8*A*va-.02+.06*corre, .16+.2*min(v,1.)+.16*min(v,1.5)*va+1.15*corre);
  vec2 r=q;
  if(pose>.5&&pose<1.5) r=der?vec2(2.35+.28*sin(t*9.),.55+.35*sin(t*9.+.6)):vec2(.5,1.3);
  else if(pose>1.5&&pose<2.5) r=vec2(1.55+.2*va,1.1);
  else if(pose>2.5&&pose<3.5) r=der?vec2(.62,1.85):q;
  else if(pose>5.5&&pose<6.5) r=der?vec2(2.5+.05*sin(t*2.),.22):q; // alto: el brazo arriba
  else if(pose>6.5&&pose<7.5) r=der?vec2(1.5+.12*sin(t*5.),.75-.65*sin(t*5.)):vec2(1.,.35); // pase: la mano barre
  else if(pose>7.5) r=der?vec2(.75,1.15+.12*sin(t*2.3)):vec2(.95,.5); // hablando por la ventanilla
  else if(pose>4.5&&pose<5.5) r=vec2(der?.75:.6,2.); // susto: las manos adelante del pecho
  else if(pose>3.5&&pose<4.5) r=der?vec2(.3+.3*sin(t*1.7),1.15+.4*sin(t*2.6)):vec2(.1+.12*sin(t*1.1),.7+.35*sin(t*1.9+2.));
  q=mix(q,r,g);
  if(der&&lleva(6.)) q=vec2(.35,1.8);
  if(!der&&lleva(5.)) q=vec2(q.x*.35,.05);
  return q;
}
// p en el cuerpo parado, a donde va en este cuadro. dir: es una normal (sin correrse).
vec3 mueve(vec3 p, float h, bool dir){
  vec3 O=dir?vec3(0.):vec3(1.);
  float v=iAnda.y, corre=pasoCorre(v), quieto=1.-smoothstep(.1,.5,v), t=reloj+iPelo.w*40.;
  if(h>.5&&h<4.5&&hueso.y==4.){
    // El zapato gira en el tobillo: apoya el talón, planta y despega la punta.
    vec2 a=giro(h);
    float baja=pasoPie(fract(iAnda.x/6.28319+(h<2.5?0.:.5)),v).z;
    p=gx(p,vec3(0.,.09,0.)*O,-baja-a.x-a.y);
  }
  if(h>.5&&h<8.5){
    bool der=h>6.5||(h>2.5&&h<4.5), brazo=h>4.5;
    float dos=mod(h+.5,2.)<1.?1.:0.; // 2, 4, 6, 8: después de la rodilla o el codo
    vec2 a=giro(h);
    float s=der?1.:-1.;
    if(dos>.5){
      vec3 c=(brazo?vec3(s*.226,1.115,0.):vec3(s*.088,.48,0.))*O;
      p=gx(p,c,a.y);
      // Con el codo doblado, la mano va hacia el centro del cuerpo.
      if(brazo) p=c+gy(p-c,s*.6*smoothstep(1.1,1.7,a.y));
    }
    p=gx(p,(brazo?vec3(s*.193,1.4,0.):vec3(s*.085,.9,0.))*O,a.x);
  } else if(h>8.5){
    float baja=floor(iAnda.z)==3.?.38*fract(iAnda.z):0.;
    p=gx(p,vec3(0.,1.5,.01)*O,-baja);
    p=gy(p,-iAnda.w);
  }
  // El tronco se inclina al correr y se balancea un poco al caminar; los hombros, al revés que la cadera.
  if(h<.5||h>4.5){
    float alto=smoothstep(.95,1.4,h<.5?(dir?1.2:p.y):1.4);
    p=gx(p,vec3(0.,.92,0.)*O,-.03-.17*corre-.012*sin(t*1.3)*quieto-fract(iAnda.z)*(floor(iAnda.z)==5.?.16:floor(iAnda.z)==8.?.42:0.));
    p=gy(p,-.1*min(v,1.4)*cos(iAnda.x-.25)*alto);
    // La cabeza no acompaña a los hombros: sigue mirando adelante.
    if(h>8.5) p=gy(p,.07*min(v,1.4)*cos(iAnda.x-.25));
  }
  return p;
}
varying vec3 vTela;
varying float vLejos;
`;
// Color por lo que es, en `hueso.y`.
const COLOR = /* glsl */ `
 { float c=hueso.y+.5;
   vec3 tela=vec3(floor(iCosas.w/65536.),mod(floor(iCosas.w/256.),256.),mod(iCosas.w,256.))/255.;
   vTela = c<1.?iPiel.rgb : c<2.?iArriba.rgb : c<3.?iAbajo.rgb : c<4.?iPelo.rgb : c<5.?mix(vec3(.035,.03,.028),iCosas.rgb,.25*step(.6,iPelo.w)) : c<6.?iCosas.rgb
     : c<7.?tela*tela : c<8.?mix(iArriba.rgb,iPiel.rgb,iArriba.w) : c<9.?mix(iAbajo.rgb,iPiel.rgb,iAbajo.w) : c<10.?vec3(.7) : c<11.?vec3(.02) : iArriba.rgb*.45; }
 vLejos = smoothstep(${VISTA.toFixed(1)}, ${(VISTA - 10).toFixed(1)}, distance(cameraPosition.xz, (modelMatrix*instanceMatrix[3]).xz));
`;
const POSICION = /* glsl */ `
 vec3 transformed = lleva(hueso.z) ? mueve(position, hueso.x, false) : vec3(0.,1.,0.);
 if(lleva(hueso.z)){
   // La cadera baja con los dos pies en el piso y el peso va al pie que apoya; parado, pasa de una pierna a la otra cada tanto.
   float v=iAnda.y, t=reloj*.21+iPelo.w*40., peso=min(v,1.)*(1.-pasoCorre(v))*.022*cos(iAnda.x-1.95),
     lado=(1.-smoothstep(.1,.5,v))*.035*clamp(3.*sin(t)*sin(t*.37+1.),-1.,1.);
   transformed.y-=pasoAlto(iAnda.x,v);
   transformed.x-=(peso+lado)*clamp(transformed.y/.9,0.,1.);
 }
`;
function materiales() {
  const reloj = { value: 0 };
  const cuerpo = new T.MeshLambertMaterial({ side: T.DoubleSide });
  cuerpo.name = "gente";
  cuerpo.onBeforeCompile = (s) => {
    s.uniforms.reloj = reloj;
    s.vertexShader = PARS + s.vertexShader.replace("#include <beginnormal_vertex>", "vec3 objectNormal = mueve(normal, hueso.x, true);").replace("#include <begin_vertex>", POSICION + COLOR);
    s.fragmentShader =
      "varying vec3 vTela;\nvarying float vLejos;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        // Se esfuman en los últimos 10 m antes de no dibujarse.
        "#include <color_fragment>\n if(vLejos<.999 && fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=vLejos) discard;\n diffuseColor.rgb*=vTela;",
      );
  };
  cuerpo.customProgramCacheKey = () => "gente";
  // De noche, el charco de las luminarias en cabeza y hombros.
  floorLamps(cuerpo);
  const sombra = new T.MeshDepthMaterial({ side: T.DoubleSide });
  sombra.name = "gente sombra";
  sombra.onBeforeCompile = (s) => {
    s.uniforms.reloj = reloj;
    s.vertexShader = PARS + s.vertexShader.replace("#include <begin_vertex>", POSICION);
  };
  sombra.customProgramCacheKey = () => "gente sombra";
  return { cuerpo, sombra, reloj };
}

const FIJOS = ["iArriba", "iAbajo", "iPiel", "iPelo", "iCosas"];
export class GenteDibujo {
  constructor(scene, { max = 60 } = {}) {
    this.max = max;
    const { cuerpo, sombra, reloj } = materiales();
    this.reloj = reloj;
    this.grupo = new T.Group();
    this.grupo.name = "gente";
    this.mallas = [true, false].map((fina) => {
      const g = figura(fina);
      for (const k of ["iAnda", ...FIJOS]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(4 * max), 4).setUsage(k === "iAnda" ? T.DynamicDrawUsage : T.StaticDrawUsage));
      const mesh = new T.InstancedMesh(g, cuerpo, max);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.name = fina ? "gente cerca" : "gente lejos";
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false; // se mueven: se saltean acá los que quedan atrás
      mesh.castShadow = fina;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = sombra;
      mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
      this.grupo.add(mesh);
      return { mesh, quien: new Int32Array(max).fill(-1), A: g.attributes };
    });
    this.color = new T.Color();
    scene.add(this.grupo);
  }
  /** list: Gente.list; eye: la cámara { x, z, fx, fz }; dt en segundos (0 en pausa: queda todo quieto). */
  update(list, eye, dt = 0) {
    const t0 = performance.now();
    if (dt > 0) this.reloj.value = (this.reloj.value + dt) % 3600;
    const n = [0, 0];
    for (const p of list) {
      const dx = p.x - eye.x,
        dz = p.z - eye.z,
        d2 = dx * dx + dz * dz;
      if (d2 > VISTA * VISTA) continue;
      // Atrás de la cámara no hace falta, salvo los muy cercanos (su sombra puede entrar en cuadro).
      if (d2 > 100 && dx * eye.fx + dz * eye.fz < 0) continue;
      const m = d2 < CERCA * CERCA ? 0 : 1,
        i = n[m];
      if (i >= this.max) continue;
      n[m]++;
      const { mesh, quien, A } = this.mallas[m],
        M = mesh.instanceMatrix.array,
        o = 16 * i,
        r = p.ropa,
        sy = r.talla,
        sx = r.talla * r.ancho,
        s = Math.sin(p.h),
        c = Math.cos(p.h);
      M[o] = c * sx;
      M[o + 2] = s * sx;
      M[o + 5] = sy;
      M[o + 8] = -s * sx;
      M[o + 10] = c * sx;
      M[o + 12] = p.x;
      M[o + 13] = p.y + p.alto;
      M[o + 14] = p.z;
      M[o + 15] = 1;
      // Cayendo o en el piso (choque-transito.js): el cuerpo entero girado.
      p.rueda ? p.rueda(M, o, sx, sy) : (M[o + 1] = M[o + 4] = M[o + 6] = M[o + 9] = 0);
      const a = A.iAnda.array,
        k = 4 * i;
      a[k] = p.fase;
      a[k + 1] = p.va ?? p.v; // lo que avanzan los pies (gente.js, apoyar)
      if (p.pose) p.poseVista = p.pose; // al soltarla, el gesto se va de a poco
      a[k + 2] = (p.poseVista || 0) + 0.98 * Math.min(1, p.gesto);
      a[k + 3] = p.mira;
      if (quien[i] !== p.id) {
        quien[i] = p.id;
        this.vestir(A, k, p);
      }
    }
    for (let m = 0; m < 2; m++) {
      const { mesh, A } = this.mallas[m];
      mesh.count = n[m];
      mesh.visible = n[m] > 0;
      if (!n[m]) continue;
      mesh.instanceMatrix.needsUpdate = true;
      A.iAnda.needsUpdate = true;
    }
    this.cuantos = n;
    this.ms = (this.ms || 0) * 0.95 + (performance.now() - t0) * 0.05;
  }
  vestir(A, k, p) {
    const r = p.ropa,
      pon = (at, hex, w) => {
        this.color.set(hex).toArray(at.array, k);
        at.array[k + 3] = w;
        at.needsUpdate = true;
      };
    let partes = 0;
    for (const [q, si] of [["largo", r.largo], ["corto", !r.largo], ["pollera", r.pollera], ["gorra", r.gorra], ["mochila", r.mochila], ["bolsa", r.bolsa], ["paraguas", r.paraguas], ["abrigo", r.abrigo], ["chaleco", r.chaleco]]) if (si) partes += 1 << (PARTE[q] - 1);
    pon(A.iArriba, r.arriba, r.corta ? 1 : 0);
    pon(A.iAbajo, r.abajo, r.short || r.pollera ? 1 : 0);
    pon(A.iPiel, r.piel, partes);
    pon(A.iPelo, r.pelo, (p.id * 0.61803) % 1);
    pon(A.iCosas, r.cosas, r.tela);
  }
  dispose() {
    this.grupo.removeFromParent();
    for (const { mesh } of this.mallas) {
      mesh.geometry.dispose();
      mesh.dispose();
      mesh.material.dispose();
      mesh.customDepthMaterial.dispose();
    }
  }
}
