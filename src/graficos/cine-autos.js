// Autos en Ultra (cine.js): lo que refleja la chapa, la cabina detrás de los vidrios, ópticas con fondo, tierra y gotas.
//
// Sonda: tres cubos chicos dibujados desde el auto propio (sin él), de a una cara por cuadro. Uno se llena mientras los otros dos se
// funden, y la dirección se corrige con el lugar desde donde se dibujó cada uno (una pared a RADIO m y el piso): así el reflejo corre
// por la chapa al andar y no salta al cambiar de cubo. El tránsito y los estacionados de cerca usan la misma.
// Cabina: no hay malla. En cada píxel de vidrio se sigue el rayo adentro de una caja con butacas, volante, tablero y conductor
// (medidas de los vidrios de cada modelo) y, si sale por otra ventanilla, se ve la calle de la sonda. Sin dibujos de más ni orden de
// transparencias.
import * as T from "three";
import { cine, conCine } from "./cine.js";
import { rainUniforms } from "../cielo/rain.js";

const LADO = 128,
  RADIO = 15,
  LEJOS = 170; // lo que está a más de esto de la sonda no se dibuja (menos el cielo y el horizonte)

// Compartidos por todos los materiales de autos.
export const U = {
  sondaA: { value: null },
  sondaB: { value: null },
  lugarA: { value: new T.Vector3() },
  lugarB: { value: new T.Vector3() },
  centro: { value: new T.Vector3() }, // el auto propio; y: el piso
  sondaMix: { value: 0 },
  sondaOn: { value: 0 },
  rumboPropio: { value: new T.Vector2(0, -1) },
  mojado: rainUniforms.wet,
  relojGotas: rainUniforms.rainTime,
  tierra: { value: 0 },
  tierraColor: { value: new T.Vector3(0.42, 0.33, 0.23) },
  conductor: { value: 1 },
};

const SONDA_GLSL = `
uniform samplerCube sondaA, sondaB;
uniform vec3 lugarA, lugarB, centro;
uniform float sondaMix, sondaOn;
uniform vec2 rumboPropio;
// Lo que se ve desde P (mundo) hacia R: hasta la pared de enfrente o el piso, y de ahí a cada cubo.
vec3 sonda(vec3 P, vec3 R, float lod, float propio){
  vec3 q=P-vec3(centro.x,centro.y+1.,centro.z);
  float r=mix(${RADIO.toFixed(1)},260.,smoothstep(.25,.8,R.y)),b=dot(q,R),c=dot(q,q)-r*r;
  float t=c<0.?-b+sqrt(b*b-c):r;
  if(R.y<-.02) t=min(t,max(P.y-centro.y,.02)/-R.y);
  vec3 H=P+R*t;
  vec3 A=textureLod(sondaA,H-lugarA,lod).rgb,B=textureLod(sondaB,H-lugarB,lod).rgb;
  vec3 s=min(mix(A,B,sondaMix),vec3(14.));
  // El cielo del juego es muy azul en lineal (la curva de la imagen lo apaga): reflejado en gris o en un cromado quedaba añil.
  float ls=dot(s,vec3(.2126,.7152,.0722));
  s=mix(s,vec3(ls*.92,ls,ls*1.12),.72*clamp((s.b-s.r)/(s.b+.02),0.,1.));
  // La sombra del propio auto en el piso, que la sonda no tiene.
  if(R.y<0.){
    vec2 h=H.xz-centro.xz;
    float d=max(abs(dot(h,vec2(-rumboPropio.y,rumboPropio.x)))-.75,abs(dot(h,rumboPropio))-2.);
    s*=mix(1.,mix(smoothstep(-.4,.7,d)*.88+.12,1.-.7*smoothstep(-.1,-.7,R.y),1.-propio),smoothstep(0.,-.12,R.y));
  }
  return s;
}
float sondaCerca(vec3 P, float propio){ return sondaOn*(propio>.5?1.:1.-smoothstep(28.,60.,length(P-centro))); }
float hashC(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float ruidoC(vec3 p){
  vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hashC(i),hashC(i+vec3(1,0,0)),f.x),mix(hashC(i+vec3(0,1,0)),hashC(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hashC(i+vec3(0,0,1)),hashC(i+vec3(1,0,1)),f.x),mix(hashC(i+vec3(0,1,1)),hashC(i+vec3(1,1,1)),f.x),f.y),f.z);
}`;

