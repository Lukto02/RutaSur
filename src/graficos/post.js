// Post-proceso y sol con sombras en cascada (calidad alta).
//
// La escena se dibuja en un render target HDR (media precisión, MSAA 4x) con su profundidad. Sobre
// eso, a media resolución:
//  - oclusión ambiental de pantalla (estilo SAO: normales sacadas de la profundidad, 12 muestras en
//    espiral y un desenfoque que respeta los bordes);
//  - un bloom suave (cadena de 4 reducciones y subida en tienda) para que el cielo y los reflejos
//    se abran sobre las copas y los bordes, como en las fotos.
// El último pase junta todo, aplica la exposición y ACES (el mismo de three) y una corrección de
// color leve. En calidad baja main.js dibuja directo, sin este archivo.
import * as T from "three";
import { SunLight } from "three/addons/lights/SunLight.js";
import { SunLightShadow } from "three/addons/lights/SunLightShadow.js";
import { CinePost } from "./cine-post.js";
import { SANO_GLSL } from "./sano.js";
import { rainUniforms } from "../cielo/rain.js";
import { PARABRISAS, PARABRISAS_GLSL } from "../vehiculos/parabrisas.js";
import { aguaUniforms, marcaAgua, REFLEJO_AGUA_GLSL } from "../terreno/agua-reflejo.js";

const vertexShader = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";

const aoShader = (N) => `
uniform sampler2D tDepth;
uniform mat4 projInv;
uniform vec2 full, halfSize;
uniform float projScale, radius, intensity, fadeStart, fadeEnd;
varying vec2 vUv;
vec3 viewPos(vec2 uv){
  float d=texture2D(tDepth,uv).r;
  vec4 p=projInv*vec4(vec3(uv,d)*2.-1.,1.);
  return p.xyz/p.w;
}
void main(){
  float d=texture2D(tDepth,vUv).r;
  if(d>=.99999){gl_FragColor=vec4(1.,1e4,0.,1.);return;}
  vec3 P=viewPos(vUv);
  float dist=-P.z;
  if(dist>fadeEnd){gl_FragColor=vec4(1.,dist,0.,1.);return;}
  // Normal de la profundidad: de cada lado, el vecino más parecido (evita los bordes).
  vec2 px=1./full;
  vec3 r=viewPos(vUv+vec2(px.x,0.))-P,l=P-viewPos(vUv-vec2(px.x,0.));
  vec3 u=viewPos(vUv+vec2(0.,px.y))-P,b=P-viewPos(vUv-vec2(0.,px.y));
  vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(b.z)?u:b));
  float sr=clamp(radius*projScale/dist,3.,72.);
  float phi=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  // De cerca el disco se corta en 72 píxeles: el radio y la fuerza son los de ese disco (si no, mancha negra junto a los espejos).
  float re=min(radius,sr*dist/projScale),sum=0.,r2=re*re;
  for(int i=0;i<${N};i++){
    float a=(float(i)+.5)/${N}.;
    float ang=a*7.*6.2831853+phi;
    vec3 Q=viewPos(vUv+vec2(cos(ang),sin(ang))*a*sr/halfSize);
    vec3 v=Q-P;
    float vv=dot(v,v),vn=dot(v,n);
    float f=max(r2-vv,0.);
    sum+=f*f*f*max((vn-.012*dist)/(.02+vv),0.);
  }
  float ao=max(0.,1.-sum*intensity*(re/radius)*5./(${N}.*r2*r2*r2));
  ao=mix(ao,1.,smoothstep(fadeStart,fadeEnd,dist));
  gl_FragColor=vec4(ao,dist,0.,1.);
}`;

// Los verdes (hojas y pasto) de las fotos: en unas 250 imágenes por lado (survey/color-fotos.py) el croma mediano
// era 22 en el juego y 17 en las fotos, y el tono 123° contra 114° (el del juego, azulado). Los demás colores no se
// tocan. Vuelto a medir en la tanda 12 con 26 pares (era .2 y .17: croma 19 contra 17 y tono 122° contra 115°).
// Con .3 y .27, en 10 pares sacados de nuevo: croma 18,8 contra 19,2 y tono 117° contra 116°.
// main.js lo usa en calidad baja.
export const GREENS = `vec3 greens(vec3 c){
  c=max(c,vec3(0.)); // la saturación deja el verde negativo en los rojos fuertes: manchas de borde serruchado en la chapa
  float k=smoothstep(0.,.3,(c.g-max(c.r,c.b))/(c.g+1e-4));
  c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.3*k);
  c.r+=.27*k*c.g;
  // Ladrillo, teja y revoques naranjas (tanda 16): croma 26 en el juego y 18 en las fotos de diez pares. Ni los rojos
  // (chapa, luces de freno) ni la paja: sólo el tono del medio.
  float w=c.r-c.b,q=(c.g-c.b)/max(w,1e-4);
  float n=smoothstep(.45,.85,w/(c.r+1e-4))*smoothstep(.02,.08,q)*(1.-smoothstep(.5,.75,q));
  c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.3*n);
  return c;
}`;

// Desenfoque separable de 7 muestras que no cruza saltos de profundidad.
const blurShader = `
uniform sampler2D tAO;
uniform vec2 dir;
varying vec2 vUv;
void main(){
  vec4 c=texture2D(tAO,vUv);
  float sum=c.r,w=1.;
  for(int i=-3;i<=3;i++){
    if(i==0)continue;
    vec4 s=texture2D(tAO,vUv+dir*float(i));
    float k=exp(-abs(s.g-c.g)/(.03*c.g+.05))*(1.-abs(float(i))*.18);
    sum+=s.r*k;
    w+=k;
  }
  gl_FragColor=vec4(sum/w,c.g,0.,1.);
}`;

