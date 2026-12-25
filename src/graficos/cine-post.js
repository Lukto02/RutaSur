// Pases de imagen que sólo tiene Ultra (cine.js, G.cine): post.js los llama en lugar de los suyos. Agente gráficos; README,
// "La imagen de Ultra".
//
// La escena llega dibujada en post.color (HDR) con su profundidad. A media resolución:
//  - geo: normal y distancia, para que los demás no las vuelvan a sacar;
//  - col: la imagen achicada con sus mipmaps (de ahí salen el rebote de color, los reflejos y el resplandor);
//  - luz: por cuánto hay que multiplicar cada píxel. Se estima la luz que ya tiene (sol según el mapa de sombras + cielo) y la que
//    tendría con oclusión, sombra de contacto hacia el sol y el rebote de lo que lo rodea: el cociente no necesita conocer el
//    color del material;
//  - reflejo: rayo contra la profundidad, sólo en el piso.
// A un cuarto, el aire: se recorre el rayo de la vista preguntando al mapa de sombras si ahí da el sol. Los rayos entre las copas
// salen de sombras de verdad: no nadan al girar la cámara y se ven aunque el sol quede fuera del cuadro. De noche, las luminarias.
// El último pase junta todo con la curva de tono.
import * as T from "three";
import { nightUniforms, LAMPS, SODIUM, LED } from "../cielo/daylight.js";
import { rainUniforms } from "../cielo/rain.js";
import { aguaUniforms, REFLEJO_AGUA_GLSL } from "../terreno/agua-reflejo.js";
import { SANO_GLSL } from "./sano.js";

const RUIDO = "float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }\n";
// Del píxel y la distancia al punto en la cámara (con corrimiento de vista, por los paneles).
const PUNTO = `
uniform vec4 lente;
vec3 punto(vec2 uv, float z){ return vec3(((uv*2.-1.)*lente.xy+lente.zw)*z,-z); }
vec2 pantalla(vec3 p){ return ((p.xy/-p.z)-lente.zw)/lente.xy*.5+.5; }
`;
const geoShader = `
uniform sampler2D tDepth, tColor;
uniform vec2 texel, planos;
${PUNTO}
varying vec2 vUv;
float dist(vec2 uv){ float d=texture2D(tDepth,uv).r; return planos.x*planos.y/(planos.y-d*(planos.y-planos.x)); }
vec3 en(vec2 uv){ return punto(uv,dist(uv)); }
void main(){
  // Un píxel fijo de cada cuatro: promediar profundidades inventa puntos en el aire.
  vec2 uv=vUv+texel*.5;
  if(texture2D(tDepth,uv).r>=.99999){gl_FragColor=vec4(0.,0.,1.,1e4);return;}
  vec3 P=en(uv);
  vec3 r=en(uv+vec2(texel.x,0.))-P,l=P-en(uv-vec2(texel.x,0.));
  vec3 u=en(uv+vec2(0.,texel.y))-P,b=P-en(uv-vec2(0.,texel.y));
  vec3 n=cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b);
  float k=length(n);
  // La normal de una lámina de pasto (alfa 2, viento.js) va a la mitad: es la marca para la oclusión.
  gl_FragColor=vec4((k>1e-12?n/k:vec3(0.,0.,1.))*(texture2D(tColor,uv).a>1.5?.5:1.),-P.z);
}`;
const colShader = `
uniform sampler2D tColor;
uniform vec2 texel;
varying vec2 vUv;
${SANO_GLSL}vec3 toma(vec2 o){ return min(max(sano(texture2D(tColor,vUv+o*texel).rgb),vec3(0.)),vec3(12.)); }
void main(){ gl_FragColor=vec4((toma(vec2(-.5,-.5))+toma(vec2(.5,-.5))+toma(vec2(-.5,.5))+toma(vec2(.5,.5)))*.25,1.); }`;