const CABINA_GLSL = `
uniform vec4 cabA; // medio ancho, cintura, techo, piso
uniform vec4 cabB; // z: base del parabrisas, atrás, respaldo de adelante, respaldo de atrás (-90: no hay)
uniform float conductor;
float elipC(vec3 o, vec3 d, vec3 r){
  o/=r; d/=r;
  float a=dot(d,d),b=dot(o,d),h=b*b-a*(dot(o,o)-1.);
  if(h<0.) return 1e4;
  float t=(-b-sqrt(h))/a;
  return t>0.?t:1e4;
}
// Desde el punto o del vidrio hacia d (ejes del modelo). Rw: d en el mundo.
// Caja de cantos redondos: se busca sólo si el rayo entra en la caja que la contiene.
float cajaC(vec3 o, vec3 d, vec3 b, float r){
  vec3 m=1./d,a=m*o,e=abs(m)*b;
  float t0=max(max(-a.x-e.x,-a.y-e.y),max(-a.z-e.z,0.)),t1=min(min(e.x-a.x,e.y-a.y),e.z-a.z);
  if(t0>t1) return 1e5;
  for(int i=0;i<7;i++){
    vec3 q=abs(o+d*t0)-b+r;
    float s=length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;
    if(s<.003) return t0;
    t0+=s;
    if(t0>t1) return 1e5;
  }
  return 1e5;
}
vec3 ncajaC(vec3 p, vec3 b, float r){ return normalize(sign(p)*max(abs(p)-b+r,1e-4)); }
vec3 cabina(vec3 o, vec3 d, vec3 P, vec3 Rw, vec3 luz, float alguien, float propio, float tono){
  vec3 lo=vec3(-cabA.x,cabA.w,cabB.y),hi=vec3(cabA.x,cabA.z+.02,cabB.x);
  o=clamp(o,lo+.004,hi-.004);
  d=mix(d,vec3(1e-4),lessThan(abs(d),vec3(1e-4)));
  vec3 tf=(mix(lo,hi,step(0.,d))-o)/d;
  float t=min(tf.x,min(tf.y,tf.z)),T0=t,k;
  vec3 q=o+d*t,n=t==tf.x?vec3(-sign(d.x),0.,0.):t==tf.y?vec3(0.,-sign(d.y),0.):vec3(0.,0.,-sign(d.z));
  vec3 alb=t==tf.y&&d.y>0.?vec3(.3,.29,.27):vec3(.085,.085,.09);
  bool afuera=t!=tf.y&&q.y>cabA.y+.03&&q.y<cabA.z-.05;
  if(t==tf.x) afuera=afuera&&abs(q.z-cabB.z-.02)>.055&&q.z>cabB.y+.25;
  vec3 c; float z=cabB.z;
  // Butacas y apoyacabezas (dos adelante; atrás, un banco con dos).
  for(int i=0;i<2;i++){
    float x=(i==0?1.:-1.)*cabA.x*.5;
    c=vec3(x,cabA.y-.16,z);
    k=cajaC(o-c,d,vec3(.235,.4,.07),.06); if(k<t){t=k;n=ncajaC(o+d*k-c,vec3(.235,.4,.07),.06);alb=vec3(.1,.1,.108)*(abs(abs(o.x+d.x*k-c.x)-.13)<.007?.45:1.);}
    c=vec3(x,cabA.y+.31,z-.04);
    k=cajaC(o-c,d,vec3(.125,.08,.045),.04); if(k<t){t=k;n=ncajaC(o+d*k-c,vec3(.125,.08,.045),.04);alb=vec3(.1,.1,.108);}
    if(cabB.w>-50.){
      c=vec3(x*1.05,cabA.y+.12,cabB.w);
      k=cajaC(o-c,d,vec3(.13,.07,.04),.035); if(k<t){t=k;n=ncajaC(o+d*k-c,vec3(.13,.07,.04),.035);alb=vec3(.09,.09,.097);}
    }
  }
  if(cabB.w>-50.){
    c=vec3(0.,cabA.y-.3,cabB.w);
    k=cajaC(o-c,d,vec3(cabA.x*.96,.37,.08),.07); if(k<t){t=k;n=ncajaC(o+d*k-c,vec3(cabA.x*.96,.37,.08),.07);alb=vec3(.09,.09,.097);}
  }
  // Tablero, con la visera del instrumental.
  c=vec3(0.,cabA.y-.16,cabB.x-.12);
  k=cajaC(o-c,d,vec3(cabA.x,.17,.4),.08); if(k<t){t=k;n=ncajaC(o+d*k-c,vec3(cabA.x,.17,.4),.08);alb=vec3(.055,.055,.058);}
  float vx=cabA.x*.5,vz=z+.62;
  c=vec3(vx,cabA.y+.01,vz+.13);
  k=cajaC(o-c,d,vec3(.17,.06,.1),.045); if(k<t){t=k;n=ncajaC(o+d*k-c,vec3(.17,.06,.1),.045);alb=vec3(.028);}
  // Volante: un aro inclinado y sus tres rayos.
  vec3 vn=normalize(vec3(0.,.42,-.9)),vc=vec3(vx,cabA.y-.03,vz-.05);
  k=dot(vc-o,vn)/dot(d,vn);
  if(k>0.&&k<t){
    vec3 w=o+d*k-vc; float r=length(w),a=atan(w.x,dot(w,vec3(0.,.9,.42)));
    if(abs(r-.178)<.015||r<.05||(r<.178&&(abs(w.x)<.014&&w.y<0.||abs(dot(w,vec3(0.,.9,.42)))<.016))){t=k;n=vn;alb=vec3(.03);}
  }
  if(alguien>.5){
    float dx=vx;
    c=vec3(dx,cabA.y+.33,z+.13);
    k=elipC(o-c,d,vec3(.078,.115,.098));
    if(k<t){t=k;vec3 h=o+d*k-c;n=normalize(h/vec3(.006,.013,.0096));alb=h.y>.035||h.z<-.02&&h.y>-.045?vec3(.035,.024,.018):vec3(.42,.25,.17);}
    c=vec3(dx,cabA.y+.2,z+.11); k=elipC(o-c,d,vec3(.055,.12,.06)); if(k<t){t=k;n=normalize(o+d*k-c);alb=vec3(.36,.21,.14);}
    vec3 ropa=mix(vec3(.12,.115,.1),vec3(.3,.29,.27),step(.5,fract(tono*7.3)));
    c=vec3(dx,cabA.y-.13,z+.15); k=cajaC(o-c,d,vec3(.21,.28,.115),.11); if(k<t){t=k;n=ncajaC(o+d*k-c,vec3(.21,.28,.115),.11);alb=ropa;}
    // Los brazos al volante.
    for(int i=0;i<2;i++){
      float s=i==0?1.:-1.; c=vec3(dx+s*.19,cabA.y-.06,z+.34);
      k=elipC(o-c,d,vec3(.05,.06,.26)); if(k<t){t=k;n=normalize((o+d*k-c)/vec3(.0025,.0036,.0676));alb=ropa;}
    }
  }
  if(t==T0&&afuera) return sonda(P,Rw,.6,propio)*.72;
  q=o+d*t;
  if(dot(n,d)>0.) n=-n;
  float hondo=smoothstep(cabA.w,cabA.y+.25,q.y);
  return alb*luz*(.12+.88*hondo)*(.55+.45*n.y+.18*abs(n.z));
}`;

