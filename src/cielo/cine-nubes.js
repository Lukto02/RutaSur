// Nubes de Ultra: cúmulos recorridos de verdad (densidad, luz propia y sombra) en una lámina sobre la ciudad. Agente gráficos.
//
// Hacerlo en cada píxel del cielo costaría más que el resto del cuadro. Se pinta el cielo entero en una imagen (proyección octaédrica
// de la mitad de arriba), de a una franja por cuadro; terminada, el cielo pasa de la anterior a la nueva durante la vuelta que sigue.
// Entre una y otra las nubes se corrieron menos de un píxel de la imagen: se mueven parejas y no titilan. En la imagen va cuánto sol
// y cuánto cielo recibe cada punto, no el color: la hora y el clima cambian el color al instante.
import * as T from "three";
import { conCine } from "../graficos/cine.js";

const LADO = 1280,
  FRANJAS = 24;
const vertexShader = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
// Ruido que se repite sin costura: r, manchas grandes (Perlin de cinco octavas); g, bollos (Worley); b, bollos chicos.
const ruidoShader = `
varying vec2 vUv;
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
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
  float w=worley(vUv*8.,8.)*.6+worley(vUv*16.,16.)*.27+worley(vUv*32.,32.)*.13;
  float c=worley(vUv*16.,16.)*.55+worley(vUv*32.,32.)*.3+worley(vUv*64.,64.)*.15;
  gl_FragColor=vec4(clamp(p*1.25+.5,0.,1.),w,c,1.);
}`;
// Bollos con volumen (64 cortes de 64x64, una vez): r, gordos; g, chicos.
const bollosShader = `
uniform float corte;
varying vec2 vUv;
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float w3(vec3 p, float n){
  p*=n; vec3 i=floor(p),f=p-i; float d=1.;
  for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 o=vec3(x,y,z),r=o+h3(mod(i+o,n)+n*5.3)-f; d=min(d,dot(r,r)); }
  return 1.-sqrt(d);
}
void main(){
  vec3 p=vec3(vUv,corte);
  float a=w3(p,4.),b=w3(p,8.),c=w3(p,16.);
  gl_FragColor=vec4(a*.6+b*.28+c*.12,b*.6+c*.4,0.,1.);
}`;
const nubesShader = `
uniform sampler2D ruido;
uniform highp sampler3D bultos;
uniform vec3 solW;
uniform vec2 viento;
uniform float cubierto;
varying vec2 vUv;
const float R=3e5,H0=1200.,H1=2500.;
float alto(vec3 p){ return p.y+dot(p.xz,p.xz)/(2.*R); }
float densidad(vec3 p, bool fino){
  float h=(alto(p)-H0)/(H1-H0);
  if(h<0.||h>1.) return 0.;
  vec2 q=p.xz+viento+h*vec2(260.,120.);
  float grande=textureLod(ruido,q/9500.,0.).r,b=textureLod(ruido,q/31000.+.37,0.).r;
  // Panza plana y copa: cuanto más tapado el lugar, más alta la nube.
  float lugar=grande*.7+b*.3-mix(.58,.2,cubierto);
  if(lugar<=-.09) return 0.;
  // El borde también se mueve con la altura: si no, las paredes de la nube son rectas.
  vec3 P=vec3(q.x,p.y*1.25,q.y);
  float gordo=textureLod(bultos,P/3900.,0.).r;
  lugar+=(gordo-.5)*.32*(1.-cubierto*.6);
  if(lugar<=0.) return 0.;
  float c=min(lugar*5.5,1.),copa=mix(.22,1.,sqrt(c));
  float d=mix(c,1.,cubierto*.35)*1.25-smoothstep(copa*.45,copa,h)*1.25;
  d*=smoothstep(0.,.06,h);
  if(d<=0.) return 0.;
  // Los bollos comen más el borde que el centro. Con ruido plano las nubes eran columnas y desde abajo se veían como rayas.
  float e=(1.-gordo)*.55+(1.-textureLod(bultos,P.yzx/1500.,0.).r)*.85;
  if(fino) e+=(1.-textureLod(bultos,P.zxy/640.,0.).g)*.5; else e+=.22;
  return clamp((d-e*(1.1-.7*min(d,1.)))*2.6,0.,1.);
}
void main(){
  // Octaedro de la mitad de arriba.
  vec2 e=vUv*2.-1.,xz=vec2(e.x+e.y,e.x-e.y)*.5;
  vec3 D=normalize(vec3(xz.x,1.-abs(xz.x)-abs(xz.y),xz.y));
  gl_FragColor=vec4(0.);
  D.y=max(D.y,.004);
  float b=D.y*R,t0=sqrt(b*b+2.*R*H0)-b,t1=sqrt(b*b+2.*R*H1)-b;
  t1=min(t1,t0+9000.);
  if(t0>60000.) return;
  const int N=64;
  float paso=(t1-t0)/float(N),azar=.5+.4*(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5),tr=1.;
  float mu=dot(D,solW),sun=0.,cie=0.;
  vec3 S=normalize(vec3(solW.x,max(solW.y,.08),solW.z));
  // Borde de plata: adelante del sol la nube brilla.
  float fase=.62+1.1*pow(max(mu,0.),12.)+.35*mu*mu;
  for(int i=0;i<N;i++){
    vec3 p=D*(t0+paso*(float(i)+azar));
    float d=densidad(p,true);
    if(d>.004){
      float so=0.;
      for(int j=1;j<=4;j++){ float l=70.*float(j*j); so+=densidad(p+S*l,j<3)*float(2*j-1)*70.; }
      float h=(alto(p)-H0)/(H1-H0);
      // Dos exponenciales: la luz que rebota adentro llega más hondo que la directa.
      float luz=max(exp(-so*.012),.38*exp(-so*.0028))*mix(1.,1.-exp(-d*9.),.35);
      float a=1.-exp(-d*paso*.0085);
      sun+=tr*a*luz*fase;
      // Con el cielo cerrado, panzas más y menos oscuras.
      cie+=tr*a*mix(.45,1.,h)*mix(1.,.45+1.1*textureLod(ruido,(p.xz+viento)/8500.,0.).r,cubierto);
      tr*=1.-a;
      if(tr<.02) break;
    }
  }
  // Lejos se pierden en la bruma.
  float lejos=exp(-t0/26000.)*smoothstep(.004,.05,D.y),op=(1.-tr)*lejos;
  gl_FragColor=vec4(sun*lejos*.5,cie*lejos,0.,op);
}`;