// ¿Da el sol en este punto del mundo? El mapa de las dos cascadas de post.js, una sola muestra.
const SOL = `
uniform sampler2D tSol;
uniform mat4 solM[2];
uniform vec4 solC[2];
uniform float haySol;
float sol(vec3 w, float z, float margen){
  if(haySol<.5) return 1.;
  int i=z<solC[0].z?0:1;
  if(z>solC[1].y) return 1.;
  mat4 M=solM[i];
  vec3 c=(M*vec4(w,1.)).xyz;
  if(c.x<float(i)*.5||c.x>float(i)*.5+.5||c.y<0.||c.y>1.||c.z>1.) return 1.;
  return step(c.z-margen*length(vec3(M[0].z,M[1].z,M[2].z)),texture2D(tSol,c.xy).r);
}
`;
const luzShader = `
uniform sampler2D tGeo, tCol;
uniform vec3 solV, solE, cieloE, arribaV, ocasoV, ocasoE;
uniform mat4 viewInv;
uniform float escalaPx, rebote;
uniform vec2 medio;
${PUNTO}${RUIDO}${SOL}
varying vec2 vUv;
const int N=14;
void main(){
  vec4 g=texture2D(tGeo,vUv);
  float z=g.a;
  if(z>900.){gl_FragColor=vec4(1.,1.,1.,z);return;}
  vec3 n=normalize(g.xyz),P=punto(vUv,z);
  float azar=ign(gl_FragCoord.xy);
  // Radio en el mundo, con tope en la pantalla: de cerca, lo que entre en 110 píxeles.
  float R=2.6+z*.02,px=min(R*escalaPx/z,110.);
  px=max(px,3.);
  R=px*z/escalaPx;
  float R2=R*R,oc=0.;
  vec3 gi=vec3(0.);
  for(int i=0;i<N;i++){
    float a=(float(i)+.5+(azar-.5)*.8)/float(N),ang=float(i)*2.3999632+azar*6.2831853;
    vec2 uv=vUv+vec2(cos(ang),sin(ang))*a*px/medio;
    if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) continue;
    vec4 q=texture2D(tGeo,uv);
    vec3 v=punto(uv,q.a)-P;
    float vv=dot(v,v)+1e-6,inv=inversesqrt(vv);
    float cr=max(dot(n,v)*inv-.06,0.),cae=max(1.-vv/(R2*1.6),0.);
    // Oclusión: el ángulo que tapa, con más peso a lo cercano.
    oc+=cr*cae*cae*(dot(q.xyz,q.xyz)<.5?.25:1.); // el pasto, casi nada
    // Rebote: factor de forma entre los dos pedacitos; dA es el anillo que le toca a la muestra.
    float ce=max(-dot(q.xyz,v)*inv,0.);
    if(cr*ce>0.) gi+=textureLod(tCol,uv,clamp(log2(px*a*.22),0.,4.)).rgb*(cr*ce*cae*2.*R2*a/(float(N)*(vv+.04*R2)));
  }
  float ao=pow(clamp(1.-oc*3.8/float(N),0.,1.),1.6);
  ao=mix(ao,1.,smoothstep(160.,420.,z)); // más lejos, la niebla
  // Sombra de contacto: un rayo corto hacia el sol contra la profundidad. Es lo que el mapa de sombras, por su margen, deja sin
  // apoyar. Sólo donde el mapa dice que da el sol: si no, la sombra se oscurecería dos veces.
  float nl=dot(n,solV),da=0.,contacto=1.;
  if(nl>0.&&solE.r+solE.g>1e-3){
    vec3 w=(viewInv*vec4(P+n*(.03+z*.002),1.)).xyz;
    da=sol(w,z,.05+z*.0012);
    if(da>0.&&z<220.){
      float largo=clamp(z*.05,.35,3.5),grosor=.12+z*.012;
      vec3 A=P+n*(.008+z*.0012);
      for(int i=0;i<9;i++){
        float t=(float(i)+.35+azar*.9)/9.;
        vec3 q=A+solV*largo*t*t;
        vec2 uv=pantalla(q);
        if(q.z>-.05||uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) break;
        vec4 que=texture2D(tGeo,uv);
        float d=-q.z-que.a;
        if(d>.006+z*.0012&&d<grosor){contacto=smoothstep(.55,1.,t);if(dot(que.xyz,que.xyz)<.5)contacto=mix(contacto,1.,.6);break;}
      }
      contacto=mix(contacto,1.,smoothstep(140.,220.,z));
    }
  }
  vec3 S=solE*max(nl,0.)*da,C=cieloE*(.68+.32*dot(n,arribaV));
  vec3 L=S+C;
  // Lo que brilla más que un blanco con esa luz tiene otra: luminarias, faros, vidrios. Esa parte no se toca casi.
  vec3 c=textureLod(tCol,vUv,1.).rgb;
  float otra=max(dot(c,vec3(.2126,.7152,.0722))/.42-dot(L,vec3(.2126,.7152,.0722)),0.);
  vec3 T0=L+otra;
  // La franja del horizonte por donde se pone el sol alumbra de costado, naranja: sin ella todo quedaba parejo.
  vec3 O=ocasoE*pow(max(.3+.7*dot(n,ocasoV),0.),1.5);
  vec3 T1=(C+O)*ao+S*contacto*mix(1.,ao,.7)+otra*mix(1.,ao,.5)+gi*rebote*mix(.35,1.,ao);
  gl_FragColor=vec4(clamp(T1/max(T0,vec3(1e-4)),vec3(.08),vec3(3.)),z);
}`;
// Desenfoque de 7 muestras que respeta los saltos de distancia (la del punto va en alfa).
const suaveShader = `
uniform sampler2D tColor;
uniform vec2 dir;
varying vec2 vUv;
void main(){
  vec4 c=texture2D(tColor,vUv);
  vec3 s=c.rgb; float w=1.;
  for(int i=-3;i<=3;i++){
    if(i==0) continue;
    vec4 q=texture2D(tColor,vUv+dir*float(i));
    float k=exp(-abs(q.a-c.a)/(.03*c.a+.05))*(1.-abs(float(i))*.18);
    s+=q.rgb*k; w+=k;
  }
  gl_FragColor=vec4(s/w,c.a);
}`;