// Gotas y chorreadas: altura (m) en los ejes del modelo. Arriba, gotas quietas; en los costados, además, las que corren.
const GOTAS_GLSL = `
uniform float mojado, relojGotas, tierra;
uniform vec3 tierraColor;
float gotaC(vec2 p, float cel, float llena){
  p/=cel; vec2 i=floor(p); vec2 f=fract(p)-.5;
  float h=hashC(vec3(i,3.7)),r=.13+.24*hashC(vec3(i,9.1));
  vec2 o=(vec2(hashC(vec3(i,1.3)),hashC(vec3(i,5.9)))-.5)*(1.-2.*r)*.9;
  float d=length(f-o)/r;
  return h<llena&&d<1.?sqrt(1.-d*d)*r*cel*.55:0.;
}
float aguaC(vec3 p, vec3 n){
  float a=abs(n.y)>.6?1.:0.;
  vec2 u=a>.5?p.xz:abs(n.x)>abs(n.z)?p.zy:p.xy;
  float h=max(gotaC(u,.021,.5),gotaC(u+7.3,.011,.4));
  if(a<.5){
    // Chorreada: una por franja, baja a los tirones.
    vec2 v=vec2(u.x/.045,u.y); float id=floor(v.x),s=hashC(vec3(id,2.,8.));
    float y=fract(v.y*1.3+relojGotas*(.05+.12*s)+s*9.),x=(fract(v.x)-.5+.18*sin(u.y*31.+s*20.))*.045;
    float w=.0035*smoothstep(0.,.12,y)*smoothstep(.9,.2,y);
    if(s>.55&&abs(x)<w) h=max(h,sqrt(1.-x*x/(w*w))*w*.7);
  }
  return h;
}`;

/** Medidas de la cabina y de los faros de un modelo de models.js (trompa a +z), sacadas de sus vidrios. */
export function cabinaDe(g) {
  const p = g.attributes.position.array,
    rm = g.attributes.rm?.array,
    tint = g.attributes.tint?.array,
    head = g.attributes.head?.array,
    lados = [],
    arriba = [],
    zs = [],
    faro = { n: 0, x: 0, y: 0, z: -9, r: 0, pts: [] };
  if (!rm) return null;
  let W = 0;
  for (let i = 0; i < p.length; i += 3) W = Math.max(W, Math.abs(p[i]));
  const A = new T.Vector3(),
    B = new T.Vector3(),
    C = new T.Vector3();
  for (let i = 0; i < p.length; i += 9) {
    const v = i / 3;
    if (head?.[v] > 0.5) for (const k of [0, 3, 6]) faro.pts.push([Math.abs(p[i + k]), p[i + k + 1], p[i + k + 2]]);
    if (!(rm[2 * v] < 0.06 && tint[v] < 0.5) || head?.[v] > 0.5) continue;
    A.fromArray(p, i);
    B.fromArray(p, i + 3).sub(A);
    C.fromArray(p, i + 6).sub(A);
    B.cross(C);
    const area = B.length() / 2;
    if (area < 1e-5) continue;
    B.divideScalar(2 * area);
    const y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3,
      z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3,
      x = Math.abs(p[i] + p[i + 3] + p[i + 6]) / 3;
    if (y < 0.85) continue; // faros con tapa oscura, parrilla
    zs.push([z, area]);
    if (Math.abs(B.x) > 0.7 && x > 0.6 * W) for (const k of [0, 3, 6]) lados.push([p[i + k + 1], Math.abs(p[i + k]), area, p[i + k + 2]]);
    else arriba.push([y, z, area]);
  }
  const pct = (l, k, q) => {
    const s = l.slice().sort((a, b) => a[k] - b[k]);
    return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))][k] : 0;
  };
  if (lados.length < 6 || !arriba.length) return null;
  const cintura = pct(lados, 0, 0.08),
    techo = pct(lados, 0, 0.97) + 0.05,
    ancho = pct(lados, 1, 0.6) - 0.03,
    // El parabrisas: lo más adelantado y lo más alto de él.
    zf = pct(arriba.filter((q) => q[0] > cintura && q[1] > 0), 1, 0.97),
    zr = pct(zs, 0, 0.01),
    largo = zf - zr;
  if (!(largo > 0.8 && techo - cintura > 0.2)) return null;
  // La butaca, a 1,25 m de la base del parabrisas en un auto de 2,6 m de cabina.
  const asiento = zf - Math.min(1.42, Math.max(0.85, 0.5 * largo)),
    fondo = asiento - 0.86;
  const out = { ancho, cintura, techo, piso: Math.max(0.2, cintura - 0.62), zf: zf + 0.03, zr, asiento, fondo: fondo > zr + 0.18 ? fondo : -90, faro: null };
  if (faro.pts.length) {
    const l = faro.pts,
      m = [0, 1, 2].map((k) => (pct(l, k, 0.03) + pct(l, k, 0.97)) / 2);
    out.faro = [m[0], m[1], pct(l, 2, 0.97), Math.max(0.05, (pct(l, 1, 0.97) - pct(l, 1, 0.03)) / 2)];
  }
  return out;
}