// Bloom: el primer paso se queda con lo que pasa el umbral (rodilla suave) y los demás reducen con
// 4 muestras bilineales; la subida suma cada nivel con el de abajo pasado por una tienda de 9.
const prefilterShader = `
uniform sampler2D tColor;
uniform vec2 texel;
uniform float threshold;
varying vec2 vUv;
${SANO_GLSL}void main(){
  vec3 c=(sano(texture2D(tColor,vUv+texel*vec2(-1.,-1.)).rgb)+sano(texture2D(tColor,vUv+texel*vec2(1.,-1.)).rgb)
    +sano(texture2D(tColor,vUv+texel*vec2(-1.,1.)).rgb)+sano(texture2D(tColor,vUv+texel*vec2(1.,1.)).rgb))*.25;
  c=min(c,vec3(40.));
  float l=max(c.r,max(c.g,c.b));
  float soft=clamp(l-threshold*.6,0.,threshold*.8);
  soft=soft*soft/(threshold*3.2+1e-4);
  gl_FragColor=vec4(c*max(soft,l-threshold)/max(l,1e-4),1.);
}`;
const downShader = `
uniform sampler2D tColor;
uniform vec2 texel;
varying vec2 vUv;
void main(){
  gl_FragColor=(texture2D(tColor,vUv+texel*vec2(-1.,-1.))+texture2D(tColor,vUv+texel*vec2(1.,-1.))
    +texture2D(tColor,vUv+texel*vec2(-1.,1.))+texture2D(tColor,vUv+texel*vec2(1.,1.)))*.25;
}`;
const upShader = `
uniform sampler2D tColor, tLow;
uniform vec2 texel;
varying vec2 vUv;
void main(){
  vec4 s=texture2D(tLow,vUv)*4.;
  s+=(texture2D(tLow,vUv+texel*vec2(-1.,0.))+texture2D(tLow,vUv+texel*vec2(1.,0.))
    +texture2D(tLow,vUv+texel*vec2(0.,-1.))+texture2D(tLow,vUv+texel*vec2(0.,1.)))*2.;
  s+=texture2D(tLow,vUv+texel*vec2(-1.,-1.))+texture2D(tLow,vUv+texel*vec2(1.,-1.))
    +texture2D(tLow,vUv+texel*vec2(-1.,1.))+texture2D(tLow,vUv+texel*vec2(1.,1.));
  gl_FragColor=texture2D(tColor,vUv)+s/16.;
}`;

