// La gente de gente.js, dibujada. Los cuerpos y la ropa salen de MakeHuman (CC0, public/gente/creditos.html), reducidos por survey/gente-cuerpos.py y
// survey/gente-armar.mjs; el paso y las poses, del sombreador. Tres mallas con el mismo material (muy cerca, cerca y lejos) y una cuarta que sólo hace
// la sombra de los de cerca, con la figura de lejos: a lo sumo tres dibujos, más uno por cascada (post.js).
//
// Diez cuerpos (public/gente/cuerpos.bin) con los mismos triángulos: la posición de cada vértice se lee de una textura según el cuerpo de cada uno, y se
// puede mezclar con el vecino, así que no hay dos iguales. Toda la ropa está en la geometría y cada persona dice qué lleva (ropa.js): lo que no lleva se
// junta en un punto. Los colores van por persona sobre el detalle de la textura (rgb, 0,5 = el color; a, cuánto se tiñe; en el pelo, la opacidad).
//
// El archivo se pide al empezar a cargar un lugar (`preparar`), a la vez que las teselas. Hasta que llega no se ve a nadie.
import * as T from "three";
import { floorLamps } from "../cielo/daylight.js";
import { VISTA } from "./gente.js";
import { EN_BICI_GLSL } from "./en-bici.js";
import { PASO_GLSL } from "./paso.js";
import { codigo, cosas, COSA } from "./ropa.js";

const MUY_CERCA = 9, // m
  CERCA = 20,
  ANCHO = 1024; // de la textura de los cuerpos

/** El archivo de survey/gente-armar.mjs, o null si no es (un relleno, una página de error). */
export function leerCuerpos(buf) {
  try {
    const n = new DataView(buf).getUint32(0, true);
    if (!(n > 20 && n < 1e5)) return null;
    const c = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    if (c.v !== 1) return null;
    const de = (k, A) => new A(buf, 4 + n + c.bloques[k][0], c.bloques[k][1]),
      K = c.cuerpos.length,
      filas = Math.ceil(c.n / ANCHO),
      tex = new Float32Array(4 * ANCHO * filas * K);
    for (let k = 0; k < K; k++) {
      const p = de("p" + k, Int16Array),
        m = de("n" + k, Int8Array);
      for (let i = 0; i < c.n; i++) {
        const o = 4 * (ANCHO * filas * k + i);
        for (let e = 0; e < 3; e++) tex[o + e] = (p[3 * i + e] / 32767) * 2.1;
        // La normal, en octaedro: dos números de 8 bits en el cuarto lugar.
        tex[o + 3] = (m[2 * i] + 127) * 256 + m[2 * i + 1] + 127;
      }
    }
    // Todo lo del vértice en un solo atributo: con uno más no entra (son 16, y gl_VertexID ocupa otro). En flotantes: con enteros sin normalizar,
    // Direct3D arma otra versión del sombreador en el primer dibujo, aunque el programa ya estuviera compilado.
    const quien = de("quien", Uint16Array),
      hueso = Float32Array.from(de("hueso", Uint8Array), (x, i) => (i % 4 === 3 ? quien[i >> 2] : x));
    return { n: c.n, K, filas, tex, cara: c.cara, idx: [0, 1, 2].map((k) => de("i" + k, Uint16Array)), uv: de("uv", Uint16Array), hueso };
  } catch {
    return null;
  }
}