/**
 * El material de models.js con lo de Ultra. propio: el auto que se maneja (la sonda es suya y la tierra se le junta);
 * rueda: el radio, si la malla es una rueda suelta centrada en el eje.
 */
export function autoCine(material, model, { propio = false, rueda = 0 } = {}) {
  const uni = {
    cabA: { value: new T.Vector4() },
    cabB: { value: new T.Vector4() },
    faroC: { value: new T.Vector4() },
    propio: { value: propio ? 1 : 0 },
    rueda: { value: rueda },
  };
  // Recién al compilar para Ultra: son todos los triángulos del modelo.
  let medido = !!(rueda || model.truck || !model.body);
  const medidas = () => {
    if (medido) return;
    medido = true;
    const c = (model.cabina = cabinaDe(model.body));
    if (!c) return;
    uni.cabA.value.set(c.ancho, c.cintura, c.techo, c.piso);
    uni.cabB.value.set(c.zf, c.zr, c.asiento, c.fondo);
    if (c.faro) uni.faroC.value.fromArray(c.faro);
  };
  return conCine(
    material,
    (shader) => {
      medidas();
      Object.assign(shader.uniforms, U, uni);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float propio;\nvarying vec3 vPm, vWp, vEje;\nvarying vec4 vPz;")
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
  {
    mat4 Mc=modelMatrix;
    vec3 tono=vec3(.4);
    #ifdef USE_INSTANCING
      Mc=modelMatrix*instanceMatrix;
    #endif
    #ifdef USE_INSTANCING_COLOR
      tono=instanceColor.xyz;
    #endif
    // Los que andan van girados media vuelta (trompa a -z): acá siempre a +z. brake > 0 los distingue.
    float al=step(.005,brake)>.5||propio>.5?-1.:1.;
    vPm=vec3(al*position.x,position.y,al*position.z);
    vWp=(Mc*vec4(transformed,1.)).xyz;
    vEje=al*normalize(Mc[2].xyz+vec3(0.,0.,1e-6));
    vPz=vec4(head,lamp,fract(sin(dot(tono,vec3(12.9,78.2,37.7)))*4375.5),step(.005,brake));
  }`,
        );
      let f = shader.fragmentShader;
      const cambia = (a, b) => {
        if (!f.includes(a)) console.warn("cine-autos: no está", a.slice(0, 60));
        f = f.replace(a, () => b);
      };
      cambia(
        "#include <common>",
        `#include <common>
uniform float propio, rueda;
uniform vec4 faroC;
varying vec3 vPm, vWp, vEje;
varying vec4 vPz;`,
      );
      cambia("#include <envmap_physical_pars_fragment>", "#include <envmap_physical_pars_fragment>\n" + SONDA_GLSL + CABINA_GLSL + GOTAS_GLSL + `
vec3 reflejoC(vec3 V, vec3 N, float rug, float k){
  vec3 e=vec3(0.);
  #ifdef USE_ENVMAP
  if(k<1.) e=getIBLRadiance(V,N,rug);
  #endif
  if(k>0.){
    vec3 R=normalize(mix(reflect(-V,N),N,pow4(rug)));
    R=transformDirectionByInverseViewMatrix(R,viewMatrix);
    e=mix(e,sonda(vWp,R,rug*(1.7-.7*rug)*6.,propio),k);
  }
  return e;
}`);
      // Lo que es cada cosa, después de saber su aspereza.
      cambia(
        "float metalnessFactor = vRm.y;",
        `float metalnessFactor = vRm.y;
  bool vidrioC=vRm.x<.06&&vPz.x<.5;
  float chapaC=step(.5,paintK)*step(vRm.x,.36);
  float cercaC=sondaCerca(vWp,propio);
  vec3 ojoC=normalize(vWp-cameraPosition);
  mat3 ejesC=mat3(normalize(cross(vec3(0.,1.,0.),vEje)),vec3(0.,1.,0.),vEje);
  ejesC[1]=cross(vEje,ejesC[0]);
  vec3 dirC=ojoC*ejesC;
  float pasoC=length(fwidth(vPm));
  // Cubierta: dibujo de la banda, con sus canales, y el flanco con sus aros.
  float gomaC=step(.85,vRm.x)*step(max(vColor.r,vColor.b),.03);
  if(rueda>0.&&gomaC>.5){
    float r=length(vPm.yz)/rueda,a=atan(vPm.y,vPm.z)*rueda;
    float banda=smoothstep(.965,.975,r),ve=1.-smoothstep(.002,.007,pasoC);
    float canal=max(smoothstep(.0035,.002,abs(abs(vPm.x)-.022)),smoothstep(.0035,.002,abs(abs(vPm.x)-.058)));
    canal=max(canal,smoothstep(.0025,.001,abs(fract(a/.034+abs(vPm.x)*9.)-.5)*.034)*step(.026,abs(vPm.x)));
    diffuseColor.rgb*=mix(1.+.5*smoothstep(.006,.002,abs(r-.86))-.35*smoothstep(.006,.002,abs(r-.93)),mix(1.25,.25,canal*ve),banda);
  }
  // Tierra: de abajo para arriba, detrás de las ruedas y en la cola; la lluvia la lava. Los demás traen la de la calle.
  float mugre=propio>.5?tierra:.16*vPz.z;
  if(mugre>0.){
    float bajo=rueda>0.?.75:1.-smoothstep(.15,1.15,vPm.y);
    // Girado entre octavas y con grano fino: derecho a los ejes se veía la grilla del ruido, como un camuflaje.
    mat3 giC=mat3(.8,.36,-.48,-.6,.48,-.64,0.,.8,.6);
    vec3 pC=giC*vPm; float man=ruidoC(pC*2.7)*.42; pC=giC*pC+3.1; man+=ruidoC(pC*8.3)*.26; pC=giC*pC+7.7; man+=ruidoC(pC*24.)*.18;
    pC=giC*pC; man+=mix(.5,ruidoC(pC*90.),1.-smoothstep(.004,.012,pasoC))*.14;
    mugre=.9*(1.-exp(-mugre*(.16+1.5*bajo)*(.35+1.5*man*man*2.)))*(vidrioC?.45:1.);
    diffuseColor.rgb=mix(diffuseColor.rgb,(propio>.5?tierraColor:vec3(.2,.18,.155))*(.75+.5*man),mugre);
    roughnessFactor=mix(roughnessFactor,.95,mugre);
    metalnessFactor*=1.-mugre;
  }
  roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.34),mojado*.7*(1.-gomaC)*step(.06,vRm.x));`,
      );
      // Gotas en lo de afuera y las escamas del metalizado; las derivadas, siempre (fuera de ramas).
      cambia(
        "#include <clearcoat_normal_fragment_begin>",
        `#include <clearcoat_normal_fragment_begin>
  {
    vec3 nm=inverseTransformDirection(normal,viewMatrix)*ejesC;
    float ag=mojado>.05&&pasoC<.012&&rueda==0.?aguaC(vPm,nm):0.;
    ag*=(1.-smoothstep(.004,.012,pasoC))*smoothstep(.05,.5,mojado);
    vec2 dh=vec2(dFdx(ag),dFdy(ag));
    vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);
    float det=dot(sx,r1);
    vec3 gr=sign(det)*(dh.x*r1+dh.y*r2);
    vec3 nn=abs(det)*normal-gr;
    clearcoatNormal=dot(nn,nn)>1e-14?normalize(nn):normal;
    if(vidrioC) normal=clearcoatNormal;
    // En los claros no: el grano parecía lija.
    float esc=chapaC*(1.-smoothstep(.0012,.004,pasoC))*(1.-smoothstep(.25,.6,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))));
    if(esc>0.){
      vec3 c=floor(vPm*650.);
      normal=normalize(normal+esc*.075*(vec3(hashC(c),hashC(c+17.),hashC(c+43.))-.5));
    }
  }`,
      );
      cambia(
        "material.clearcoat *= step(0.5, paintK) * step(vRm.x, 0.36) * (1.0 - min(1.0, vDent * 2.0));",
        `material.clearcoat *= max(chapaC * (1.0 - min(1.0, vDent * 2.0)), max(vPz.x,vPz.y)) * (1.-mugre);
  if(vRm.x>.36&&gomaC<.5) material.clearcoat=max(material.clearcoat,.35*mojado);`,
      );
      cambia(
        "#include <lights_fragment_maps>",
        `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  iblIrradiance += getIBLIrradiance( geometryNormal );
  if(!vidrioC) radiance += reflejoC( geometryViewDir, geometryNormal, material.roughness, cercaC );
  if(!vidrioC&&material.clearcoat>.01) clearcoatRadiance += reflejoC( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness, cercaC );