const finalShader = `
uniform sampler2D tColor, tAO, tBloom;
${GREENS}
uniform float exposure, aoStrength, bloomStrength, saturation, contrast;
uniform vec3 lift;
// Gotas en el parabrisas (lluvia, rain.js): rain de 0 a 1, rainTime el reloj, aspect ancho/alto,
// speed la velocidad del auto (m/s).
uniform float rain, rainTime, aspect, speed;
varying vec2 vUv;
vec3 fitRRT(vec3 v){
  vec3 a=v*(v+.0245786)-.000090537;
  vec3 b=v*(.983729*v+.4329510)+.238081;
  return a/b;
}
vec3 aces(vec3 color){
  const mat3 i=mat3(vec3(.59719,.07600,.02840),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777));
  const mat3 o=mat3(vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602));
  color*=exposure/.6;
  return clamp(o*fitRRT(i*color),0.,1.);
}
vec3 srgb(vec3 c){
  return mix(c*12.92,pow(c,vec3(.41666))*1.055-.055,step(.0031308,c));
}
// Limpiaparabrisas: dos plumas a la par que barren y esperan abajo, fuera de la vista. En movimiento se ven como en una foto a 1/60 s,
// finas y corridas: de cada punto tapan la luz el rato que tardan en pasar. (Era un solo brazo sin pausa, una franja negra de 5 % del alto.)
// wipeAge: cuánto hace que una pasó por este punto (1e3 fuera de su alcance).
const float WIPE=2.1, BARRE=1.15, A0=.02, A1=1.78, LARGO=.98;
vec2 wiperLocal(vec2 uv, float k){
  // El vidrio está inclinado hacia atrás y se curva: visto de adentro el barrido es más ancho que alto.
  vec2 d=vec2(uv.x*aspect-mix(.13,.6,k)*aspect,(uv.y+.10)*1.12);
  float R=length(d);
  // La pluma se arquea apenas hacia la punta.
  return vec2(R,atan(d.y,d.x)-.05*R*R);
}
float wipeAge(vec2 uv){
  float s=mod(rainTime,WIPE),edad=1e3;
  for(int i=0;i<2;i++){
    vec2 q=wiperLocal(uv,float(i));
    if(q.x>LARGO||q.x<.2||q.y<A0||q.y>A1) continue;
    // Cuándo pasa subiendo y cuándo bajando.
    float t=acos(1.-2.*(q.y-A0)/(A1-A0))/3.14159*BARRE*.5,b=BARRE-t;
    edad=min(edad,s>=b?s-b:s>=t?s-t:s+WIPE-b);
  }
  return edad;
}
// Cuánto tapan la goma, el fleje y el brazo en este cuadro.
float wiperBlade(vec2 uv){
  float s=mod(rainTime,WIPE);
  if(s>BARRE) return 0.;
  float a=6.28319*s/BARRE,ang=mix(A0,A1,.5-.5*cos(a)),w=(A1-A0)*.5*abs(sin(a))*6.28319/BARRE,tapa=0.;
  for(int i=0;i<2;i++){
    vec2 q=wiperLocal(uv,float(i));
    float off=abs(q.y-ang)*q.x;
    // El brazo, del eje a la mitad; la pluma, de ahí a la punta.
    float ancho=mix(.0075,.0042,smoothstep(.3,.62,q.x))*smoothstep(LARGO,LARGO-.03,q.x),corrido=w*q.x/120.;
    tapa=max(tapa,ancho/(ancho+corrido)*smoothstep(ancho+corrido+.0015,max(ancho-.0015,corrido*.4),off));
  }
  return tapa;
}
// Gotas en el vidrio: tres capas de celdas (de ~1/14, 1/24 y 1/40 de la altura). Cada celda tiene o no una
// gota, más probable abajo. La gota es una lente: muestra chica y dada vuelta la imagen de lo que está
// detrás (el cielo queda abajo en la gota), con el borde más oscuro y un brillo arriba. Donde barre el
// limpiaparabrisas las gotas vuelven a caer de a poco después de cada pasada; más allá, aparecen y se
// secan. Con velocidad el viento las arrastra hacia arriba y se van. Devuelve la uv que hay que leer.
vec2 lensDrops(vec2 uv, out float drop, out float rim, out float glint){
  drop=0.; rim=0.; glint=0.;
  float age=wipeAge(uv);
  vec2 res=uv;
  for(int l=0;l<3;l++){
    float sc=l==0?14.:l==1?24.:40.;
    vec2 q=vec2(uv.x*aspect,uv.y)*sc+float(l)*3.7;
    vec2 id=floor(q),f=fract(q)-.5;
    float h=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453);
    float h2=fract(h*7.13),h3=fract(h*13.7),h4=fract(h*31.3);
    // Más gotas abajo (el vidrio inclinado junta más) y más de las chicas.
    float p=rain*mix(.5,.12,uv.y)*(l==2?1.:l==1?.7:.4);
    float here=step(h4,p);
    // Dentro del barrido: cae a un tiempo al azar después de la pasada. Fuera: vive y se seca.
    float life=fract(rainTime*(.06+.05*h)+h*5.);
    float show=age<100.?step(h2*WIPE*.9,age):smoothstep(1.,.6,life)*smoothstep(0.,.04,life);
    float t=age<100.?age-h2*WIPE*.9:life*8.;
    // Viento: arriba de ~25 km/h las gotas suben y se van (en celdas por segundo).
    float slide=max(speed-7.,0.)*.12*max(t,0.);
    vec2 c=vec2(h-.5,h3-.5)*.5+vec2(0.,slide);
    float r=mix(.12,.28,fract(h*5.9))/(1.+slide*.3);
    vec2 d=f-c;
    float dl=length(d*vec2(1.,1.15));
    float m=smoothstep(r,r*.8,dl)*here*show*step(c.y,.5-r);
    if(m>0.){
      vec2 dn=d/r;
      // Centro de la gota en uv y la imagen de atrás dada vuelta y achicada (~0,07 de la pantalla).
      vec2 cen=(id+.5+c-float(l)*3.7)/sc;
      cen.x/=aspect;
      res=mix(res,cen-dn*vec2(.07/aspect,.07),m);
      drop=max(drop,m);
      rim=max(rim,m*smoothstep(.55,1.,dl/r));
      glint=max(glint,m*smoothstep(.3,.0,length(dn-vec2(-.3,.45))));
    }
  }
  return res;
}
// Con la cámara de adentro, en el vidrio de verdad y con su escobilla (parabrisas.js); con las demás, en la pantalla.
${PARABRISAS_GLSL}vec2 gotas(vec2 uv, out float drop, out float rim, out float glint){
  return vidrioB.w>.5?gotasVidrio(uv,drop,rim,glint):lensDrops(uv,drop,rim,glint);
}
// Reflejo del piso mojado en espacio de pantalla (lluvia y calidad alta, tanda 7). El rayo reflejado se
// marcha contra la profundidad con pasos que crecen (20, hasta ~150 m). En los charcos el reflejo es la
// imagen nítida (espejo); en el asfalto mojado sólo lo brillante (el bloom, borroso) estirado hacia la
// cámara, como las luces de los faroles, las ventanas y los autos en las fotos de noche con lluvia.
uniform sampler2D tDepth, tBright;
uniform mat4 proj, projInv, viewInv;
uniform vec3 upView;
uniform float ssr, ssrDesde, cercaD;
vec3 ssrView(vec2 uv){
  float d=texture2D(tDepth,uv).r;
  vec4 p=projInv*vec4(vec3(uv,d)*2.-1.,1.);
  return p.xyz/p.w;
}
// El mismo hash que wetHash (rain.js): si no, el espejo cae fuera del charco.
float ssrHash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float ssrNoise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(ssrHash(i),ssrHash(i+vec2(1,0)),f.x),mix(ssrHash(i+vec2(0,1)),ssrHash(i+1.),f.x),f.y);
}
vec3 wetReflect(vec2 uv, vec3 P, vec3 N, vec3 base){
  if(dot(N,upView)<.93||-P.z>140.||-P.z<ssrDesde) return vec3(0.);
  // El pasto no refleja (como en rain.js).
  if(base.g>1.12*max(base.r,base.b)) return vec3(0.);
  vec3 W=(viewInv*vec4(P,1.)).xyz;
  // Los mismos charcos que wetFloor (rain.js): ruido de 3,1 m y de 0,9 m en el mundo.
  float pud=smoothstep(.55,.63,ssrNoise(W.xz/3.1)*.65+ssrNoise(W.xz/.9+5.)*.35);
  vec3 V=normalize(P);
  vec3 R=reflect(V,upView);
  float t=.25;
  vec2 hit=vec2(-1.);
  for(int i=0;i<20;i++){
    vec3 Q=P+R*t;
    if(Q.z>-.1) break;
    vec4 c=proj*vec4(Q,1.);
    vec2 q=c.xy/c.w*.5+.5;
    if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) break;
    float diff=ssrView(q).z-Q.z;
    if(diff>0.&&diff<t*.3+.25){hit=q;break;}
    t*=1.3;
  }
  if(hit.x<0.) return vec3(0.);
  float edge=smoothstep(0.,.06,hit.x)*smoothstep(1.,.94,hit.x)*smoothstep(1.,.9,hit.y);
  float F=.02+.98*pow(1.-max(dot(-V,upView),0.),5.);
  vec3 rough=vec3(0.);
  for(int k=-4;k<=4;k++) rough+=texture2D(tBright,hit+vec2(0.,float(k)*.011)).rgb;
  rough*=2.5/9.;
  vec3 sharp=texture2D(tColor,hit).rgb;
  return mix(rough,sharp,pud)*mix(.55,1.,pud)*F*edge;
}
uniform float aguaHay;
vec4 aguaRefleja(vec2 uv, vec3 P);
${SANO_GLSL}float aguaSeco(vec2 uv);
void main(){
  vec2 uv=vUv;
  float drop=0.,rim=0.,glint=0.;
  // Con la cámara de adentro (cercaD) las gotas van en el vidrio, no en las manos ni el tablero, y barre el limpiaparabrisas del auto.
  if(rain>0.&&texture2D(tDepth,vUv).r>=cercaD) uv=gotas(vUv,drop,rim,glint);
  vec3 c=escena(tColor,uv);
  float ao=texture2D(tAO,uv).r;
  c*=mix(1.,ao,aoStrength*smoothstep(-.3,0.,texture2D(tColor,uv).a)); // en el agua (alfa negativo) no
  if(ssr>0.){
    // Las derivadas fuera de cualquier rama que dependa del píxel.
    vec3 P=ssrView(uv);
    vec3 N=normalize(cross(dFdx(P),dFdy(P)));
    if(dot(N,P)>0.) N=-N;
    if(texture2D(tDepth,uv).r<.99999) c+=wetReflect(uv,P,N,c)*ssr*(aguaHay>.5?aguaSeco(uv):1.); // sobre el río no hay charcos
  }
  // La orilla en ríos y lagos (agua-reflejo.js), sólo si en este cuadro hay agua.
  if(aguaHay>.5){ vec4 r=aguaRefleja(uv,ssrView(uv)); c=c*(1.-r.a)+r.rgb; }
  c+=texture2D(tBloom,uv).rgb*bloomStrength;
  c*=1.-.35*rim;
  c+=glint*.25*(1.+c);
  if(rain>0.&&cercaD<=0.) c*=1.-.85*wiperBlade(vUv);
  c=aces(c);
  // Corrección leve: algo más de contraste y saturación (las fotos de la calle con sol fuerte) y
  // las sombras apenas hacia el azul del cielo.
  float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,saturation);
  c=greens(c);
  // El contraste va en sRGB y con una curva S que deja fijos el negro y el blanco. Antes era
  // (c-.5)*1,12+.5 en lineal: todo lo que estaba bajo 0,054 lineal (65 en sRGB) quedaba en 0 y
  // el lift lo pintaba de azul: autos y copas a la sombra azul marino casi negros (tanda 3).
  c=srgb(clamp(c,0.,1.));
  c=mix(c,c*c*(3.-2.*c),(contrast-1.)*2.);
  c+=lift*(1.-smoothstep(0.,.5,dot(c,vec3(.2126,.7152,.0722))));
  // Tramado contra el bandeo del cielo.
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  gl_FragColor=vec4(c,1.);
}
#define AG_LEJOS(u) (-ssrView(u).z)
#define AG_COLOR(u,s) sano(texture2D(tColor,u).rgb)
#define AG_ARRIBA upView
#define AG_MUNDO viewInv
vec2 agUv(vec3 Q){ vec4 c=proj*vec4(Q,1.); return c.xy/c.w*.5+.5; }
#define AG_UV(Q) agUv(Q)
${REFLEJO_AGUA_GLSL}`;

