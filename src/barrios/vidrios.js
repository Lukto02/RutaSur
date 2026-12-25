// Fachadas de Ultra (cine.js): aberturas hundidas en la pared, habitaciones simuladas detrás del vidrio, reflejo del cielo y
// de la vereda de enfrente, relieve del revoque y mugre bajo los alféizares. Lo usan walls.js y centro-muros.js; en los demás
// perfiles no se compila ni se arma nada.
//
// Cada atlas de paredes avisa dónde están sus aberturas: `material.userData.huecos = () => anotador` vuelve a dibujar el atlas
// a la mitad de tamaño con un Anotador que apunta huecos, vidrios y lo que los tapa. De ahí salen dos texturas:
//   ficha (enteros, 1 cada 4 px): centro y tamaño de la abertura que cae en ese lugar, en píxeles del atlas, y su tipo.
//   relieve (RGBA con mips): vidrio, altura (el brillo del dibujo), mugre bajo el alféizar.
// Con la ficha, el hueco, sus jambas y la sombra del dintel se calculan exactos, sin marchar rayos ni bordes dentados.
import * as T from "three";
import { cine } from "../graficos/cine.js";

/** Tipos de abertura: ventana, vidriera, muro cortina, puerta o portón, cartel, hall de edificio. */
export const VENTANA = 0, VIDRIERA = 1, CORTINA = 2, PORTON = 3, CARTEL = 4, HALL = 5;

/** Arma la ficha: por cada 4 × 4 px del atlas, [centro x·2, centro y·2, ancho, alto | tipo << 13] o ceros. */
export function fichas(W, H, huecos, paso = 4) {
  const w = Math.ceil(W / paso), h = Math.ceil(H / paso), data = new Uint16Array(w * h * 4);
  for (const [x, y, an, al, tipo] of huecos) {
    const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y)), x1 = Math.min(W, Math.round(x + an)), y1 = Math.min(H, Math.round(y + al));
    if (x1 - x0 < 2 || y1 - y0 < 2) continue;
    for (let j = Math.floor(y0 / paso); j < Math.ceil(y1 / paso); j++)
      for (let i = Math.floor(x0 / paso); i < Math.ceil(x1 / paso); i++) data.set([x0 + x1, y0 + y1, x1 - x0, (y1 - y0) | (tipo << 13)], 4 * (j * w + i));
  }
  return { w, h, data };
}

// Cuánto baja el alfa del atlas donde hay vidrio. Poco: el lienzo guarda el color multiplicado por el alfa.
export const MARCA = 0.25;
/**
 * Dónde hay vidrio en un atlas, para todos los perfiles: se le pasa al dibujo en lugar del Anotador y al final `marcar` lo deja en el alfa del
 * propio atlas (las paredes son opacas y no lo usaban). walls.js reconocía el vidrio por el color, oscuro y azulado, y con eso FARMACIA y
 * PELUQUERÍA tenían cortina de día y de noche se prendían como ventanas, igual que las persianas grises y las puertas azules.
 */
export class Vidriera {
  constructor(W, H) {
    this.capa = document.createElement("canvas");
    this.capa.width = W / 2;
    this.capa.height = H / 2;
    this.g = this.capa.getContext("2d");
    this.g.scale(0.5, 0.5);
    this.g.fillStyle = "#000";
  }
  hueco() {}
  vidrio(x, y, w, h) {
    this.g.fillRect(x, y, w, h);
  }
  /** Vidrio que Ultra no trata como tal (el paño de una puerta de calle). */
  hoja(x, y, w, h) {
    this.vidrio(x, y, w, h);
  }
  /** Lo que se pinta encima, si es opaco, ya no es vidrio. */
  tapa(x, y, w, h, color) {
    if (typeof color === "string" && color.length <= 7) this.g.clearRect(x, y, w, h);
  }
  /** Con el atlas de `g` terminado. Devuelve su textura, marcada para walls.js. */
  marcar(g, tex) {
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "destination-out";
    g.globalAlpha = MARCA;
    g.drawImage(this.capa, 0, 0, tex.image.width, tex.image.height);
    g.restore();
    this.capa = this.g = null;
    tex.userData.vidrio = true;
    return tex;
  }
}