#endif`,
      );
      // Faros: una taza espejada atrás del policarbonato, con la lámpara en el foco.
      cambia(
        "vec3(2.6, 2.4, 2.0) * vHead * (1.0 - vGiro)",
        `vec3(2.6, 2.4, 2.0) * vHead * (1.0 - vGiro) * lamparaC`,
      );
      cambia(
        "#include <emissivemap_fragment>",
        `float lamparaC=1.;
  if(propio<.5&&conO<.5&&vPz.x>.5&&faroC.w>0.){
    vec3 lp=(vPm-vec3(sign(vPm.x)*faroC.x,faroC.yz))/faroC.w;
    vec2 q=lp.xy+dirC.xy/max(-dirC.z,.25)*.8*max(0.,1.-.25*dot(lp.xy,lp.xy));
    float r2=dot(q,q);
    lamparaC=.3+3.2*exp(-r2*5.);
    // La taza: facetas verticales.
    vec3 nb=normalize(vec3(-q*.75+vec2(.16*(abs(fract(q.x*3.)-.5)*4.-1.),0.),1.));
    vec3 R=ejesC*reflect(dirC,nb);
    vec3 taza=cercaC>0.?sonda(vWp,R,1.6,propio):vec3(.4);
    float foco=smoothstep(.34,.28,length(q));
    taza=mix(taza*.62,taza*.2+.015,foco*.8)*mix(1.,.35,smoothstep(1.,2.2,r2));
    taza+=.25*taza*smoothstep(.05,.0,abs(length(q)-.36));
    diffuseColor.rgb*=.12;
    metalnessFactor=0.;
    roughnessFactor=.3;
    totalEmissiveRadiance+=taza*vec3(.93,.96,1.)*(1.-mugre)*(1.-.8*min(1.,vDent*2.));
  }
  #include <emissivemap_fragment>`,
      );
      cambia(
        "outgoingLight = vRm.x < 0.06 ? 0.22 * outgoingLight / (outgoingLight + 0.22) : min(outgoingLight, totalEmissiveRadiance + vec3(4.0));",
        `if(vidrioC){
    float nv=saturate(dot(normal,geometryViewDir)),fz=.05+.95*pow(1.-nv,5.);
    vec3 adentro=vec3(.012);
#ifndef VIDRIO
    if(cabA.x>0.&&vPm.y>cabA.y-.12&&vPm.z>cabB.y-.15&&vPm.z<cabB.x+.15&&(propio>.5||cercaC>.05)){
      vec3 luz=sonda(vWp,vec3(0.,1.,0.),5.,propio)*.55+sonda(vWp,ojoC,5.,propio)*.45;
      luz=mix(vec3(dot(luz,vec3(.3,.6,.1)))*vec3(1.12,1.,.84),luz,.12)*1.9;
      // Polarizado: el propio, apenas; los demás, cada uno el suyo (el parabrisas, siempre claro).
      float pol=propio>.5?.8:mix(mix(.75,.16,vPz.z*vPz.z),.75,step(.35,dot(inverseTransformDirection(normal,viewMatrix),vEje)));
      adentro=cabina(vPm,dirC,vWp,ojoC,luz,vPz.w*(propio>.5?conductor:1.),propio,vPz.z)*vec3(.93,1.,.97)*pol;
      adentro=mix(vec3(.012),adentro,propio>.5?1.:cercaC);
    }
#endif
    vec3 brillo=reflejoC(geometryViewDir,normal,.05,cercaC);
    // Lejos de la sonda, el techo suave de siempre.
    if(cercaC<1.) brillo=mix(.22*brillo/(brillo+.22)/max(fz,.12),brillo,cercaC);
    outgoingLight=adentro*(1.-fz)+brillo*fz+min(reflectedLight.directSpecular*.35,vec3(5.));
    outgoingLight=mix(outgoingLight,reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,mugre);
  } else outgoingLight=min(outgoingLight,totalEmissiveRadiance+vec3(6.));`,
      );
      shader.fragmentShader = f;
    },
    "autos",
  );
}

