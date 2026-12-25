// Las nubes, recorridas de verdad: densidad, luz propia y sombra. Qué nubes hay lo dice tipos-nubes.js.
//
// Hacerlo en cada píxel del cielo costaría más que el resto del cuadro. Se pinta el cielo entero en una imagen (proyección octaédrica de la
// mitad de arriba), de a una franja por cuadro; terminada, el cielo pasa de la anterior a la nueva en medio segundo. Mientras tanto las dos se
// corren con el viento en el sombreador del cielo (`corre`): se mueven parejas y el fundido no las duplica. En la imagen va cuánta luz recibe
// cada punto, no el color: la hora y el clima lo cambian al instante. r: sol; g: cielo; b: sol de las nubes altas, que se pone después; a: tapa.
import * as T from "three";
import { nubesDe, origenNubes } from "./tipos-nubes.js";

const vertexShader = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
const AZAR = `
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }`;
// El mapa del cielo visto desde arriba, que se repite sin costura. r: dónde hay cúmulos, uno por uno (la punta de cada paraboloide es lo que
// aguanta cada nube: con poco cielo cubierto quedan sólo las grandes); g: manchas grandes (Perlin); b: celdas (Worley); a: Perlin fino.
const mapaShader = `
varying vec2 vUv;
${AZAR}
float perlin(vec2 p, float n){
  vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
  #define GR(o) dot(normalize(h2(mod(i+o,n)+n*3.1)-.5+1e-4),f-o)
  return mix(mix(GR(vec2(0,0)),GR(vec2(1,0)),u.x),mix(GR(vec2(0,1)),GR(vec2(1,1)),u.x),u.y);
}
float worley(vec2 p, float n){
  vec2 i=floor(p),f=fract(p); float d=1.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y),r=o+h2(mod(i+o,n)+n*7.7)-f; d=min(d,dot(r,r)); }
  return 1.-sqrt(d);
}
void main(){
  float p=0.,a=.5,n=4.;
  for(int k=0;k<6;k++){ p+=a*perlin(vUv*n,n); a*=.5; n*=2.; }
  float fino=0.; a=.5; n=16.;
  for(int k=0;k<5;k++){ fino+=a*perlin(vUv*n,n); a*=.55; n*=2.; }
  float w=worley(vUv*16.,16.)*.6+worley(vUv*32.,32.)*.28+worley(vUv*64.,64.)*.12;
  // Los cúmulos: tres tamaños de celda, cada uno con su lugar, su radio y su fuerza. Van en grupos (perlin grande) con claros entre medio.
  float suma=0.,grupo=.5+1.1*perlin(vUv*3.,3.)+.5*perlin(vUv*7.,7.);
  for(int s=0;s<3;s++){
    float c=s==0?7.:s==1?13.:25.; vec2 q=vUv*c,i=floor(q),f=q-i;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec2 o=vec2(x,y),k=mod(i+o,c),z=h2(k+c*1.7),e=h2(k*1.31+c*5.1),d=o+.15+.7*z-f;
      // Ninguna es redonda: estirada para cualquier lado.
      float g=e.x*6.2832; d=vec2(cos(g)*d.x+sin(g)*d.y,cos(g)*d.y-sin(g)*d.x)*vec2(1.,1.25+.7*e.y);
      float punta=clamp(e.y*.8+grupo*.5-.17*float(s),0.,1.),v=punta-dot(d,d)*(2.6+1.6*z.y);
      suma+=exp(14.*(v-1.));
    }
  }
  gl_FragColor=vec4(clamp(1.+log(max(suma,1e-7))/14.,0.,1.),clamp(p*1.25+.5,0.,1.),w,clamp(fino*1.15+.5,0.,1.));
}`;
// Bollos con volumen (cortes de un cubo, una vez): r, gordos; g, chicos; b, hilachas.
const bollosShader = `
uniform float corte;
varying vec2 vUv;
${AZAR}
float w3(vec3 p, float n){
  p*=n; vec3 i=floor(p),f=p-i; float d=1.;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 o=vec3(x,y,z),r=o+h3(mod(i+o,n)+n*5.3)-f; d=min(d,dot(r,r)); }
  // Con la distancia al cuadrado cada bollo es redondo y las juntas, hondas, como en una coliflor. Con la distancia, eran púas.
  return clamp(1.25-1.35*d,0.,1.);
}
void main(){
  vec3 p=vec3(vUv,corte);
  float a=w3(p,4.),b=w3(p,8.),c=w3(p,16.);
  gl_FragColor=vec4(a*.62+b*.27+c*.11,b*.62+c*.38,c,1.);
}`;
const nubesShader = `
uniform sampler2D mapa;
uniform highp sampler3D bultos;
uniform vec3 solW;
uniform vec2 viento;
uniform float cumulo, torre, base, cirro, borrego, lente, manto, negro;
varying vec2 vUv;
const float R=1.2e6,PI=3.14159265;
float hash(vec2 p){ vec3 k=fract(vec3(p.xyx)*.1031); k+=dot(k,k.yzx+33.33); return fract((k.x+k.y)*k.z); }
float alto(vec3 p){ return p.y+dot(p.xz,p.xz)/(2.*R); }
// Hasta la capa a la altura H.
float hasta(float y,float H){ float b=y*R; return sqrt(b*b+2.*R*H)-b; }
float grosor;
// Cuánto cúmulo hay arriba de este punto del mapa (0 en el borde).
float lugar(vec2 q){ return textureLod(mapa,q/33000.,0.).r-mix(.94,.2,cumulo); }
// Mayor que cero, adentro. Un domo por nube, comido y abollado por los bollos: gordos arriba, hilachas en la panza y en el borde.
// lejos: metros al ojo; donde un paso ya salta por encima de los bollos chicos, no van: salían granos sueltos.
float forma(vec3 p,float hm,float lejos){
  vec2 q=p.xz+viento;
  float h=hm/grosor;
  vec3 P=vec3(q.x,hm*1.15,q.y);
  vec4 g=textureLod(bultos,P/2300.,0.);
  float l=lugar(q+(g.rg-.8)*vec2(620.,-560.));
  if(l<-.12) return l;
  // Los bollos sólo donde hay cuerpo: si no, quedaban pedacitos sueltos en el aire.
  float cuerpo=smoothstep(-.06,.16,l),f=l*3.1-h*(.55+.45*h)*(1.-.25*g.g);
  f+=(g.r-.84)*(.45+.6*cuerpo+.5*h);
  if(f<-.35) return f;
  float medio=1.-smoothstep(9000.,24000.,lejos);
  vec4 c=vec4(.82);
  if(medio>0.){
    c=mix(c,textureLod(bultos,P.yzx/820.,0.),medio);
    f+=(c.r-.84)*(.2+.5*cuerpo);
  }
  if(lejos<8000.) f+=(textureLod(bultos,P.zxy/270.+.31,0.).r-.84)*(1.-smoothstep(3000.,8000.,lejos))*(.04+.24*cuerpo*smoothstep(0.,.22,h));
  // La panza es chata (ahí se condensa) y el borde de abajo se deshace.
  return min(f,(hm-15.-110.*(1.-c.g))/170.);
}
vec2 altas(vec3 D,vec3 S,inout float tapa){
  // x: sol; y: cielo. De lejos a cerca.
  float mu=max(dot(D,S),0.),sol=0.,cie=0.;
  if(cirro>.01){
    float t=hasta(D.y,9000.); vec2 q=(D.xz*t+viento*7.5)/42000.;
    // Velos con mechones suaves, apenas curvos. Con la curva fuerte y las hebras recortadas salían rulos, como pelo peinado o mármol.
    q=mat2(.86,-.51,.51,.86)*q; float w=texture2D(mapa,q*.22).g-.5,w2=texture2D(mapa,q*.6+.4).g-.5;
    vec2 s=vec2(q.x*.42,q.y*1.15+w*.15+w2*.05);
    float zona=smoothstep(.62-.42*cirro,1.02-.3*cirro,texture2D(mapa,q*.55+.31).g+.25*texture2D(mapa,q*1.7).g);
    float hebra=texture2D(mapa,s).g*.45+texture2D(mapa,s*vec2(1.3,2.7)+.2).g*.3+texture2D(mapa,s*vec2(2.1,5.3)+.6).a*.25;
    float roto=smoothstep(.3,.7,texture2D(mapa,q*1.9+.13).g*.6+texture2D(mapa,q*5.3).a*.4);
    float a=zona*(.16+.84*smoothstep(.36,.86,hebra)*(.3+.7*roto))*.62*cirro*exp(-t/160000.);
    sol+=a*(.8+1.2*pow(mu,10.)); cie+=a*.5; tapa=1.-(1.-tapa)*(1.-a);
  }
  if(borrego>.01){
    float t=hasta(D.y,4600.); vec2 p=D.xz*t+viento*3.8,q=p/11000.;
    // En filas onduladas, a grupos.
    vec2 w=(texture2D(mapa,q*.4).ga-.5); q+=w*.11;
    float zona=smoothstep(.72-.45*borrego,1.-.35*borrego,texture2D(mapa,q*.21+.6).g+.18*texture2D(mapa,q*.9).g),c=texture2D(mapa,q*vec2(1.,1.35)).b;
    vec2 d=normalize(S.xz+1e-4)*.012;
    float o=texture2D(mapa,q*vec2(1.,1.35)+d).b,fino=texture2D(mapa,q*4.).a;
    float a=zona*smoothstep(.5,.78,c+(fino-.5)*.35)*.86*exp(-t/70000.);
    float s=clamp(.72+(c-o)*2.2,.35,1.15);
    sol=sol*(1.-a)+a*s*(.85+.7*pow(mu,8.)); cie=cie*(1.-a)+a*.55; tapa=1.-(1.-tapa)*(1.-a);
  }
  if(lente>.01){
    // Lenticulares: platos lisos y apilados donde el aire que cruzó la cordillera sube. Elipsoides: el corte es exacto.
    float H=4300.,t=hasta(D.y,H); vec2 c0=floor((D.xz*t+viento*3.5)/12000.);
    for(int k=0;k<9;k++){
      vec2 c=c0+vec2(k%3-1,k/3-1); float e=hash(c+7.3),g=hash(c*1.7+2.1),z=hash(c*2.3+9.);
      if(e>.06+.4*lente) continue;
      vec2 m=(c+.28+.44*vec2(g,z))*12000.-viento*3.5;
      for(int j=0;j<3;j++){
        float fj=float(j); if(fj>g*3.4) break;
        // El borde ondula: con elipses justas parecían platos voladores.
        float onda=.72+.56*texture2D(mapa,(D.xz*t+viento*3.5)/19000.+fj*.07).g;
        vec3 r=vec3(1100.+1500.*z,190.+150.*g,2600.+3600.*fract(e*37.))*vec3(1.-.22*fj,1.-.12*fj,1.-.2*fj)*vec3(onda,1.,onda);
        float d2=dot(m,m);
        vec3 C=vec3(m.x+fj*(300.*z-60.),H+500.*z+fj*r.y*1.6-d2/(2.*R),m.y+fj*700.*(fract(e*91.)-.5)),o=-C/r,d=D/r;
        float A=dot(d,d),B=dot(o,d),q=B*B-A*(dot(o,o)-1.);
        if(q<=0.) continue;
        float s=sqrt(q),t1=(-B-s)/A,l=2.*s/A; if(t1<0.) continue;
        vec3 p=D*t1; vec2 u=(p.xz+viento*3.5);
        // Vetas finas a lo largo, como madera cepillada.
        float veta=texture2D(mapa,vec2(u.x/2600.,u.y/21000.)).a;
        vec3 N=normalize((p-C)/(r*r));
        float a=(1.-exp(-l/(260.+700.*veta)))*smoothstep(0.,.55,q/A)*exp(-t1/80000.);
        // Son finas: la luz las atraviesa y la panza queda gris perla.
        float luz=clamp(.78+.42*dot(N,S),0.,1.15)*(.82+.3*veta)+.5*pow(mu,6.)*(1.-a);
        sol=sol*(1.-a)+a*luz; cie=cie*(1.-a)+a*(.62+.3*N.y); tapa=1.-(1.-tapa)*(1.-a);
      }
    }
  }
  return vec2(sol,cie);
}
void main(){
  // Octaedro de la mitad de arriba.
  vec2 e=vUv*2.-1.,xz=vec2(e.x+e.y,e.x-e.y)*.5;
  vec3 D=normalize(vec3(xz.x,1.-abs(xz.x)-abs(xz.y),xz.y));
  D.y=max(D.y,.004);
  vec3 S=normalize(vec3(solW.x,max(solW.y,.05),solW.z));
  float mu=dot(D,S),tapa=0.,bruma=smoothstep(.004,.05,D.y);
  vec2 A=altas(D,S,tapa)*bruma; tapa*=bruma;
  float sol=0.,cie=A.y,b=A.x;
  if(manto>.01){
    // La capa cerrada: gris, con panzas más y menos gruesas y rollos; de tormenta, más contraste y bolsas que cuelgan.
    float t=hasta(D.y,base+250.); vec2 p=D.xz*t+viento,q=p/21000.;
    vec2 w=vec2(texture2D(mapa,q*.4).g,texture2D(mapa,q*.4+.5).g)-.5;
    q+=w*vec2(.05,.035);
    float gr=texture2D(mapa,q).g*.6+texture2D(mapa,q*3.1+.2).g*.28+texture2D(mapa,q*2.3).a*.24-.06,bolsa=texture2D(mapa,q*1.9).b;
    float hueco=smoothstep(1.02-1.1*manto,1.32-1.1*manto,gr+.28);
    float luz=mix(1.18,.62,smoothstep(.25,.78,gr))-negro*(.3*smoothstep(.45,.85,bolsa)+.25*smoothstep(.3,.7,gr));
    // Hacia el sol se adivina el disco detrás.
    luz*=(1.+.35*pow(max(mu,0.),5.)*(1.-negro))*(1.-.3*negro);
    float lejos=exp(-t/60000.); luz=mix(1.,luz,lejos);
    float a=manto*hueco*bruma;
    cie=cie*(1.-a)+a*luz; b*=1.-a; tapa=1.-(1.-tapa)*(1.-a);
  }
  if(cumulo>.02){
    grosor=mix(420.,2600.,torre*torre);
    float t0=hasta(D.y,base),t1=min(hasta(D.y,base+grosor*1.45),t0+mix(9000.,17000.,torre));
    if(t0<65000.){
      float t=t0,salto=0.,fino=0.,tr=1.,s=0.,c=0.,azar=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      // Tres rebotes: la luz que da vueltas adentro llega más hondo y sale más pareja que la directa.
      vec3 g=vec3(.62,.3,.1),fase=(1.-g*g)/pow(1.+g*g-2.*g*mu,vec3(1.5))*vec3(.62,.8,.95)+vec3(.1,.08,.05);
      fase=min(fase,vec3(3.2,1.8,1.2));
      for(int i=0;i<PASOS;i++){
        float corto=max(34.,t*.0085);
        vec3 p=D*(t+corto*azar);
        float hm=alto(p)-base,f=forma(p,hm,t);
        if(f<=0.){ salto=fino>0.?corto:corto*clamp(1.+(-f)*9.,1.,6.); fino-=1.; t+=salto; if(t>t1) break; continue; }
        // Entró de un salto largo: vuelve atrás y busca el borde de a pasos cortos.
        if(salto>corto*1.3){ t-=salto-corto; fino=ceil(salto/corto); salto=0.; continue; }
        salto=0.;
        float d=min(f*5.5,1.),so=0.;
        for(int j=1;j<=5;j++){ float l=26.*float(j*j)*mix(1.,1.5,torre); vec3 q=p+S*l; so+=clamp(forma(q,alto(q)-base,j<3?t:max(t,8000.))*5.5,0.,1.)*26.*float(2*j-1)*mix(1.,1.5,torre); }
        float h=clamp(hm/grosor,0.,1.);
        vec3 pasa=exp(-so*vec3(.017,.0058,.0014))*vec3(.62,.36,.2);
        float luz=dot(pasa,fase)*mix(1.,1.-exp(-f*7.),.42);
        float a=1.-exp(-d*corto*.03);
        s+=tr*a*luz;
        // Arriba ve todo el cielo; la panza, sólo el piso.
        c+=tr*a*mix(.34,1.,smoothstep(0.,.75,h))*mix(1.,.8,d)*(1.-.35*negro);
        tr*=1.-a;
        if(tr<.015){ tr=0.; break; }
        t+=corto; if(t>t1) break;
      }
      // Lejos se pierden en la bruma.
      float lejos=exp(-t0/34000.)*bruma,o=(1.-tr)*lejos;
      sol=s*lejos; cie=cie*(1.-o)+c*lejos; b*=1.-o; tapa=1.-(1.-tapa)*(1.-o);
    }
  }
  gl_FragColor=vec4(sol*.5,cie*.6,b*.5,tapa);
}`;

