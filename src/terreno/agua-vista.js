// Lo que se dibuja del agua: mar, ríos y lagos (la malla de agua.js), los cauces de los arroyos, el agua de lejos, el
// murallón con baranda de las ciudades, las escolleras y los juncos. Una sola pasada: el reflejo del cielo, las olas, el brillo del sol y la
// rompiente salen del sombreador, sin volver a dibujar la escena. Lo que se refleja de la orilla lo suma post.js (agua-reflejo.js).
//
// La orilla es otra malla, transparente (`matOrla`): el fondo que se ve es el terreno de verdad, y en la playa la ola sube y baja sobre
// la arena y la deja mojada. Antes la lámina terminaba donde la cortaba el suelo, que tiene triángulos de 4 a 16 m: dientes de sierra.
import { AFUERA, distCentro, NIVEL, pesoCentro } from "../centro/centro.js";
import * as T from "three";
import { LAMPS, LED, nightUniforms, SODIUM } from "../cielo/daylight.js";
import { rainUniforms } from "../cielo/rain.js";
import { zonedInstances } from "../graficos/instancing.js";
import { task } from "../graficos/prepare.js";
import { aguaUniforms, mezclaDeAgua } from "./agua-reflejo.js";
import { aspecto, BAJA_CENTRO, corrientes, mallaPasos, meseta, parteOrilla, pedregal, TOPE } from "./agua.js";
import { cosasDelAgua } from "./agua-cosas.js";
import { armarFuente } from "./agua-fuentes.js";
import { CANTOS_GLSL, cintaDeLecho, costaDePiedra, DATOS, nuevoLecho, pintaCantos } from "./agua-lecho.js";

// Olas: en (r, g) la pendiente de una suma de ondas que se repite cada n texeles (0,5 es plano; ±0,5, cuatro veces la pendiente media),
// en b el encaje de la espuma y en a un ruido de nubes. Una textura con mipmaps no titila lejos, donde las olas miden menos que un píxel.
let waves = null,
  olas = null; // la de 512, a medio hacer
export function texturaOlas(n = 512) {
  if (n === 512 && waves) return waves;
  const pasos = n === 512 ? (olas ??= olasSteps(n)) : olasSteps(n);
  for (;;) {
    const { done, value } = pasos.next();
    if (done) return value;
  }
}
/** La adelanta de a poco mientras bajan los datos (World.stream): son 0,5 s, y se hacían al compilar la primera agua. Quien la pida antes la termina. */
export async function pideOlas(pausa = task) {
  if (waves) return;
  for (const _ of (olas ??= olasSteps(512))) await pausa();
}
function* olasSteps(n) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    m = n - 1,
    coseno = Float32Array.from({ length: n }, (_, k) => Math.cos((k / n) * 2 * Math.PI)),
    list = [];
  // Rumbos en un abanico alrededor del viento, más cerrado en las largas.
  for (let k = 0; k < 56; k++) {
    const f = 4.5 * 11 ** ((k + rand()) / 56), // sin ondas del largo del dibujo: repetidas, se leían como una grilla
      a = 0.5 + (rand() + rand() - 1) * (0.9 + 0.5 * (k / 56)),
      kx = Math.round(Math.cos(a) * f),
      kz = Math.round(Math.sin(a) * f),
      q = Math.hypot(kx, kz);
    if (q) list.push([kx & m, kz & m, Math.floor(rand() * n), kx / q ** 1.12, kz / q ** 1.12, 1 / q]);
  }
  const gx = new Float32Array(n * n),
    gz = new Float32Array(n * n),
    dx = new Float32Array(n * n),
    dz = new Float32Array(n * n);
  for (const [kx, kz, ph, ax, az, w] of list) {
    yield;
    for (let j = 0; j < n; j++) {
      let c = (kz * j + ph) & m;
      for (let i = 0, p = j * n; i < n; i++, p++) {
        const s = coseno[c],
          r = coseno[(c + (n >> 2)) & m] * w;
        gx[p] += ax * s;
        gz[p] += az * s;
        dx[p] += ax * r;
        dz[p] += az * r;
        c = (c + kx) & m;
      }
    }
  }
  let e = 0;
  for (let p = 0; p < n * n; p++) e += gx[p] ** 2 + gz[p] ** 2;
  e = Math.sqrt(e / (n * n));
  // Ruido que se repite: valores en una grilla de `c` celdas por lado.
  const ruido = (c) => {
    const g = Float32Array.from({ length: c * c }, rand),
      s = c / n;
    return (x, z) => {
      const u = (((x * s) % c) + c) % c,
        v = (((z * s) % c) + c) % c,
        i = Math.floor(u) % c,
        j = Math.floor(v) % c,
        a = (i + 1) % c,
        b = (j + 1) % c;
      let f = u - Math.floor(u),
        t = v - Math.floor(v);
      f = f * f * (3 - 2 * f);
      t = t * t * (3 - 2 * t);
      return (g[j * c + i] * (1 - f) + g[j * c + a] * f) * (1 - t) + (g[b * c + i] * (1 - f) + g[b * c + a] * f) * t;
    };
  };
  const nubes = [4, 9, 19, 41, 83].map(ruido),
    tuerce = [ruido(11), ruido(11), ruido(37), ruido(37)];
  // Burbujas: un punto por celda, corrido; el borde entre dos es el hilo de espuma. Dos tamaños.
  const celdas = (c) => {
    const P = Float32Array.from({ length: 2 * c * c }, () => 0.08 + 0.84 * rand()),
      s = c / n;
    return (x, z) => {
      const u = x * s,
        v = z * s,
        i = Math.floor(u),
        j = Math.floor(v);
      let a = 9,
        b = 9;
      for (let q = -1; q < 2; q++)
        for (let r = -1; r < 2; r++) {
          const k = 2 * ((((j + q) % c) + c) % c * c + ((((i + r) % c) + c) % c)),
            d = (i + r + P[k] - u) ** 2 + (j + q + P[k + 1] - v) ** 2;
          if (d < a) (b = a), (a = d);
          else if (d < b) b = d;
        }
      return Math.sqrt(b) - Math.sqrt(a);
    };
  };
  const gruesa = celdas(19),
    fina = celdas(53),
    data = new Uint8Array(n * n * 4),
    corre = (1.1 * n) / (2 * Math.PI) / (e * 9);
  for (let j = 0, p = 0; j < n; j++, j & 15 || (yield))
    for (let i = 0; i < n; i++, p++) {
      // La cresta se aprieta: cada punto toma la pendiente de más atrás.
      const x = Math.round(i + dx[p] * corre) & m,
        z = Math.round(j + dz[p] * corre) & m,
        q = z * n + x;
      const u = i + (tuerce[0](i, j) - 0.5) * 34 + (tuerce[2](i, j) - 0.5) * 9,
        v = j + (tuerce[1](i, j) - 0.5) * 34 + (tuerce[3](i, j) - 0.5) * 9,
        nube = nubes[0](i, j) * 0.36 + nubes[1](i, j) * 0.27 + nubes[2](i, j) * 0.18 + nubes[3](i, j) * 0.11 + nubes[4](i, j) * 0.08,
        g1 = Math.max(0, 1 - gruesa(u, v) / (0.12 + 0.3 * nube)),
        g2 = Math.max(0, 1 - fina(u, v) / 0.34);
      const k = p * 4;
      data[k] = Math.min(255, Math.max(0, 127.5 + (gx[q] / e) * 32));
      data[k + 1] = Math.min(255, Math.max(0, 127.5 + (gz[q] / e) * 32));
      data[k + 2] = 255 * Math.min(1, g1 * 0.85 + g2 * (0.18 + 0.4 * nube));
      data[k + 3] = 255 * Math.min(1, Math.max(0, (nube - 0.5) * 1.9 + 0.5));
    }
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  if (n === 512) waves = aguaUniforms.aguaOlas.value = t;
  return t;
}
// El cielo que se refleja: el mismo de main.js (hora y clima). Sin él (pruebas), el de la tarde.
const cielo = (k, r, g, b) => {
  const d = new T.Vector3(r, g, b);
  return {
    get value() {
      return globalThis.__sky?.material?.uniforms?.[k]?.value ?? d;
    },
  };
};
const uniforms = {
  aguaCenit: cielo("zenith", 0.022, 0.1, 0.5),
  aguaMedio: cielo("middle", 0.075, 0.25, 0.85),
  aguaHorizonte: cielo("horizon", 0.24, 0.48, 1.05),
  aguaNubes: { get value() { return Math.max(0, globalThis.__sky?.material?.uniforms?.clouds?.value ?? 0.25); } },
  aguaNube: cielo("cloudLight", 1, 1, 1),
  aguaCerca: { value: Array.from({ length: 16 }, () => new T.Vector4(0, 0, -1, -1)) },
};
// Hasta dónde llega la orla desde la orilla (m): en lo claro, hasta donde se deja de ver el fondo. La misma cuenta en el sombreador.
const corte = (esp, cla) => 1 + 4 * cla * Math.max(0, 1 - 2 * esp);

const VARIAS = "varying vec4 vAgua; varying vec3 aguaPos; varying vec2 vCorre; varying vec3 vOrla;\n",
  VARIAS_LECHO = "varying vec4 vLado, vBrazo; varying vec3 aguaPos; varying vec2 vCorre;\n";