/** Las ópticas de atrás del auto propio (car.js): facetas del reflector y el reflejo de la calle en el acrílico. */
export function opticaCine(material) {
  return conCine(
    material,
    (shader) => {
      Object.assign(shader.uniforms, U);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp, vPm;").replace("#include <project_vertex>", "#include <project_vertex>\n  vPm=position;\n  vWp=(modelMatrix*vec4(transformed,1.)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWp, vPm;")
        .replace("#include <envmap_physical_pars_fragment>", "#include <envmap_physical_pars_fragment>\n" + SONDA_GLSL)
        .replace(
          "#include <lights_fragment_maps>",
          `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  iblIrradiance += getIBLIrradiance( geometryNormal );
  {
    vec3 R=transformDirectionByInverseViewMatrix(reflect(-geometryViewDir,geometryNormal),viewMatrix);
    radiance += sondaOn>.5?sonda(vWp,R,.8,1.):getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);
  }
#endif`,
        );
    },
    "optica",
  );
}

/** Los cubos y a quién se dibuja en ellos. */
export class Sonda {
  constructor(renderer, scene) {
    Object.assign(this, { renderer, scene, cara: 0, lista: [], completas: 0 });
  }
  prende() {
    if (this.cubos) return;
    this.cubos = [0, 1, 2].map(() => {
      const rt = new T.WebGLCubeRenderTarget(LADO, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
      rt.lugar = new T.Vector3();
      return rt;
    });
    this.camara = new T.CubeCamera(0.4, 2600, this.cubos[0]);
    this.camara.coordinateSystem = this.renderer.coordinateSystem;
    this.camara.updateCoordinateSystem();
    this.cara = 0;
    this.completas = 0;
  }
  apaga() {
    U.sondaOn.value = 0;
    U.sondaA.value = U.sondaB.value = null;
    for (const c of this.cubos || []) c.dispose();
    this.cubos = null;
    this.lista.length = 0;
  }
  /** Lo que se refleja: lo grande y lo cercano. `fuera`: raíces que no van (el auto propio, partículas, lluvia); luces: las suyas. */
  junta(x, z, fuera, luces) {
    const out = (this.lista = luces.slice()),
      e = this.esfera || (this.esfera = new T.Sphere());
    const ve = (o) => {
      if (!o.visible) return;
      if (o.isLight) {
        if (!out.includes(o)) out.push(o);
        return;
      }
      if (o.isMesh && !o.isSkinnedMesh) {
        const u = o.userData;
        if (u.sonda === false || u.parked || CHICO.test(o.name)) return;
        const s = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere;
        if (s && o.renderOrder > -5) {
          e.copy(s).applyMatrix4(o.matrixWorld);
          const d = Math.hypot(e.center.x - x, e.center.z - z);
          if (d - e.radius > LEJOS || (!o.isInstancedMesh && e.radius < 0.7)) return;
        }
        if (o.isInstancedMesh && !o.count) return;
        out.push(o);
        return;
      }
      for (const h of o.children) ve(h);
    };
    for (const o of this.scene.children) if (!fuera.includes(o)) ve(o);
  }
  /** Una cara por cuadro, después de dibujar el cuadro (las matrices y las sombras ya están). */
  paso({ car, piso, fuera, luces }) {
    this.prende();
    const { renderer, scene, cubos, camara } = this,
      p = car.position;
    U.centro.value.set(p.x, piso, p.z);
    const m = car.matrixWorld.elements;
    U.rumboPropio.value.set(-m[8], -m[10]).normalize();
    // Saltó (viaje, garaje): lo de antes no sirve.
    if (this.completas && cubos[1].lugar.distanceTo(p) > 25) {
      this.completas = this.cara = 0;
      U.sondaOn.value = 0;
    }
    const nuevo = cubos[2];
    if (this.cara === 0) {
      nuevo.lugar.set(p.x, piso + 1, p.z);
      camara.position.copy(nuevo.lugar);
      camara.updateMatrixWorld(true);
      this.junta(p.x, p.z, fuera, luces);
    }
    const hijos = scene.children,
      auto = scene.matrixWorldAutoUpdate,
      antes = renderer.getRenderTarget(),
      mips = nuevo.texture;
    try {
      scene.children = this.lista;
      scene.matrixWorldAutoUpdate = false;
      mips.mipmapsAutoUpdate = this.cara === 5;
      renderer.setRenderTarget(nuevo, this.cara);
      renderer.render(scene, camara.children[this.cara]);
    } finally {
      scene.children = hijos;
      scene.matrixWorldAutoUpdate = auto;
      renderer.setRenderTarget(antes);
    }
    if (++this.cara === 6) {
      this.cara = 0;
      this.completas++;
      cubos.unshift(cubos.pop()); // [nuevo, el de antes, el que se pisa]
      U.sondaA.value = cubos[this.completas > 1 ? 1 : 0].texture;
      U.lugarA.value.copy(cubos[this.completas > 1 ? 1 : 0].lugar);
      U.sondaB.value = cubos[0].texture;
      U.lugarB.value.copy(cubos[0].lugar);
      U.sondaOn.value = 1;
    }
    U.sondaMix.value = this.cara / 6;
  }
}
// Lo que en un reflejo de 128 no se distingue y son muchos vértices. Los autos y las motos eran la mitad de los triángulos de cada
// cara (sus mallas no se recortan) y en la chapa se veían como una mancha.
const CHICO = /^transito|^motos|animales|pasto|mata|yuyo|gente|peat|balizas|giro|huella|marca|gota|lluvia|efecto|hojas sueltas|papel/i;

// Humo, polvo y vapor con luz y volumen (effects.js): cada cartel es un bollo con su normal, comido por un ruido que se abre con la
// edad, iluminado por el sol (y encendido a contraluz), que se desvanece contra el piso y contra lo que tiene atrás.
export const P = {
  tFondo: { value: null },
  hayFondo: { value: 0 },
  lente: { value: new T.Vector4(0.1, 1000, 1, 1) }, // near, far, tamaño del dibujo
  solVista: { value: new T.Vector3(0, 1, 0) },
  solHumo: { value: new T.Vector3(1, 1, 1) },
};
export function humoCine(material) {
  return conCine(
    material,
    (shader) => {
      Object.assign(shader.uniforms, P);
      shader.vertexShader = shader.vertexShader
        .replace("varying float form, semi;", "varying float form, semi;\nattribute vec2 pie;\nvarying vec4 bollo;\nvarying vec4 medio;")
        .replace("gl_Position=projectionMatrix*v;", `bollo=vec4(u,at.w,pie.y);
  // Alto sobre el piso de cada esquina: la cámara puede estar inclinada.
  medio=vec4(v.xyz,pie.x<-1e9?1e3:(transpose(mat3(viewMatrix))*(v.xyz-viewMatrix[3].xyz)).y-pie.x);
  if(pie.x<-1e9) medio.w=1e6;
  gl_Position=projectionMatrix*v;`);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "varying float form, semi;",
          `varying float form, semi;
varying vec4 bollo, medio;
uniform sampler2D tFondo;
uniform float hayFondo;
uniform vec4 lente;
uniform vec3 solVista, solHumo;
float hashH(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ruidoH(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hashH(i),hashH(i+vec2(1,0)),f.x),mix(hashH(i+vec2(0,1)),hashH(i+1.),f.x),f.y); }`,
        )
        .replace(
          "if(form==0.) a*=smoothstep(1.,0.,r)*(.75+.25*sin(q.x*5.+col.a*40.)*sin(q.y*6.+col.a*23.));",
          `vec3 tono=col.rgb;
  if(form==0.&&medio.w>9e5) a*=smoothstep(1.,0.,r);
  else if(form==0.){
    vec2 s=q*(1.1+.5*bollo.z)+bollo.w*57.;
    float n=ruidoH(s*1.6)*.55+ruidoH(s*3.7+9.)*.3+ruidoH(s*8.1+21.)*.15;
    float d=clamp((1.-r)*1.25-(n-.28)*1.15,0.,1.);
    // La normal del bollo, movida por el ruido.
    vec2 g=q+vec2(ruidoH(s*1.6+vec2(.35,0.))-ruidoH(s*1.6-vec2(.35,0.)),ruidoH(s*1.6+vec2(0.,.35))-ruidoH(s*1.6-vec2(0.,.35)))*-1.1;
    vec2 e=bollo.xy*g.x+vec2(-bollo.y,bollo.x)*g.y;
    vec3 N=normalize(vec3(e,.35+sqrt(max(0.,1.-min(r,1.)))));
    float contra=pow(max(0.,dot(normalize(medio.xyz),solVista)),5.);
    tono*=mix(1.35,.5,min(1.,solHumo.g*1.5))+solHumo*(.62*clamp(dot(N,solVista)*.6+.4,0.,1.)+contra*(1.2-.8*d))+.12*N.y;
    a*=1.25*smoothstep(0.,.75,d);
    // Contra el piso y contra lo de atrás (la profundidad del cuadro anterior) se va de a poco.
    a*=smoothstep(-.02,.1+.35*bollo.z,medio.w);
    if(hayFondo>0.){
      float z=textureLod(tFondo,gl_FragCoord.xy/lente.zw,0.).r;
      float fondo=lente.x*lente.y/(lente.y-z*(lente.y-lente.x));
      a*=smoothstep(0.,.25+.45*bollo.z,fondo+medio.z+.12*bollo.z);
    }
  }`,
        )
        .replace("gl_FragColor=vec4(col.rgb,a);", "gl_FragColor=vec4(tono,a);");
    },
    "humo",
  );
}