// Los mismos charcos que wetFloor (rain.js) y puddle (surface.js).
const CHARCO = `
float chash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float cruido(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(chash(i),chash(i+vec2(1,0)),f.x),mix(chash(i+vec2(0,1)),chash(i+1.),f.x),f.y);
}
`;
// rgb ya pesado y en alfa cuánto tapa de lo que había.
const reflejoShader = `
uniform sampler2D tGeo, tCol;
uniform mat4 viewInv;
uniform vec3 arribaV;
uniform float wet, fuerza, aguaHay, ssrDesde;
${PUNTO}${RUIDO}${CHARCO}
varying vec2 vUv;
#define AG_LEJOS(u) texture2D(tGeo,u).a
#define AG_UV(Q) pantalla(Q)
#define AG_COLOR(u,s) textureLod(tCol,u,clamp(log2(s*500.),0.,4.)).rgb
#define AG_ARRIBA arribaV
#define AG_MUNDO viewInv
${REFLEJO_AGUA_GLSL}
void main(){
  gl_FragColor=vec4(0.);
  // Ríos y lagos: el suyo (agua-reflejo.js).
  if(aguaHay>.5&&texture2D(tAgua,vUv).a<-.02){ gl_FragColor=aguaRefleja(vUv,punto(vUv,texture2D(tGeo,vUv).a)); return; }
  vec4 g=texture2D(tGeo,vUv);
  float z=g.a;
  // ssrDesde: con la cámara de adentro, el tablero no refleja la calle (post.js).
  if(z>220.||z<ssrDesde||dot(g.xyz,arribaV)<.94) return;
  vec3 base=textureLod(tCol,vUv,0.).rgb;
  float mx=max(base.r,max(base.g,base.b)),mn=min(base.r,min(base.g,base.b));
  // Ni pasto ni tierra: el asfalto, el hormigón y las baldosas son casi grises.
  float gris=1.-smoothstep(.3,.55,(mx-mn)/max(mx,1e-4));
  // Mojado refleja todo; y de noche la luz de sodio tiñe la vereda y parecía tierra.
  gris=max(gris,wet);
  if(base.g>1.1*max(base.r,base.b)) gris=0.;
  if(gris<=0.) return;
  vec3 P=punto(vUv,z),V=normalize(P);
  vec2 W=(viewInv*vec4(P,1.)).xz;
  float charco=wet>.5?smoothstep(.55,.63,cruido(W/3.1)*.65+cruido(W/.9+5.)*.35)*smoothstep(.5,.9,wet):0.;
  float nv=clamp(-dot(V,arribaV),0.,1.),F=.03+.97*pow(1.-nv,5.);
  float k=F*gris*fuerza*mix(.34,mix(.8,1.,charco),wet);
  // De frente al piso casi no hay reflejo: que se apague de a poco y no con un borde.
  k*=mix(smoothstep(.012,.06,k),mix(1.,1.7,charco),wet); k=min(k,1.);
  if(k<.004) return;
  // El grano del asfalto mueve el reflejo; el charco es liso.
  vec3 na=normalize(vec3((cruido(W*7.)-.5)*.05*(1.-charco),1.,(cruido(W*7.+13.)-.5)*.05*(1.-charco))*mat3(viewInv));
  vec3 D=reflect(V,na);
  if(dot(D,arribaV)<.004) D=normalize(D+arribaV*(.008-dot(D,arribaV)));
  float t=.12+z*.012,antes=0.,azar=ign(gl_FragCoord.xy);
  t*=.8+.4*azar;
  vec2 dio=vec2(-1.); float tt=0.;
  for(int i=0;i<26;i++){
    vec3 Q=P+D*t;
    if(Q.z>-.1) break;
    vec2 q=pantalla(Q);
    if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) break;
    float d=-Q.z-texture2D(tGeo,q).a;
    if(d>0.){
      if(d<t*.35+.3){
        // Afinar: cinco mitades entre el paso anterior y éste.
        float a=antes,b=t;
        for(int j=0;j<5;j++){
          float m=(a+b)*.5; vec3 M=P+D*m;
          if(-M.z>texture2D(tGeo,pantalla(M)).a) b=m; else a=m;
        }
        dio=pantalla(P+D*b); tt=b; break;
      }
    }
    antes=t; t*=1.26;
  }
  if(dio.x<0.) return;
  float borde=smoothstep(0.,.1,dio.x)*smoothstep(1.,.9,dio.x)*smoothstep(1.,.82,dio.y);
  // Áspero: cuanto más lejos el objeto del piso, más borroso, y estirado hacia la cámara.
  float asp=mix(mix(.5,.2,wet),.004,charco),lod=clamp(log2(1.+asp*900.*tt/(tt+z)*.35),0.,5.);
  float paso=exp2(lod)*1.1/float(textureSize(tCol,0).y);
  vec3 c=textureLod(tCol,dio,lod).rgb*.4+(textureLod(tCol,dio+vec2(0.,paso),lod).rgb+textureLod(tCol,dio-vec2(0.,paso),lod).rgb)*.3;
  k*=borde*mix(smoothstep(60.,18.,tt),1.,max(wet,.35));
  gl_FragColor=vec4(c*k,k);
}`;