// Desenfoque de movimiento: cada píxel se promedia a lo largo de lo que se movió en la pantalla desde el
// cuadro anterior (la profundidad y la cámara de antes: el mundo quieto, que es casi todo). El auto propio
// va con la cámara y queda nítido. Con una caja entera alrededor quedaba nítido también el asfalto de adentro (un cuadrado a los
// costados del auto): la caja empieza a 17 cm del piso y más abajo sólo cuentan las ruedas. Y el auto no se le mezcla a lo demás.
const motionShader = `
varying vec2 vUv;
uniform sampler2D tColor, tDepth;
uniform mat4 reproj, toCar;
uniform vec3 carBox;
uniform float amount, limit, aspect, near, far, carFar;
// ¿Lo que se ve en p es el auto propio? (toCar: ejes del auto con el origen a 95 cm del piso).
bool esAuto(vec2 p, float d){
  if(carFar<=0.) return false;
  vec4 q=toCar*vec4(p*2.-1.,d*2.-1.,1.); vec3 a=abs(q.xyz/q.w); float y=q.y/q.w+.95;
  if(any(greaterThan(a,carBox))) return false;
  return y>.17||(y>.025&&a.x>.45&&abs(a.z-1.35)<.5);
}
${SANO_GLSL}void main(){
  vec3 c=escena(tColor,vUv);
  float d=texture2D(tDepth,vUv).r;
  vec4 ndc=vec4(vUv*2.-1.,d*2.-1.,1.);
  vec4 was=reproj*ndc;
  vec2 v=was.w>0.?(vUv-(was.xy/was.w*.5+.5))*amount:vec2(0.);
  float l=length(v*vec2(aspect,1.));
  if(l>.0012&&!esAuto(vUv,d)){
    v*=min(1.,limit/l);
    float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5,w=1.;
    for(int i=0;i<8;i++){
      vec2 p=vUv+v*((float(i)+.5+n)/8.-.5);
      float ok=esAuto(p,texture2D(tDepth,p).r)?0.:1.;
      c+=min(sano(texture2D(tColor,p).rgb),vec3(12.))*ok; w+=ok;
    }
    c/=w;
  }
  gl_FragColor=vec4(c,1.);
}`;