/** Anota lo que dibuja un atlas de W × H. Todo en píxeles del atlas; las mallas de datos salen a la mitad. */
export class Anotador {
  constructor(W, H) {
    this.W = W;
    this.H = H;
    this.huecos = [];
    this.capa = document.createElement("canvas");
    this.capa.width = W / 2;
    this.capa.height = H / 2;
    this.g = this.capa.getContext("2d");
    this.g.scale(0.5, 0.5);
    this.g.fillStyle = "#000";
    this.g.fillRect(0, 0, W, H);
  }
  hueco(x, y, w, h, tipo = VENTANA) {
    this.huecos.push([x, y, w, h, tipo]);
  }
  vidrio(x, y, w, h) {
    this.g.fillStyle = "#f00";
    this.g.fillRect(x, y, w, h);
  }
  /** Un rectángulo pintado encima: si es opaco, ahí ya no hay vidrio. */
  tapa(x, y, w, h, color) {
    if (typeof color !== "string" || color.length > 7) return;
    this.g.fillStyle = "#000";
    this.g.fillRect(x, y, w, h);
  }
  /** El dibujo terminado (sin grano ni sombras) y las texturas para el sombreador. `dibujo`: lienzo de la mitad de tamaño. */
  texturas(dibujo) {
    // Chorreado que nace en las puntas del alféizar.
    const g = this.g;
    g.globalCompositeOperation = "lighter";
    for (const [x, y, w, h, tipo] of this.huecos) {
      if (tipo !== VENTANA) continue;
      const piso = Math.ceil((y + h) / 256) * 256, y0 = y + h + 8;
      for (const [cx, an, k] of [[x - 4, 9, 1], [x + w * 0.3, 14, 0.45], [x + w * 0.72, 10, 0.55], [x + w - 5, 9, 0.9]]) {
        const largo = Math.min(piso - y0, 40 + 70 * k);
        if (largo < 6) continue;
        const gr = g.createLinearGradient(0, y0, 0, y0 + largo);
        gr.addColorStop(0, `rgb(0,0,${Math.round(210 * k)})`);
        gr.addColorStop(1, "#000");
        g.fillStyle = gr;
        g.globalAlpha = 0.22;
        for (let q = 0; q < 5; q++) g.fillRect(cx - q * an * 0.3, y0, an * (1 + 0.6 * q), largo * (1 - 0.13 * q));
        g.globalAlpha = 1;
      }
    }
    const w = this.capa.width, h = this.capa.height,
      m = g.getImageData(0, 0, w, h).data,
      d = dibujo.getContext("2d").getImageData(0, 0, w, h).data,
      out = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const a = 4 * (j * w + i), b = 4 * ((h - 1 - j) * w + i);
        out[b] = m[a];
        out[b + 1] = m[a] ? 110 : 0.3 * d[a] + 0.59 * d[a + 1] + 0.11 * d[a + 2];
        out[b + 2] = m[a + 2];
        out[b + 3] = 255;
      }
    const rel = new T.DataTexture(out, w, h, T.RGBAFormat);
    rel.wrapS = T.RepeatWrapping;
    rel.wrapT = this.repite ? T.RepeatWrapping : T.ClampToEdgeWrapping;
    rel.magFilter = T.LinearFilter;
    rel.minFilter = T.LinearMipmapLinearFilter;
    rel.generateMipmaps = true;
    rel.anisotropy = 4;
    rel.needsUpdate = true;
    const f = fichas(this.W, this.H, this.huecos), ficha = new T.DataTexture(f.data, f.w, f.h, T.RGBAIntegerFormat, T.UnsignedShortType);
    ficha.internalFormat = "RGBA16UI";
    ficha.needsUpdate = true;
    this.capa = this.g = null;
    return { rel, ficha, lado: new T.Vector2(this.W, this.H) };
  }
}