export const nubesUniforms = {
  nubeA: { value: null },
  nubeB: { value: null },
  nubeMezcla: { value: 0 },
  nubeSol: { value: new T.Vector3(1, 1, 1) },
  nubeCielo: { value: new T.Vector3(0.5, 0.5, 0.5) },
  solTinte: { value: new T.Vector3(1, 1, 1) },
  hayNubes: { value: 0 },
  // Al hornear lo que se refleja (daylight.js, SkyEnv): es también la luz de la sombra, y con las nubes rosadas todo quedaba violeta.
  nubeGris: { value: 0 },
};
/** El cielo de main.js con estas nubes en lugar de las de la foto y más resplandor alrededor del sol. Sólo en Ultra. */
export function cieloCine(material) {
  return conCine(
    material,
    (shader) => {
      Object.assign(shader.uniforms, nubesUniforms);
      const fs = shader.fragmentShader,
        a = fs.indexOf("#if CLOUDS"),
        b = fs.indexOf("#endif", a);
      if (a < 0 || b < 0) return console.warn("nubes: cambió el cielo de main.js");
      shader.fragmentShader =
        `uniform sampler2D nubeA, nubeB;
uniform float nubeMezcla, hayNubes, nubeGris;
uniform vec3 nubeSol, nubeCielo, solTinte;
` +
        fs.slice(0, a) +
        `// El azul puro del degradé quedaba de dibujo con la curva de cine: algo más claro y con menos color, como a través del aire.
  c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722)))*vec3(.95,1.02,1.12),.34*solTinte.z)*1.08;
  // El resplandor del sol, de su color: al atardecer era blanco.
  c=max(c+brillo*(solTinte-1.),vec3(0.));
  // Con el sol bajo el horizonte se enciende hacia ese lado.
  c+=horizon*vec3(1.,.8,.55)*.55*pow(mu,3.)*exp(-h*5.);
  if(hayNubes>0.&&n.y>0.){
    vec2 q=n.xz/(abs(n.x)+n.y+abs(n.z));
    vec2 uv=vec2(q.x+q.y,q.x-q.y)*.5+.5;
    vec4 N=mix(texture2D(nubeA,uv),texture2D(nubeB,uv),nubeMezcla)*hayNubes;
    vec3 nc=nubeSol*N.r*2.+nubeCielo*N.g;
    c=c*(1.-N.a)+mix(nc,vec3(dot(nc,vec3(.2126,.7152,.0722))),nubeGris);
  }
 ` +
        fs.slice(b + 6);
    },
    "nubes",
  );
}