/** Lo que main.js llama en cada cuadro. Fuera de Ultra no hace nada y suelta los cubos. */
export class AutosCine {
  constructor(renderer, scene, car, post) {
    Object.assign(this, { renderer, scene, car, post, sonda: new Sonda(renderer, scene), n: 0 });
    this.luz = new T.Vector3();
  }
  get tierra() {
    return U.tierra.value;
  }
  set tierra(v) {
    U.tierra.value = v;
  }
  /** Antes de dibujar: lo que miran las partículas. */
  antes(camera, sun, light) {
    if (!cine.on) return;
    const { color } = this.post,
      // Con suavizado se dibuja en otro lado y la profundidad que se lee es la del cuadro anterior; sin él sería leer lo que se escribe.
      hay = color?.samples > 0 && color.depthTexture;
    P.tFondo.value = hay ? color.depthTexture : null;
    P.hayFondo.value = hay && color.width > 1 ? 1 : 0;
    P.lente.value.set(camera.near, camera.far, color?.width || 1, color?.height || 1);
    P.solVista.value.copy(sun.position).normalize().transformDirection(camera.matrixWorldInverse);
    P.solHumo.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar((1 - light.night) * Math.min(1.25, sun.intensity / 3.2));
  }
  cuadro(dt, p, { piso, headlight, fuera, moja, polvo, solo, lejos }) {
    if (!cine.on) {
      if (this.sonda.cubos) this.sonda.apaga();
      return;
    }
    U.conductor.value = solo ? 0 : 1;
    const v = Math.hypot(p.vx || 0, p.vz || 0);
    U.tierra.value = ensucia(U.tierra.value, dt, { v, polvo: p.dust, moja });
    if (polvo && v > 3 && suma(p.dust) > 0.2) U.tierraColor.value.lerp(this.luz.set(...polvo).multiplyScalar(0.7), Math.min(1, dt * 0.5));
    // Quieto, una cara cada tres cuadros alcanza para el tránsito que pasa. Desde el aire no se ve.
    this.n++;
    if (lejos && this.sonda.completas) return;
    if (v < 0.3 && this.sonda.completas > 1 && this.n % 3) return;
    this.sonda.paso({ car: this.car, piso, fuera: [this.car, ...fuera], luces: [headlight] });
  }
}
const suma = (d) => (d ? d.reduce((a, b) => a + (b || 0), 0) : 0);
/** Cuánta tierra tiene la chapa (0 a 1): sube andando en tierra (a 50 km/h, medio minuto hasta quedar tapado) y la lava la lluvia. */
export function ensucia(t, dt, { v, polvo, moja }) {
  const d = Math.min(1, suma(polvo) / 2);
  t += dt * d * Math.min(1, v / 14) * 0.035 * (1.1 - t);
  if (moja > 0.1) t -= dt * moja * (0.012 + 0.0012 * v);
  return Math.min(1, Math.max(0, t));
}