// ---------------------------------------------------------------- GLSL
export const FACHADA_GLSL = `
#ifndef ENVMAP_MAX_LOD
#define ENVMAP_MAX_LOD 4.
#endif
vec3 muLuz=vec3(0.), muJamba=vec3(0.), muN=vec3(0.), muD=vec3(0.), muDia=vec3(0.);
vec2 muLado=vec2(1.,0.), muA=vec2(0.), muB=vec2(0.), muPx=vec2(.01);
float muJ=0., muV=0., muSol=1., muAo=1., muK=0., muLejos=0.;
float muHash(vec2 v){ vec3 h=fract(vec3(v.xyx)*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); return fract((h.x+h.y)*h.z); }
float muNz(float x){ return abs(x)<1e-3?(x<0.?-1e-3:1e-3):x; }
vec3 muCielo(vec3 r, float lod){
 #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_PMREM)
 return min(textureLod(envMap,envMapRotation*r,lod).rgb*envMapIntensity,vec3(6.));
 #else
 return mix(vec3(.24,.4,.7),vec3(.1,.25,.6),clamp(r.y,0.,1.))*(1.-night);
 #endif
}
// Marco de la pared en este punto: muD es la mirada en (a lo largo, arriba, hacia adentro); muA y muB, los metros por píxel de
// pantalla en cada dirección. Las derivadas salen de vViewPosition: las de la posición en el mundo tienen 1 % de ruido a 2 km.
void muMarco(vec3 n){
 muLejos=length(vViewPosition);
 vec3 d=(vec4(-vViewPosition/max(muLejos,.01),0.)*viewMatrix).xyz;
 muN=dot(n,d)>0.?-n:n;
 muLado=normalize(vec2(-muN.z,muN.x)+1e-5);
 vec3 s=(viewMatrix*vec4(muLado.x,0.,muLado.y,0.)).xyz, u=(viewMatrix*vec4(0.,1.,0.,0.)).xyz, dx=-dFdx(vViewPosition), dy=-dFdy(vViewPosition);
 muA=vec2(dot(dx,s),dot(dy,s)); muB=vec2(dot(dx,u),dot(dy,u));
 muPx=max(abs(vec2(muA.x,muB.x))+abs(vec2(muA.y,muB.y)),vec2(1e-4));
 muD=vec3(dot(d.xz,muLado),d.y,max(-dot(d,muN),.03));
}
// Luz que entra por la ventana y que recibe la vereda de enfrente: el promedio del cielo y el sol si le da.
vec3 muSolDir(){
 #if NUM_DIR_LIGHTS > 0
 return (vec4(directionalLights[0].direction,0.)*viewMatrix).xyz;
 #else
 return vec3(0.,1.,0.);
 #endif
}
vec3 muSolLuz(){
 #if NUM_DIR_LIGHTS > 0
 return directionalLights[0].color*.3183;
 #else
 return vec3(0.);
 #endif
}
// Abertura de medio tamaño h y hondura f vista en q (metros desde su centro). Devuelve el punto del fondo; muJamba, si en
// vez del fondo se ve un costado; muSol y muAo, la sombra del dintel y el rincón.
vec2 muHueco(vec2 q, vec2 h, float f){
 if(f<.004) return q;
 float t=f/muD.z;
 vec2 p=q+muD.xy*t, e=h-abs(p);
 vec2 j=clamp(.5-e/muPx,0.,1.), o=h-abs(q);
 muJ=max(j.x,j.y)*clamp(min(o.x/muPx.x,o.y/muPx.y),0.,1.);
 muAo=1.-.5*exp(-max(min(e.x,e.y),0.)*16.);
 if(muJ>0.){
  vec2 s=vec2(muD.x<0.?-1.:1.,muD.y<0.?-1.:1.), k=(s*h-q)/vec2(muNz(muD.x),muNz(muD.y));
  muJamba=k.x<k.y?vec3(-s.x*muLado.x,0.,-s.x*muLado.y):vec3(0.,-s.y,0.);
  muAo=mix(muAo,1.-.45*clamp(min(k.x,k.y)/t,0.,1.),muJ);
  p=clamp(p,-h,h);
 }
 vec3 L=muSolDir();
 float lz=dot(L,muN);
 if(lz>.02){
  o=h-abs(p+vec2(dot(L.xz,muLado),L.y)*(f/lz));
  muSol=mix(smoothstep(-.012,.012,min(o.x,o.y)),1.,muJ);
 }
 return p;
}
// Lo que se refleja: el cielo y, por debajo de los techos, la vereda de enfrente a unos 17 m, con sus casas.
vec3 muReflejo(vec3 pos, vec2 q, float id, vec2 alto, out float libre){
 // Cada paño, apenas torcido, y el vidrio con una onda larga: es lo que hace que un reflejo parezca de vidrio.
 vec2 w=(vec2(muHash(vec2(id,3.1)),muHash(vec2(id,7.7)))-.5)*vec2(.035,.022)+vec2(sin(q.y*3.1+id*40.+sin(q.x*2.3)),sin(q.x*2.7+id*23.+q.y*1.3))*.0045;
 vec3 r=normalize(vec3(muD.x+w.x*2.*muD.z,muD.y+w.y*2.*muD.z,muD.z));
 float x=dot(pos.xz,muLado)+r.x/r.z*17., y=pos.y-wallGround+r.y/r.z*17., ancho=17./r.z*.004+.05;
 float lote=floor(x/9.3), h1=muHash(vec2(lote,11.)), h2=muHash(vec2(lote,29.)), techo=mix(alto.x,alto.y,h1*h1);
 libre=smoothstep(techo-ancho,techo+ancho,y);
 vec3 rw=vec3(r.x*muLado.x+r.z*muN.x,r.y,r.x*muLado.y+r.z*muN.z);
 vec3 c=muCielo(vec3(rw.x,max(rw.y,.02),rw.z),0.);
 if(libre<1.){
  vec3 tono=mix(vec3(.42,.39,.34),h2<.5?vec3(.5,.47,.42):vec3(.33,.24,.19),h1);
  vec2 g=fract(vec2(x/2.6,y/3.05)), a=floor(vec2(x/2.6,y/3.05));
  float ven=smoothstep(.2,.24,g.x)*smoothstep(.8,.76,g.x)*smoothstep(.25,.29,g.y)*smoothstep(.85,.81,g.y)*(1.-smoothstep(.1,.5,ancho));
  float sol=max(dot(muSolDir(),-muN),0.)*smoothstep(-1.,5.,y);
  vec3 e=mix(tono,vec3(.06,.07,.08),ven*.85)*(muDia*(.65+.35*smoothstep(0.,8.,y))+muSolLuz()*sol);
  e+=ven*step(muHash(a+lote*7.),.3)*night*vec3(.2,.12,.055);
  e=mix(vec3(.09)*(muDia+muSolLuz()*.3)+vec3(.05,.035,.02)*night,e,smoothstep(-.3,.1,y));
  c=mix(e,c,libre);
 }
 return c;
}
// Habitación detrás del vidrio: se corta la mirada con el fondo, los costados, el piso y el techo, y con un plano intermedio
// de muebles. r: metros desde el centro del vidrio; caja: medio ancho, piso, techo y fondo.
vec3 muCuarto(vec2 r, vec4 caja, float id, float tienda, float muebles, float prendida, vec3 color){
 float tx=((muD.x>0.?caja.x:-caja.x)-r.x)/muNz(muD.x), ty=((muD.y>0.?caja.z:caja.y)-r.y)/muNz(muD.y), tz=caja.w/muD.z;
 tx=max(tx,0.); ty=max(ty,0.);
 float t=min(tz,min(tx,ty)), h1=muHash(vec2(id,1.7)), h2=muHash(vec2(id,5.3)), h3=muHash(vec2(id,9.1));
 vec3 p=vec3(r,0.)+muD*t;
 vec3 pared=tienda>.5?mix(vec3(.62,.6,.56),vec3(.5,.42,.33),h1):h1<.55?vec3(.66,.62,.54):h1<.75?vec3(.5,.57,.55):h1<.9?vec3(.62,.47,.36):vec3(.42,.47,.56);
 vec3 c;
 float yp=p.y-caja.y;
 if(t>=tz-1e-4){
  // Fondo: una puerta y un cuadro.
  c=pared;
  float dx=p.x-caja.x*(h2-.5)*1.2;
  if(tienda<.5){
   c=mix(c,vec3(.2,.13,.08),step(abs(dx),.42)*step(yp,2.05));
   c=mix(c,mix(vec3(.12,.16,.2),vec3(.55,.4,.25),h3),step(abs(p.x+caja.x*(h2-.5)*1.1),.45)*step(abs(yp-1.6),.32));
  }else c=mix(c,vec3(.16,.15,.14),step(abs(dx),.5)*step(yp,2.1));
 }else if(tx<ty) c=pared*.8;
 else if(muD.y>0.) c=vec3(.74,.73,.7);
 else c=tienda>.5?vec3(.42,.41,.39)*(.85+.15*step(.5,fract((floor(p.x/.6)+floor(p.z/.6))*.5))):vec3(.26,.17,.1)*(.8+.2*step(.12,fract(p.x*7.)));
 // Muebles: un plano en el medio con lo que haya según la columna.
 if(muebles>.5) for(int k=0;k<2;k++){
  float zm=tienda>.5?(k==0?1.1:2.6):(k==0?.9+h3:2.2+h2), tm=zm/muD.z;
  if(tm<t){
   vec2 m=r+muD.xy*tm; m.y-=caja.y;
   if(abs(m.x)<caja.x){
    if(tienda>.5){
     // Góndolas: estantes con mercadería de colores apagados.
     float mod_=floor(m.x/1.5+h1*5.), al=k==0?.5+.9*step(.45,muHash(vec2(mod_,id*91.))):1.95;
     float hueco=step(.12,fract(m.x/1.5+h1*5.));
     // De a grupos de cuatro iguales, como en una góndola; de lejos, el color medio.
     vec2 e=vec2(m.x/.085,m.y/.36), f=fract(e), gr=floor(e*vec2(.25,1.));
     float hp=muHash(gr+id*57.), hq=muHash(gr+id*31.+9.), fino=1.-smoothstep(.02,.06,muPx.x);
     vec3 prod=hp<.3?vec3(.55,.52,.46):hp<.45?vec3(.42,.07,.05):hp<.6?vec3(.06,.13,.3):hp<.72?vec3(.5,.36,.07):hp<.84?vec3(.08,.2,.09):vec3(.2,.12,.07);
     prod*=.65+.5*muHash(floor(e)+id*7.);
     vec3 mu=mix(vec3(.075,.07,.065),prod,mix(.62,step(.08,f.x)*step(f.x,.94)*step(.09,f.y)*step(f.y,.42+.42*hq),fino));
     if(m.y<al&&hueco>.5){ c=mu; t=tm; p.z=zm; break; }
    }else{
     float col=floor(m.x/1.15+h2*9.), hc=muHash(vec2(col,id*73.)), al=hc<.4?0.:hc<.75?.78:hc<.9?1.15:1.9;
     if(m.y<al&&fract(m.x/1.15+h2*9.)>.07){
      c=hc<.6?mix(vec3(.3,.2,.13),vec3(.35,.36,.38),step(.5,h1)):vec3(.24,.17,.12);
      c*=.7+.3*smoothstep(0.,al,m.y); t=tm; p.z=zm; break;
     }
    }
   }
  }
 }
 vec3 pf=vec3(r,0.)+muD*t;
 float caida=.42*exp(-pf.z*.55)+.035;
 vec3 luz=(muDia*1.6+muSolLuz()*max(dot(muSolDir(),muN),0.)*.4)*caida*(1.-.5*prendida*night);
 if(prendida>0.){
  // Una lámpara en el techo (dos tubos en los locales).
  vec3 l=pf-vec3(0.,caja.z-.35,caja.w*.45);
  float a=tienda>.5?.6:.34;
  luz+=color*prendida*(a+1.1/(1.+dot(l,l)*(tienda>.5?.35:.9)));
  if(muD.y>0.&&ty<=min(tx,tz)&&t>=ty-1e-4){
   vec2 b=vec2(pf.x,pf.z-caja.w*.45);
   float foco=tienda>.5?step(abs(fract(b.y/1.6)-.5),.05)*step(abs(b.x),caja.x*.7):smoothstep(.2,.16,length(b));
   c=mix(c,vec3(1.),foco); luz=mix(luz,color*prendida*2.2,foco);
  }
 }
 return c*luz;
}
// El vidrio entero: habitación, cortinas y reflejo. q: metros desde el centro de la abertura; h: su medio tamaño.
vec3 muVidrio(vec3 pos, vec2 q, vec2 h, float tipo, float id, vec2 alto){
 float tienda=step(.5,tipo)*step(tipo,1.5), oficina=step(1.5,tipo)*step(tipo,2.5), hall=step(4.5,tipo);
 // Los paños corridos se reparten en ambientes de unos 4 m.
 float modulo=tienda>.5?5.2:3.6, celda=0.;
 vec2 r=q;
 if(h.x>modulo*.62){ celda=floor(q.x/modulo+.5); r.x-=celda*modulo; id=fract(id*17.3+celda*.377); }
 float h1=muHash(vec2(id,13.)), h2=muHash(vec2(id,17.)), h3=muHash(vec2(id,19.)), h4=muHash(vec2(id,23.));
 float bx=h.x>modulo*.62?modulo*.5:max(h.x+.35,1.7);
 vec4 caja=vec4(bx,h.y>.85?-h.y-.06:-h.y-.85,h.y+(h.y>.85?.18:.35),tienda>.5?5.5:3.2+1.6*h2);
 float prendida=tienda>.5?mix(.35*step(h1,.8),step(h1,.93),night):night*step(h1,hall>.5?1.:oficina>.5?.3:.46);
 vec3 calida=h3<.14?vec3(.4,.55,1.)*.6:mix(vec3(1.,.55,.24),vec3(1.,.74,.48),h4);
 vec3 color=(tienda>.5?mix(vec3(1.,.93,.8),vec3(1.,.8,.55),h3)*.62:oficina>.5?vec3(.85,.95,1.)*.6:hall>.5?vec3(1.,.8,.55)*.6:calida*(.35+.55*h2));
 // De noche una ventana prendida pasa del blanco: el resplandor y los reflejos de lo mojado salen de ahí (cine-post.js).
 color*=mix(1.,4.4,night);
 vec3 c=muCuarto(r,caja,id,tienda,1.-hall,prendida,color);
 if(tienda+oficina+hall<.5){
  // Cortinas a los costados o visillo entero, con sus pliegues.
  float abierto=h2<.3?0.:h2<.75?.45+.4*h4:1.2, x=abs(r.x)/max(h.x,.1);
  float tela=smoothstep(abierto-.03,abierto+.03,x+.025*sin(r.y*3.+id*30.));
  float pliegue=.72+.2*sin(r.x*34.+sin(r.x*9.+id*9.)*2.)+.08*sin(r.x*81.);
  vec3 tinte=h3<.6?vec3(.7,.67,.6):h3<.8?vec3(.5,.36,.27):vec3(.36,.42,.44);
  vec3 lt=tinte*pliegue*(muDia*.4+muSolLuz()*max(dot(muSolDir(),muN),0.)*muSol*.45+color*prendida*.55);
  c=mix(c,lt,tela*(h2<.3?.72:.94));
  // Cortina de enrollar clara, bajada a distintas alturas: la que recibe el sol es lo más claro de la ventana.
  if(fract(h1*37.)<.38){
   float baja=h.y*(1.-2.*(.15+.8*fract(h4*11.)));
   vec3 rol=mix(vec3(.72,.7,.65),vec3(.55,.5,.42),step(.6,h3))*(.93+.07*step(.12,fract(r.y*9.)));
   c=mix(c*(1.-.35*smoothstep(baja-.35,baja,r.y)),rol*(muDia*.5+muSolLuz()*max(dot(muSolDir(),muN),0.)*muSol*.7+color*prendida*.45),smoothstep(-muPx.y,muPx.y,r.y-baja));
  }
 }
 float cosI=clamp(muD.z,0.,1.), fr=(oficina>.5?.34:.16)+(oficina>.5?.66:.84)*pow(1.-cosI,5.), libre;
 vec3 ref=muReflejo(pos,q,id+floor(r.x/max(h.x,.4)+.001),alto,libre);
 // El sol en el vidrio.
 vec3 L=muSolDir(), rw=vec3(muD.x*muLado.x+muD.z*muN.x,muD.y,muD.x*muLado.y+muD.z*muN.z);
 float mu=max(dot(normalize(rw+vec3(0.,(h4-.5)*.02,0.)),L),0.);
 ref+=muSolLuz()*libre*(18.*pow(mu,1800.)+1.2*pow(mu,120.));
 return c*(1.-fr)+min(ref*fr,vec3(5.));
}
`;
// Para una pared con atlas anotado: reemplaza la lectura de la textura.
export const MAPA_GLSL = `
#if defined(USE_MAP) && defined(MURO_HUECOS)
vec4 sampledDiffuseColor;
vec3 muRl=vec3(0.,.5,0.);
{
 vec3 nW=normalize(wallN);
 muMarco(nW);
 vec2 gx=dFdx(vMapUv), gy=dFdy(vMapUv), uvM=vMapUv;
 float ku=(gx.x*muA.x+gy.x*muA.y)/max(dot(muA,muA),1e-9), kv=(gx.y*muB.x+gy.y*muB.y)/max(dot(muB,muB),1e-9);
 float pared=1.-smoothstep(.25,.35,abs(nW.y));
 muK=pared*(1.-smoothstep(150.,230.,muLejos));
 float tipo=-1., id=0., muQx=0.; vec2 q=vec2(0.), h=vec2(1.);
 if(muK>0.&&abs(ku)>1e-6&&abs(kv)>1e-6){
  vec2 px=vec2(fract(vMapUv.x),1.-fract(vMapUv.y))*muTam;
  uvec4 f=texelFetch(muFicha,ivec2(min(px,muTam-1.)*.25),0);
  if(f.z>0u){
   vec2 k=vec2(ku*muTam.x,-kv*muTam.y), m=vec2(float(f.z),float(f.w&8191u));
   q=(px-vec2(f.xy)*.5)/k; h=m*.5/abs(k);
   if(all(lessThan(abs(q),h))){
    tipo=float(f.w>>13u);
    vec2 cen=vec2(dot(wallPos.xz,muLado)-q.x,wallPos.y-q.y);
    id=muHash(floor(cen/vec2(2.1,1.7)+.37)+vec2(f.xy)*.013+floor(muN.xz*3.)*5.);
    float hondo=tipo<.5?.17:tipo<1.5?.1:tipo<2.5?0.:tipo<3.5?.13:tipo<4.5?0.:.15;
    vec2 p=muHueco(q,h,hondo*(1.-smoothstep(45.,90.,muLejos)));
    uvM+=(p-q)*vec2(ku,kv);
    muQx=q.x; q=p;
   }
  }
 }
 sampledDiffuseColor=textureGrad(map,uvM,gx,gy);
 if(muK>0.) muRl=textureGrad(muRel,uvM,gx,gy).rgb;
 // La jamba, del color de la pared del atlas al costado del hueco (un blanco fijo desentonaba en el ladrillo pintado).
 if(muJ>0.){ sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,textureGrad(map,vMapUv+vec2(((muQx<0.?-1.:1.)*(h.x+.18)-muQx)*ku,0.),gx*6.,gy*6.).rgb,muJ); muRl=mix(muRl,vec3(0.,.5,0.),muJ); }
 if(tipo>-.5&&(tipo<2.5||tipo>4.5)&&muRl.r>.02){
  muDia=muCielo(muN,ENVMAP_MAX_LOD);
  muV=muRl.r*muK;
  muLuz=muVidrio(wallPos,q,h,tipo,id,MURO_ALTO)*muV;
 }
 // Los carteles pintados y los de chapa tienen tubo adentro o un reflector.
 if(tipo>3.5&&tipo<4.5) muLuz+=sampledDiffuseColor.rgb*night*muK*step(id,.8)*.75;
 // Relieve del dibujo: marcos, tablillas, juntas.
 float cerca=muK*(1.-smoothstep(25.,60.,muLejos))*(1.-muV);
 if(cerca>0.&&muJ<.5){
  vec2 e=vec2(1.5)/muTam;
  float a=textureGrad(muRel,uvM+vec2(e.x,0.),gx,gy).g, b=textureGrad(muRel,uvM+vec2(0.,e.y),gx,gy).g;
  muGrad+=clamp(vec2(muRl.g-a,muRl.g-b)*.016*vec2(ku,kv)/e,-.9,.9)*cerca;
 }
}
diffuseColor*=sampledDiffuseColor;
#else
muMarco(normalize(wallN));
muK=(1.-smoothstep(.25,.35,abs(normalize(wallN).y)))*(1.-smoothstep(150.,230.,muLejos));
#include <map_fragment>
#endif
`;
// Después de los colores de walls.js: mugre, rincones y el vidrio, que no se pinta (es todo muLuz).
export const COLOR_GLSL = `
#if defined(USE_MAP) && defined(MURO_HUECOS)
diffuseColor.rgb*=1.-.42*muRl.b*muK*(.35+.9*texture2D(wallPlaster,wallPos.xy*.21+wallPos.z*.17).r);
diffuseColor.rgb*=muAo;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006),muV);
#endif
#include <alphamap_fragment>`;
// Antes de las luces: relieve del revoque (fino a 1,6 m, grueso a 5 m) y las jambas de los huecos.
export const NORMAL_GLSL = `
if(muK>0.&&muLejos<45.&&muJ<.5&&muV<.5){
 vec2 pw=vec2(dot(wallPos.xz,muLado),wallPos.y);
 float cerca=muK*(1.-smoothstep(18.,45.,muLejos))*(1.-muV), lod=max(0.,log2(muLejos*.0013*640.));
 vec2 u1=pw/1.6, u2=pw/5.3+.4;
 float a=textureLod(wallPlaster,u1,lod).r, b=textureLod(wallPlaster,u2,lod).r, e1=.004, e2=.005;
 vec2 g=vec2(a-textureLod(wallPlaster,u1+vec2(e1,0.),lod).r,a-textureLod(wallPlaster,u1+vec2(0.,e1),lod).r)*.7
  +vec2(b-textureLod(wallPlaster,u2+vec2(e2,0.),lod).r,b-textureLod(wallPlaster,u2+vec2(0.,e2),lod).r)*.7;
 muGrad+=clamp(g,-.5,.5)*cerca;
}
if(muK>0.){
 vec3 nM=mix(muN+vec3(muLado.x*muGrad.x,muGrad.y,muLado.y*muGrad.x),muJamba,muJ);
 if(muLejos<230.) normal=normalize(mix(normal,(viewMatrix*vec4(normalize(nM),0.)).xyz,muK));
}
#include <emissivemap_fragment>`;
export const LUZ_GLSL = `
#include <lights_fragment_end>
reflectedLight.directDiffuse*=mix(1.,muSol,muK);
totalEmissiveRadiance+=muLuz;`;

