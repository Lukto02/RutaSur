// El único material de los edificios del centro porteño (district.js): ventanas, molduras, persianas, ladrillo, pizarra y
// manchas las dibuja el sombreador según el tipo de cara (skin.z, centro-tipos.js); los locales y los carteles salen de un
// atlas dibujado por código (centro-atlas.js). skin = (u en vanos o metros, v en pisos o metros, tipo, semilla).
// pow(max(0.,1.-abs(dot))): mirando la pared bien de frente el producto daba 1,0001 y la potencia de un negativo es NaN: un
// cuadrado negro que el bloom rodeaba de blanco, como un faro (survey/negros.mjs).
// No usa weathered (walls.js): lo pisaba entero (las ventanas nunca se prendían de noche); acá va lo mismo, más barato.
import * as T from "three";
import { nightUniforms } from "../cielo/daylight.js";
import { rainUniforms } from "../cielo/rain.js";
import { wallGround, revoque } from "../barrios/walls.js";
import { lienzo } from "./centro-atlas.js";
import { conCine } from "../graficos/cine.js";
import { centroCine } from "../barrios/vidrios.js";

const atlas = { value: null };
const vertice = `
#include <begin_vertex>
 vUv2=skin.xy;
 vTipo=vec2(skin.z,skin.w);
 vTono=tono.rgb*tono.rgb;
 cityPos=(modelMatrix*vec4(position,1.)).xyz;
 cityN=normal;`;