const COMUN = `
uniform sampler2D aguaOlas; uniform float rainTime, wet, gotas, aguaNubes, aguaMarca, soplo, night;
uniform vec3 aguaCenit, aguaMedio, aguaHorizonte, aguaNube;
uniform int lampN; uniform vec4 lampPos[${LAMPS}];
vec3 aguaBrillo=vec3(0.); float aguaK=1.;
const mat2 AG1=mat2(.94,.34,-.34,.94),AG2=mat2(.82,-.57,.57,.82),AG3=mat2(.5,.87,-.87,.5);
float aguaAzar(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 aguaCielo(float up, float turbia){
  vec3 s=mix(aguaHorizonte,aguaMedio,smoothstep(0.,.28,up)); s=mix(s,aguaCenit,smoothstep(.18,1.,up));
  s=mix(s,vec3(.62,.66,.72)*aguaNube,min(.75,aguaNubes*.55));
  // Las olas mezclan pedazos de todo el cielo: más gris que un espejo. En el agua turbia, cálido: el celeste sobre el marrón daba un
  // lila que ningún río tiene.
  float g=dot(s,vec3(.3,.59,.11));
  return mix(mix(s,g*vec3(.93,1.,1.08),.42),g*vec3(.95,.95,.95),turbia);
}
// Gotas que caen: un anillo por celda, que se abre y se apaga (como wetRipple, rain.js).
vec2 aguaGotas(vec2 p){
  vec2 g=vec2(0.);
  for(int k=0;k<2;k++){
    vec2 q=p/(k==0?.55:.83)+float(k)*7.3,c=floor(q); float h=aguaAzar(c+float(k)*19.),t=fract(rainTime*1.1+h*9.);
    vec2 d=q-c-.3-.4*vec2(aguaAzar(c+3.1),aguaAzar(c+7.7)); float r=length(d),a=r-t*.42;
    g+=d/max(r,.01)*sin(a*38.)*exp(-a*a*260.)*(1.-t)*(1.-t);
  }
  return g;
}
`;
// playo: los arroyos angostos, transparentes: el fondo es el terreno de verdad (o el camino, en un vado). orla: la orilla de lo demás.
const sombreador = (tipo) => `
 {
  float t=rainTime,sd=vAgua.x,ole=vAgua.y,esp=vAgua.z,cla=vAgua.w;
  vec2 p=aguaPos.xz;
  vec3 toEye=cameraPosition-aguaPos; float dist=length(toEye); vec3 V=toEye/max(dist,.01);
  float fw=max(length(dFdx(p)),length(dFdy(p)));
  // Con más viento, más ola.
  ole=clamp(ole*(.85+.6*soplo),0.,1.3);
  // La corriente lleva las olas chicas: dos copias corridas que se turnan, así el dibujo no se estira nunca.
  float corre=step(.02,dot(vCorre,vCorre)),ph=fract(t*.11);
  vec2 q1=p-vCorre*9.*ph,q2=p-vCorre*9.*fract(ph+.5);
  float wA=mix(.5,1.-abs(2.*ph-1.),corre),wB=1.-wA;
  vec4 A=texture2D(aguaOlas,AG1*q1/5.3+t*vec2(.13,.06)),B=texture2D(aguaOlas,AG2*q2/6.7+vec2(.37,.11)+t*vec2(.1,-.03));
  // La mediana, de dos tamaños que no se repiten juntos.
  vec4 C=texture2D(aguaOlas,AG3*p/21.+t*vec2(.07,.035)),C2=texture2D(aguaOlas,AG1*p.yx/33.7+t*vec2(.028,.046)),D=texture2D(aguaOlas,p/97.+t*vec2(.032,.017));
  // Manchas de viento: donde pega, el agua se arruga y se ve de otro color.
  float mancha=texture2D(aguaOlas,AG2*p/433.+t*.0011).a*.6+texture2D(aguaOlas,p/1370.-t*.0004).a*.4,raf=.62+.76*smoothstep(.3,.7,mancha);
  vec2 chica=((A.rg-.5)*AG1*wA+(B.rg-.5)*AG2*wB)*8./sqrt(wA*wA+wB*wB);
  float s=(.045+.13*ole)*raf+.03*gotas;
  // Lo que ya no entra en un píxel se apaga acá y no sólo en los mipmaps: con el filtro anisótropo quedaba, de lejos, la repetición de costado.
  chica*=sqrt(1.-smoothstep(.05,.7,fw)); C.rg=mix(C.rg,vec2(.5),smoothstep(.5,3.,fw)); C2.rg=mix(C2.rg,vec2(.5),smoothstep(.8,4.5,fw));
  vec2 n=s*(.62*chica+((C.rg-.5)*AG3+((C2.rg-.5)*AG1).yx)*8.*.43+(D.rg-.5)*8.*(.25+.3*ole));
  // Lo que a esta distancia no entra en un píxel no se pierde: es rugosidad.
  float fina=.38*smoothstep(.05,.7,fw)+.36*smoothstep(.25,3.,fw)+.2*smoothstep(1.2,14.,fw),var=s*s*fina+.0003;
  if(gotas>0.&&dist<45.) n+=aguaGotas(p)*.5*gotas*(1.-smoothstep(12.,45.,dist));
  float turbia=1.-smoothstep(0.,.3,cla);
  // Color de adentro: se ve más donde la cara de la ola mira al que mira.
  vec3 body=diffuseColor.rgb*(.92+.16*mancha)*(1.+clamp(dot(n,V.xz),-.3,.4)*(.6+ole));
  body=mix(body,vec3(dot(body,vec3(.3,.59,.11))),.55*smoothstep(.4,1.,aguaNubes)); // con el cielo tapado el agua pierde el color
  float K=mix(6.5,.35,sqrt(cla));
  float f=0.,lace=max(A.b*wA+B.b*wB,C.b*.7);
  ${tipo === "lejos" ? "" : `
  if(corre>.5){
   // Vetas y remolinos a lo largo de la corriente.
   vec2 c=vCorre*4.; float veta=0.; vec2 q=p-vCorre*20.*fract(t*.05),r=p-vCorre*20.*fract(t*.05+.5);
   float wq=1.-abs(2.*fract(t*.05)-1.);
   for(int k=-1;k<2;k++) veta+=mix(texture2D(aguaOlas,(r+c*float(k))/31.+.4).a,texture2D(aguaOlas,(q+c*float(k))/31.).a,wq);
   veta=smoothstep(.36,.64,veta/3.);
   body*=.965+.07*veta; n*=.75+.5*veta;
  }`}
  // El fondo cerca de la orilla: arena o piedras, que se mueven apenas con la ola.
  float hondo=vOrla.y+.03*(D.a-.5),arena=max(vOrla.x,0.);
  float dentro=${tipo === "orla" || tipo === "hondo" ? "smoothstep(1.+4.*cla*max(0.,1.-2.*esp),3.5+4.*cla*max(0.,1.-2.*esp),sd)" : "1."};
  float ve=exp(-max(hondo,0.)*K);
  ${tipo === "lejos" ? "" : `
  { vec2 fp=p+n*.3; float piedra=texture2D(aguaOlas,fp/2.9).b*.5+texture2D(aguaOlas,fp.yx/1.7).a*.6;
    vec3 fondo=mix(mix(vec3(.16,.115,.065),vec3(.19,.185,.13),cla)*mix(1.,.55+.85*piedra,1.-smoothstep(12.,70.,dist)),mix(vec3(.38,.31,.21),vec3(.25,.2,.135),smoothstep(1.,6.,sd)),arena);
    fondo=mix(fondo,vec3(.17,.165,.145)*mix(1.,.45+piedra,1.-smoothstep(12.,70.,dist)),vOrla.z); // canto rodado
    // Lo opaco que queda debajo de la orla muestra sólo el fondo: el agua se la pone ella. Con las dos, una raya oscura a lo largo de la costa.
    body=mix(body,fondo,${tipo === "hondo" ? "mix(1.,ve*.9,dentro)" : "ve*dentro*.9"}); }
  // Rompiente: la ola se para al llegar a lo playo, rompe de a pedazos y queda una alfombra de espuma que se deshace.
  if(esp>.02&&sd<27.8){
   vec2 dx=dFdx(p),dy=dFdy(p); float de=dx.x*dy.y-dx.y*dy.x; vec2 g=vec2(dFdx(sd)*dy.y-dFdy(sd)*dx.y,dFdy(sd)*dx.x-dFdx(sd)*dy.x)/(abs(de)<1e-9?1e-9:de);
   g/=max(length(g),1.);
   float s1=sd+(texture2D(aguaOlas,p/131.).a-.5)*13.+(C.a-.5)*2.4,u=s1/13.+t*.15,id=floor(u),h=fract(u);
   // Con la pendiente a mano: donde cambia id el lugar salta, y la placa leía el nivel más borroso: una raya punteada de un píxel.
   float tramo=textureGrad(aguaOlas,p/88.+vec2(id*.371,id*.173),dx/88.,dy/88.).a,alto=smoothstep(.34,.66,tramo)*esp;
   float zona=smoothstep(27.,17.,sd)*smoothstep(.5,5.,sd);
   float cara=smoothstep(.93,1.,h)+1.-smoothstep(0.,.07,h),lomo=smoothstep(0.,.1,h)*exp(-h*3.2);
   n+=g*zona*alto*(.42*cara-.1*lomo);
   body*=1.+zona*alto*(1.1*smoothstep(0.,.05,h)*exp(-h*9.)-.35*cara); // la cresta deja pasar la luz
   float rompe=zona*smoothstep(.3,.75,alto+(1.-sd/30.)*.35*esp);
   f=max(f,rompe*smoothstep(0.,.025,h)*exp(-h*6.)*(.75+.5*B.a));
   f=max(f,rompe*exp(-h*2.1)*smoothstep(.25,.8,lace+.35*C.a-.55*h)*.85);
  }`}
  // Corderitos mar adentro.
  if(esp>.3){ // Rayitas en la cresta de la ola larga, no manchas.
   vec2 cp=AG1*(p-t*vec2(1.1,.6)); float cr=texture2D(aguaOlas,cp/vec2(41.,113.)).a*.45+texture2D(aguaOlas,AG2*cp/vec2(13.,17.)+.3).a*.3+texture2D(aguaOlas,cp/vec2(5.3,14.)+.7).a*.25;
   cr=smoothstep(.69,.82,cr+(raf-1.)*.16)*smoothstep(.45,1.05,ole)*smoothstep(8.,24.,sd);
   f=max(f,cr*mix(smoothstep(.1,.6,lace+.25*C.a),.4,smoothstep(.1,.8,fw))*.6); }
  ${tipo === "orla" ? `
  // El borde sale de la distancia a la orilla del mapa y no de dónde el suelo corta el agua, que son triángulos.
  float filoR=sd+.75+(C.a-.5)*.9+(B.a-.5)*.35,film=smoothstep(-.12,.3,filoR),moja=0.;
  hondo=max(hondo,min(filoR,.6)*.2);
  if(arena>.01){
   // La ola que sube por la playa: rápido para arriba, despacio para abajo, cada una hasta donde le da.
   float sube=1.2+7.*esp,lado=texture2D(aguaOlas,p/173.).a,tt=t/8.5+lado*2.3,x=fract(tt),id=floor(tt);
   float va=x<.3?sin(x/.3*1.5708):.5+.5*cos((x-.3)/.7*3.1416);
   float borde=(textureGrad(aguaOlas,p/27.+id*.37,dFdx(p)/27.,dFdy(p)/27.).a-.5)*4.*min(1.,esp*1.4+.15)+(C.a-.5)*.9;
   float E=-1.2-sube*(.45+.55*aguaAzar(vec2(id,3.)))*va+borde,q=sd-E;
   // Más arriba, la arena que mojaron las de antes.
   float mx=-2.2-sube+(texture2D(aguaOlas,p/27.+.2).a-.5)*3.;
   moja=arena*smoothstep(mx-2.2,mx+1.6,sd+(B.a-.5)*1.2);
   film=mix(film,smoothstep(0.,.16,q),arena);
   hondo=mix(hondo,max(hondo,0.)+max(q,0.)*.035,arena);
   float filo=smoothstep(0.,.1,q)*exp(-q*mix(1.1,3.,smoothstep(.3,.55,x)));
   float alfombra=smoothstep(.22,.75,lace+.3*C.a-.12-.45*x)*exp(-max(q,0.)*.2)*(1.-.6*x);
   f=max(f,arena*film*min(1.,esp*1.6)*max(filo*(.55+.5*A.b),alfombra*.85)*(1.-dentro));
   f=max(f,arena*film*filo*.35*(1.-dentro));
  }
  // Una resaca apenas, contra la barranca.
  f=max(f,(1.-arena)*film*(1.-smoothstep(.0,.9,filoR))*lace*(.1+.5*ole));
  ve=exp(-max(hondo,0.)*K)*(1.-dentro);` : ""}
  f=clamp(f,0.,.95);
  vec3 N=normalize(vec3(-n.x,1.,-n.y));
  // Fresnel de una superficie rugosa (Bruneton): a lo lejos se ven las caras de las olas que miran al que mira, y el agua nunca es un
  // espejo al ras. Con el de un plano, el Paraná desde un puente era blanco como nieve.
  float sv=sqrt(var),nv=max(dot(N,V),.015);
  float F=.02+.98*pow(1.-nv,5.*exp(-2.69*sv))/(1.+22.7*pow(sv,1.5));
  F*=mix(1.,.8,turbia);${tipo === "hondo" ? " F*=dentro; f*=dentro;" : ""}
  vec3 R=reflect(-V,N);
  vec3 sky=aguaCielo(min(1.,abs(R.y)+1.1*sv),turbia);
  // El sol: cuántas caras de ola lo mandan al ojo. Cerca, chispas; lejos, el camino de luz.
  vec3 Ls=vec3(0.),Lc=vec3(0.);
  #if NUM_SUN_LIGHTS > 0
   Ls=sunLights[0].direction; Lc=sunLights[0].color;
  #elif NUM_DIR_LIGHTS > 0
   Ls=directionalLights[0].direction; Lc=directionalLights[0].color;
  #endif
  { vec3 Lw=(vec4(Ls,0.)*viewMatrix).xyz,H=normalize(Lw+V); vec2 dh=H.xz/max(H.y,.05)+n; float v2=var+.0009;
    float h2=H.y*H.y,Dg=exp(-min(dot(dh,dh)/v2,60.))/(3.1416*v2*h2*h2),fh=.02+.98*pow(1.-max(dot(H,V),0.),5.);
    aguaBrillo=Lc*min(Dg*fh/(4.*max(V.y,.07)),3.)*smoothstep(0.,.05,Lw.y)*(1.-f)${tipo === "hondo" ? "*dentro" : ""}; }
  // Las luminarias, de noche: una columna de luz quebrada hacia el que mira.
  if(night>.01&&dist<260.){
   vec3 e=vec3(0.); float v2=var+.0012;
   for(int i=0;i<lampN;i++){ vec3 L=lampPos[i].xyz-aguaPos; float d2=dot(L,L)+.5; L*=inversesqrt(d2); vec3 H=normalize(L+V); vec2 dh=H.xz/max(H.y,.05)+n;
    float h2=H.y*H.y; e+=abs(lampPos[i].w)/d2*exp(-min(dot(dh,dh)/v2,60.))/(v2*h2*h2)*(.02+.98*pow(1.-max(dot(H,V),0.),5.))*(lampPos[i].w<0.?vec3(${LED}):vec3(${SODIUM})); }
   aguaBrillo+=min(e*2.2/max(V.y,.07),vec3(5.))*night*(1.-f);
  }
  // De noche y de arriba el agua casi no refleja: era un agujero negro. La luz de la noche, que entra y vuelve, con las olas y las manchas de viento.
  vec3 luna=night*(vec3(.0052,.0078,.0115)+mix(body,vec3(dot(body,vec3(.3,.59,.11))),.5)*.022)*(.65+.7*mancha)*(1.+clamp(2.6*dot(n,vec2(.6,.8)),-.6,1.4))*(1.-f)${tipo === "hondo" ? "*dentro" : ""};
  vec3 blanca=vec3(.74,.76,.74)*mix(vec3(1.),vec3(.95,.87,.74),turbia);
  aguaK=(1.-f)*(1.-.35*min(ole,1.))*(1.-.3*turbia);
  ${
    tipo === "playo"
      ? `// Poca agua: la clara apenas oscurece el lecho y la turbia lo tapa con su color; el cielo, sólo mirando al ras; hilos de corriente donde se arruga.
  float hondoA=smoothstep(-.15,.75,sd),hilo=.55*smoothstep(.52,.74,C.a*.4+(A.a*wA+B.a*wB)*.6)*(1.-smoothstep(15.,60.,dist));
  float cieloA=dot(sky,vec3(.3,.59,.11)); sky=mix(sky,vec3(.95,1.,1.04)*cieloA,.6);
  f=max(f,(1.-smoothstep(.1,.7,sd))*.03);
  float Fa=min(.62,.07+F*1.25); // un mínimo de cielo: de arriba, sin eso, no se veía que había agua
  hilo*=.1; float tinte=(mix(.4,.68,turbia)+.24*hondoA)*(1.-Fa),su=max(tinte+Fa+hilo+f,.001),aa=clamp(su,.001,1.)*smoothstep(-.28,.02,sd);
  diffuseColor=vec4((mix(vec3(.035,.05,.04),diffuseColor.rgb*.8,.25+.75*turbia)*(.8+.4*mancha)*tinte+blanca*(hilo+f))/su,aa);
  totalEmissiveRadiance+=(sky*Fa*.85+luna*.5)/su; aguaBrillo*=.3/su;`
      : tipo === "orla"
        ? `// Capas: la arena mojada (más oscura y con brillo de cielo) y, encima, la lámina de agua.
  float aw=(1.-ve*(1.-F))*film*(1.-f)+f*film; vec3 cw=body*(1.-ve)*(1.-F)*(1.-f)*film+blanca*f*film,ew=(sky*F*.82*(1.-f)+luna*(1.-ve))*film;
  float am=moja*(1.-aw),Fm=F*.55; vec3 cm=vec3(.1,.076,.05)*.62*am,em=dot(sky,vec3(.3,.59,.11))*vec3(.94,.98,1.04)*Fm*am;
  float aa=clamp(aw+am*(.62+Fm*.38),.0,1.),su=max(aa,.004);
  diffuseColor=vec4((cw+cm)/su,aa); totalEmissiveRadiance+=(ew+em)/su; aguaBrillo*=(film+am*.06)/max(su,.15);`
        : `diffuseColor.rgb=mix(body*(1.-F),blanca,f);
  totalEmissiveRadiance+=sky*F*.82*(1.-f)+luna;`
  }
 }`;