const PARS = /* glsl */ `
precision highp int;
precision highp sampler2D;
attribute vec2 uvGente;
attribute vec4 hueso;    // hueso + 16·otro, cuánto del otro (0 a 255), qué es (tono), lugar + 8·(las prendas que lo muestran)
attribute vec4 iAnda;    // fase, velocidad, pose + gesto, cabeza
attribute vec4 iArriba;  // color, estampa
attribute vec4 iAbajo;   // color, cara
attribute vec4 iPiel;    // color, código de la ropa (ropa.js)
attribute vec4 iPelo;    // color, semilla
attribute vec4 iCosas;   // color, el segundo color (hex)
attribute vec4 iExtra;   // cuerpo, cosas (bits), gorro (hex), zapatos (hex)
uniform float reloj;
uniform sampler2D cuerpos;
${PASO_GLSL}
${EN_BICI_GLSL}
// Giran el punto p, alrededor de c, y la normal n.
void gx(inout vec3 p, inout vec3 n, vec3 c, float a){ float s=sin(a), k=cos(a); p-=c; p=c+vec3(p.x, p.y*k-p.z*s, p.y*s+p.z*k); n=vec3(n.x, n.y*k-n.z*s, n.y*s+n.z*k); }
void gy(inout vec3 p, inout vec3 n, vec3 c, float a){ float s=sin(a), k=cos(a); p-=c; p=c+vec3(p.x*k+p.z*s, p.y, p.z*k-p.x*s); n=vec3(n.x*k+n.z*s, n.y, n.z*k-n.x*s); }
bool lleva(){
  int q=int(hueso.w+.5), lugar=q&7, m=q>>3;
  if(lugar==5) return (int(iExtra.y+.5)&m)!=0;
  if(iExtra.x<-.5) return false; // un mueble: sólo las cosas
  return ((m>>((int(iPiel.w+.5)>>(4*lugar))&15))&1)!=0;
}
bool tiene(int bit){ return ((int(iExtra.y+.5)>>bit)&1)!=0; }
// Un vértice del cuerpo de esta persona: el suyo mezclado con el vecino.
void figura(out vec3 p, out vec3 m){
  float c=max(iExtra.x,0.);
  ivec2 at=ivec2(gl_VertexID%${ANCHO}, gl_VertexID/${ANCHO});
  int alto=textureSize(cuerpos,0).y/10, k=int(c);
  vec4 a=texelFetch(cuerpos,at+ivec2(0,alto*k),0);
  float e=fract(c);
  #define NORMAL(o,w) { vec2 q=vec2(floor(w/256.),mod(w,256.))/127.-1.; o=vec3(q.x,1.-abs(q.x)-abs(q.y),q.y); if(o.y<0.) o.xz=(1.-abs(o.zx))*vec2(o.x>=0.?1.:-1.,o.z>=0.?1.:-1.); o=normalize(o); }
  NORMAL(m,a.w)
  p=a.xyz;
  if(e>.01){
    vec4 b=texelFetch(cuerpos,at+ivec2(0,alto*(k+1)),0);
    vec3 n; NORMAL(n,b.w)
    p=mix(p,b.xyz,e); m=normalize(mix(m,n,e));
  }
}
float poseDe(){ return floor(iAnda.z); }
bool es(float q){ return abs(poseDe()-q)<.5; }
// En la bici (14): iAnda es la fase del pedal, el pie en el piso + 2·la queja (en veinteavos), 14 + el manubrio, y la cabeza.
float gestoDe(){ return es(14.)?1.:fract(iAnda.z)*1.02; }
float velDe(){ return es(14.)?0.:iAnda.y; }
float pieDe(){ return biciPie(clamp(mod(iAnda.y,2.),0.,1.)); }
float doblaDe(){ return (fract(iAnda.z)/.98-.5)*2.; }
// Sube y baja el mate: 0 en la falda, 1 en la boca. Cada uno a su tiempo.
float sorbo(){ float t=mod(reloj+iPelo.w*37.,11.); return smoothstep(0.,1.1,t)*(1.-smoothstep(3.6,4.8,t)); }
// Lo que gira cada hueso (rad, + hacia adelante): x, el de la raíz (cadera u hombro); y, el del codo o la rodilla; z, cuánto cierra el codo hacia el medio.
// pie: pasoPie de esa pierna; sb: sorbo().
vec3 giro(float h, vec3 pie, float sb){
  float f=iAnda.x, v=velDe(), pose=poseDe(), g=gestoDe(), t=reloj+iPelo.w*6.28;
  float corre=pasoCorre(v), A=min(.33*v,.45)+.27*corre;
  if(h<4.5||h>9.5){
    bool izq=h<2.5||(h>9.5&&h<10.5);
    if(es(14.)) return vec3(biciPierna(f,pieDe(),!izq),0.);
    vec2 p=pasoPierna(pie,pasoAlto(f,v));
    // Sentado: los muslos adelante y los pies en el piso, uno un poco más atrás.
    if(es(9.)) p=mix(p,vec2(1.5,-1.5-(izq?.22:0.)*step(.5,iPelo.w)),g);
    return vec3(p,0.);
  }
  bool der=h>6.5;
  if(es(14.)){
    // Con las dos manos en los puños; la queja levanta la izquierda.
    float queja=der?0.:floor(iAnda.y*.5)/20.;
    return vec3(mix(biciBrazo(pieDe(),der?1.:-1.,doblaDe()),vec2(2.5+.3*sin(t*9.),.5+.3*sin(t*9.+.6)),queja),0.);
  }
  // Cada brazo va con la pierna del otro lado, y el codo se abre atrás y se cierra adelante.
  float o=(der?0.:3.14159)-.25, va=cos(f+o);
  vec3 q=vec3(.8*A*va-.02+.06*corre, .12+.2*min(v,1.)+.16*min(v,1.5)*va+1.15*corre, 0.);
  vec3 r=q;
  if(es(1.)) r.xy=der?vec2(2.35+.28*sin(t*9.),.55+.35*sin(t*9.+.6)):vec2(.5,1.3);
  else if(es(2.)) r.xy=vec2(1.55+.2*va,1.1);
  else if(es(3.)) r.xy=der?vec2(.55,1.65):q.xy;
  else if(es(4.)) r.xy=der?vec2(.3+.3*sin(t*1.7),1.15+.4*sin(t*2.6)):vec2(.1+.12*sin(t*1.1),.7+.35*sin(t*1.9+2.));
  else if(es(5.)) r.xy=vec2(der?.75:.6,2.); // susto: las manos adelante del pecho
  else if(es(6.)) r.xy=der?vec2(2.5+.05*sin(t*2.),.22):q.xy; // alto: el brazo arriba
  else if(es(7.)) r.xy=der?vec2(1.5+.12*sin(t*5.),.75-.65*sin(t*5.)):vec2(1.,.35); // pase: la mano barre
  else if(es(8.)) r.xy=der?vec2(.75,1.15+.12*sin(t*2.3)):vec2(.95,.5); // hablando por la ventanilla
  else if(es(9.)) r=der&&tiene(${COSA.mate})?vec3(mix(.35,.78,sb),mix(1.2,1.62,sb),.5):vec3(.42,.95+.05*sin(t*.7),.5); // sentado, las manos en la falda
  else if(es(10.)) r=der?vec3(mix(.3,.78,sb),mix(1.3,1.62,sb),.45):vec3(.12,1.35,.35); // mate de parado, el termo abajo del brazo
  else if(es(11.)) r=der?vec3(.58,.39,1.29):vec3(.48,1.26,1.11); // barrer: las dos manos en el palo, que va con el tronco
  else if(es(12.)) r.xy=der?vec2(1.42+.05*sin(t*3.),.12):q.xy; // parar el colectivo
  else if(es(13.)) r=vec3(der?.62:.52,1.62,1.15); // de brazos cruzados
  else if(es(15.)) r.xy=der?vec2(.85,.35):q.xy; // la correa del perro
  q=mix(q,r,g);
  if(der&&tiene(${COSA.paraguas})) q=vec3(.35,1.8,.2);
  if(!der&&tiene(${COSA.bolsa})) q=vec3(q.x*.35,.05,0.);
  if(der&&tiene(${COSA.baston})) q=vec3(.12+.4*(q.x+.02),.3,0.);
  return q;
}
// El punto p del cuerpo parado y su normal n, a donde los lleva el hueso h en este cuadro. Los dos en la misma pasada y con los ángulos sacados una sola
// vez: Direct3D copia adentro cada función que se llama y prepara todas las ramas de una vez. Con la posición y la normal por separado, y giro() en el pie y
// en el miembro, eran ocho copias de todas las poses, y compilarlo trababa el juego 11 s la primera vez que aparecía alguien.
void mueve(inout vec3 p, inout vec3 n, float h){
  if(h>11.5) return; // la silla: no se mueve
  float v=velDe(), corre=pasoCorre(v), quieto=1.-smoothstep(.1,.5,v), t=reloj+iPelo.w*40., g=gestoDe(), sb=sorbo(), s=0., tuerce=0.;
  bool bici=es(14.), pata=h>9.5, brazo=h>4.5&&h<8.5, tronco=h<.5||(h>4.5&&!pata);
  if(pata||(h>.5&&h<8.5)){
    bool der=pata?h>10.5:h>6.5||(h>2.5&&h<4.5);
    s=der?1.:-1.;
    vec3 pie=pasoPie(fract(iAnda.x/6.28319+(der?.5:0.)),v), a=giro(h,pie,sb);
    bool dos=pata||mod(h+.5,2.)<1.; // 2, 4, 6, 8 y el pie: después de la rodilla o el codo
    float y0=p.y;
    // El pie gira en el tobillo: apoya el talón, planta y despega la punta.
    if(pata) gx(p,n,vec3(0.,.09,0.),-(bici?.16*sin(iAnda.x+(der?3.14159:0.))*(1.-pieDe()):pie.z)-a.x-a.y);
    if(dos){
      vec3 c=brazo?vec3(s*.222,1.137,.008):vec3(s*.092,.48,0.);
      gx(p,n,c,a.y);
      // Con el codo doblado, la mano va hacia el centro del cuerpo.
      if(brazo) gy(p,n,c,s*(.6*smoothstep(1.1,1.7,a.y)+a.z));
    }
    gx(p,n,brazo?vec3(s*.186,1.395,.004):vec3(s*.092,.9,0.),a.x);
    // En la bici: las manos se abren hasta los puños, y la pierna que apoya, para el costado.
    if(bici) p.x+=brazo?(biciMano(s,doblaDe()).x-s*.2)*clamp((1.395-y0)/.57,0.,1.)*(der?1.:1.-floor(iAnda.y*.5)/20.):der?.19*pieDe()*(pata?1.:clamp((.9-y0)/.8,0.,1.)):0.;
  } else if(h>8.5){
    float baja=(bici?-.85*biciTronco(pieDe()):es(3.)?.34:es(11.)?.3:es(9.)||es(10.)?.1*(1.-sb):0.)*g;
    gx(p,n,vec3(0.,1.5,.02),-baja);
    gy(p,n,vec3(0.),-iAnda.w);
    // La cabeza no acompaña a los hombros: sigue mirando adelante.
    tuerce=.07*min(v,1.4)*cos(iAnda.x-.25);
  }
  // El tronco se inclina al correr y se balancea un poco al caminar; los hombros, al revés que la cadera.
  if(tronco){
    float alto=h<.5?smoothstep(.95,1.4,p.y):1.;
    gx(p,n,vec3(0.,.92,0.),-.02-.17*corre-.012*sin(t*1.3)*quieto-g*(es(5.)?.16:es(8.)?.42:es(11.)?.2:es(9.)?-.1:bici?biciTronco(pieDe()):0.));
    gy(p,n,vec3(0.),(-.1*min(v,1.4)*cos(iAnda.x-.25)+(es(11.)?.34*g*sin((reloj+iPelo.w*6.28)*3.2):0.))*alto+tuerce);
  }
}
varying vec3 vTela;
varying vec3 vOtra;
varying vec4 vDib;   // en el cuerpo: x, y; estampa; qué es
varying vec3 vUvG;   // en la textura; cuánto del detalle
varying float vLejos;
`;
const FIGURA = /* glsl */ `
 vec3 pg, ng; figura(pg,ng);
 // Con el guardapolvo, el pantalón va más angosto abajo de la tela: si no, asoma al caminar.
 if((int(hueso.w+.5)&7)==1&&(int(iPiel.w+.5)&15)==5){ float d=.26*smoothstep(.5,.62,pg.y); pg.x-=(pg.x-sign(pg.x)*.085)*d; pg.z*=1.-d; }
 float hA=mod(hueso.x,16.), hB=floor(hueso.x/16.), hW=hueso.y/255.;
 vec2 enReposo=pg.xy; // para la estampa
 bool puesto=lleva();
 if(puesto){
   vec3 pB=pg, nB=ng;
   mueve(pg,ng,hA);
   if(hW>.02){ mueve(pB,nB,hB); pg=mix(pg,pB,hW); ng=normalize(mix(ng,nB,hW)); }
 }
`;
// Color por lo que es (hueso.z).
const COLOR = /* glsl */ `
 { float c=hueso.z+.5;
   #define HEX(h) pow(vec3(floor(h/65536.),mod(floor(h/256.),256.),mod(h,256.))/255.,vec3(2.2))
   vOtra=HEX(iCosas.w);
   vTela = c<1.||(c>8.&&c<9.) ? iPiel.rgb : c<2.?iArriba.rgb : c<3.?iAbajo.rgb : c<4.?iPelo.rgb : c<5.?HEX(iExtra.w) : c<6.?iCosas.rgb : c<7.?vOtra
     : c<8.?vec3(.045,.028,.018) : c<10.?vec3(.62) : HEX(iExtra.z);
   vDib=vec4(enReposo,c>1.&&c<2.?iArriba.w:0.,hueso.z);
   int bajo=(int(iPiel.w+.5)>>4)&15;
   // La cara, de las cuatro que hay; el pantalón de vestir es el jean sin su gastado.
   vUvG=vec3(uvGente.x+(c>8.&&c<9.?iAbajo.w*CARA:0.),uvGente.y,c>2.&&c<3.&&bajo==6?.3:1.); }
 vLejos = smoothstep(${VISTA.toFixed(1)}, ${(VISTA - 10).toFixed(1)}, distance(cameraPosition.xz, (modelMatrix*instanceMatrix[3]).xz));
`;
const POSICION = /* glsl */ `
 vec3 transformed = vec3(0.,1.,0.);
 if(puesto){
   transformed=pg;
   // La cadera baja con los dos pies en el piso y el peso va al pie que apoya; parado, pasa de una pierna a la otra cada tanto.
   if(hA<11.5){
     float v=velDe(), t=reloj*.21+iPelo.w*40., peso=min(v,1.)*(1.-pasoCorre(v))*.022*cos(iAnda.x-1.95),
       lado=(1.-smoothstep(.1,.5,v))*.035*clamp(3.*sin(t)*sin(t*.37+1.),-1.,1.), g=gestoDe(), bici=es(14.)?1.:0., sentado=es(9.)?g:0.;
     transformed.y-=pasoAlto(iAnda.x,v)*(1.-sentado);
     transformed.x-=(peso+lado*(1.-sentado)*(1.-bici))*clamp(transformed.y/.9,0.,1.);
     // En la silla: la cadera a 48 cm y para atrás.
     transformed.yz+=sentado*vec2(-.42,.05);
     if(bici>.5) transformed.yz+=biciCadera(pieDe())-vec2(.9,0.);
   }
 }
`;
const PIXEL = /* glsl */ `
 #include <color_fragment>
 // Se esfuman en los últimos 10 m antes de no dibujarse.
 if(vLejos<.999 && fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=vLejos) discard;
 {
   vec4 d=texture2D(ropa,vUvG.xy);
   bool pelo=abs(vDib.w-3.)<.5;
   if(pelo){ if(d.a<.42) discard; d.a=1.; }
   vec3 tela=vTela, det=mix(vec3(.5),d.rgb,vUvG.z);
   float e=vDib.z;
   if(e>.5){
     float ancho=max(fwidth(vDib.y),fwidth(vDib.x)), nitido=1.-smoothstep(.008,.03,ancho), k=0.;
     #define RAYA(x,paso,lleno) smoothstep(-ancho,ancho,abs(fract((x)/(paso))-.5)*(paso)-(paso)*(1.-(lleno))*.5)
     if(e<1.5) k=mix(.4,RAYA(vDib.y,.055,.4),nitido);
     else if(e<2.5) k=mix(.35,.5*RAYA(vDib.y,.05,.35)+.5*RAYA(vDib.x,.05,.35),nitido);
     else if(e<3.5) k=RAYA(vDib.x+.045,.09,.5);
     else k=smoothstep(1.2-ancho,1.2+ancho,vDib.y)*(1.-smoothstep(1.3-ancho,1.3+ancho,vDib.y));
     tela=mix(tela,vOtra,k);
   }
   diffuseColor.rgb=mix(d.rgb,tela*det*2.,d.a);
 }
`;
function materiales(datos) {
  const reloj = { value: 0 },
    cuerpos = { value: null },
    ropa = { value: null },
    CARA = datos.cara.toFixed(6),
    comun = (s) => {
      s.uniforms.reloj = reloj;
      s.uniforms.cuerpos = cuerpos;
      s.vertexShader = PARS + s.vertexShader;
    };
  const t = (cuerpos.value = new T.DataTexture(datos.tex, ANCHO, datos.filas * datos.K, T.RGBAFormat, T.FloatType));
  t.needsUpdate = true;
  const cuerpo = new T.MeshLambertMaterial({ side: T.DoubleSide });
  cuerpo.name = "gente";
  cuerpo.onBeforeCompile = (s) => {
    comun(s);
    s.uniforms.ropa = ropa;
    s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", FIGURA + " vec3 objectNormal=ng;").replace("#include <begin_vertex>", POSICION + COLOR.replace("CARA", CARA));
    s.fragmentShader = "varying vec3 vTela;\nvarying vec3 vOtra;\nvarying vec4 vDib;\nvarying vec3 vUvG;\nvarying float vLejos;\nuniform sampler2D ropa;\n" + s.fragmentShader.replace("#include <color_fragment>", PIXEL);
  };
  cuerpo.customProgramCacheKey = () => "gente";
  // De noche, el charco de las luminarias en cabeza y hombros. floorLamps mira la malla sin las instancias: acá cada uno está en su lugar.
  floorLamps(cuerpo, { cesped: false });
  const luces = cuerpo.onBeforeCompile;
  cuerpo.onBeforeCompile = (s, r) => {
    luces.call(cuerpo, s, r);
    s.vertexShader = s.vertexShader.replace("lampWorld=(modelMatrix*vec4(transformed,1.)).xyz;", "lampWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;");
  };
  const sombra = new T.MeshDepthMaterial({ side: T.DoubleSide });
  sombra.name = "gente sombra";
  sombra.onBeforeCompile = (s) => {
    comun(s);
    s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", FIGURA + POSICION);
  };
  sombra.customProgramCacheKey = () => "gente sombra";
  return { cuerpo, sombra, reloj, ropa, cuerpos };
}