const cabeza = `
uniform sampler2D centroAtlas, wallPlaster;
uniform float night, wet, wallGround;
varying vec2 vUv2; flat varying vec2 vTipo; flat varying vec3 vTono; varying vec3 cityPos; flat varying vec3 cityN;
vec3 cityLuz=vec3(0.);
float hashCity(vec2 v){ vec3 h=fract(vec3(v.xyx)*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z); }
// Rectángulo con borde suave: centro c, medio tamaño r, w = medio píxel.
float caja(vec2 p, vec2 c, vec2 r, vec2 w){ vec2 d=smoothstep(r+w,r-w,abs(p-c)); return d.x*d.y; }
float raya(float x, float w, float a){ return 1.-smoothstep(a-w,a+w,abs(x)); }
`;
const cuerpo = `
#include <color_fragment>
{
 float kind=floor(vTipo.x+.5), semilla=vTipo.y, lejos=distance(cityPos,cameraPosition);
 vec3 muro=vTono, c=muro;
 vec2 uv=vUv2, fw=max(fwidth(uv),vec2(1e-4));
 vec3 mira=(cameraPosition-cityPos)/max(lejos,.01);
 float vertical=1.-smoothstep(.35,.6,abs(cityN.y));
 // Revoque con uso: una muestra a 1,6 m y otra grande, chorreado bajo las losas y el zócalo sucio.
 float cerca=1.-smoothstep(70.,190.,lejos), rev=1.;
 vec2 pared=vec2(dot(cityPos.xz,vec2(-cityN.z,cityN.x)),cityPos.y);
 if(cerca>0.&&vertical>.5){
  rev=texture2D(wallPlaster,pared/1.6).r*2.;
  rev=mix(1.,rev,1.-.7*smoothstep(12.,45.,lejos)); // de lejos la muestra de 1,6 m se veía repetida en las medianeras
  float gr=texture2D(wallPlaster,vec2(pared.x*.21,pared.y*.018)).r*2.;
  rev=mix(1.,rev*(.72+.28*gr),.5*cerca);
  rev*=1.-.28*(1.-smoothstep(.1,1.,cityPos.y-wallGround))*cerca;
  // Desgaste (desgaste.js), sobre el color de la pared: así no toca vidrios, rejas ni marcos. De un cuarto de los edificios, nada.
  float uso=fract(semilla*71.3), alt=cityPos.y-wallGround;
  uso=uso<.27?.06:.2+.75*(uso-.27)*(uso-.27)*1.9;
  if(cerca>.02&&uso>.1){
    float g=(gr-1.)*5.5, f=(rev-1.)*4., gris=dot(muro,vec3(.3,.55,.15));
    muro=mix(muro,vec3(gris),.35*uso*cerca);
    // Hollín en los primeros pisos y en las rayas que baja la lluvia.
    muro*=1.-cerca*vec3(.8,.86,1.)*(.3*uso*clamp(1.2-alt*.046,0.,1.)+(.1+.4*uso)*clamp(g*.77-.23,0.,1.));
    // Pintura descascarada: más en los contrafrentes y en los más viejos.
    if(uso>.3){
      vec2 mp=pared/2.7+semilla*31., mi=floor(mp), mf=fract(mp); mf*=mf*(3.-2.*mf);
      float mancha=mix(mix(hashCity(mi),hashCity(mi+vec2(1.,0.)),mf.x),mix(hashCity(mi+vec2(0.,1.)),hashCity(mi+1.),mf.x),mf.y);
      float pel=(mancha-.5)*7.+f*.9+(kind>6.5&&kind<8.5?.5:0.)-mix(3.6,1.5,uso);
      muro=mix(muro,vec3(.3,.275,.24)*(.7+.3*rev),clamp(pel*4.,0.,1.)*cerca);
    }
  }
  c=muro;
 }
 if(kind<.5) c=muro*rev;
 else if(kind<7.5){
  bool fondo=kind>6.5;
  // Metros dentro del módulo: ancho B y piso F de cada tipología (MEDIDAS).
  vec2 M=kind<1.5?vec2(2.9,3.75):kind<2.5?vec2(3.2,3.2):kind<3.5?vec2(3.5,2.85):kind<4.5?vec2(1.5,3.6):kind<5.5?vec2(3.1,4.):kind<6.5?vec2(3.5,2.85):vec2(3.2,3.);
  vec2 celda=floor(uv), p=fract(uv)*M, w=min(fw*M*.6,vec2(.9));
  float azarV=hashCity(celda+semilla*293.), azar2=fract(azarV*57.31), azarE=fract(semilla*61.7), azarF=fract(semilla*17.3);
  float vidrio=0., marco=0., cortina=0., reja=0.;
  float medio=M.x*.5;
  if(kind<1.5||(kind>4.5&&kind<5.5)){
   // Academicista e italianizante: ventana alta con marco moldurado, clave, postigos y baranda; sillares en los primeros pisos.
   float arco=(celda.y<.5&&azarF<.6)?.42:0., alto=kind<2.?2.75:3.05;
   vec2 q=p-vec2(medio,0.);
   float tope=alto-arco*q.x*q.x/.36;
   vidrio=raya(q.x,w.x,.56)*smoothstep(tope+w.y,tope-w.y,p.y)*smoothstep(.1-w.y,.1+w.y,p.y);
   marco=raya(q.x,w.x,.74)*step(p.y,alto+.2);
   float clave=max(raya(q.x,w.x,.13)*step(alto-.15,p.y)*step(p.y,alto+.42),raya(q.x,w.x,.95)*raya(p.y-alto-.33,w.y,.08));
   c=muro*rev;
   float sillar=(celda.y<1.5||azarE>.72)?1.:.0;
   float junta=raya(fract(p.y/.47)*.47-.02,w.y,.022)*sillar*(1.-smoothstep(.05,.2,w.y));
   c*=1.-.38*junta;
   // Pilastras entre vanos en los que no tienen sillares.
   if(sillar<.5) c*=1.+.1*raya(min(p.x,M.x-p.x),w.x,.3)-.14*raya(min(p.x,M.x-p.x)-.32,w.x,.03);
   c=mix(c,muro*1.2,max(marco,clave)*.8);
   c*=1.-.3*raya(p.y-alto-.2,w.y,.03)*raya(q.x,w.x,.95);
   c*=1.-.3*(raya(abs(q.x)-.6,w.x,.025))*step(p.y,alto);
   // Postigos abiertos a los costados.
   if(azarE<.55){
    float hoja=raya(abs(q.x)-.86,w.x,.24)*step(p.y,alto-.05)*step(.12,p.y)*step(azar2,.75);
    vec3 color=azarF<.4?vec3(.36,.37,.36):azarF<.7?vec3(.16,.2,.19):vec3(.26,.31,.34);
    c=mix(c,color*(.8+.35*step(.5,fract(p.y*9.))*cerca),hoja);
   }
   reja=raya(p.y-.5,w.y,.47)*raya(q.x,w.x,.85);
   float barra=max(raya(fract(p.x/.13)*.13-.065,w.x,.014),max(raya(p.y-.95,w.y,.03),raya(p.y-.12,w.y,.02)));
   reja*=mix(barra,.42,smoothstep(.02,.07,w.x));
   if(celda.y>.5&&azarE>.8) reja=0.;
  }else if(kind<2.5){
   // Racionalista: ventanas apaisadas unidas por fajas, antepecho liso y cortinas de enrollar.
   vidrio=caja(p,vec2(medio,1.72),vec2(azarE<.5?1.05:.8,.78),w);
   marco=caja(p,vec2(medio,1.72),vec2(azarE<.5?1.13:.88,.86),w);
   float faja=raya(p.y-1.72,w.y,.88);
   c=muro*rev*mix(1.,azarF<.5?.8:1.12,faja*step(.25,azarE));
   c*=1.-.35*(raya(p.y-.84,w.y,.03)+raya(p.y-2.6,w.y,.03))*(1.-smoothstep(.08,.3,w.y));
   c=mix(c,muro*1.1,marco*.7);
   cortina=azar2<.55?(azarV*.95):.12;
  }else if(kind<3.5||(kind>5.5&&!fondo)){
   // Departamentos de los 60 y 70: ventanal hasta el piso detrás del balcón; canto de losa a la vista.
   vidrio=caja(p,vec2(medio,1.17),vec2(1.25,1.09),w);
   marco=caja(p,vec2(medio,1.2),vec2(1.33,1.16),w);
   vec3 base=muro*rev;
   if(kind>5.5){
    // Ladrillo visto con las losas de hormigón: minoría en el centro.
    vec2 b=vec2(pared.x/.25,pared.y/.075); b.x+=.5*mod(floor(b.y),2.);
    vec2 bf=fract(b);
    float junta=max(step(bf.x,.06),step(bf.y,.17))*(1.-smoothstep(25.,60.,lejos));
    base=mix(vec3(.24,.085,.05)*(.8+.4*hashCity(floor(b))),vec3(.33,.27,.22),junta)*rev;
   }
   c=mix(base,muro*1.05*rev,raya(p.y-2.75,w.y,.13)+raya(p.y,w.y,.06));
   c=mix(c,vec3(.45,.45,.43),marco*.6);
   cortina=azar2<.5?azarV*.9:0.;
  }else if(kind<4.5){
   // Muro cortina: vidrio de piso a techo, antepecho opaco y parantes finos.
   float ante=raya(p.y-3.2,w.y,.42);
   vidrio=1.;
   marco=1.;
   c=muro;
   float parante=max(raya(min(p.x,M.x-p.x),w.x,.035),raya(p.y-2.78,w.y,.03));
   vec3 tinte=azarE<.4?vec3(.62,.8,.95):azarE<.7?vec3(.95,.85,.68):vec3(.7,.82,.78);
   vec3 r=reflect(-mira,cityN);
   // Refleja el cielo arriba y, abajo, los edificios de enfrente.
   float sil=.1+.22*hashCity(floor(vec2(atan(r.x,r.z)*9.,3.)));
   float cielo=smoothstep(sil-.03,sil+.05,r.y+.02*azarV);
   float fr=.2+.8*pow(max(0.,1.-abs(dot(mira,cityN))),3.);
   vec3 ref=mix(vec3(.13,.125,.115),vec3(.34,.5,.72)+.25*smoothstep(.1,.7,r.y),cielo)*tinte*(1.-night);
   c=mix(vec3(.035,.045,.05)+(azar2<.3?.05*azarV:0.),ref,.35+.5*fr);
   c=mix(c,c*.72+.03,ante);
   c=mix(c,azarF<.5?vec3(.05):vec3(.36,.37,.38),parante*(1.-smoothstep(.2,.7,w.x)));
   vidrio=(1.-ante)*(1.-parante);
  }else{
   // Contrafrente: ventanas chicas, no todas, revoque sin gracia.
   float hay=step(.22,azarV);
   vidrio=caja(p,vec2(medio,1.75),vec2(.55,.65),w)*hay;
   marco=caja(p,vec2(medio,1.75),vec2(.62,.72),w)*hay;
   c=muro*.85*rev;
   c=mix(c,muro,marco*.6);
   cortina=azar2<.4?azarV:0.;
  }
  if(kind<3.5||kind>4.5){
   // El vidrio: penumbra, cortinas claras en algunos, reflejo del cielo de costado y la sombra del dintel.
   vec3 r=reflect(-mira,cityN);
   float fr=.08+.75*pow(max(0.,1.-abs(dot(mira,cityN))),3.);
   vec3 v=mix(vec3(.028,.033,.037),azar2>.62?vec3(.3,.285,.25)*(.6+.4*azarV):vec3(.05),step(.3,abs(p.x-medio)+.25*azarV));
   v=mix(v,vec3(.3,.42,.58)*(.45+.55*smoothstep(-.05,.35,r.y)),fr*(1.-night));
   float hoja=max(raya(p.x-medio,w.x,.035),raya(p.y-(kind<1.5?2.05:9.),w.y,.03));
   v=mix(v,vec3(.42,.4,.36),hoja*.8*(1.-smoothstep(.1,.35,w.x)));
   // Cortina de enrollar baja hasta 'cortina' del alto.
   float topeV=kind<2.5?2.5:fondo?2.4:2.26, altoV=kind<2.5?1.56:fondo?1.3:2.18;
   float baja=(cortina>0.)?smoothstep(topeV-altoV*cortina-w.y,topeV-altoV*cortina+w.y,p.y):0.;
   vec3 madera=azarF<.5?vec3(.46,.42,.34):azarF<.8?vec3(.3,.2,.12):vec3(.45,.46,.45);
   v=mix(v,madera*(.8+.3*step(.4,fract(p.y*11.))*cerca),baja);
   vidrio*=1.;
   v*=1.-.5*raya(p.y-(kind<1.5?2.7:kind<2.5?2.45:kind>4.5&&kind<5.5?3.:2.2),w.y,.12)*cerca;
   c=mix(c,v,vidrio);
   c=mix(c,vec3(.022),reja*.92);
   vidrio*=1.-baja;
   vidrio*=1.-.8*reja;
  }
  // De noche: viviendas con luz cálida o de tele; oficinas, pisos enteros de luz blanca.
  if(night>0.){
   float oficina=kind>3.5&&kind<4.5?1.:step(.6,azarF)*step(kind,2.5);
   float piso=hashCity(vec2(celda.y,semilla*511.));
   float on=mix(step(azarV,.34),step(piso,.34)*step(azar2,.85)+step(azarV,.06),oficina);
   vec3 calida=mix(vec3(1.,.55,.24),vec3(1.,.74,.48),azar2);
   vec3 luz=mix(azar2<.16?vec3(.4,.55,1.):calida,vec3(.85,.95,1.),oficina)*(.35+.95*fract(azarV*29.));
   luz*=mix(1.,.55+.45*smoothstep(.0,2.4,p.y),1.-oficina);
   cityLuz=vidrio*.8*night*min(on,1.)*luz*mix(1.,.6,oficina);
  }
  // De lejos, el promedio: sin esto las ventanas de menos de dos píxeles titilan.
  float medioTono=smoothstep(240.,620.,lejos);
  if(kind<3.5||kind>4.5) c=mix(c,muro*(fondo?.72:.62),medioTono);
 }else if(kind<8.5){
  // Medianera ciega: revoque viejo con parches, chorreado y alguna ventanita clandestina.
  vec2 g=vec2(vUv2.x,vUv2.y)/vec2(4.3,3.1), cel=floor(g);
  float h=hashCity(cel+semilla*91.);
  c=mix(muro,vec3(dot(muro,vec3(.33)))*vec3(1.02,1.,.95),.5)*.86*rev;
  c*=.93+.12*step(.5,hashCity(floor(vUv2/vec2(9.,6.5))+semilla*31.));
  vec2 q=(fract(g)-.5)*vec2(4.3,3.1), w=max(fw,vec2(.02));
  if(h<.055&&vUv2.y>8.) c=mix(c,vec3(.04,.045,.05),caja(q,vec2(0.),vec2(.32,.4),w));
  c*=1.-.1*raya(fract(vUv2.y/3.1)*3.1-.1,w.y,.05)*(1.-smoothstep(.1,.4,w.y));
 }else if(kind<11.5){
  vec4 t; vec2 l; float fila, abierto=1., faja=1.;
  if(kind<9.5){
   // De lejos y de media distancia: un local por módulo, elegido por el azar del módulo.
   float cel=floor(uv.x), h=hashCity(vec2(cel,semilla*377.));
   fila=step(.74,h);
   float col=floor(fract(h*37.7)*8.);
   if(fila>.5&&col>5.5&&col<6.5) col=3.;
   l=vec2(clamp(fract(uv.x),.01,.99),clamp(uv.y,.01,.99));
   vec2 k=vec2(1./8.,1./4.);
   t=textureGrad(centroAtlas,(vec2(col,3.-fila)+l)*k,dFdx(uv)*k,dFdy(uv)*k);
   abierto=step(fract(h*91.),.8);
   if(fila>.5&&(col<2.5&&col>1.5||col>4.5)) t.rgb=pow(max(t.rgb,0.),vec3(1.))*muro*1.7;
  }else{
   t=texture2D(centroAtlas,uv);
   vec2 g=uv*vec2(8.,4.);
   l=fract(g); fila=3.-floor(g.y);
   float col=floor(g.x);
   abierto=kind>10.5?1.:0.;
   if(fila>.5&&fila<1.5&&((col<2.5&&col>1.5)||(col>4.5&&col<5.5)||col>6.5)) t.rgb*=muro*1.7;
  }
  c=t.rgb;
  if(fila<1.5){
   // Pilares y dintel: la pared del edificio.
   float w=max(fw.x*(kind<9.5?1.:8.),.004), pil=smoothstep(.045+w,.045-w,min(l.x,1.-l.x));
   c=mix(c,muro*rev,max(pil,smoothstep(.965-w,.965+w,l.y)));
   c*=.8+.2*rev;
   // Vidrio que refleja la vereda de enfrente mirado de costado.
   float cristal=step(.12,l.y)*step(l.y,.74)*(1.-pil)*step(fila,.5);
   c*=mix(1.,.6,cristal*(1.-night));
   c=mix(c,vec3(.32,.4,.48)*(1.-night),cristal*.55*pow(max(0.,1.-abs(dot(mira,cityN))),2.5));
   float luzL=fila<.5?step(l.y,.99)*(1.-pil)*step(hashCity(vec2(floor(semilla*4096.),floor(uv.x*8.))),.86)*(l.y>.75?.5:1.15):(kind>10.5?.8*(1.-pil):0.);
   cityLuz=t.rgb*vec3(1.,.9,.72)*night*luzL*abierto*1.15;
  }else cityLuz=t.rgb*night*(kind>10.5?1.25:.16);
 }else if(kind<12.5){
  // Baranda de hierro: barrotes, pasamanos y un dibujo de aros al medio.
  vec2 w=max(fw,vec2(.002));
  float barra=raya(fract(uv.x/.12)*.12-.06,w.x,.011), alto=max(raya(uv.y-.9,w.y,.035),raya(uv.y-.07,w.y,.03));
  vec2 o=vec2(fract(uv.x/.36)*.36-.18,uv.y-.48);
  barra=max(barra,raya(length(o)-.14,w.x,.016));
  float m=max(alto,mix(barra,.27,smoothstep(.02,.06,w.x)));
  c=mix(muro*.72*rev,vec3(.018,.019,.02),m);
 }else if(kind<13.5){
  // Balaustrada: balaustres panzones entre el zócalo y el pasamanos, con un dado cada 2,9 m.
  vec2 w=max(fw,vec2(.002));
  float x=fract(uv.x/.24)*.24-.12, y=uv.y, ancho=.045+.035*smoothstep(.75,.2,y)*smoothstep(.1,.3,y);
  float b=mix(raya(x,w.x,ancho),.55,smoothstep(.04,.14,w.x));
  b=max(b,max(step(.76,y),step(y,.15)));
  b=max(b,raya(fract(uv.x/2.9)*2.9-1.45,w.x,.22));
  c=mix(muro*.16,muro*1.12*rev*(1.-.25*smoothstep(.03,.08,abs(x))*step(y,.76)*step(.15,y)*cerca),b);
 }else if(kind<14.5){
  // Pizarra de la mansarda con sus buhardillas; con v > 1, el frente de una buhardilla o del tambor de la cúpula.
  vec2 w=fw;
  float x=(fract(uv.x)-.5)*2.9, y=uv.y;
  if(y>1.){
   y=(y-1.)*2.25; w*=vec2(2.9,2.25);
   float arc=1.75-x*x*1.6;
   float v=raya(x,w.x,.4)*smoothstep(arc+w.y,arc-w.y,y)*smoothstep(.2-w.y,.2+w.y,y);
   c=mix(muro*1.1*rev,vec3(.04,.048,.055),v*(1.-.7*raya(x,w.x,.03)));
   cityLuz=v*night*step(hashCity(vec2(floor(uv.x),semilla*77.)),.22)*vec3(.8,.5,.27);
  }else{
   y*=3.4; w*=vec2(2.9,3.4);
   float teja=(.85+.3*hashCity(floor(vec2(uv.x*2.9/.3,y/.22))))*(1.-.3*raya(fract(y/.22)*.22,w.y,.015));
   vec3 piz=vec3(.052,.056,.066)*mix(1.,teja,cerca);
   piz+=vec3(.05,.065,.09)*(1.-night)*pow(max(0.,1.-abs(dot(mira,cityN))),2.);
   float b=caja(vec2(x,y),vec2(0.,1.3),vec2(.68,1.12),w)*step(.1,uv.y), v=caja(vec2(x,y),vec2(0.,1.25),vec2(.4,.85),w)*step(.1,uv.y);
   c=mix(piz,muro*1.05,b);
   c=mix(c,vec3(.04,.048,.055),v);
   cityLuz=v*night*step(hashCity(vec2(floor(uv.x),semilla*77.)),.22)*vec3(.8,.5,.27);
  }
 }else if(kind<15.5){
  // Azotea: membrana asfáltica o aluminizada, o baldosa colorada.
  float t=fract(semilla*43.7), g=hashCity(floor(vUv2*.8));
  c=(t<.45?vec3(.2,.19,.18):t<.75?vec3(.36,.36,.35):vec3(.25,.13,.09))*(.86+.2*g);
  c*=1.-.15*raya(fract(vUv2.x)-.5,fw.x,.03)*cerca;
 }else if(kind<16.5){
  // Baranda de vidrio fumé con marco de aluminio.
  vec2 w=max(fw,vec2(.002));
  float m=max(max(step(.93,uv.y),step(uv.y,.12)),raya(fract(uv.x/1.2)*1.2-.6,w.x,.03));
  c=mix(mix(vec3(.05,.045,.038),vec3(.25,.34,.44)*(1.-night),.12+.5*pow(max(0.,1.-abs(dot(mira,cityN))),2.)),muro*1.05,m);
 }
 // Blancos que no se queman (walls.js) y el pie del cañón, apenas más oscuro.
 float mx=max(max(c.r,c.g),c.b);
 c*=min(1.,.62/max(mx,.001));
 c*=.8+.2*smoothstep(0.,16.,cityPos.y-wallGround);
 c*=1.-.2*wet*vertical;
 // De noche la vereda iluminada le da un tinte a los primeros pisos.
 cityLuz+=c*vec3(1.,.72,.42)*night*.085*exp(-max(cityPos.y-wallGround,0.)/9.);
 diffuseColor.rgb=c*districtLight(cityPos.xz,cityPos.y-22.);
 cityRebote=c*max(vertical,step(cityN.y,-.3)*2.2)*(1.-.97*night);
}`;
/** addAtlas: la luz horneada del distrito (district.js). */
export function materialCentro(addAtlas) {
  const m = new T.MeshLambertMaterial({ side: T.FrontSide, shadowSide: T.DoubleSide });
  m.onBeforeCompile = (shader) => {
    if (!atlas.value) {
      const t = (atlas.value = new T.CanvasTexture(lienzo()));
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 8;
    }
    Object.assign(shader.uniforms, { centroAtlas: atlas, wallPlaster: revoque(), wallGround, night: nightUniforms.night, wet: rainUniforms.wet });
    shader.vertexShader =
      "attribute vec4 skin; attribute vec4 tono; varying vec2 vUv2; flat varying vec2 vTipo; flat varying vec3 vTono; varying vec3 cityPos; flat varying vec3 cityN;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", vertice);
    shader.fragmentShader =
      cabeza +
      "vec3 cityRebote=vec3(0.);\n" +
      shader.fragmentShader.replace("#include <color_fragment>", cuerpo).replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
 reflectedLight.indirectDiffuse+=cityRebote*vec3(.2,.19,.17);
 totalEmissiveRadiance+=cityLuz;`,
      );
    addAtlas(shader);
  };
  m.customProgramCacheKey = () => "centro";
  return conCine(m, centroCine, "fachada-centro");
}