export const nubesUniforms = {
  nubeA: { value: null },
  nubeB: { value: null },
  nubeMezcla: { value: 0 },
  nubeCorre: { value: new T.Vector4() },
  nubeSol: { value: new T.Vector3(1, 1, 1) },
  nubeCielo: { value: new T.Vector3(0.5, 0.5, 0.5) },
  nubeAlta: { value: new T.Vector3(1, 1, 1) },
  // La ciudad de abajo, de noche.
  nubeCiudad: { value: new T.Vector3() },
  hayNubes: { value: 0 },
};
/** nubesHacia(n): las nubes que se ven hacia n, sin color. nubesColor(N): su luz, ya multiplicada por lo que tapan. */
export const NUBES_GLSL = `
uniform sampler2D nubeA, nubeB; uniform float nubeMezcla, hayNubes; uniform vec4 nubeCorre; uniform vec3 nubeSol, nubeCielo, nubeAlta, nubeCiudad;
vec4 nubeLee(sampler2D t,vec3 n,vec2 corre){
  n.xz+=corre*max(n.y,.02); n=n/(abs(n.x)+n.y+abs(n.z));
  return textureLod(t,vec2(n.x+n.z,n.x-n.z)*.5+.5,0.);
}
vec4 nubesHacia(vec3 n){
  if(hayNubes<=0.||n.y<=0.) return vec4(0.);
  vec4 N=nubeLee(nubeA,n,nubeCorre.xy);
  if(nubeMezcla>0.) N=mix(N,nubeLee(nubeB,n,nubeCorre.zw),nubeMezcla);
  return N*hayNubes;
}
vec3 nubesColor(vec4 N){ return nubeSol*N.r*2.+nubeCielo*N.g*1.6667+nubeAlta*N.b*2.+nubeCiudad*max(N.a-N.g*1.1,0.); }
`;