function material(fragmentShader, uniforms) {
  return new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    // El último pase hace su propio ACES: three no le tiene que agregar el suyo.
    toneMapped: false,
  });
}
function target(type = T.HalfFloatType) {
  return new T.WebGLRenderTarget(1, 1, {
    type,
    depthBuffer: false,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    generateMipmaps: false,
  });
}

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new T.Scene().add(this.quad);
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.color = new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      samples: 4,
      depthTexture: new T.DepthTexture(1, 1, T.FloatType),
    });
    this.ao = [target(), target()];
    this.down = [target(), target(), target(), target()];
    this.up = [target(), target(), target()];
    this.aoPass = material(aoShader(12), {
      tDepth: { value: this.color.depthTexture },
      projInv: { value: new T.Matrix4() },
      full: { value: new T.Vector2() },
      halfSize: { value: new T.Vector2() },
      projScale: { value: 1 },
      radius: { value: 1.4 },
      intensity: { value: 1.1 },
      fadeStart: { value: 70 },
      fadeEnd: { value: 190 },
    });
    // La fina (perfil ultra): el doble de muestras.
    this.aoFina = material(aoShader(24), this.aoPass.uniforms);
    this.blur = material(blurShader, { tAO: { value: null }, dir: { value: new T.Vector2() } });
    this.prefilter = material(prefilterShader, {
      tColor: { value: this.color.texture },
      texel: { value: new T.Vector2() },
      threshold: { value: 1.6 },
    });
    this.downPass = material(downShader, { tColor: { value: null }, texel: { value: new T.Vector2() } });
    this.upPass = material(upShader, {
      tColor: { value: null },
      tLow: { value: null },
      texel: { value: new T.Vector2() },
    });
    this.final = material(finalShader, {
      tColor: { value: this.color.texture },
      tAO: { value: this.ao[0].texture },
      tBloom: { value: this.up[0].texture },
      exposure: { value: 1 },
      aoStrength: { value: 0.85 },
      bloomStrength: { value: 0.05 },
      saturation: { value: 1.15 },
      contrast: { value: 1.12 },
      lift: { value: new T.Vector3(-0.004, 0.0, 0.012) },
      rain: { value: 0 },
      rainTime: { value: 0 },
      aspect: { value: 1 },
      speed: { value: 0 },
      // Reflejo del piso mojado (0 = apagado; main.js le pasa el `wet` de rain.js).
      ssr: { value: 0 },
      // Desde qué distancia: con la cámara de adentro, el tablero está seco (se reflejaba la calle en él).
      ssrDesde: { value: 0 },
      cercaD: { value: 0 }, // la misma, como la guarda la profundidad
      ...PARABRISAS,
      tDepth: { value: this.color.depthTexture },
      tBright: { value: this.up[0].texture },
      proj: { value: new T.Matrix4() },
      projInv: { value: new T.Matrix4() },
      viewInv: { value: new T.Matrix4() },
      upView: { value: new T.Vector3(0, 1, 0) },
      aguaHay: { value: 0 },
      tAgua: { value: this.color.texture },
      aguaOlas: aguaUniforms.aguaOlas,
      aguaReloj: rainUniforms.rainTime,
    });
    // Desenfoque de movimiento (main.js: `blur` 0 apagado a 1; `car` el auto propio y `carFar` hasta dónde llega).
    this.blurred = target();
    this.motion = material(motionShader, {
      tColor: { value: this.color.texture },
      tDepth: { value: this.color.depthTexture },
      reproj: { value: new T.Matrix4() },
      toCar: { value: new T.Matrix4() },
      carBox: { value: new T.Vector3(1.15, 1, 2.7) },
      amount: { value: 0 },
      limit: { value: 0.045 },
      aspect: { value: 1 },
      near: { value: 0.1 },
      far: { value: 1000 },
      carFar: { value: 0 },
    });
    this.blurAmount = 0;
    this.car = null;
    this.carFar = 0;
    this.lastView = null;
    this.lastTime = 0;
    this.width = this.height = 0;
    // Lo que se saltea lee un píxel fijo: blanco para la oclusión, negro para el resplandor.
    const punto = (v) => {
      const t = new T.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1);
      t.needsUpdate = true;
      return t;
    };
    this.blanco = punto(255);
    this.negro = punto(0);
    this.oclusion = 1;
    this.resplandor = this.brillos = true;
  }
  /** Las opciones del perfil (graficos.js): oclusión 0, 1 o 2, resplandor, reflejos y suavizado (muestras). */
  ajusta({ oclusion, resplandor, reflejos, suavizado, cine }) {
    // Ultra: los pases de cine-post.js en lugar de los de acá.
    if (!cine && this.enCine) this.cine.suelta();
    this.enCine = !!cine;
    if (cine) this.pideCine();
    this.reflejos = reflejos;
    this.oclusion = oclusion;
    this.resplandor = resplandor;
    // El reflejo de lo mojado usa la misma cadena, aunque no se sume a la imagen.
    this.brillos = resplandor || reflejos;
    const n = Math.min(suavizado, this.renderer.capabilities.maxSamples ?? 4);
    if (this.color.samples !== n) {
      this.color.samples = n;
      this.color.dispose();
    }
  }
  /** Los pases de Ultra: se crean la primera vez que se piden. */
  pideCine() {
    if (!this.cine) {
      this.cine = new CinePost(this, { material, target, finalShader, bajar: downShader, subir: upShader });
      if (this.luz) this.cine.hora(this.luz);
    }
    return this.cine;
  }
  /** La luz de esta hora (main.js, setHour); en los demás perfiles sólo se guarda. */
  hora(light) {
    this.luz = light;
    this.cine?.hora(light);
  }
  /** Compila los pases antes de usarlos: prenderlos por primera vez trababa el cuadro. */
  compila({ oclusion, cine }) {
    const antes = this.renderer.getRenderTarget(),
      jobs = [];
    try {
      for (const [m, out] of [
        [oclusion > 1 ? this.aoFina : this.aoPass, this.ao[0]],
        ...[this.blur, this.prefilter, this.downPass, this.upPass, this.motion].map((m) => [m, this.blurred]),
        [this.final, null],
        ...(cine ? this.pideCine().pases() : []),
        ...(cine ? this.masCine?.() || [] : []),
      ]) {
        this.quad.material = m;
        this.renderer.setRenderTarget(out);
        jobs.push(this.renderer.compileAsync(this.scene, this.camera));
      }
    } finally {
      this.renderer.setRenderTarget(antes);
    }
    return Promise.all(jobs);
  }
  // El desenfoque de este cuadro: false si no hay nada que mover (parado, apagado o la cámara saltó).
  sweep(camera) {
    const now = performance.now(),
      dt = (now - this.lastTime) / 1000,
      u = this.motion.uniforms,
      view = camera.matrixWorldInverse,
      last = this.lastView,
      eye = this._eye || (this._eye = new T.Vector3());
    const jump = !last || dt > 0.25 || eye.distanceTo(camera.position) > 12;
    // Obturador de 1/50 s, sin pasarse de lo que duró el cuadro: a 30 fps no estira el doble que a 60.
    u.amount.value = this.blurAmount * Math.min(1, 0.02 / Math.max(dt, 1e-3));
    const on = !jump && this.blurAmount > 0;
    if (on) {
      // inv: de la pantalla al mundo de ahora. Una sola matriz (en doble precisión) de pantalla a pantalla.
      const inv = (this._inv ||= new T.Matrix4()).copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
      u.reproj.value.copy(camera.projectionMatrix).multiply(last).multiply(inv);
      u.carFar.value = this.car ? this.carFar : 0;
      if (this.car) u.toCar.value.copy(this.car.matrixWorld).invert().premultiply((this._up ||= new T.Matrix4().makeTranslation(0, -0.95, 0))).multiply(inv);
      u.near.value = camera.near;
      u.far.value = camera.far;
    }
    this.lastView = (last || new T.Matrix4()).copy(view);
    eye.copy(camera.position);
    this.lastTime = now;
    return on;
  }
  setSize(w, h) {
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.color.setSize(w, h);
    this.blurred.setSize(w, h);
    this.motion.uniforms.aspect.value = w / h;
    this.final.uniforms.aspect.value = w / h;
    const hw = Math.max(1, Math.round(w / 2)),
      hh = Math.max(1, Math.round(h / 2));
    for (const t of this.ao) t.setSize(hw, hh);
    this.down.forEach((t, i) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
    this.up.forEach((t, i) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
    this.aoPass.uniforms.full.value.set(w, h);
    this.aoPass.uniforms.halfSize.value.set(hw, hh);
  }
  pass(mat, out) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(out);
    this.renderer.render(this.scene, this.camera);
  }
  render(scene, camera) {
    const r = this.renderer;
    r.getDrawingBufferSize((this._size ||= new T.Vector2()));
    this.setSize(this._size.x, this._size.y);
    r.setRenderTarget(this.color);
    marcaAgua(!!this.reflejos);
    r.render(scene, camera);
    marcaAgua(false);
    this.final.uniforms.aguaHay.value = this.reflejos ? aguaUniforms.aguaHay.value : 0;
    if (this.enCine) return this.renderCine(camera);
    if (this.oclusion) this.occlude(camera);
    if (this.brillos) this.glow();
    const f = this.final.uniforms,
      swept = this.sweep(camera);
    f.tAO.value = this.oclusion ? this.ao[0].texture : this.blanco;
    f.tBloom.value = this.resplandor ? this.up[0].texture : this.negro;
    if (swept) this.pass(this.motion, this.blurred);
    f.tColor.value = swept ? this.blurred.texture : this.color.texture;
    f.exposure.value = r.toneMappingExposure;
    if (f.ssr.value > 0 || f.aguaHay.value > 0) {
      f.proj.value.copy(camera.projectionMatrix);
      f.projInv.value.copy(camera.projectionMatrixInverse);
      f.viewInv.value.copy(camera.matrixWorld);
      f.upView.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    }
    this.pass(this.final, null);
  }
  /** Hasta qué distancia llega lo de adentro del auto (m), con la cámara de adentro; si no, 0. */
  adentro(z, { near, far }) {
    const f = this.final.uniforms;
    f.ssrDesde.value = z;
    f.cercaD.value = z ? (far * (z - near)) / (z * (far - near)) : 0;
  }
  renderCine(camera) {
    const f = this.final.uniforms,
      c = this.cine;
    c.prepara(camera, this.sol);
    const swept = this.sweep(camera);
    if (swept) this.pass(this.motion, this.blurred);
    f.tColor.value = swept ? this.blurred.texture : this.color.texture;
    f.exposure.value = this.renderer.toneMappingExposure;
    this.pass(c.final, null);
  }
  // Oclusión ambiental a media resolución y su desenfoque.
  occlude(camera) {
    const u = this.aoPass.uniforms;
    u.projInv.value.copy(camera.projectionMatrixInverse);
    u.projScale.value = (camera.projectionMatrix.elements[5] * u.halfSize.value.y) / 2;
    this.pass(this.oclusion > 1 ? this.aoFina : this.aoPass, this.ao[0]);
    const b = this.blur.uniforms;
    b.tAO.value = this.ao[0].texture;
    b.dir.value.set(1 / u.halfSize.value.x, 0);
    this.pass(this.blur, this.ao[1]);
    b.tAO.value = this.ao[1].texture;
    b.dir.value.set(0, 1 / u.halfSize.value.y);
    this.pass(this.blur, this.ao[0]);
  }
  // Bloom.
  glow() {
    this.prefilter.uniforms.texel.value.set(0.5 / this.width, 0.5 / this.height);
    this.pass(this.prefilter, this.down[0]);
    for (let i = 1; i < this.down.length; i++) {
      const src = this.down[i - 1];
      this.downPass.uniforms.tColor.value = src.texture;
      this.downPass.uniforms.texel.value.set(1 / src.width, 1 / src.height);
      this.pass(this.downPass, this.down[i]);
    }
    for (let i = this.up.length - 1; i >= 0; i--) {
      const low = i === this.up.length - 1 ? this.down[i + 1] : this.up[i + 1];
      this.upPass.uniforms.tColor.value = this.down[i].texture;
      this.upPass.uniforms.tLow.value = low.texture;
      this.upPass.uniforms.texel.value.set(1 / low.width, 1 / low.height);
      this.pass(this.upPass, this.up[i]);
    }
  }
  dispose() {
    for (const t of [this.color, this.blurred, ...this.ao, ...this.down, ...this.up]) t.dispose();
  }
}