// Los cantos rodados: se pintan la primera vez que hay un río o un lago de montaña.
const aguaCantos = { value: null };
function texturaCantos(n = 256) {
  const t = new T.DataTexture(pintaCantos(n), n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// El lecho de piedras (agua-lecho.js): el canto rodado y, entre las piedras, los brazos de agua. No lleva la marca del reflejo: es casi todo seco.
const LECHO = `
 {
  float t=rainTime,cla=vLado.z,mata,dist=length(cameraPosition-aguaPos);
  vec2 p=aguaPos.xz; vec3 V=(cameraPosition-aguaPos)/max(dist,.01),agua=diffuseColor.rgb;
  float fw=max(length(dFdx(p)),length(dFdy(p)));
  vec3 pi=cantosRodados(p,vLado.w,mata);
  vec4 Wa=texture2D(aguaOlas,p/23.+.7); float fina=texture2D(aguaOlas,p/5.7).a-.5;
  float sd=-9.;
  if(vBrazo.y>-40.) sd=max(vBrazo.y-abs(vLado.x-vBrazo.x),vBrazo.w-abs(vLado.x-vBrazo.z))+(Wa.a-.5)*2.4+fina*.7;
  // Un río con polígono: barras a lo largo de la corriente, más tupidas contra la orilla. El agua es la de siempre, que queda abajo.
  float barras=step(vBrazo.y,-40.)*step(-60.,vBrazo.y);
  { vec2 c=vCorre/max(length(vCorre),.01)*24.; float b=(texture2D(aguaOlas,p/117.).a+texture2D(aguaOlas,(p+c)/117.).a+texture2D(aguaOlas,(p-c)/117.).a)/3.;
    // En la orilla, donde el fondo es playo, y bien adentro (agua.js, suelo).
    b+=.2*(1.-smoothstep(-1.,4.,vLado.x))-.3*smoothstep(2.,5.,vLado.x)*(1.-smoothstep(12.,17.,vLado.x))+(Wa.a-.5)*.1-.03; sd=mix(sd,(.565-b)*40.*vBrazo.x+(1.-vBrazo.x)*6.+fina,barras); }
  float film=smoothstep(-.04,.14,sd),humedo=smoothstep(-.9,.05,sd);
  pi=mix(pi,vec3(.125,.13,.055)*(.65+.7*Wa.a),mata*.8*smoothstep(.6,2.5,-sd)*step(-60.,vBrazo.y)); // matas de pasto en lo que no moja seguido
  pi*=mix(1.,.5,humedo);
  float borde=smoothstep(-.2,.9,vLado.y+(Wa.a-.5)*4.+fina*1.5-1.);
  // La corriente, con las mismas olas del agua grande.
  float ph=fract(t*.16),wA=1.-abs(2.*ph-1.),wB=1.-wA,v=length(vCorre);
  vec4 A=texture2D(aguaOlas,AG1*(p-vCorre*6.*ph)/3.1),B=texture2D(aguaOlas,AG2*(p-vCorre*6.*fract(ph+.5))/3.7+.37);
  float s=.05+.05*v,var=s*s*.5*smoothstep(.03,.6,fw)+.0006;
  vec2 n=s*((A.rg-.5)*AG1*wA+(B.rg-.5)*AG2*wB)*8./sqrt(wA*wA+wB*wB)*.6*(1.-.7*smoothstep(.05,.7,fw));
  if(gotas>0.&&dist<45.) n+=aguaGotas(p)*.5*gotas*(1.-smoothstep(12.,45.,dist));
  float turbia=1.-smoothstep(0.,.3,cla),ve=exp(-clamp(.05+.17*sd,0.,.55)*mix(6.5,.8,sqrt(cla)));
  // Espuma donde el agua corre entre las piedras.
  float rizo=smoothstep(.5,.85,max(A.b*wA+B.b*wB,.0)*.7+Wa.a*.45)*clamp(v-.8,0.,1.)*.3*smoothstep(.42,.62,Wa.a)*film*(1.-.6*smoothstep(.1,.8,fw));
  vec3 N=normalize(vec3(-n.x,1.,-n.y)); float sv=sqrt(var),nv=max(dot(N,V),.015),F=(.02+.98*pow(1.-nv,5.*exp(-2.69*sv))/(1.+22.7*pow(sv,1.5)))*mix(1.,.8,turbia);
  vec3 sky=aguaCielo(min(1.,abs(reflect(-V,N).y)+1.1*sv),turbia),Ls=vec3(0.),Lc=vec3(0.);
  #if NUM_SUN_LIGHTS > 0
   Ls=sunLights[0].direction; Lc=sunLights[0].color;
  #elif NUM_DIR_LIGHTS > 0
   Ls=directionalLights[0].direction; Lc=directionalLights[0].color;
  #endif
  { vec3 Lw=(vec4(Ls,0.)*viewMatrix).xyz,H=normalize(Lw+V); vec2 dh=H.xz/max(H.y,.05)+n; float v2=var+.0012,h2=H.y*H.y;
    aguaBrillo=Lc*min(exp(-min(dot(dh,dh)/v2,60.))/(3.1416*v2*h2*h2)*(.02+.98*pow(1.-max(dot(H,V),0.),5.))/(4.*max(V.y,.07)),2.)*smoothstep(0.,.05,Lw.y)*film*(1.-rizo)*(1.-barras); }
  vec3 blanca=vec3(.74,.76,.74)*mix(vec3(1.),vec3(.95,.87,.74),turbia),mojado=mix(agua*(.85+.4*Wa.a),pi,ve)*(1.-F);
  diffuseColor=vec4(mix(pi*mix(1.,.72,wet),mix(mojado,blanca,rizo),film),borde*mix(1.,1.-film,barras));
  totalEmissiveRadiance+=sky*(F*film*(1.-rizo)*.85+.05*humedo*(1.-film));
 }`;
function material(tipo) {
  const lejos = tipo === "lejos",
    orla = tipo === "orla",
    lecho = tipo === "lecho",
    blando = orla || tipo === "playo",
    m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  if (blando) mezclaDeAgua(m);
  if (lejos) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  // Lo opaco no se corre para atrás con polygonOffset: al ras, pasando 1 km, un píxel de pendiente es más que los 2 m que lo separan del
  // fondo, y el fondo partía el mar con una franja de arena (Mar del Plata, Bariloche).
  // Mezcla común en el color; el alfa de la escena queda como está (ahí va la marca del agua de al lado).
  if (lecho) Object.assign(m, { transparent: true, forceSinglePass: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
  m.name = { lejos: "agua lejos", playo: "arroyo", orla: "orilla", hondo: "agua", lecho: "lecho de piedras" }[tipo];
  m.customProgramCacheKey = () => "agua-" + tipo;
  m.onBeforeCompile = (s) => {
    texturaOlas();
    const { night, lampPos, lampN } = nightUniforms;
    Object.assign(s.uniforms, uniforms, { night, lampPos, lampN, rainTime: rainUniforms.rainTime, wet: rainUniforms.wet, gotas: rainUniforms.gotas, soplo: rainUniforms.soplo, aguaMarca: aguaUniforms.aguaMarca, aguaOlas: aguaUniforms.aguaOlas, aguaCantos });
    s.vertexShader =
      (lecho ? "attribute vec4 lado, brazo; attribute vec2 corre;\n" + VARIAS_LECHO : `attribute vec4 agua; ${lejos ? "" : "attribute vec2 corre; attribute vec3 orla;"}\n` + VARIAS) +
      s.vertexShader
        .replace("#include <begin_vertex>", lecho ? "#include <begin_vertex>\n vLado=lado; vBrazo=brazo; aguaPos=transformed; vCorre=corre;" : `#include <begin_vertex>\n vAgua=agua; aguaPos=transformed; vCorre=${lejos ? "vec2(0.)" : "corre"}; vOrla=${lejos ? "vec3(0.,3.,0.)" : "orla"};`)
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
 ${orla ? `// Para la profundidad, un poco más cerca: el suelo de la playa es una malla más gruesa y asomaba en triángulos.
 { float d=length(mvPosition.xyz),b=min(.06+d*.004+.36*(1.-smoothstep(4.,8.,agua.x)),d*.4)*step(0.,orla.x); vec4 c=projectionMatrix*vec4(mvPosition.xyz*(1.-b/max(d,.01)),1.); gl_Position.z=c.z/c.w*gl_Position.w; }` : ""}`,
        );
    s.fragmentShader =
      (lecho ? VARIAS_LECHO : VARIAS) +
      COMUN +
      (lecho ? CANTOS_GLSL : "") +
      (lejos ? "uniform vec4 aguaCerca[16];\n" : "") +
      s.fragmentShader
        .replace("void main() {", lejos ? "void main() {\n for(int k=0;k<16;k++){ vec4 r=aguaCerca[k]; if(aguaPos.x>r.x&&aguaPos.x<r.z&&aguaPos.z>r.y&&aguaPos.z<r.w) discard; }" : "void main() {")
        .replace("#include <color_fragment>", "#include <color_fragment>" + (lecho ? LECHO : sombreador(tipo)))
        // A la sombra (un puente, un edificio) no hay brillo de sol: lo dice la luz que ya se calculó.
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
 { vec3 sL=vec3(0.); float sN=1.;
  #if NUM_SUN_LIGHTS > 0
   sL=sunLights[0].color; sN=max(dot(normal,sunLights[0].direction),0.);
  #elif NUM_DIR_LIGHTS > 0
   sL=directionalLights[0].color; sN=max(dot(normal,directionalLights[0].direction),0.);
  #endif
  float da=dot(reflectedLight.directDiffuse,vec3(1.))/max(dot(diffuseColor.rgb*sL,vec3(1.))*abs(sN)*.31831,1e-5);
  totalEmissiveRadiance+=aguaBrillo*max(smoothstep(.2,.9,da),night); }`,
        )
        .replace("#include <fog_fragment>", `#include <fog_fragment>${blando || lecho ? "" : "\n float aguaVe=1.;\n #if defined(USE_FOG) && defined(FOG_EXP2)\n aguaVe=1.-fogLejos.a;\n #endif\n gl_FragColor.a=mix(1.,-aguaK*aguaVe,aguaMarca);"}`);
  };
  return m;
}
const mat = material("hondo"),
  matLejos = material("lejos"),
  matPlayo = material("playo"),
  matOrla = material("orla"),
  matLecho = material("lecho");
export const materiales = { hondo: mat, lejos: matLejos, playo: matPlayo, orla: matOrla, lecho: matLecho };

/** Geometría de three con lo que arma agua.js (arreglos comunes). */
function geometria({ position, agua, color, corre, orla, index }) {
  const g = new T.BufferGeometry(),
    normal = new Int8Array(position.length);
  for (let k = 1; k < normal.length; k += 3) normal[k] = 127;
  g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new T.BufferAttribute(normal, 3, true));
  g.setAttribute("agua", new T.Float32BufferAttribute(agua, 4));
  g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  if (corre) g.setAttribute("corre", new T.Float32BufferAttribute(corre, 2));
  if (orla) g.setAttribute("orla", new T.Float32BufferAttribute(orla, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}
function geometriaDeLecho(m) {
  const g = new T.BufferGeometry(),
    normal = new Int8Array(m.position.length);
  for (let k = 1; k < normal.length; k += 3) normal[k] = 127;
  g.setAttribute("normal", new T.BufferAttribute(normal, 3, true));
  for (const [k, n] of Object.entries(DATOS)) g.setAttribute(k, new T.Float32BufferAttribute(m[k], n));
  g.setIndex(m.index);
  g.computeBoundingSphere();
  return g;
}
const quieta = (m, group) => {
  m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
  group.add(m);
  return m;
};
// Sólo lo llama three si se ve: así post.js no busca reflejos donde no hay agua.
const seVe = () => void (aguaUniforms.aguaHay.value = 1);

const PILETA = [0.1, 0.175, 0.17]; // el agua de una fuente, sobre un fondo claro
/**
 * El agua de una tesela, en pasos (generador, como relieve.js). relief: con `fromLayers` hecho; ll(x, z): [lat, lon];
 * solid: lote para el murallón; defensas: Defensas donde choca la baranda; inside(x, z): si es de esta tesela; piso(x, z): la altura del
 * suelo dibujado (drawnHeight); tapado(x, z): si hay una calzada, un puente o su vereda encima.
 */
export function* aguaDeTesela({ relief, group, ll, solid, defensas, inside, piso, tapado, muelles = [], puertos = [], triangula }) {
  const A = relief.agua,
    ver = (cls, x, z, area) => aspecto(cls, ...ll(x, z), area);
  const m = A ? yield* mallaPasos(A, ver) : { position: [], agua: [], color: [], index: [] };
  m.corre = [];
  m.campo = new Array(m.position.length / 3).fill(1); // 1, del mapa de polígonos; 0, de la cinta de un cauce
  if (A) {
    const corre = corrientes(relief.streams.filter((s) => s.dentro?.some((d) => d > 0)), A),
      v = [0, 0];
    for (let k = 0; k < m.position.length; k += 3) {
      const x = m.position[k],
        z = m.position[k + 2],
        c = A.polys[A.en1(A.who, x, z) - 1];
      corre(x, z, v);
      // En un lago o un embalse el río que lo cruza casi no se nota.
      const q = c?.cls === "river" || c?.cls === "canal" ? 1 : 0;
      m.corre.push(v[0] * q, v[1] * q);
      if ((k & 6143) === 0) yield true;
    }
  }
  // Cauces: una cinta con el eje más hondo que los bordes.
  const chico = { position: [], agua: [], color: [], corre: [], orla: [], index: [] },
    grande = m,
    lecho = nuevoLecho(),
    costa = nuevoLecho(),
    suelo = piso || ((x, z) => relief.at(x, z) - 0.16),
    // De gris en la Patagonia a tostado en Cuyo y el NOA.
    tono = (x, z) => Math.min(1, Math.max(0, (ll(x, z)[0] + 38) / 5)),
    // El color de un arroyo: el de su zona, y al llegar a un lago o un río, el de ése. Entraba casi blanco en una laguna verde.
    deArroyo = (x, z) => {
      const v = ver("stream", x, z),
        s = A ? A.orilla(x, z) : -TOPE,
        p = s > -TOPE && A.polys[A.en1(A.who, x, z) - 1];
      if (!p) return v;
      const w = ver(p.como || p.cls, x, z, p.vista || 0),
        q = Math.min(1, Math.max(0, (s + 26) / 24)),
        f = q * q * (3 - 2 * q),
        mezcla = (a, b) => a + (b - a) * f;
      return { ...v, claridad: mezcla(v.claridad, w.claridad), color: v.color.map((c, n) => mezcla(c, w.color[n])) };
    };
  for (const run of relief.cintas(-0.12)) {
    if (run.lecho || run.piedra > 0.3) {
      cintaDeLecho(lecho, run, { suelo, tapado, ver: deArroyo, tono: tono(run[0][1][0], run[0][1][2]) });
      yield;
      continue;
    }
    const m = run.half < 4.5 ? chico : grande;
    run.forEach((sec, k) => {
      const v = deArroyo(sec[1][0], sec[1][2]);
      const at = m.position.length / 3,
        [, , a] = (run[k - 1] || sec)[1],
        [, , b] = (run[k + 1] || sec)[1],
        dx = (run[k + 1] || sec)[1][0] - (run[k - 1] || sec)[1][0],
        L = Math.hypot(dx, b - a) || 1,
        // Más empinado, más rápido.
        cae = Math.abs((run[k - 1] || sec)[1][1] - (run[k + 1] || sec)[1][1]) / L,
        rapido = Math.min(2.2, 0.5 + 9 * Math.sqrt(cae) * 0.8);
      sec.forEach((q, side) => {
        m.position.push(...q);
        // Un arroyo angosto es playo: en el medio también se ve el fondo.
        m.agua.push(side === 1 ? (run.half < 4.5 ? Math.min(run.half, 1.1) : run.half) : -0.3, v.oleaje, 0, v.claridad);
        m.color.push(...v.color);
        const w = side === 1 ? rapido : rapido * 0.4;
        m.corre.push((dx / L) * w, ((b - a) / L) * w);
        m.campo?.push(0);
        m.orla?.push(0, 0.4, 0);
      });
      // La cara, para arriba: al revés three le da vuelta la normal (DoubleSide) y el río quedaba sin sol, casi negro a mediodía.
      if (k) for (const s of [0, 1]) m.index.push(at - 3 + s, at - 2 + s, at + 1 + s, at - 3 + s, at + 1 + s, at + s);
    });
  }
  // Las fuentes de plaza (agua-fuentes.js): el agua es la de siempre, quieta y de color parejo, adentro de su borde.
  if (triangula)
    for (const r of relief.fuentes || []) {
      armarFuente(r, {
        quad: (...c) => solid.quad(...c),
        suelo,
        triangula,
        tope: (...t) => defensas?.add(...t),
        agua: (pos, tri) => {
          const at = m.position.length / 3;
          for (const q of pos) {
            m.position.push(...q);
            m.agua.push(17, 0.03, 0, 0.3);
            m.color.push(...PILETA);
            m.corre.push(0, 0);
            m.campo.push(0);
          }
          for (const k of tri) m.index.push(at + k);
        },
      });
      yield;
    }
  yield true;
  const pone = (g, material, orden) => {
    if (!g.index.length) return;
    const mesh = new T.Mesh(geometria(g), material);
    mesh.receiveShadow = true;
    mesh.userData.agua = true;
    mesh.onBeforeRender = seVe;
    if (orden) mesh.renderOrder = orden;
    quieta(mesh, group);
  };
  pone(chico, matPlayo, 3);
  const ponePiedras = (g, orden) => {
    if (!g.index.length) return;
    aguaCantos.value ??= texturaCantos();
    const mesh = new T.Mesh(geometriaDeLecho(g), matLecho);
    mesh.receiveShadow = true;
    mesh.userData.agua = true;
    mesh.renderOrder = orden;
    quieta(mesh, group);
  };
  if (m.index.length) {
    // Dónde hay murallón, para dibujar: se apaga de a poco en sus puntas. De un vértice al otro, donde la pared termina y empieza la playa el
    // agua pasaba de honda a playa de golpe: una mancha neblinosa (San Martín de los Andes).
    const muroEn = (x, z) => {
      const w = A?.muro ? A.lee(A.muro, x, z) : 0;
      if (!w) return 0;
      let v = 0;
      for (let k = 0; k < 8; k++) v += A.lee(A.muro, x + 9 * Math.cos(k * 0.785), z + 9 * Math.sin(k * 0.785));
      return w * Math.min(1, Math.max(0, (v / 8 - 0.4) / 0.45));
    };
    // Costa y barras de canto rodado: lagos y ríos con polígono de la montaña.
    if (A) {
      const muros = new Map(),
        pol = (v) => A.polys[A.en1(A.who, m.position[3 * v], m.position[3 * v + 2]) - 1],
        cerro = !!relief.pedregal && (pedregal(...ll(A.X + A.S / 2, A.Z + A.S / 2)) > 0 || A.polys.some((p) => p.piedra)); // lo prende world.js
      m.canto = new Float32Array(m.campo.length);
      if (cerro)
        for (let v = 0; v < m.canto.length; v++) {
          if ((v & 2047) === 2047) yield true;
          const x = m.position[3 * v],
            z = m.position[3 * v + 2],
            p = m.campo[v] ? pol(v) : null;
          if (!p || m.agua[4 * v] > (p.cls === "river" ? Infinity : 14) || tapado?.(x, z)) continue;
          const k = p.cls === "river" ? A.cantos(x, z) : p.como !== "river" && (p.cls === "lake" || p.cls === "pond" || p.cls === "lagoon") && p.area > 8000 ? pedregal(...ll(x, z)) : 0;
          if (k > 0) m.canto[v] = k * (1 - muroEn(x, z)) * (1 - (A.piedra ? A.lee(A.piedra, x, z) : 0));
        }
      if (cerro && m.canto.some((k) => k > 0)) costaDePiedra(costa, lecho, m, { piedra: (v) => m.canto[v], rio: (v) => m.campo[v] && pol(v)?.cls === "river", tono: (v) => tono(m.position[3 * v], m.position[3 * v + 2]), suelo, paso: A.g });
      yield true;
    } else m.canto = new Float32Array(m.campo.length);
    // Contra un murallón la pared va a pique: es agua honda, sin orilla que mostrar.
    if (A?.muro) for (let k = 0, p = 0; k < m.agua.length; k += 4, p += 3) m.agua[k] += 9 * muroEn(m.position[p], m.position[p + 2]) * Math.min(1, Math.max(0, m.agua[k] + 1)); // lo que queda atrás de la pared, no
    // Entre las piedras de una escollera la ola no hace playa ni rompe en filas.
    if (A?.piedra) for (let k = 2, p = 0; k < m.agua.length; k += 4, p += 3) m.agua[k] *= 1 - 0.8 * A.lee(A.piedra, m.position[p], m.position[p + 2]);
    const { hondo, orla } = yield* parteOrilla(
      { index: m.index, position: [m.position, 3], agua: [m.agua, 4], color: [m.color, 3], corre: [m.corre, 2], campo: [m.campo, 1], canto: [m.canto, 1] },
      (v) => m.agua[4 * v],
      (v) => corte(m.agua[4 * v + 2], m.agua[4 * v + 3]),
    );
    // La playa que termina contra un murallón o un pasto se apaga en unos metros: de un vértice al otro era una raya.
    const arenaEn = (x, z) => {
      let a = A.arena(x, z);
      if (a) for (const [u, v] of [[3, 3], [3, -3], [-3, 3], [-3, -3]]) a += A.arena(x + u, z + v);
      return Math.max(0, 0.4 * a - 1);
    };
    // Por vértice, cuánto de playa tiene y cuánta agua hay hasta el suelo; la orla, además, apoyada en la tierra donde la ola sube.
    for (const g of [hondo, orla]) {
      g.orla = [];
      for (let k = 0, n = 0; k < g.position.length; k += 3, n += 4) {
        const x = g.position[k],
          z = g.position[k + 2],
          y = g.position[k + 1],
          canto = g.canto[n / 4],
          // La costa de piedras es más parada que una playa: la ola casi no la sube.
          arena = (A && A.orilla(x, z) > -TOPE ? arenaEn(x, z) : 0) * (1 - 0.8 * canto);
        // El fondo se cava hasta 2,5 m: para la vista sigue bajando, si no en un lago transparente se veía la arena hasta el medio.
        const baja = 0.35 * Math.max(0, g.agua[n] - 5);
        if (g.agua[n] > 16) {
          g.orla.push(arena, 2.5 + baja, canto);
          continue;
        }
        const h = suelo(x, z),
          muro = muroEn(x, z);
        // Bajo un puente, una calle o su vereda el agua queda en su lugar y no se adelanta (arena negativa, ver el vértice): levantada hasta
        // el suelo dibujado, en Salta cruzaba la calzada como una franja de barro. Una cinta de cauce tampoco: su borde va enterrado.
        const quieta = g === orla && (!g.campo[n / 4] || tapado?.(x, z));
        g.orla.push(quieta ? -1 : arena, y - h + 3 * muro + baja, canto);
        if (g === orla && !muro && !quieta) g.position[k + 1] = Math.max(y, Math.min(h + 0.03, y + 1.2));
        if ((k & 1535) === 0) yield true;
      }
    }
    pone(hondo, mat);
    pone(orla, matOrla, 2);
  }
  ponePiedras(costa, 1); // debajo de la orla, que es la que pone el agua
  ponePiedras(lecho, 3);
  if (!A) return;
  yield* costanera({ relief, solid, defensas, inside, ll });
  yield true;
  escolleras({ relief, group, inside });
  yield* cosasDelAgua({ A, group, solid, muelles, puertos, triangula, ll, inside, suelo, onRoad: (x, z) => relief.onRoad(x, z) });
  juncos({ relief, group, ll, inside });
}

/** Murallón, vereda y baranda en las orillas de ciudad (`murallon` de agua.js). */
function* costanera({ relief, solid, defensas, inside }) {
  const A = relief.agua,
    GRIS = 0x9b978c,
    CLARO = 0xc9c5b8,
    OSCURO = 0x6f6c63,
    CAÑO = 0x3f5148;
  let n = 0;
  for (const [ax, az, bx, bz, nx, nz, k] of A.murallon) {
    if (!inside((ax + bx) / 2, (az + bz) / 2)) continue;
    if ((++n & 31) === 0) yield true;
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.3) continue;
    const mar = A.polys[k - 1].area > 4e5,
      P = (x, z, o) => [x + nx * o, z + nz * o],
      alto = (x, z) => relief.at(...P(x, z, 2.6)) - 0.02,
      ya = alto(ax, az),
      yb = alto(bx, bz),
      agua = A.nivel(ax, az) ?? 0,
      q = (o1, h1, o2, h2, col) => {
        const a1 = P(ax, az, o1),
          b1 = P(bx, bz, o1),
          a2 = P(ax, az, o2),
          b2 = P(bx, bz, o2);
        solid.quad([a1[0], h1(ya), a1[1]], [b1[0], h1(yb), b1[1]], [b2[0], h2(yb), b2[1]], [a2[0], h2(ya), a2[1]], col);
      },
      up = (d) => (y) => y + d;
    // Una calle que baja al agua o la cruza corta el murallón.
    const canal = A.polys[k - 1].hondo,
      pisa = (sinBajos, de = [0, 3]) => [0, 0.5, 1].some((f) => de.some((o) => relief.onRoad(...P(ax + (bx - ax) * f, az + (bz - az) * f, o), sinBajos)));
    if (canal) {
      // Cuánto adentro va la pared en cada punta: 1,6 m, o más si una calle se mete en el polígono (en el juego son más
      // anchas que las de verdad). Depende sólo del punto, así los pedazos seguidos pegan.
      const calle = (x, z, o) => [0, 0.5, 1].some((f) => relief.onRoad(...P(x, z, -o * f - (1 - f) * Math.max(0, o - 1.6)), true)),
        metida = (x, z) => {
          let o = 1.6;
          while (o < 7 && calle(x, z, o - 1.6 + 0.1)) o += 0.5;
          return o > 1.6 ? o + 1.5 : o;
        },
        ia = metida(ax, az),
        ib = metida(bx, bz);
      if (Math.min(ia, ib) > 7) continue; // la calle lo cruza sin puente
      piedra({ solid, defensas, P, o: [ax, az, bx, bz], L, ya, yb, agua, ia, ib, puente: pisa(false, [-ia, 0]) && !pisa(true, [-ia, 0]), vereda: pisa(true, [-1, 1]) ? 0 : 2.6 });
      continue;
    }
    if (pisa(false) || Math.max(ya, yb) - agua > 9) continue;
    q(-0.1, () => agua - 1.6, 0, up(0.12), GRIS);
    q(0, up(0.12), 0.5, up(0.12), CLARO);
    q(0.5, up(0.12), 0.5, up(-0.5), OSCURO);
    if (mar) {
      // Frente a un río ancho o al mar, parapeto macizo de 80 cm.
      q(0.08, up(0.12), 0.1, up(0.86), CLARO);
      q(0.1, up(0.86), 0.4, up(0.86), CLARO);
      q(0.4, up(0.86), 0.42, up(0.12), GRIS);
    } else {
      for (const h of [0.55, 1.02]) q(0.25, up(h), 0.25, up(h + 0.06), CAÑO);
      const m = Math.max(1, Math.round(L / 2));
      for (let s = 0; s < m; s++) {
        const f = (s + 0.5) / m,
          x = ax + (bx - ax) * f + nx * 0.25,
          z = az + (bz - az) * f + nz * 0.25,
          y = ya + (yb - ya) * f + 0.1,
          ux = ((bx - ax) / L) * 0.04,
          uz = ((bz - az) / L) * 0.04;
        solid.quad([x - ux, y, z - uz], [x + ux, y, z + uz], [x + ux, y + 0.98, z + uz], [x - ux, y + 0.98, z - uz], CAÑO);
      }
    }
    const a = P(ax, az, 0.25),
      b = P(bx, bz, 0.25);
    defensas?.add(a[0], a[1], b[0], b[1], 0.2, (ya + yb) / 2);
  }
}

// Pared de un canal de ciudad (La Cañada): piedra en hiladas desparejas hasta el fondo y parapeto de calicanto, macizo, con
// su tapa. Bajo un puente, sólo la pared.
const PIEDRA = [0x8f897b, 0x7d776a, 0xa19a8a, 0x86806f, 0x969082, 0x736e62];
function piedra({ solid, defensas, P, o: [ax, az, bx, bz], L, ya, yb, agua, ia, ib, puente, vereda }) {
  const n = Math.max(1, Math.round(L / 2.4)),
    // o: metros desde la cara de la pared hacia la tierra; null: el borde de la vereda, medido desde la orilla.
    at = (f, o) => P(ax + (bx - ax) * f, az + (bz - az) * f, o == null ? vereda : o - ia - (ib - ia) * f);
  for (let s = 0; s < n; s++) {
    const f = s / n,
      g = (s + 1) / n,
      y = ya + (yb - ya) * f,
      z = ya + (yb - ya) * g,
      azar = Math.abs(Math.sin(ax * 12.9 + az * 78.2 + s * 37.7) * 43758.5),
      tono = (k) => PIEDRA[Math.floor(azar * (k + 1) * 7) % PIEDRA.length],
      q = (o1, h1, H1, o2, h2, H2, col) => {
        const a = at(f, o1),
          b = at(g, o1),
          c = at(g, o2),
          d = at(f, o2);
        solid.quad([a[0], h1, a[1]], [b[0], H1, b[1]], [c[0], H2, c[1]], [d[0], h2, d[1]], col);
      },
      fondo = agua - 0.6,
      techo = puente ? -0.4 : 0.02,
      medio = agua + 0.35 + (y - agua) * 0.4;
    // Verdín al ras del agua y dos hiladas.
    // El escalón de la malla del suelo queda atrás de la cara, bajo la vereda de piedra.
    q(-0.15, fondo, fondo, -0.12, agua + 0.35, agua + 0.35, 0x59604a);
    q(-0.12, agua + 0.35, agua + 0.35, -0.06, medio, medio, tono(0));
    q(-0.06, medio, medio, 0, y + techo, z + techo, tono(1));
    if (puente) continue;
    q(0, y, z, 0.03, y + 0.82, z + 0.82, tono(2));
    q(0.03, y + 0.82, z + 0.82, 0.53, y + 0.82, z + 0.82, 0xb5ae9d);
    q(0.53, y + 0.82, z + 0.82, 0.56, y + 0.05, z + 0.05, tono(3));
    q(0.56, y + 0.05, z + 0.05, null, y + 0.05, z + 0.05, 0x9a9486);
  }
  if (puente) return;
  const a = P(ax, az, 0.28 - ia),
    b = P(bx, bz, 0.28 - ib);
  defensas?.add(a[0], a[1], b[0], b[1], 0.3, (ya + yb) / 2);
}

// Bloque de escollera: un cubo partido, con las puntas corridas y las caras planas.
let bloque = null;
function piedraDeEscollera() {
  if (bloque) return bloque;
  const g = new T.IcosahedronGeometry(0.62, 0),
    p = g.attributes.position,
    col = [];
  for (let k = 0; k < p.count; k++) {
    // El corrimiento sale de la punta: las caras que la comparten siguen pegadas.
    const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)],
      q = Math.sin(x * 91.7 + y * 47.3 + z * 23.9) * 0.24;
    p.setXYZ(k, x * (1.25 + q), y * (0.85 - q), z * (1 + q * 0.7));
  }
  g.computeVertexNormals();
  for (let k = 0; k < p.count; k++) {
    const v = 0.82 + 0.3 * Math.abs(Math.sin(Math.floor(k / 3) * 12.9));
    col.push(v, v * 0.985, v * 0.95);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  return (bloque = { g, m: new T.MeshLambertMaterial({ vertexColors: true }) });
}
/** Las escolleras del mar (tiras de tierra angostas en el mapa): eran lomos de arena; son de bloques de piedra, mojados abajo. */
function escolleras({ relief, group, inside }) {
  const A = relief.agua,
    list = [];
  if (!A.escolleras.length) return;
  let seed = 23;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    e = new T.Euler(),
    q = new T.Quaternion(),
    c = new T.Color(),
    pos = new T.Matrix4(),
    nivel = (x, z) => A.nivel(x, z) ?? 0;
  for (const [ax, az, bx, bz, nx, nz, , ancho] of A.escolleras) {
    if (!inside((ax + bx) / 2, (az + bz) / 2)) continue;
    const L = Math.hypot(bx - ax, bz - az),
      agua = nivel((ax + bx) / 2, (az + bz) / 2);
    // Cada costado llega hasta el medio.
    for (let o = -2.4; o < ancho / 2 + 0.4; o += 1.45)
      for (let s = rand() * 1.2; s < L; s += 1.3 + rand() * 0.5) {
        if (list.length >= 5000) break;
        const f = s / L,
          j = o + (rand() - 0.5) * 0.7,
          x = ax + (bx - ax) * f + nx * j,
          z = az + (bz - az) * f + nz * j,
          t = 1.15 + rand() * 0.85,
          sube = Math.min(1, Math.max(0, (o + 2.4) / 3.4));
        if (relief.onRoad(x, z)) continue;
        list.push(new T.Matrix4().compose(new T.Vector3(x, agua - 0.75 + 1.75 * sube + rand() * 0.3, z), q.setFromEuler(e.set(rand() * 6.3, rand() * 6.3, rand() * 6.3)).clone(), new T.Vector3(t, t, t)));
      }
  }
  if (!list.length) return;
  const { g, m } = piedraDeEscollera();
  for (const mesh of zonedInstances(group, g, m, list, { shadow: true, receive: true, cell: 256, far: 500, min: 1 })) {
    mesh.userData.shared = true;
    for (let k = 0; k < mesh.count; k++) {
      mesh.getMatrixAt(k, pos);
      const [x, y, z] = pos.elements.slice(12, 15),
        seca = Math.min(1, Math.max(0, (y - nivel(x, z) + 0.45) / 0.9)),
        v = (0.4 + 0.6 * seca) * (0.8 + 0.35 * Math.abs(Math.sin(x * 12.9 + z * 78.2)));
      mesh.setColorAt(k, c.set(0x8d8a82).multiplyScalar(v)); // abajo, oscuras de agua y verdín
    }
  }
}

// Mata de juncos: hojas de un triángulo, abiertas en abanico.
let mata = null;
function junco() {
  if (mata) return mata;
  const pos = [],
    col = [],
    nor = [];
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4,
      r = 0.12 + 0.34 * ((k * 0.618) % 1),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      h = 0.65 + 0.35 * ((k * 0.37) % 1),
      ux = -Math.sin(a + 0.6) * 0.035,
      uz = Math.cos(a + 0.6) * 0.035;
    pos.push(x - ux, 0, z - uz, x + ux, 0, z + uz, x * 1.7, h, z * 1.7);
    col.push(0.1, 0.12, 0.045, 0.1, 0.12, 0.045, 0.3, 0.31, 0.12);
    for (let v = 0; v < 3; v++) nor.push(0, 1, 0);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  return (mata = { g, m: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }) });
}
/** Juncos en las orillas de ríos, arroyos y lagunas de la llanura, sin playa ni murallón. */
function juncos({ relief, group, ll, inside }) {
  const A = relief.agua,
    [lat, lon] = ll(A.X + A.S / 2, A.Z + A.S / 2);
  // En la cordillera y la meseta patagónica la orilla es de piedra.
  if (lat < -39.5 || lon < -67 || pedregal(lat, lon) > 0.5) return;
  const list = [],
    q = new T.Quaternion(),
    eje = new T.Vector3(0, 1, 0);
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [ax, az, bx, bz, nx, nz, k] of A.orillas) {
    if (list.length >= 1800) break;
    const cls = A.polys[k - 1].cls,
      mx = (ax + bx) / 2,
      mz = (az + bz) / 2;
    if (cls === "ocean" || !inside(mx, mz) || A.en1(A.muro, mx, mz) || A.en1(A.playa, mx + nx * 4, mz + nz * 4)) continue;
    // A manchones: hay orilla pelada y juncales.
    if (Math.sin(mx / 23) + Math.sin(mz / 31 + 1) + Math.sin((mx + mz) / 71) < 0.1) continue;
    const L = Math.hypot(bx - ax, bz - az);
    for (let s = rand() * 1.4; s < L; s += 0.9 + rand() * 1.4) {
      const f = s / L,
        o = -2.6 + rand() * 3.2,
        x = ax + (bx - ax) * f + nx * o,
        z = az + (bz - az) * f + nz * o;
      if (relief.onRoad(x, z)) continue;
      const h = 1.1 + rand() * 1.1,
        w = 1 + rand() * 0.8;
      list.push(new T.Matrix4().compose(new T.Vector3(x, Math.max(relief.at(x, z), (A.nivel(x, z) ?? 0) - 0.4) - 0.2, z), q.setFromAxisAngle(eje, rand() * 6.28).clone(), new T.Vector3(w, h, w)));
    }
  }
  const { g, m } = junco();
  for (const mesh of zonedInstances(group, g, m, list, { shadow: false, receive: true, cell: 256, far: 260, min: 1 })) mesh.userData.shared = true;
}