const rt = (n, o) => new T.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: false, ...o });
const mezcla = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// Por perfil (graficos.js, `nubes`): lado de la imagen, en cuántos cuadros se pinta y pasos por rayo.
export const CALIDAD = [
  { lado: 640, franjas: 40, pasos: 40 },
  { lado: 1024, franjas: 56, pasos: 56 },
  { lado: 1536, franjas: 72, pasos: 80 },
  { lado: 2048, franjas: 72, pasos: 110 },
];
/** Cuál le toca a un perfil: la misma escala que la distancia de dibujo. */
export const calidadDe = (g) => (g.cine ? 3 : g.limite >= 1100 ? 2 : g.limite >= 800 ? 1 : 0);
const CUBO = 64,
  FUNDE = 0.5;
export class Nubes {
  constructor(renderer, calidad = 2) {
    this.renderer = renderer;

    this.mapa = rt(512, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    this.bultos = new T.WebGL3DRenderTarget(CUBO, CUBO, CUBO, { depthBuffer: false });
    const b = this.bultos.texture;
    b.minFilter = b.magFilter = T.LinearFilter;
    b.wrapS = b.wrapT = b.wrapR = T.RepeatWrapping;
    const m = (fragmentShader, uniforms, defines) => new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
    this.mMapa = m(mapaShader, {});
    this.mBollos = m(bollosShader, { corte: { value: 0 } });
    const u = { mapa: { value: this.mapa.texture }, bultos: { value: b }, solW: { value: new T.Vector3(0, 1, 0) }, viento: { value: new T.Vector2() } };
    for (const k of ["cumulo", "torre", "base", "cirro", "borrego", "lente", "manto", "negro"]) u[k] = { value: 0 };
    this.m = m(nubesShader, u, { PASOS: 0 });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.m);
    this.quad.frustumCulled = false;
    this.scene = new T.Scene().add(this.quad);
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // Lo que hay y lo que habrá (tipos-nubes.js); dónde va el viento, en metros.
    this.tipo = null;
    this.va = [0, 0];
    this.corte = 0; // de los bollos: se hacen una sola vez
    this.mira = 0;
    this.ajusta(calidad);
  }
  /** Al cambiar de perfil: otra imagen y otra cantidad de pasos. */
  ajusta(calidad) {
    if (calidad === this.calidad) return;
    this.calidad = calidad;
    this.q = CALIDAD[calidad];
    this.dos?.forEach((t) => t.dispose());
    this.dos = [0, 1].map(() => rt(this.q.lado));
    this.m.defines.PASOS = this.q.pasos;
    this.m.needsUpdate = true;
    this.reinicia();
    this.compila();
  }
  /** Los programas, sin trabar el cuadro: hasta que están, cielo limpio. */
  compila() {
    const r = this.renderer,
      vez = (this.vez = (this.vez || 0) + 1);
    this.lista = !r.compileAsync;
    if (this.lista) return;
    const antes = r.getRenderTarget(),
      van = this.pases().map(([m, rt]) => {
        this.quad.material = m;
        r.setRenderTarget(rt);
        return r.compileAsync(this.scene, this.camera);
      });
    r.setRenderTarget(antes);
    Promise.all(van).then(() => vez === this.vez && (this.lista = true), () => (this.lista = true));
  }
  reinicia() {
    this.franja = 0;
    this.listas = 0; // imágenes completas
    this.funde = 0;
    this.apuro = 0;
    this.de = [null, null]; // dónde estaba el viento, y a qué altura las nubes, en cada imagen
    nubesUniforms.hayNubes.value = 0;
  }
  pases() {
    return [
      [this.mMapa, this.mapa],
      [this.mBollos, this.bultos],
      [this.m, this.dos[0]],
    ];
  }
  /** El color de las nubes a esta hora y con este tiempo (daylight.js y overcast de rain.js). ciudad: 0 a 1, cuánta luz sube de abajo. */
  hora(light, ciudad = 0) {
    const u = nubesUniforms,
      cover = Math.max(0, Math.min(1, light.cover || 0)),
      s = light.sunColor,
      top = Math.max(s.r, s.g, s.b, 1e-4),
      sun = [s.r / top, s.g / top, s.b / top],
      n = light.night,
      up = light.dir.y,
      c = light.cloud;
    this.dir = light.dir;
    // Del ocaso para acá la luz directa se apaga de a poco: primero en las de abajo; a las altas todavía les da, cada vez más coloradas.
    const baja = Math.max(0, Math.min(1, (up + 0.03) / 0.16)),
      alta = Math.max(0, Math.min(1, (up + 0.13) / 0.17)),
      sol = 1.36 * baja * baja * (3 - 2 * baja) * (1 - 0.92 * cover);
    u.nubeSol.value.set(...sun.map((v, i) => c[i] ** 0.35 * v * sol));
    const rojo = Math.max(0, Math.min(1, 1 - (up + 0.02) / 0.2)),
      arriba = mezcla([1.05, 1.03, 1], [1.25, 0.5, 0.3], rojo * rojo * (3 - 2 * rojo));
    // La luz que llega de todo el cielo: la panza toma el color del horizonte.
    const z = light.sky.middle.map((v, i) => 0.5 * v + 0.4 * light.sky.horizon[i] + 0.1 * light.sky.zenith[i]),
      gris = 0.2126 * z[0] + 0.7152 * z[1] + 0.0722 * z[2],
      k = 0.26 + 0.34 * cover,
      oscura = 1 - 0.42 * (this.tipo?.negro || 0);
    u.nubeCielo.value.set(...c.map((v, i) => ((v * k + (0.5 * z[i] + 0.5 * gris) * 0.72) * (1 - n) + v * (1.05 - 0.25 * cover) * n) * oscura));
    u.nubeAlta.value.set(...arriba.map((v, i) => v * 0.98 * alta * alta * (3 - 2 * alta) * (1 - 0.6 * cover) + c[i] * 0.35 * n));
    u.nubeCiudad.value.set(0.075, 0.046, 0.024).multiplyScalar(n * ciudad);
    // Adentro de la niebla no se ven.
    this.niebla = light.fogDensity > 0.006 ? Math.max(0, 1 - (light.fogDensity - 0.006) / 0.008) : 1;
  }
  /** Qué nubes hay (nubesDe). Un salto, de un viaje o del menú, no espera la vuelta lenta. */
  pon(tipo) {
    const p = this.pintado;
    this.tipo = tipo;
    if (p && Math.abs(p.manto - tipo.manto) + Math.abs(p.cumulo - tipo.cumulo) + Math.abs(p.cirro - tipo.cirro) + Math.abs(p.lente - tipo.lente) > 0.35) this.apuro = Math.max(this.apuro, 1);
  }
  franjaDe(rt, k, n) {
    const L = this.q.lado,
      y0 = Math.floor((L * k) / n),
      y1 = Math.floor((L * (k + 1)) / n);
    rt.scissorTest = true;
    rt.scissor.set(0, y0, L, y1 - y0);
    this.pinta(this.m, rt);
  }
  pinta(m, rt, capa = 0) {
    const r = this.renderer,
      antes = r.getRenderTarget();
    this.quad.material = m;
    r.setRenderTarget(rt, capa);
    r.render(this.scene, this.camera);
    r.setRenderTarget(antes);
  }
  /** En cada cuadro (main.js). clima: el de clima.js; ajustes: los del perfil (graficos.js). */
  cuadro(dt, { light, ajustes, clima, hora, lugar, ciudad = 0 }) {
    this.ajusta(calidadDe(ajustes));
    // Qué nubes tocan cambia despacio: con mirarlo dos veces por segundo alcanza. Con el reloj parado, también al cambiar el tiempo.
    if ((this.mira -= dt || 0.02) <= 0) {
      this.mira = 0.5;
      // Al empezar y al viajar a otra ciudad, otro pedazo de cielo; manejando, el mismo, que corre con el viento.
      const l = this.lugar;
      if (!l || Math.hypot(l[0] - lugar.lat, l[1] - lugar.lon) > 0.3) {
        this.va = origenNubes(lugar.lat, lugar.lon);
        if (l) this.reinicia();
      }
      this.lugar = [lugar.lat, lugar.lon];
      this.pon(nubesDe({ ...lugar, mes: lugar.mes + 0.5, alto: clima.alto || 0, hora, aire: clima.aire, estado: clima.weather.state }));
    }
    if (this.luz !== light || Math.abs(ciudad - this.ciudad) > 0.05) this.hora((this.luz = light), (this.ciudad = ciudad));
    this.update(dt, clima.soplo);
  }
  /** Una franja por cuadro. soplo: el viento, m/s [x, z]. Las primeras y los cambios bruscos, seis veces más rápido. */
  update(dt, soplo = null) {
    if (!this.dir || !this.tipo || !this.lista) return;
    // Arriba siempre corre algo de viento, y más que abajo.
    const v = soplo ? [5 + 1.6 * soplo[0], 2 + 1.6 * soplo[1]] : [6.5, 2.6];
    // Lo que las nubes van para un lado, el mapa se lee del otro.
    this.va = [this.va[0] - v[0] * dt, this.va[1] - v[1] * dt];
    if (this.corte < CUBO) {
      if (!this.corte) this.pinta(this.mMapa, this.mapa);
      for (let i = 0; i < 16 && this.corte < CUBO; i++) {
        this.mBollos.uniforms.corte.value = (this.corte + 0.5) / CUBO;
        this.pinta(this.mBollos, this.bultos, this.corte++);
      }
      return;
    }
    const u = this.m.uniforms,
      n = nubesUniforms,
      { franjas } = this.q,
      rapido = this.listas < 1 || this.apuro > 0;
    if (this.funde > 0) {
      // Mientras una pasa a la otra no se pinta: son las dos únicas imágenes.
      this.funde = Math.max(0, this.funde - dt);
      n.nubeMezcla.value = 1 - this.funde / FUNDE;
      if (!this.funde) {
        this.dos.reverse();
        this.de.reverse();
        n.nubeMezcla.value = 0;
      }
    } else {
      if (this.franja === 0) {
        u.solW.value.copy(this.dir);
        u.viento.value.set(...this.va);
        for (const k in this.tipo) if (u[k]) u[k].value = this.tipo[k];
        this.pintado = this.tipo;
      }
      for (let i = rapido ? 6 : 1; i-- && this.franja < franjas; ) this.franjaDe(this.dos[1], this.franja++, franjas);
      if (this.franja === franjas) {
        this.franja = 0;
        this.de[1] = [u.viento.value.x, u.viento.value.y, u.base.value];
        if (this.apuro) this.apuro--;
        if (this.listas++) this.funde = FUNDE;
        else {
          this.dos.reverse();
          this.de.reverse();
          this.alListas?.(); // la primera: lo que reflejan los autos se hizo sin nubes
        }
      }
    }
    n.nubeA.value = this.dos[0].texture;
    n.nubeB.value = this.dos[1].texture;
    const corre = (d) => (d ? [(this.va[0] - d[0]) / d[2], (this.va[1] - d[1]) / d[2]] : [0, 0]);
    n.nubeCorre.value.set(...corre(this.de[0]), ...corre(this.de[1]));
    n.hayNubes.value = this.listas ? Math.min(this.niebla, n.hayNubes.value + 0.05) : 0;
  }

}