// Por material; no en userData, que clone() pasa por JSON.
const hechas = new WeakMap();
/** El cambio de Ultra para `weathered` (walls.js). alto: alturas de lo que se refleja enfrente, en metros. */
export function fachadaCine(shader, material, alto = [4, 11]) {
  let f = hechas.get(material);
  if (!f && material.userData.huecos) {
    const t = performance.now();
    hechas.set(material, (f = material.userData.huecos()));
    (globalThis.__fachadas ??= []).push(performance.now() - t);
  }
  if (f) {
    shader.uniforms.muRel = { value: f.rel };
    shader.uniforms.muFicha = { value: f.ficha };
    shader.uniforms.muTam = { value: f.lado };
  }
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "void main() {",
      (f ? "#define MURO_HUECOS\nuniform sampler2D muRel; uniform highp usampler2D muFicha; uniform vec2 muTam;\n" : "") +
        `#define MURO_ALTO vec2(${alto.map((x) => x.toFixed(1)).join()})\nvec2 muGrad=vec2(0.);\n` + FACHADA_GLSL + "void main() {",
    )
    .replace("#include <map_fragment>", MAPA_GLSL)
    // Dos lecturas del revoque, una girada, según manchas grandes: con una sola se veía el mosaico de 1,6 m.
    .replace("float pl = texture2D(wallPlaster, uv / 1.6).r * 2.;", `float pl = 2. * mix(texture2D(wallPlaster, uv / 1.6).r, texture2D(wallPlaster, uv.yx * vec2(.41, -.43) + .31).r,
      smoothstep(.42, .58, texture2D(wallPlaster, uv * .047).r));`)
    // Lo de siempre (reflejo pintado y ventanas de noche por celda) queda sólo a lo lejos.
    .replace("if (glass > 0.) {", "glass*=1.-muK;\n  if (glass > 0.) {")
    .replace("if (night > 0. && wallVert > 0.) {", "if (night > 0. && wallVert > 0. && muK < 1.) {")
    .replace("wallLit = glassN * night", "wallLit = (1.-muK) * glassN * night")
    .replace("wallLit += (1. - glassN)", "wallLit += (1.-muK) * (1. - glassN)")
    .replace("#include <alphamap_fragment>", COLOR_GLSL)
    .replace("#include <emissivemap_fragment>", NORMAL_GLSL)
    .replace("#include <lights_fragment_end>", LUZ_GLSL);
}