// Cuánto aire hay a cada altura: igual en el recorrido y en lo que se pierde de atrás (final).
const AIRE = `
uniform float densidad, piso, techoAire;
// Integral de densidad*exp(-(y-piso)/techoAire) a lo largo del rayo hasta t.
// La bruma recién se nota lejos: con tiempo despejado, a menos de 150 m la calle tiene que verse limpia.
float lejana(float t){ return smoothstep(40.,260.,t); }
float espesor(float y0, float dy, float t){
  float a=densidad*exp(-clamp(y0-piso,-40.,1500.)/techoAire),k=dy*t/techoAire;
  k=max(k,-.6); // debajo del piso no se espesa más: mirando un valle desde arriba quedaba todo blanco
  return a*t*(abs(k)<1e-3?1.:(1.-exp(-min(k,60.)))/k);
}
`;
const aireShader = `
uniform sampler2D tGeo;
uniform mat4 viewInv;
uniform vec3 solW, solE, bruma;
uniform float night;
uniform vec4 lampPos[${LAMPS}];
uniform int lampN;
${PUNTO}${RUIDO}${SOL}${AIRE}
varying vec2 vUv;
const int N=16;
void main(){
  float z=texture2D(tGeo,vUv).a;
  vec3 P=punto(vUv,1.);
  float largo=length(P),cosv=1./largo;
  vec3 ojo=viewInv[3].xyz,D=normalize(mat3(viewInv)*P);
  float tm=min(z*largo,900.),azar=ign(gl_FragCoord.xy);
  float mu=dot(D,solW);
  // Fase: casi todo sigue de largo (g=.76) más una parte pareja.
  float g=.76,fase=.75*(1.-g*g)/(4.*pow(max(1.+g*g-2.*g*mu,1e-3),1.5))+.06;
  vec3 s=vec3(0.);
  float antes=0.,ya=0.,luz=0.,todo=0.;
  if(solE.r>1e-3){
    for(int i=0;i<N;i++){
      float a=(float(i)+1.)/float(N),t=tm*a*a;
      float m=mix(antes,t,azar);
      float e=espesor(ojo.y,D.y,t),paso=(e-ya)*exp(-ya);
      vec3 w=ojo+D*m;
      luz+=paso*sol(w,m*cosv,.3);
      todo+=paso;
      ya=e; antes=t;
    }
    s+=solE*fase*luz*mix(.25*smoothstep(8.,60.,tm),1.,lejana(tm));
  } else todo=1.-exp(-espesor(ojo.y,D.y,tm));
  s+=bruma*todo*lejana(tm);
  if(night>.02){
    // Halo de cada luminaria: la integral exacta de una fuente puntual a lo largo del rayo. Hacia arriba la óptica casi no tira.
    for(int i=0;i<lampN;i++){
      vec3 l=lampPos[i].xyz-ojo; float w=lampPos[i].w;
      if(l.y<-1e4) continue;
      float tc=dot(l,D),d2=max(dot(l,l)-tc*tc,.06),d=sqrt(d2);
      float air=(atan((tm-tc)/d)+atan(tc/d))/d;
      float cerca=clamp(tc,0.,tm),abajo=smoothstep(.6,-1.6,ojo.y+D.y*cerca-lampPos[i].y);
      s+=(w<0.?vec3(${LED}):vec3(${SODIUM}))*abs(w)*air*mix(.16,1.,abajo)*night*(.012+densidad*5.);
    }
  }
  gl_FragColor=vec4(min(s,vec3(8.)),z);
}`;