// Sombras del sol en dos cascadas (SunLight de three r187). El SunLightShadow de three reparte las
// cascadas con la mitad entre uniforme y logarítmico: con la cámara del capó (0,08 a 260 m) el
// corte caía a ~70 m y la cascada cercana quedaba de ~8 cm por texel. Acá el corte es fijo
// (`split`, 36 m por defecto) y la cercana sale de ~4 cm; la lejana cubre hasta `camera.far`.
const _orient = new T.Matrix4(),
  _viewToLight = new T.Matrix4(),
  _dir = new T.Vector3(),
  _up = new T.Vector3(),
  _center = new T.Vector3(),
  _near = [0, 1, 2, 3].map(() => new T.Vector3()),
  _far = [0, 1, 2, 3].map(() => new T.Vector3()),
  _corners = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new T.Vector3());
// Margen propio de cada cascada, en metros por la normal: `w` del dato de la cascada (three no lo usa), según el texel y el ángulo con el
// sol. Con el mismo de 6 cm para las dos, en la lejana (texel de ~32 cm) los techos y los muros al sol rasante salían rayados. La
// lejana, además, con menos desenfoque: pide menos margen.
const PASO_SOL = [
  ["vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );", ""],
  [
    "if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {",
    `if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					mat4 M = sunShadowMatrix[ cascadeOffset + i ];
					vec3 haciaAfuera = vSunShadowWorldNormal;
					#ifdef DOUBLE_SIDED
						// Una cara doble vista de atrás corría el punto hacia adentro y se hacía sombra a sí misma (barandas de los puentes de Mendoza).
						vec3 cara = normalize( cross( dFdx( vSunShadowWorldPosition.xyz ), dFdy( vSunShadowWorldPosition.xyz ) ) );
						if ( dot( cara, cameraPosition - vSunShadowWorldPosition.xyz ) < 0. ) cara = - cara;
						// Sólo si la normal es la de la cara: el follaje lleva normales propias.
						if ( dot( cara, haciaAfuera ) < -.5 ) haciaAfuera = - haciaAfuera;
					#endif
					float nl = dot( normalize( vec3( M[0].z, M[1].z, M[2].z ) ), haciaAfuera );
					vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + haciaAfuera * max( sunLightShadow.shadowNormalBias * .5, cascade.w * sqrt( max( 0., 1. - nl * nl ) ) ), 1.0 );`,
  ],
];
for (const [a, b] of PASO_SOL) {
  if (!T.ShaderChunk.shadowmap_pars_fragment.includes(a)) console.warn("sombra del sol: cambió three", a);
  T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace(a, b);
}
T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace(
  /sunLightShadow\.shadowRadius,(\s*sunShadowMatrix)/,
  "sunLightShadow.shadowRadius * ( i > 0 ? .6 : 1. ),$1",
);
// Ultra (BasicShadowMap, main.js luces): penumbra que crece con la distancia a lo que tapa. El borde de la sombra de un poste es nítido al
// pie y difuso en la punta. Con el tipo de mapa cambia solo la clave de los programas, así que los demás perfiles ni se enteran: siguen
// con el de siempre (PCF). El mapa se lee crudo, sin comparar, y por eso también lo pueden usar los pases de cine-post.js.
const PENUMBRA = `
	#if defined( SHADOWMAP_TYPE_BASIC ) && NUM_SUN_LIGHT_SHADOWS > 0
		float solSuave( sampler2D m, mat4 M, vec3 p, float nl, float franja ) {
			nl = - nl; // llega contra el eje del mapa, que se aleja del sol
			#ifndef DOUBLE_SIDED
				// De espaldas al sol no hay nada que sombrear.
				if ( nl <= 0. ) return 0.;
			#endif
			vec3 c = ( M * vec4( p, 1. ) ).xyz;
			if ( c.x < franja || c.x > franja + .5 || c.y < 0. || c.y > 1. || c.z > 1. ) return 1.;
			// Cuánto es un metro en el mapa, a lo ancho, a lo alto y en profundidad.
			vec3 k = vec3( length( vec3( M[0].x, M[1].x, M[2].x ) ), length( vec3( M[0].y, M[1].y, M[2].y ) ), length( vec3( M[0].z, M[1].z, M[2].z ) ) );
			vec2 texel = 1. / vec2( textureSize( m, 0 ) );
			float minimo = 1.4 * texel.y / k.y, inclina = min( sqrt( max( 0., 1. - nl * nl ) ) / max( nl, .05 ), 3. );
			vec2 lo = vec2( franja, 0. ) + texel * 2., hi = vec2( franja + .5, 1. ) - texel * 2.;
			float phi = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );
			vec2 g = vec2( cos( phi ), sin( phi ) );
			mat2 giro = mat2( g.x, g.y, - g.y, g.x );
			float s = 0.;
			if ( franja > .25 ) {
				// Lejos la penumbra no llega a dos píxeles: cuatro muestras fijas.
				for ( int i = 0; i < 4; i ++ ) {
					vec2 o = giro * vec2( ( i & 1 ) * 2 - 1, ( i >> 1 ) * 2 - 1 ) * .55 * minimo;
					s += step( c.z - ( .012 + minimo * inclina * .5 ) * k.z, texture2D( m, clamp( c.xy + o * k.xy, lo, hi ) ).r );
				}
				return s * .25;
			}
			float busca = max( .28, minimo * 1.5 ), yo = ( c.z - texture2D( m, c.xy ).r ) / k.z - .015;
			float tapa = step( 0., yo ), lejos = max( yo, 0. ), toca = tapa;
			for ( int i = 0; i < 4; i ++ ) {
				// Dos cerca y dos lejos, en cruz.
				float rm = busca * ( ( i & 1 ) == 0 ? .42 : .87 );
				vec2 o = giro * ( i == 0 ? vec2( 1., 0. ) : i == 1 ? vec2( 0., 1. ) : i == 2 ? vec2( -1., 0. ) : vec2( 0., -1. ) );
				float d = ( c.z - texture2D( m, clamp( c.xy + o * rm * k.xy, lo, hi ) ).r ) / k.z - .02 - rm * inclina * .6;
				if ( d > 0. ) {
					toca += 1.;
					// Sólo lo que está bastante lejos como para que su penumbra llegue hasta acá.
					if ( d * .01 + minimo > rm ) { tapa += 1.; lejos += d; }
				}
			}
			// Todo al sol o todo tapado: listo, que es casi toda la pantalla.
			if ( tapa < .5 ) return 1.;
			if ( toca > 4.5 ) return 0.;
			float radio = clamp( lejos / tapa * .01, minimo, busca );
			for ( int i = 0; i < 7; i ++ ) {
				float r = sqrt( ( float( i ) + .5 ) / 7. ) * radio, a = float( i ) * 2.3999632 + phi;
				s += step( c.z - ( .012 + r * inclina * .6 ) * k.z, texture2D( m, clamp( c.xy + vec2( cos( a ), sin( a ) ) * r * k.xy, lo, hi ) ).r );
			}
			return s / 7.;
		}
	#endif
`;
{
  const S = T.ShaderChunk,
    pega = (a, b) => {
      if (!S.shadowmap_pars_fragment.includes(a)) console.warn("penumbra: cambió three", a);
      S.shadowmap_pars_fragment = S.shadowmap_pars_fragment.replace(a, b);
    };
  pega("float getSunShadow(", PENUMBRA.trim() + "\n\n\t\tfloat getSunShadow(");
  pega(
    "float cascadeShadow = getShadow(",
    `#if defined( SHADOWMAP_TYPE_BASIC )
					float cascadeShadow = mix( 1., solSuave( shadowMap, M, shadowWorldPosition.xyz, nl, float( i ) * .5 ), sunLightShadow.shadowIntensity );
					#else
					float cascadeShadow = getShadow(`,
  );
  pega("shadow = mix( cascadeShadow, shadow, smoothstep(", "#endif\n\t\t\t\t\tshadow = mix( cascadeShadow, shadow, smoothstep(");
  // La de los faros, con el mismo tipo de mapa: cinco muestras a mano.
  pega(
    "float depth = texture2D( shadowMap, shadowCoord.xy ).r;\n",
    `float giro = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );
				shadow = 0.;
				for ( int i = 0; i < 6; i ++ ) {
					float a = float( i ) * 2.3999632 + giro;
					shadow += step( shadowCoord.z, texture2D( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * sqrt( ( float( i ) + .5 ) / 6. ) * 2.2 * shadowRadius / shadowMapSize ).r );
				}
				return mix( 1., shadow / 6., shadowIntensity );
				float depth = 1.;
`,
  );
}
class StreetShadow extends SunLightShadow {
  split = 36;
  // Sólo la mitad cercana del mapa (la lejana queda como estaba, con su matriz): el auto propio se mueve en todos los cuadros
  // y con el mapa entero cada tres su sombra lo seguía a los saltos. three borra el mapa completo antes de dibujar: el recorte
  // (scissor) del destino, que setRenderTarget aplica, deja el borrado en la mitad que se redibuja.
  soloCerca = false;
  entera = false; // ¿la lejana se dibujó alguna vez en este mapa?
  getViewportCount() {
    const cerca = this.soloCerca && this.entera === this.map;
    if (this.map) {
      this.map.scissorTest = cerca;
      this.map.scissor.set(0, 0, this.mapSize.x, this.mapSize.y);
    }
    if (!cerca) this.entera = this.map;
    // Vale para una sola pasada: three vuelve a preguntar al armar las luces y, si justo cambiaron (un cambio de calidad, la
    // noche), recortaba la lista a una cascada y los programas, que piden dos, cortaban el cuadro ("reading 'toArray'").
    this.soloCerca = false;
    this.pedidas = cerca ? 1 : 2;
    return this.pedidas;
  }
  updateMatrices(light, viewCamera) {
    if (viewCamera === undefined) return;
    const count = this.pedidas || 2;
    const insetX = Math.min(0.25, (Math.ceil(this.radius) + 1) / this.mapSize.x);
    const insetY = Math.min(0.25, (Math.ceil(this.radius) + 1) / this.mapSize.y);
    for (let i = 0; i < count; i++) this._viewports[i].set(i + insetX, insetY, 1 - 2 * insetX, 1 - 2 * insetY);
    const resX = this.mapSize.x * (1 - 2 * insetX),
      resY = this.mapSize.y * (1 - 2 * insetY),
      res = Math.min(resX, resY);
    const camera = this.camera,
      cameraNear = viewCamera.near,
      cameraFar = Math.max(cameraNear + 1e-6, Math.min(camera.far, viewCamera.far));
    const splits = this._cascadeSplits;
    splits[0] = cameraNear;
    splits[1] = Math.min(Math.max(this.split, cameraNear * 2), cameraFar * 0.6);
    splits[2] = cameraFar;
    _dir.setFromMatrixPosition(light.matrixWorld).negate().normalize();
    _up.set(0, 1, 0);
    if (Math.abs(_up.dot(_dir)) > 0.99) _up.set(0, 0, 1);
    _orient.lookAt(_center.set(0, 0, 0), _dir, _up);
    _viewToLight.copy(_orient).transpose().multiply(viewCamera.matrixWorld);
    const zNear = viewCamera.reversedDepth ? 1 : -1,
      inv = viewCamera.projectionMatrixInverse;
    let maxZ = -Infinity;
    for (let i = 0; i < 4; i++) {
      const x = i === 0 || i === 1 ? 1 : -1,
        y = i === 0 || i === 3 ? 1 : -1;
      const n = _near[i].set(x, y, zNear).applyMatrix4(inv),
        f = _far[i].copy(n).multiplyScalar(cameraFar / cameraNear);
      n.applyMatrix4(_viewToLight);
      f.applyMatrix4(_viewToLight);
      maxZ = Math.max(maxZ, n.z, f.z);
    }
    // Lo que tapa el sol aunque quede fuera de la vista (edificios altos detrás).
    maxZ += Math.min(cameraFar, 400);
    const shadowNear = camera.near;
    for (let i = 0; i < count; i++) {
      const cNear = i === 0 ? splits[0] : this._cascadeData[i - 1].z,
        cFar = splits[i + 1],
        fade = cFar - 0.1 * (cFar - splits[i]);
      this._cascadeData[i].set(i === 0 ? -1e10 : cNear, cFar, fade, 0);
      const a = (cNear - cameraNear) / (cameraFar - cameraNear),
        b = (cFar - cameraNear) / (cameraFar - cameraNear);
      _center.set(0, 0, 0);
      for (let j = 0; j < 4; j++) {
        _corners[j * 2].lerpVectors(_near[j], _far[j], a);
        _corners[j * 2 + 1].lerpVectors(_near[j], _far[j], b);
        _center.add(_corners[j * 2]).add(_corners[j * 2 + 1]);
      }
      _center.multiplyScalar(1 / 8);
      let r2 = 0,
        minZ = Infinity;
      for (const c of _corners) {
        r2 = Math.max(r2, c.distanceToSquared(_center));
        minZ = Math.min(minZ, c.z);
      }
      let radius = Math.sqrt(r2);
      // Al texel: si no, las sombras titilan cuando la cámara se mueve.
      if (res > 1) {
        radius /= 1 - 1 / res;
        const tx = (2 * radius) / resX,
          ty = (2 * radius) / resY;
        _center.x = Math.round(_center.x / tx) * tx;
        _center.y = Math.round(_center.y / ty) * ty;
        this._cascadeData[i].w = Math.max(tx, ty) * (this.radius * (i ? 0.6 : 1) + 0.6);
      }
      _center.z = maxZ + shadowNear;
      _center.applyMatrix4(_orient);
      const cam = this._cameras[i];
      cam.position.copy(_center);
      cam.quaternion.setFromRotationMatrix(_orient);
      cam.left = -radius;
      cam.right = radius;
      cam.top = radius;
      cam.bottom = -radius;
      cam.near = shadowNear;
      cam.far = maxZ - minZ + 2 * shadowNear;
      cam.coordinateSystem = camera.coordinateSystem;
      cam._reversedDepth = camera.reversedDepth;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      this._updateMatrix(cam, this._matrices[i], this._frustums[i], this._viewports[i]);
    }
  }
}

export function makeSun(color, intensity) {
  const sun = new SunLight(color, intensity);
  sun.shadow = new StreetShadow();
  return sun;
}

// Las luces apagadas no se calculan. Los faros y las farolas son siempre las mismas cinco luces (sacarlas o ponerlas recompila todos los
// materiales) y de día, con brillo cero, igual se hacían en cada píxel. La rama es por un valor igual para todo el cuadro.
export function saltearApagadas(chunk) {
  for (const [una, lista] of [["pointLight", "pointLights"], ["spotLight", "spotLights"]]) {
    const abre = `${una} = ${lista}[ i ];`,
      a = chunk.indexOf(abre),
      z = chunk.indexOf("#pragma unroll_loop_end", a),
      llave = chunk.lastIndexOf("}", z);
    if (a < 0 || z < 0 || llave < a) {
      console.warn("luces apagadas: cambió three", una);
      continue;
    }
    chunk = chunk.slice(0, a) + `if ( ${lista}[ i ].color != vec3( 0.0 ) ) {\n\t\t` + chunk.slice(a, llave) + "}\n\t" + chunk.slice(llave);
  }
  return chunk;
}
T.ShaderChunk.lights_fragment_begin = saltearApagadas(T.ShaderChunk.lights_fragment_begin);