/** El mismo cambio para el material del centro porteño (centro-muros.js), que dibuja las ventanas en el sombreador. */
export function centroCine(shader) {
  const pone = (a, b) => {
    if (!shader.fragmentShader.includes(a)) throw Error("centro-muros.js cambió: no está " + a.slice(0, 60));
    shader.fragmentShader = shader.fragmentShader.replace(a, b);
  };
  // La vidriera, 28 cm adentro: se corre el lugar del atlas que se lee. l: 0 a 1 en el local; dx y dy, sus derivadas.
  pone("void main() {", FACHADA_GLSL + `vec2 muTienda(vec2 l, vec2 dx, vec2 dy){
 vec2 k=vec2(dx.x*muA.x+dy.x*muA.y,dx.y*muB.x+dy.y*muB.y)/max(vec2(dot(muA,muA),dot(muB,muB)),vec2(1e-9));
 if(muK<=0.||min(abs(k.x),abs(k.y))<1e-5) return l;
 vec2 q=(l-vec2(.5,.375))/k, h=vec2(.455,.365)/abs(k);
 if(any(greaterThan(abs(q),h))) return l;
 return l+(muHueco(q,h,.28*(1.-smoothstep(45.,90.,muLejos)))-q)*k;
}
void main() {`);
  pone("l=vec2(clamp(fract(uv.x),.01,.99),clamp(uv.y,.01,.99));", "l=vec2(clamp(fract(uv.x),.01,.99),clamp(uv.y,.01,.99));\n   if(fila<.5) l=muTienda(l,muGx,muGy);");
  pone("t=texture2D(centroAtlas,uv);\n   vec2 g=uv*vec2(8.,4.);\n   l=fract(g); fila=3.-floor(g.y);", `vec2 g=uv*vec2(8.,4.), gx=muGx, gy=muGy;
   l=fract(g); fila=3.-floor(g.y);
   vec2 l0=l;
   if(fila<.5) l=muTienda(l,gx*vec2(8.,4.),gy*vec2(8.,4.));
   t=textureGrad(centroAtlas,uv+(l-l0)/vec2(8.,4.),gx,gy);`);
  pone("c*=mix(1.,.6,cristal*(1.-night));", "cristal*=1.-muJ;\n   c=mix(c*mix(1.,.6,cristal*(1.-night)),muro*.95*rev,muJ)*mix(1.,muAo,.7);");
  pone("night*luzL*abierto*1.15;", "night*luzL*abierto*1.15*(1.-muJ);");
  pone("rev=texture2D(wallPlaster,pared/1.6).r*2.;", `rev=2.*mix(texture2D(wallPlaster,pared/1.6).r,texture2D(wallPlaster,pared.yx*vec2(.41,-.43)+.31).r,
   smoothstep(.42,.58,texture2D(wallPlaster,pared*.047).r));`);
  pone("vec2 uv=vUv2, fw=max(fwidth(uv),vec2(1e-4));", `vec2 uv=vUv2, fw=max(fwidth(uv),vec2(1e-4));
 muMarco(cityN);
 vec2 muGx=dFdx(uv), muGy=dFdy(uv);
 float muKu=(muGx.x*muA.x+muGy.x*muA.y)/max(dot(muA,muA),1e-9)<0.?-1.:1.;
 muK=(1.-smoothstep(.25,.35,abs(cityN.y)))*(1.-smoothstep(170.,260.,muLejos));
 float muId=0.; vec2 muQ=vec2(0.), muM=vec2(1.);`);
  // La abertura de cada tipología, con las mismas medidas que usa cada rama.
  pone("float medio=M.x*.5;", `float medio=M.x*.5;
  vec3 muros=muro;
  if(muK>0.){
   vec2 cc=kind<1.5?vec2(medio,1.425):kind<2.5?vec2(medio,1.72):kind<3.5?vec2(medio,1.17):kind<4.5?vec2(medio,1.4):kind<5.5?vec2(medio,1.575):kind<6.5?vec2(medio,1.17):vec2(medio,1.75);
   muM=kind<1.5?vec2(.56,1.325):kind<2.5?vec2(azarE<.5?1.05:.8,.78):kind<3.5?vec2(1.25,1.09):kind<4.5?vec2(medio,1.4):kind<5.5?vec2(.56,1.475):kind<6.5?vec2(1.25,1.09):vec2(.55,.65);
   muQ=(p-cc)*vec2(muKu,1.);
   bool curvo=(kind<1.5||(kind>4.5&&kind<5.5))&&celda.y<.5&&azarF<.6;
   if(all(lessThan(abs(muQ),muM))&&(!fondo||azarV>.22)&&!curvo){
    vec2 q=muHueco(muQ,muM,(kind>3.5&&kind<4.5?0.:kind<2.?.24:.18)*(1.-smoothstep(45.,100.,muLejos)));
    p+=(q-muQ)*vec2(muKu,1.); muQ=q;
   }
   muId=fract(azarV*7.31+semilla*3.7);
  }`);
  pone("vidrio=(1.-ante)*(1.-parante);", `vidrio=(1.-ante)*(1.-parante);
   if(muK>0.){
    muDia=muCielo(muN,ENVMAP_MAX_LOD); muV=vidrio*muK;
    muLuz=muVidrio(cityPos,muQ+vec2((mod(celda.x,3.)-1.)*1.5*muKu,0.),vec2(2.25,1.4),2.,hashCity(vec2(floor(celda.x/3.),celda.y)+semilla*293.),vec2(9.,42.))*mix(vec3(1.),tinte*1.15,.8)*muV;
   }`);
  pone("float hoja=max(raya(p.x-medio,w.x,.035)", `if(muK>0.) v=mix(v,vec3(.006),muK);
   float hoja=max(raya(p.x-medio,w.x,.035)`);
  pone("vidrio*=1.-.8*reja;", `vidrio*=1.-.8*reja;
   if(muK>0.&&vidrio>.02&&muJ<.5){
    muDia=muCielo(muN,ENVMAP_MAX_LOD); muV=vidrio*(1.-hoja*.8)*(1.-muJ)*muK;
    muLuz=muVidrio(cityPos,muQ,muM,0.,muId,vec2(9.,42.))*muV;
   }
   c=mix(c,muros*.95*rev,muJ); vidrio*=1.-muJ;
   c*=muAo;`);
  pone("cityLuz=vidrio*.8*night*min(on,1.)", "cityLuz=(1.-muK)*vidrio*.8*night*min(on,1.)");
  // Vidrieras: el atlas hace de interior y encima va el reflejo de verdad.
  pone("c=mix(c,vec3(.32,.4,.48)*(1.-night),cristal*.55*pow(max(0.,1.-abs(dot(mira,cityN))),2.5));", `if(muK>0.&&cristal>.02){
    float libre; muDia=muCielo(muN,ENVMAP_MAX_LOD);
    vec2 en=vec2(dot(cityPos.xz,muLado),cityPos.y);
    muLuz+=muReflejo(cityPos,fract(en/vec2(1.7,3.))*2.,muHash(floor(en/vec2(1.7,9.))+semilla),vec2(9.,42.),libre)*(.09+.91*pow(1.-clamp(muD.z,0.,1.),5.))*cristal*muK;
   }
   c=mix(c,vec3(.32,.4,.48)*(1.-night),(1.-muK)*cristal*.55*pow(max(0.,1.-abs(dot(mira,cityN))),2.5));`);
  // Relieve: el del revoque, una lectura más corrida en cada eje, y las jambas.
  pone("#include <emissivemap_fragment>", `if(muK>0.){
 vec3 nM=muN;
 if(muJ>0.) nM=normalize(mix(muN,muJamba,muJ));
 else if(muLejos<45.&&muV<.5){
  vec2 pw=vec2(dot(cityPos.xz,muLado),cityPos.y); float lod=max(0.,log2(muLejos*.0013*640.)), a=textureLod(wallPlaster,pw/1.6,lod).r;
  vec2 g=clamp(vec2(a-textureLod(wallPlaster,pw/1.6+vec2(.004,0.),lod).r,a-textureLod(wallPlaster,pw/1.6+vec2(0.,.004),lod).r)*1.3,-.5,.5)*(1.-smoothstep(18.,45.,muLejos));
  nM+=vec3(muLado.x*g.x,g.y,muLado.y*g.x);
 }
 normal=normalize(mix(normal,(viewMatrix*vec4(normalize(nM),0.)).xyz,muK));
}
#include <emissivemap_fragment>`);
  pone("#include <lights_fragment_end>", LUZ_GLSL);
}