const CURVA = `
// Curva de Uchimura (Gran Turismo): pie suave, tramo recto y un hombro largo. Con ACES y la S de post.js, las paredes blancas al
// sol y el cielo cerca del sol salían parejos y lo de abajo de los autos, negro.
vec3 curva(vec3 x){
  const float P=1.,a=1.06,m=.2,l=.3,c=1.6;
  const float l0=(P-m)*l/a,S0=m+l0,S1=m+a*l0,C2=a*P/(P-S1);
  vec3 w0=1.-smoothstep(vec3(0.),vec3(m),x),w2=step(vec3(S0),x),w1=1.-w0-w2;
  vec3 pie=m*pow(max(x,vec3(1e-6))/m,vec3(c)),recta=m+a*(x-m),hombro=P-(P-S1)*exp(-C2*(x-S0)/P);
  return pie*w0+recta*w1+hombro*w2;
}
vec3 tono(vec3 c){
  c=max(c,vec3(0.))*exposure*ganancia;
  vec3 a=curva(c);
  // Por canal, los naranjas del atardecer se van al amarillo; por el máximo, no pierden color nunca. Dos tercios y uno.
  float mx=max(c.r,max(c.g,c.b));
  vec3 b=c/max(mx,1e-5)*curva(vec3(mx)).r;
  return clamp(mix(a,b,.35),0.,1.);
}
`;
// Va después de la cabeza del último pase de post.js, que ya trae SANO_GLSL (sano, escena): repetirlo acá no compila.
const finalMain = `
uniform sampler2D tLuz, tReflejo, tAire;
uniform vec2 planos, medio, cuarto, pixel;
uniform float ganancia, nitidez, haySSR;
${PUNTO}${AIRE}${CURVA}
// Subir de media a entera resolución: si alrededor está todo a la misma distancia, el promedio de siempre; en un borde, sólo los
// vecinos que están donde el píxel.
vec4 sube(sampler2D t, sampler2D guia, vec2 uv, vec2 tam, float z){
  vec4 s=texture2D(t,uv);
  float d=texture2D(guia,uv).a;
  if(abs(d-z)<.03*z+.03) return s;
  vec2 g=uv*tam-.5,f=fract(g); ivec2 b=ivec2(floor(g)),lim=ivec2(tam)-1;
  s=vec4(0.); float w=0.;
  for(int i=0;i<4;i++){
    ivec2 o=ivec2(i&1,i>>1),q=clamp(b+o,ivec2(0),lim);
    vec2 e=mix(1.-f,f,vec2(o));
    float k=(e.x*e.y+.03)/(.01+abs(texelFetch(guia,q,0).a-z)/z);
    s+=texelFetch(t,q,0)*k; w+=k;
  }
  return s/w;
}
void main(){
  vec2 uv=vUv;
  float drop=0.,rim=0.,glint=0.;
  if(rain>0.&&texture2D(tDepth,vUv).r>=cercaD) uv=gotas(vUv,drop,rim,glint);
  vec3 c=escena(tColor,uv);
  // Nitidez: contra el promedio de los cuatro vecinos, sin pasarse de ellos (no deja halos) y con lo muy brillante aplastado.
  vec3 n=escena(tColor,uv+vec2(pixel.x,0.)),s=escena(tColor,uv-vec2(pixel.x,0.));
  vec3 e=escena(tColor,uv+vec2(0.,pixel.y)),o=escena(tColor,uv-vec2(0.,pixel.y));
  vec3 mn=min(c,min(min(n,s),min(e,o))),mx=max(c,max(max(n,s),max(e,o)));
  c=clamp(c+(c-(n+s+e+o)*.25)*nitidez/(1.+mx),mn*.9,mx*1.06);
  float d=texture2D(tDepth,uv).r,z=d>=.99999?1e4:planos.x*planos.y/(planos.y-d*(planos.y-planos.x));
  if(z<9e3){
    // En el agua (alfa negativo, agua-reflejo.js) no: la oclusión ve el escalón entre la orla y lo hondo y dibujaba una raya negra en la costa.
    c*=mix(vec3(1.),sube(tLuz,tLuz,uv,medio,z).rgb,smoothstep(-.3,0.,texture2D(tColor,uv).a));
    if(haySSR>0.&&z<6000.){ vec4 r=sube(tReflejo,tLuz,uv,medio,z); c=c*(1.-r.a)+r.rgb; }
  }
  vec3 P=punto(uv,1.),D=mat3(viewInv)*P;
  float largo=length(P),t=min(z*largo,900.);
  c=c*exp(-espesor(viewInv[3].y,D.y/largo,t)*lejana(t))+sube(tAire,tAire,uv,cuarto,z).rgb;
  c=mix(c,texture2D(tBloom,uv).rgb*.2,bloomStrength) /* cinco niveles sumados */;
  c*=1.-.35*rim;
  c+=glint*.25*(1.+c);
  if(rain>0.&&cercaD<=0.) c*=1.-.85*wiperBlade(vUv);
  // Viñeta: medio punto de diafragma en la punta, nada en el centro.
  vec2 v=(vUv-.5)*vec2(aspect,1.)/length(vec2(aspect,1.))*2.;
  c*=1.-.2*smoothstep(.35,1.15,dot(v,v));
  c=tono(c);
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=greens(mix(vec3(l),c,saturation));
  c=srgb(clamp(c,0.,1.));
  c=mix(c,c*c*(3.-2.*c),contrast);
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`;