const FIJOS = ["iArriba", "iAbajo", "iPiel", "iPelo", "iCosas", "iExtra"];
// Lo que agrega cada pose a lo que lleva puesto (gente.js, POSE).
const DE_POSE = { 3: 1 << COSA.celular, 10: (1 << COSA.mate) | (1 << COSA.termo), 11: 1 << COSA.escoba },
  // Y lo que deja en el piso: con las dos manos ocupadas no hay bolsa; para barrer la vereda, tampoco cartera.
  SIN_BOLSA = new Set([9, 10, 11, 13]),
  EN_LAS_MANOS = (1 << COSA.bolsa) | (1 << COSA.cartera);
let pedido = null;
const pedir = () =>
  (pedido ||= fetch(import.meta.env?.BASE_URL ? import.meta.env.BASE_URL + "gente/cuerpos.bin" : "/gente/cuerpos.bin")
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => b && leerCuerpos(b))
    .catch(() => null));

export class GenteDibujo {
  /** datos: lo de leerCuerpos; sin él lo pide solo (`preparar`), a más tardar la primera vez que hay alguien. alCargar(grupo): para compilar antes de mostrar. */
  constructor(scene, { max = 60, datos = null, alCargar = null } = {}) {
    this.max = max;
    this.scene = scene;
    this.alCargar = alCargar;
    this.grupo = new T.Group();
    this.grupo.name = "gente";
    this.mallas = [];
    this.reloj = { value: 0 };
    this.cuantos = [0, 0, 0];
    this.color = new T.Color();
    scene.add(this.grupo);
    if (datos) this.armar(datos);
  }
  armar(datos) {
    const { cuerpo, sombra, reloj, ropa, cuerpos } = materiales(datos),
      { max } = this;
    reloj.value = this.reloj.value;
    this.reloj = reloj;
    this.cuerpos = cuerpos;
    this.ropa = ropa;
    const uv = new T.BufferAttribute(datos.uv, 2, true),
      hueso = new T.BufferAttribute(datos.hueso, 4),
      // Sólo para que three sepa cuántos vértices hay: la posición sale de la textura.
      base = new T.BufferAttribute(new Uint8Array(4 * datos.n), 4, true),
      malla = (g, material, nombre) => {
        const m = new T.InstancedMesh(g, material, max);
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        m.name = nombre;
        m.count = 0;
        m.visible = false;
        m.frustumCulled = false; // se mueven: se saltean acá los que quedan atrás
        m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
        m.receiveShadow = true;
        this.grupo.add(m);
        return m;
      };
    this.mallas = [0, 1, 2].map((k) => {
      const g = new T.BufferGeometry();
      g.setIndex(new T.BufferAttribute(datos.idx[k], 1));
      g.setAttribute("position", base);
      g.setAttribute("normal", base); // sin ella three sombrea por caras; el sombreador usa la de la textura
      g.setAttribute("uvGente", uv);
      g.setAttribute("hueso", hueso);
      for (const n of ["iAnda", ...FIJOS]) g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(4 * max), 4).setUsage(n === "iAnda" ? T.DynamicDrawUsage : T.StaticDrawUsage));
      g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1e5);
      const mesh = malla(g, cuerpo, ["gente muy cerca", "gente cerca", "gente lejos"][k]);
      return { mesh, quien: new Int32Array(max).fill(-1), cosas: new Int32Array(max).fill(-1), A: g.attributes };
    });
    // La sombra de los de cerca. En el pase de color no dibuja nada: la cuenta sólo sube mientras se hace el mapa de sombras.
    this.sombras = [0, 1].map((k) => {
      const de = this.mallas[k],
        g = new T.BufferGeometry();
      g.setIndex(this.mallas[2].mesh.geometry.index);
      for (const [n, a] of Object.entries(de.A)) g.setAttribute(n, a);
      g.boundingSphere = de.mesh.geometry.boundingSphere;
      const m = malla(g, cuerpo, "gente sombra");
      m.instanceMatrix = de.mesh.instanceMatrix;
      m.castShadow = true;
      m.customDepthMaterial = sombra;
      m.onBeforeShadow = () => (m.count = de.mesh.count);
      m.onAfterShadow = () => (m.count = 0);
      return m;
    });
    if (typeof document !== "undefined") {
      ropa.value = new T.TextureLoader().load((import.meta.env?.BASE_URL || "/") + "gente/ropa.webp", (t) => (this.conRopa = true));
      ropa.value.colorSpace = T.SRGBColorSpace;
      ropa.value.flipY = false;
      ropa.value.anisotropy = 4;
    }
    this.alCargar?.(this.grupo);
  }
  /** Pide los cuerpos y arma las mallas. main.js lo llama al empezar a cargar un lugar: así se compilan con todo lo demás, atrás de la pantalla de carga. */
  preparar() {
    return (this.pidio ||= pedir().then((d) => (d ? this.scene && !this.mallas.length && this.armar(d) : console.warn("gente: no se pudo leer gente/cuerpos.bin"))));
  }
  /** list: Gente.list; eye: la cámara { x, z, fx, fz }; dt en segundos (0 en pausa: queda todo quieto). */
  update(list, eye, dt = 0) {
    const t0 = performance.now();
    if (dt > 0) this.reloj.value = (this.reloj.value + dt) % 3600;
    if (!this.mallas.length) {
      if (list.length && typeof document !== "undefined") this.preparar();
      return;
    }
    if (!this.conRopa && this.ropa.value) return;
    const n = [0, 0, 0];
    for (const p of list) {
      const dx = p.x - eye.x,
        dz = p.z - eye.z,
        d2 = dx * dx + dz * dz;
      if (d2 > VISTA * VISTA) continue;
      // Atrás de la cámara no hace falta, salvo los muy cercanos (su sombra puede entrar en cuadro).
      if (d2 > 100 && dx * eye.fx + dz * eye.fz < 0) continue;
      const m = d2 < MUY_CERCA * MUY_CERCA ? 0 : d2 < CERCA * CERCA ? 1 : 2,
        i = n[m];
      if (i >= this.max) continue;
      n[m]++;
      const { mesh, quien, cosas: puestas, A } = this.mallas[m],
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
      let lleva = p.mueble ?? cosas(r);
      if (p.gesto > 0.4) lleva = (lleva | (DE_POSE[p.poseVista] || 0)) & (SIN_BOLSA.has(p.poseVista) ? ~(p.poseVista === 11 ? EN_LAS_MANOS : 1 << COSA.bolsa) : -1);
      if (quien[i] !== p.id || puestas[i] !== lleva) {
        quien[i] = p.id;
        puestas[i] = lleva;
        this.vestir(A, k, p, lleva);
      }
    }
    for (let m = 0; m < 3; m++) {
      const { mesh, A } = this.mallas[m];
      mesh.count = n[m];
      mesh.visible = n[m] > 0;
      if (m < 2) this.sombras[m].visible = n[m] > 0;
      if (!n[m]) continue;
      mesh.instanceMatrix.needsUpdate = true;
      A.iAnda.needsUpdate = true;
    }
    this.cuantos = n;
    this.ms = (this.ms || 0) * 0.95 + (performance.now() - t0) * 0.05;
  }
  vestir(A, k, p, lleva) {
    const r = p.ropa,
      pon = (at, hex, w) => {
        this.color.set(hex).toArray(at.array, k);
        at.array[k + 3] = w;
        at.needsUpdate = true;
      };
    pon(A.iArriba, r.arriba, r.estampa || 0);
    pon(A.iAbajo, r.abajo, r.cara || 0);
    pon(A.iPiel, r.piel, codigo(r));
    pon(A.iPelo, r.pelo, (p.id * 0.61803) % 1);
    pon(A.iCosas, r.cosas, r.tela);
    A.iExtra.array.set([p.mueble ? -1 : (r.cuerpo ?? (r.largo ? 5 : 1)), lleva, r.colorGorro ?? r.cosas, r.colorZapato ?? 0x1b1614], k);
    A.iExtra.needsUpdate = true;
  }
  dispose() {
    this.grupo.removeFromParent();
    this.scene = null;
    for (const m of [...this.mallas.map((q) => q.mesh), ...(this.sombras || [])]) {
      m.geometry.dispose();
      m.dispose();
      m.material.dispose();
      m.customDepthMaterial?.dispose();
    }
    this.cuerpos?.value.dispose();
    this.ropa?.value?.dispose();
  }
}