/**
 * Agua de lejos: pasando las teselas cargadas (~1 km) sólo estaba el relieve lejano, que pinta el mar y los lagos de pasto.
 * Con las teselas z10 del mapa base (~30 km de lado) se dibuja su contorno hasta donde llega la cámara (2,8 km).
 * capas(a, b): las capas de esa tesela z10 (promesa); x, z, size: el origen del mundo en teselas z14 y su lado; ll(x, z):
 * [lat, lon]; base(): promesa de una función (x, z) → nivel del dato o null; triangula: earcut.
 */
// Parte los triángulos por el medio de sus lados largos cerca de la mezcla. Lo decide el lado solo, así que los dos
// triángulos que lo comparten lo parten igual y no quedan grietas.
function parte(a, b, c, mezcla, o, da) {
  if (mezcla) {
    const S = o.size;
    let m = 0,
      t = null;
    for (const [p, q, r] of [[a, b, c], [b, c, a], [c, a, b]]) {
      const l = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (l > Math.max(m, 500) && distCentro(o.x + (p[0] + q[0]) / 2 / S, o.z + (p[1] + q[1]) / 2 / S) < AFUERA + l / 2 / S) (m = l), (t = [p, q, r]);
    }
    if (t) {
      const [p, q, r] = t,
        w = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      parte(p, w, r, mezcla, o, da);
      parte(w, q, r, mezcla, o, da);
      return;
    }
  }
  da(a, b, c);
}
export class AguaLejana {
  constructor({ scene, triangula, capas, size, x, z, ll, base }) {
    Object.assign(this, { scene, triangula, capas, size, x, z, ll, base });
    this.group = new T.Group();
    this.group.matrixAutoUpdate = false;
    scene.add(this.group);
    this.hechas = new Map();
    this.viejas = new Map(); // las del nivel anterior, a la vista mientras se arman las nuevas
  }
  saca(key) {
    const m = this.viejas.get(key);
    m?.removeFromParent();
    m?.geometry.dispose();
    this.viejas.delete(key);
  }
  dispose() {
    this.dead = true;
    this.group.removeFromParent();
    for (const m of this.group.children) m.geometry.dispose();
    this.group.clear();
  }
  /** Una vez por tesela nueva y al moverse: pide lo que falta y tapa lo de las teselas cargadas. */
  update(x, z, tiles) {
    let k = 0;
    const S = this.size,
      cerca = uniforms.aguaCerca.value;
    for (const t of tiles.values()) if (k < cerca.length && Number.isFinite(t.X)) cerca[k++].set(t.X, t.Z, t.X + S, t.Z + S);
    for (; k < cerca.length; k++) cerca[k].set(0, 0, -1, -1);
    // El nivel se mide cerca de la cámara: al alejarse se rearma (el Paraná baja y el centro porteño está a 22 m fijos).
    if (this.en && Math.hypot(x - this.en[0], z - this.en[1]) > 3000) {
      // Lo dibujado queda hasta que esté lo nuevo, que se arma de a poco.
      for (const [key, m] of this.hechas) if (m) this.saca(key), this.viejas.set(key, m);
      this.hechas.clear();
      this.en = null;
    }
    this.en ??= [x, z];
    const R = 2900,
      cell = (v) => Math.floor(v / 16),
      a0 = cell(this.x + (x - R) / S),
      a1 = cell(this.x + (x + R) / S),
      b0 = cell(this.z + (z - R) / S),
      b1 = cell(this.z + (z + R) / S);
    for (let a = a0; a <= a1; a++)
      for (let b = b0; b <= b1; b++) {
        const key = a + "," + b;
        if (this.hechas.has(key)) continue;
        this.hechas.set(key, null);
        const en = this.en;
        this.arma(a, b, en)
          .then(() => this.en === en && this.saca(key))
          .catch(() => this.hechas.delete(key));
      }
    for (const key of this.viejas.keys()) {
      const [a, b] = key.split(",").map(Number);
      if (a < a0 - 1 || a > a1 + 1 || b < b0 - 1 || b > b1 + 1) this.saca(key);
    }
    for (const [key, m] of this.hechas) {
      const [a, b] = key.split(",").map(Number);
      if (a >= a0 - 1 && a <= a1 + 1 && b >= b0 - 1 && b <= b1 + 1) continue;
      if (!m) continue;
      m.removeFromParent();
      m.geometry.dispose();
      this.hechas.delete(key);
    }
  }
  async arma(a, b, en) {
    const layers = await this.capas(a, b),
      base = await this.base();
    if (this.dead || this.en !== en) return;
    // Con pausas: el Río de la Plata son 0,3 s de un tirón, y se rearma cada 3 km de viaje.
    let hasta = performance.now() + 6;
    const cede = async () => {
      if (performance.now() < hasta) return false;
      await task();
      hasta = performance.now() + 6;
      return this.dead || this.en !== en;
    };
    const S = this.size,
      X = (a * 16 - this.x) * S,
      Z = (b * 16 - this.z) * S,
      layer = layers.water,
      out = { position: [], agua: [], color: [], index: [] };
    for (let n = 0; n < (layer?.length || 0); n++) {
      const f = layer.feature(n);
      if (f.type !== 3) continue;
      // Exteriores con sus agujeros (el signo del área en las coordenadas de la tesela).
      const partes = [];
      for (const r of f.loadGeometry()) {
        const ring = r.map((p) => [X + (p.x * 16 * S) / layer.extent, Z + (p.y * 16 * S) / layer.extent]);
        let s = 0;
        for (let k = 1; k < ring.length; k++) s += ring[k - 1][0] * ring[k][1] - ring[k][0] * ring[k - 1][1];
        ring.pop();
        if (ring.length < 3) continue;
        if (s > 0 || !partes.length) partes.push({ rings: [ring], area: Math.abs(s) / 2 });
        else partes.at(-1).rings.push(ring);
      }
      for (const { rings, area } of partes) {
        if (area < 20000) continue;
        if (await cede()) return;
        const nivel = this.nivel(f.properties.class, rings, X, Z, base);
        if (nivel == null) continue;
        const flat = rings.flat(),
          holes = [];
        for (let k = 1, c = rings[0].length; k < rings.length; c += rings[k++].length) holes.push(c);
        const at = new Map();
        const punto = (p) => {
          const key = p[0] + "," + p[1];
          let k = at.get(key);
          if (k !== undefined) return k;
          at.set(key, (k = out.position.length / 3));
          const [x, z] = p,
            v = aspecto(f.properties.class, ...this.ll(x, z), area),
            q = pesoCentro(this.x + x / S, this.z + z / S);
          out.position.push(x, nivel + (NIVEL - BAJA_CENTRO - nivel) * q, z);
          out.agua.push(TOPE, v.oleaje, v.espuma, v.claridad);
          out.color.push(...v.color);
          return k;
        };
        const tri = this.triangula(flat.flat(), holes);
        // Alrededor del centro porteño el nivel cambia (centro.js): ahí, triángulos de menos de 500 m.
        const mezcla = distCentro(a * 16 + 8, b * 16 + 8) < AFUERA + 12;
        for (let k = 0; k < tri.length; k += 3) {
          if (k % 48 === 0 && (await cede())) return;
          parte(flat[tri[k]], flat[tri[k + 1]], flat[tri[k + 2]], mezcla, this, (...t) => out.index.push(...t.map(punto)));
        }
      }
    }
    if (!out.index.length) return;
    const m = new T.Mesh(geometria(out), matLejos);
    m.frustumCulled = false;
    m.raycast = () => {};
    m.renderOrder = -1; // después del relieve lejano (horizon.js)
    m.userData.agua = true;
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
    this.hechas.set(a + "," + b, m);
    this.group.add(m);
  }
  /** Nivel de un cuerpo de agua de lejos: lo que da el terreno en puntos de adentro; sin dato, el mar a 0. */
  nivel(cls, rings, X, Z, base) {
    let hs = [];
    const
      L = 16 * this.size,
      dentro = (x, z) => {
        let w = false;
        for (const r of rings)
          for (let q = 0, m = r.length - 1; q < r.length; m = q++)
            if (r[m][1] > z !== r[q][1] > z && x < r[m][0] + ((z - r[m][1]) * (r[q][0] - r[m][0])) / (r[q][1] - r[m][1])) w = !w;
        return w;
      };
    // Primero en los 6 km de alrededor; si ahí no hay, en toda la tesela.
    for (const [u, v, w] of [[this.en[0] - 3000, this.en[1] - 3000, 6000], [X, Z, L]]) {
      for (let j = 0; j < 40; j++)
        for (let i = 0; i < 40; i++) {
          const x = u + ((i + 0.5) * w) / 40,
            z = v + ((j + 0.5) * w) / 40;
          if (x < X || z < Z || x > X + L || z > Z + L) continue;
          const h = base(x, z);
          if (h != null && dentro(x, z)) hs.push(h);
        }
      if (hs.length > 5) break;
    }
    if (hs.length) return meseta(hs);
    return cls === "ocean" ? -0.25 : null;
  }
}