/** `H`: lo de post.js que se reusa ({ material, target, finalShader, bajar, subir }). Se crea la primera vez que se pide Ultra. */
export class CinePost {
  constructor(post, { material, target, finalShader, bajar, subir }) {
    this.post = post;
    const depth = post.color.depthTexture,
      v = (value) => ({ value });
    // Compartidos entre los pases.
    const u = (this.u = {
      lente: v(new T.Vector4()),
      planos: v(new T.Vector2()),
      viewInv: v(new T.Matrix4()),
      arribaV: v(new T.Vector3()),
      solV: v(new T.Vector3()),
      solW: v(new T.Vector3(0, 1, 0)),
      solE: v(new T.Vector3()),
      cieloE: v(new T.Vector3()),
      ocasoV: v(new T.Vector3()),
      ocasoE: v(new T.Vector3()),
      bruma: v(new T.Vector3()),
      tSol: v(post.blanco),
      solM: v([new T.Matrix4(), new T.Matrix4()]),
      solC: v([new T.Vector4(), new T.Vector4()]),
      haySol: v(0),
      medio: v(new T.Vector2(1, 1)),
      cuarto: v(new T.Vector2(1, 1)),
      pixel: v(new T.Vector2()),
      tGeo: v(null),
      tCol: v(null),
      densidad: v(0),
      piso: v(0),
      techoAire: v(45),
      wet: rainUniforms.wet,
      ...nightUniforms,
    });
    this.geo = target();
    this.geo.texture.minFilter = this.geo.texture.magFilter = T.NearestFilter;
    this.col = target();
    this.col.texture.generateMipmaps = true;
    this.col.texture.minFilter = T.LinearMipmapLinearFilter;
    this.luz = [target(), target()];
    this.ref = target();
    this.aire = [target(), target()];
    this.baja = [0, 1, 2, 3, 4].map(() => target());
    this.alta = [0, 1, 2, 3].map(() => target());
    u.tGeo.value = this.geo.texture;
    u.tCol.value = this.col.texture;
    const pase = (sh, propios = {}) => {
      const m = material(sh, {});
      for (const k of Object.keys(u)) if (new RegExp(`\\b${k}\\b`).test(sh)) m.uniforms[k] = u[k];
      Object.assign(m.uniforms, propios);
      return m;
    };
    this.geoPass = pase(geoShader, { tDepth: v(depth), tColor: v(post.color.texture), texel: v(new T.Vector2()) });
    this.colPass = pase(colShader, { tColor: v(post.color.texture), texel: v(new T.Vector2()) });
    this.luzPass = pase(luzShader, { escalaPx: v(1), rebote: v(1) });
    this.suave = pase(suaveShader, { tColor: v(null), dir: v(new T.Vector2()) });
    this.refPass = pase(reflejoShader, { fuerza: v(1), ssrDesde: post.final.uniforms.ssrDesde, aguaHay: post.final.uniforms.aguaHay, tAgua: v(post.color.texture), aguaOlas: aguaUniforms.aguaOlas, aguaReloj: rainUniforms.rainTime });
    this.airePass = pase(aireShader);
    this.bajar = pase(bajar, { tColor: v(null), texel: v(new T.Vector2()) });
    this.subir = pase(subir, { tColor: v(null), tLow: v(null), texel: v(new T.Vector2()) });
    const f = post.final.uniforms;
    // Lo de las gotas y el limpiaparabrisas es el mismo texto; cambia el main.
    const cabeza = finalShader.slice(0, finalShader.lastIndexOf("void main(){"));
    this.final = pase(cabeza + finalMain, {
      ...Object.fromEntries(["tColor", "tDepth", "exposure", "rain", "rainTime", "aspect", "speed", "cercaD", "vidrioH", "vidrioB", "vidrioO", "escoA", "escoR", "escoT"].map((k) => [k, f[k]])),
      tBloom: v(this.alta[0].texture),
      tLuz: v(this.luz[0].texture),
      tReflejo: v(this.ref.texture),
      tAire: v(this.aire[0].texture),
      bloomStrength: v(0.05),
      saturation: v(1.14),
      contrast: v(0.12),
      ganancia: v(1.24),
      nitidez: v(0.55),
      haySSR: v(1),
    });
    this.densidad = 0.0005;
    this.adentro = false;
  }
  /** [material, destino] de cada pase, para compilarlos antes de usarlos. */
  pases() {
    return [
      [this.geoPass, this.geo],
      [this.colPass, this.col],
      [this.luzPass, this.luz[0]],
      [this.suave, this.luz[1]],
      [this.refPass, this.ref],
      [this.airePass, this.aire[0]],
      [this.bajar, this.baja[0]],
      [this.subir, this.alta[0]],
      [this.final, null],
    ];
  }
  /** La luz de esta hora y este tiempo (main.js, setHour). */
  hora(light) {
    const pi = Math.PI,
      u = this.u,
      f = this.final.uniforms,
      cover = light.cover || 0,
      s = light.sunColor;
    u.solE.value.set(s.r, s.g, s.b).multiplyScalar(light.sunIntensity / pi);
    // Hemisferio más el cielo que se refleja (AMBIENT): lo que recibe algo a la sombra.
    const h = light.hemiSky,
      k = light.hemiIntensity / pi + 0.2 * (1 - 0.9 * light.night);
    u.cieloE.value.set(h.r, h.g, h.b).multiplyScalar(k);
    // Con el sol en el horizonte o recién puesto; las nubes lo tapan.
    u.ocasoE.value.set(1, 0.525, 0.25).multiplyScalar(Math.min(0.25, 0.45 * light.dusk) * (1 - 0.9 * cover) * (1 - 0.25 * light.night));
    // El aire a la sombra tiene el color de la niebla de siempre: con el del cielo, al atardecer la calle quedaba violeta.
    const b = light.fog,
      lum = (x, y, z) => 0.2126 * x + 0.7152 * y + 0.0722 * z;
    u.bruma.value.set(b.r, b.g, b.b).multiplyScalar((0.36 * k * lum(h.r, h.g, h.b)) / Math.max(1e-4, lum(b.r, b.g, b.b)));
    // Más bruma con el sol bajo; con la capa cerrada o con niebla no hay rayos y lo de lejos ya lo tapa la niebla de siempre.
    this.densidad = 0.0004 + 0.0002 * light.dusk + 0.0004 * light.night + 0.0004 * (light.wet || 0) * (1 - light.night);
    f.bloomStrength.value = 0.02 + 0.1 * light.night + 0.01 * light.dusk;
    f.saturation.value = 1.14 - 0.12 * cover ** 2;
    f.contrast.value = 0.58 + 0.12 * Math.min(1, 4 * light.dusk) + 0.06 * light.night;
    f.ganancia.value = 1.24 + 0.1 * light.dusk + 0.34 * light.night;
  }
  tamano(w, h) {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    const d = (n) => [Math.max(1, Math.round(w / n)), Math.max(1, Math.round(h / n))],
      m = d(2),
      c = d(4),
      u = this.u;
    for (const t of [this.geo, this.col, ...this.luz, this.ref]) t.setSize(...m);
    for (const t of this.aire) t.setSize(...c);
    this.baja.forEach((t, i) => t.setSize(...d(4 << i)));
    this.alta.forEach((t, i) => t.setSize(...d(4 << i)));
    u.medio.value.set(...m);
    u.cuarto.value.set(...c);
    u.pixel.value.set(1 / w, 1 / h);
    this.geoPass.uniforms.texel.value.set(1 / w, 1 / h);
    this.colPass.uniforms.texel.value.set(1 / w, 1 / h);
  }
  desenfoca([a, b]) {
    const s = this.suave.uniforms;
    s.tColor.value = a.texture;
    s.dir.value.set(1 / a.width, 0);
    this.post.pass(this.suave, b);
    s.tColor.value = b.texture;
    s.dir.value.set(0, 1 / a.height);
    this.post.pass(this.suave, a);
  }
  /** Todo menos el último pase. `sol`: el SunLight; `ssr`: 0 en el taller. */
  prepara(camera, sol) {
    const P = this.post,
      u = this.u,
      e = camera.projectionMatrix.elements;
    this.tamano(P.width, P.height);
    u.lente.value.set(1 / e[0], 1 / e[5], e[8] / e[0], e[9] / e[5]);
    u.planos.value.set(camera.near, camera.far);
    u.viewInv.value.copy(camera.matrixWorld);
    u.arribaV.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    const S = sol?.shadow,
      hay = !!(sol && sol.castShadow && S.map?.depthTexture && !S.map.depthTexture.compareFunction);
    u.haySol.value = hay ? 1 : 0;
    u.tSol.value = hay ? S.map.depthTexture : P.blanco;
    if (sol) {
      u.solW.value.copy(sol.position).normalize();
      u.solV.value.copy(u.solW.value).transformDirection(camera.matrixWorldInverse);
      u.ocasoV.value.set(u.solW.value.x, 0, u.solW.value.z).normalize().multiplyScalar(0.97).setY(0.24).transformDirection(camera.matrixWorldInverse);
      for (let i = 0; i < 2; i++) {
        u.solM.value[i].copy(S._matrices[i]);
        u.solC.value[i].copy(S._cascadeData[i]);
      }
    }
    // Desde el aire no hay bruma de la calle, ni adentro del taller.
    u.densidad.value = this.adentro ? 0 : this.densidad * (this.limpio ?? 1); // limpio: en el campo el aire es más claro (horizon.js)
    P.pass(this.geoPass, this.geo);
    P.pass(this.colPass, this.col);
    this.luzPass.uniforms.escalaPx.value = (e[5] * u.medio.value.y) / 2;
    P.pass(this.luzPass, this.luz[0]);
    this.desenfoca(this.luz);
    const ssr = !this.adentro && P.reflejos;
    this.final.uniforms.haySSR.value = ssr ? 1 : 0;
    if (ssr) P.pass(this.refPass, this.ref);
    P.pass(this.airePass, this.aire[0]);
    this.desenfoca(this.aire);
    this.brillo();
  }
  // Resplandor sin umbral: lo que una lente desparrama de cada punto, brille mucho o poco.
  brillo() {
    const P = this.post,
      b = this.bajar.uniforms,
      s = this.subir.uniforms;
    let src = this.col;
    for (const t of this.baja) {
      b.tColor.value = src.texture;
      b.texel.value.set(1 / src.width, 1 / src.height);
      P.pass(this.bajar, t);
      src = t;
    }
    for (let i = this.alta.length - 1; i >= 0; i--) {
      const low = i === this.alta.length - 1 ? this.baja[i + 1] : this.alta[i + 1];
      s.tColor.value = this.baja[i].texture;
      s.tLow.value = low.texture;
      s.texel.value.set(1 / low.width, 1 / low.height);
      P.pass(this.subir, this.alta[i]);
    }
  }
  /** Fuera de Ultra no ocupa memoria de video; los programas quedan. */
  suelta() {
    this.w = 0;
    for (const t of [this.geo, this.col, ...this.luz, this.ref, ...this.aire, ...this.baja, ...this.alta]) t.dispose();
  }
}