/** Sólo el reflejo del cielo, para vidrios lisos sin atlas (hitos-kit.js). */
export function reflejoCine(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <emissivemap_fragment>",
    `#include <emissivemap_fragment>
#if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_PMREM)
{
 vec3 d=(vec4(normalize(-vViewPosition),0.)*viewMatrix).xyz, n=(vec4(normalize(normal),0.)*viewMatrix).xyz;
 vec3 r=reflect(d,n); r.y=max(r.y,-.05);
 totalEmissiveRadiance+=min(textureLod(envMap,envMapRotation*r,0.).rgb*envMapIntensity,vec3(6.))*(.16+.84*pow(clamp(1.-abs(dot(d,n)),0.,1.),5.));
}
#endif`,
  );
}

// ---------------------------------------------------------------- la luz de los locales en la vereda
// Franjas del atlas de suburb.js con vidriera, de a medios módulos: [franja, mitad].
const CON_LUZ = new Set(["10,0", "10,1", "15,0", "15,1", "17,0", "17,1", "18,1"]);
/** Del dibujo de las paredes (cuatro puntas por cara), los rectángulos de vereda delante de cada vidriera. */
export function charcos({ position, uv, normal }, franjas, largo = 3.4) {
  const pos = [], lado = [];
  for (let i = 0; i + 3 < position.count; i += 4) {
    const s = Math.floor((1 - (uv.getY(i) + uv.getY(i + 2)) / 2) * franjas),
      u = Math.min(uv.getX(i), uv.getX(i + 1));
    if (!CON_LUZ.has(s + "," + (u - Math.floor(u) >= 0.49 ? 1 : 0)) || Math.abs(Math.abs(uv.getX(i) - uv.getX(i + 1)) - 0.5) > 0.01) continue;
    const nx = normal.getX(i), nz = normal.getZ(i),
      a = [position.getX(i), position.getY(i), position.getZ(i)], b = [position.getX(i + 1), position.getY(i + 1), position.getZ(i + 1)],
      P = (p, q, k) => [p[0] + (p[0] - q[0]) * 0.12 + nx * k, p[1] + 0.12, p[2] + (p[2] - q[2]) * 0.12 + nz * k],
      A = P(a, b, 0.02), B = P(b, a, 0.02), C = P(b, a, largo), D = P(a, b, largo);
    pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    lado.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  return { pos, lado };
}
let luzVereda;
/** De noche y en Ultra, cuelga de la malla de paredes la luz que cae a la vereda (la primera vez que se dibuja así). */
export function derrame(malla, franjas, noche) {
  if (!malla) return malla;
  malla.onBeforeRender = () => {
    if (!cine.on || noche.value < 0.05) return;
    malla.onBeforeRender = () => {};
    const g = malla.geometry, { pos, lado } = charcos(g.attributes, franjas);
    if (!pos.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(lado, 2));
    geo.computeBoundingSphere();
    g.addEventListener("dispose", () => geo.dispose());
    luzVereda ??= new T.ShaderMaterial({
      uniforms: { noche },
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: "varying vec3 vL; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vL=vec3(uv,length(p.xyz)); gl_Position=projectionMatrix*p; }",
      fragmentShader: `uniform float noche; varying vec3 vL;
void main(){
 float x=smoothstep(0.,.3,vL.x)*smoothstep(1.,.7,vL.x), k=x*(1.-smoothstep(.0,1.,vL.y))/(1.+3.*vL.y*vL.y);
 gl_FragColor=vec4(vec3(1.,.82,.58)*k*noche*.2*(1.-smoothstep(90.,150.,vL.z)),1.);
}`,
    });
    const m = new T.Mesh(geo, luzVereda);
    m.name = "luz de locales";
    m.renderOrder = 6; // encima de la sombra del pie de las paredes, que la tapaba
    Object.defineProperty(m, "visible", { get: () => cine.on && noche.value > 0.05, set() {} });
    malla.add(m);
    m.updateMatrixWorld(true);
  };
  return malla;
}