export class Nubes {
  constructor(renderer) {
    this.renderer = renderer;
    const rt = (n, o) => new T.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: false, ...o });
    this.ruido = rt(512, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping });
    this.bultos = new T.WebGL3DRenderTarget(64, 64, 64, { depthBuffer: false });
    const b = this.bultos.texture;
    b.minFilter = b.magFilter = T.LinearFilter;
    b.wrapS = b.wrapT = b.wrapR = T.RepeatWrapping;
    this.tres = [0, 1, 2].map(() => rt(LADO));
    const m = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    this.mRuido = m(ruidoShader, {});
    this.mBollos = m(bollosShader, { corte: { value: 0 } });
    this.m = m(nubesShader, {
      ruido: { value: this.ruido.texture },
      bultos: { value: b },
      solW: { value: new T.Vector3(0, 1, 0) },
      viento: { value: new T.Vector2() },
      cubierto: { value: 0 },
    });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.m);
    this.quad.frustumCulled = false;
    this.scene = new T.Scene().add(this.quad);
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.reinicia();
  }
  reinicia() {
    this.franja = 0;
    this.listas = 0; // imágenes completas
    this.hechoRuido = false;
    nubesUniforms.hayNubes.value = 0;
  }
  pases() {
    return [
      [this.mRuido, this.ruido],
      [this.mBollos, this.bultos],
      [this.m, this.tres[0]],
    ];
  }
  hora(light) {
    const u = nubesUniforms,
      cover = Math.max(0, Math.min(1, light.cover || 0)),
      s = light.sunColor,
      top = Math.max(s.r, s.g, s.b, 1e-4),
      c = light.cloud,
      sol = 1.55 * (1 - light.night) * (1 - 0.72 * cover);
    this.cubierto = cover;
    // Un salto de clima no espera el fundido lento.
    if (Math.abs(cover - (this.pintado ?? cover)) > 0.25) this.apuro = 2;
    this.dir = light.dir;
    u.nubeSol.value.set(c[0] * (0.35 + (0.65 * s.r) / top) * sol, c[1] * (0.35 + (0.65 * s.g) / top) * sol, c[2] * (0.35 + (0.65 * s.b) / top) * sol);
    u.solTinte.value.set(1, Math.min(1, s.g / top / 0.945), Math.min(1, s.b / top / 0.87));
    // La panza toma el color del cielo de abajo.
    const k = 0.34 + 0.6 * cover,
      n = light.night,
      z = light.sky.middle.map((v, i) => 0.45 * v + 0.55 * light.sky.horizon[i]);
    u.nubeCielo.value.set(...c.map((v, i) => (v * k * (i === 2 ? 1.06 : 1) + z[i] * 0.3) * (1 - n) + v * 1.15 * n));
    // Adentro de la niebla no se ven.
    this.niebla = light.fogDensity > 0.006 ? Math.max(0, 1 - (light.fogDensity - 0.006) / 0.008) : 1;
  }
  franjaDe(rt, k, n) {
    const y0 = Math.floor((LADO * k) / n),
      y1 = Math.floor((LADO * (k + 1)) / n);
    rt.scissorTest = true;
    rt.scissor.set(0, y0, LADO, y1 - y0);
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
  /** Una franja por cuadro (`tiempo` en segundos). Las dos primeras imágenes y los cambios bruscos, el triple de rápido. */
  update(tiempo) {
    if (!this.dir) return;
    if (!this.hechoRuido) {
      this.pinta(this.mRuido, this.ruido);
      for (let i = 0; i < 64; i++) {
        this.mBollos.uniforms.corte.value = (i + 0.5) / 64;
        this.pinta(this.mBollos, this.bultos, i);
      }
      this.hechoRuido = true;
      return;
    }
    const u = this.m.uniforms,
      apuro = this.listas < 2 || this.apuro > 0,
      n = nubesUniforms;
    if (this.franja === 0) {
      u.solW.value.copy(this.dir);
      u.viento.value.set(tiempo * 7, tiempo * 3);
      u.cubierto.value = this.pintado = this.cubierto;
    }
    for (let i = apuro ? 3 : 1; i-- && this.franja < FRANJAS; ) this.franjaDe(this.tres[2], this.franja++, FRANJAS);
    n.nubeMezcla.value = this.franja / FRANJAS;
    if (this.franja === FRANJAS) {
      // La nueva pasa a ser el destino del fundido; la más vieja, donde se pinta.
      const [a, b, c] = this.tres;
      this.tres = [b, c, a];
      this.franja = 0;
      this.listas++;
      if (this.apuro) this.apuro--;
      n.nubeA.value = (this.listas > 1 ? b : c).texture;
      n.nubeB.value = c.texture;
      n.nubeMezcla.value = 0;
    }
    n.hayNubes.value = this.listas ? Math.min(this.niebla, n.hayNubes.value + 0.05) : 0;
  }
  suelta() {
    this.ruido.dispose();
    this.bultos.dispose();
    for (const t of this.tres) t.dispose();
    this.reinicia();
  }
}
