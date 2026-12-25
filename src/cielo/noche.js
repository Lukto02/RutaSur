// El cielo de noche: 3.600 estrellas en su lugar (survey/estrellas.py), la Vía Láctea y la luna con su fase. Va colgado del domo del cielo, así que
// sigue a la cámara. Las luces de una ciudad apagan las débiles y la Vía Láctea; las nubes tapan. De día sólo se dibuja la luna.
import * as T from "three";
import { dias, fase, girar, giro, lunaEcuatorial, solEcuatorial } from "./astros.js";
import { NUBES_GLSL, nubesUniforms } from "./nubes-volumen.js";

const R = 1990;
// Lo que dejan pasar las nubes hacia n.
const TAPA = `${NUBES_GLSL} uniform float cubierto;
 float pasa(vec3 n){ return (1.-cubierto)*(1.-nubesHacia(n).a)*smoothstep(.0,.14,n.y); }`;
const FIN = "#include <tonemapping_fragment>\n #include <colorspace_fragment>";

export class Noche {
  constructor(sky) {
    const u = (this.u = { ...nubesUniforms, ruidoN: { value: null }, cubierto: { value: 0 }, noche: { value: 0 }, ciudad: { value: 0 }, giro: { value: new T.Matrix3() }, reloj: { value: 0 }, pix: { value: 1 }, luna: { value: new T.Vector3() }, sol: { value: new T.Vector3() } });
    const material = (o) => new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, uniforms: u, ...o });
    this.grupo = new T.Group();
    // Vía Láctea: una esfera con la banda galáctica, el bulbo hacia Sagitario y la grieta oscura del medio.
    const via = (this.via = new T.Mesh(new T.SphereGeometry(R + 20, 24, 16), material({
      side: T.BackSide,
      vertexShader: "varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `${TAPA}
 uniform sampler2D ruidoN; uniform mat3 giro; uniform float noche, ciudad; varying vec3 ray;
 void main(){
  vec3 n=normalize(ray); if(n.y<0.) discard;
  vec3 e=n*giro; // la traspuesta: del lugar a ecuatorial
  float b=dot(e,vec3(-.8677,-.1981,.4560)); if(abs(b)>.5) discard;
  vec3 C=vec3(-.0549,-.8734,-.4838),L=cross(vec3(-.8677,-.1981,.4560),C);
  float l=atan(dot(e,L),dot(e,C)),u=l*.15915494,cen=exp(-l*l*.9);
  // Dos lecturas del mismo ruido: grumos grandes y polvo. u da vueltas enteras, no hay costura.
  float g=textureLod(ruidoN,vec2(u*3.,b*.55+.2),1.).g,p=textureLod(ruidoN,vec2(u*2.,b*.9+.55),1.5).r;
  float banda=exp(-b*b/(.012+.03*cen))*(.3+.9*cen)*(.45+1.1*g);
  float grieta=exp(-pow(b-.03-.06*(p-.5),2.)/.0016)*(.25+.6*smoothstep(1.9,.2,abs(l)));
  float v=banda*(1.-min(.85,grieta*1.4*p));
  gl_FragColor=vec4(mix(vec3(.62,.72,1.),vec3(1.,.87,.7),cen*.7)*v*.036*noche*(1.-ciudad)*pasa(n),1.);
  ${FIN}
 }` })));
    this.grupo.add(via);
    // La luna: un disco que se sombrea como esfera con el sol de verdad. Algo más grande que la real (0,8° en vez de 0,5), como en las películas.
    const luna = (this.luna = new T.Mesh(new T.PlaneGeometry(2, 2), material({
      side: T.DoubleSide,
      vertexShader: `uniform vec3 luna; varying vec2 q; varying vec3 A,B; varying float ve; ${TAPA}
 void main(){ q=position.xy*5.; A=normalize(cross(vec3(0.,1.,0.),luna)); B=cross(luna,A); ve=pasa(luna);
  gl_Position=projectionMatrix*modelViewMatrix*vec4((luna+(A*position.x+B*position.y)*.035)*${R}.,1.); }`,
      fragmentShader: `uniform vec3 sol,luna; uniform sampler2D ruidoN; uniform float noche; varying vec2 q; varying vec3 A,B; varying float ve;
 void main(){
  float r=length(q),w=max(fwidth(r),1e-4),c=0.;
  if(r<1.+w){
   vec3 s=A*q.x+B*q.y-luna*sqrt(max(0.,1.-r*r));
   float mar=smoothstep(.42,.6,texture2D(ruidoN,q*.11+.37).r),cr=texture2D(ruidoN,q*.35).g;
   c=smoothstep(-.02,.22,dot(s,sol))*(1.-.42*mar)*(.85+.3*cr)*smoothstep(1.+w,1.-w,r)*mix(.35,1.5,noche);
  }
  // Halo: cuánto brilla depende de la fase.
  float f=.5-.5*dot(luna,sol);
  c+=noche*f*f*(.05*exp(-r*1.1)+.012*exp(-r*.45))*smoothstep(5.,3.,r);
  gl_FragColor=vec4(vec3(1.,.96,.88)*c*ve,1.);
  ${FIN}
 }` })));
    luna.frustumCulled = via.frustumCulled = false;
    this.grupo.add(luna);
    sky.add(this.grupo);
    this.grupo.traverse((o) => (o.renderOrder = -9.5));
    this.material = material;
    this.pedida = false;
    this.luz = 0; // cuánto alumbra la luna, de 0 a 1 (main.js, setHour)
  }
  async traer() {
    this.pedida = true;
    // El polvo de la Vía Láctea.
    if (typeof document !== "undefined")
      new T.TextureLoader().load("/tex/nubes.png", (t) => {
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.colorSpace = T.NoColorSpace;
        this.u.ruidoN.value = t;
      });
    const r = await fetch("/cielo/estrellas.bin").catch(() => null);
    if (!r?.ok) return;
    const b = new DataView(await r.arrayBuffer()), n = b.byteLength >> 3, P = new Float32Array(n * 3), M = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) P[3 * i + k] = b.getInt16(8 * i + 2 * k, true) / 32767;
      M[2 * i] = b.getUint8(8 * i + 6) / 30 - 2;
      M[2 * i + 1] = b.getUint8(8 * i + 7) / 100 - 0.4;
    }
    const g = new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(P, 3)).setAttribute("mag", new T.BufferAttribute(M, 2));
    const e = (this.estrellas = new T.Points(g, this.material({
      vertexShader: `uniform mat3 giro; uniform float noche,ciudad,reloj,pix; attribute vec2 mag; varying vec3 col; ${TAPA}
 void main(){
  vec3 n=giro*position;
  // En la ciudad se ven hasta la magnitud 2,5; en el campo, todas.
  float lim=mix(5.8,2.3,ciudad),k=noche*smoothstep(lim,lim-1.4,mag.x);
  if(n.y<0.||k<=0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; col=vec3(0.); return; }
  // La escala del ojo es más chata que la del catálogo: con la de verdad, Sirio quemaba y el resto no se veía.
  float I=.075*pow(10.,-.19*mag.x);
  I*=1.+.35*sin(reloj*(5.+fract(position.x*91.)*6.)+position.y*400.)*(1.-n.y)*(1.-n.y); // titilan, más cerca del horizonte
  float t=clamp((3.6*pix),2.4,6.)*clamp(1.15-.09*mag.x,.75,1.3);
  col=mix(vec3(.72,.84,1.),vec3(1.,.72,.46),clamp((mag.y+.1)/1.7,0.,1.))*I*k*pasa(n)*30.;
  gl_PointSize=t; gl_Position=projectionMatrix*modelViewMatrix*vec4(n*${R}.,1.);
 }`,
      fragmentShader: `varying vec3 col; void main(){ vec2 d=gl_PointCoord-.5; gl_FragColor=vec4(col*exp(-dot(d,d)*14.)*smoothstep(.5,.3,length(d)),1.);
 ${FIN}\n }` })));
    e.frustumCulled = false;
    e.renderOrder = -9.5;
    this.grupo.add(e);
  }
  /** lugar: { lat, lon, mes }; ciudad: 0 a 1; clouds: el uniform del cielo; alto: píxeles de alto del dibujo. */
  cuadro(dt, { lugar, hora, night, ciudad, clouds, niebla = 0, alto = 1080 }) {
    const u = this.u, cubre = Math.min(1, Math.max(0, (clouds - 0.6) / 0.3)); // entre las nubes de un cielo a medias se ven
    u.reloj.value = (u.reloj.value + dt) % 1000;
    u.noche.value = night;
    u.ciudad.value += (ciudad - u.ciudad.value) * Math.min(1, dt * 0.5);
    u.cubierto.value = Math.min(1, cubre + niebla * 1.5);

    u.pix.value = alto / 1080;
    if (night > 0.15 && !this.pedida) this.traer();
    this.via.visible = night > 0.3 && u.ciudad.value < 0.95 && u.cubierto.value < 0.95;
    if (this.estrellas) this.estrellas.visible = night > 0.05 && u.cubierto.value < 0.98;
    // El cielo gira 15° por hora: con rehacerlo cada tanto alcanza.
    const clave = Math.round(hora * 240) + "," + Math.round(lugar.lat * 20) + "," + Math.round(lugar.lon * 20) + "," + lugar.mes;
    if (clave !== this.clave) {
      this.clave = clave;
      const d = dias(lugar.mes, hora), m = giro(d, lugar.lat, lugar.lon);
      u.giro.value.set(...m);
      u.luna.value.set(...girar(m, lunaEcuatorial(d))).normalize();
      u.sol.value.set(...girar(m, solEcuatorial(d))).normalize();
      this.fase = fase(d);
    }
    this.luz = this.fase ** 3 * Math.min(1, Math.max(0, u.luna.value.y * 3)) * (1 - u.cubierto.value);
    this.luna.visible = u.luna.value.y > -0.02 && u.cubierto.value < 0.98;
  }
}

/** De 0 (campo) a 1 (gran ciudad). Los m² de calle a menos de ~260 m dicen si es zona urbana (la de tierra cuenta la mitad; una ruta sola da
 * 0), pero un pueblo tiene la misma grilla que Córdoba: cuánta luz hay lo da `tamano`. Los semáforos (`e.lights`) no servían. */
export function luzDeCiudad(tramos, tamano = 1) {
  let m2 = 0;
  for (const e of tramos) m2 += Math.min(e.len, 520) * (e.w || 7) * (e.seg?.dirt ? 0.5 : 1);
  return Math.min(1, Math.max(0, (m2 - 8000) / 32000)) * tamano;
}
/** De 0 a 1 según los habitantes que hay a menos de 12 km. lista: public/rutas/lugares.json, [nombre, clase, lat·1e5, lon·1e5, población]. */
export function tamanoDeCiudad(lista, lat, lon) {
  let hab = 300; // paraje sin dato
  const k = 111 * Math.cos((lat * Math.PI) / 180);
  for (const p of lista) if (Math.hypot((p[2] / 1e5 - lat) * 111, (p[3] / 1e5 - lon) * k) < 12) hab += p[4] || 0;
  return Math.min(1, (Math.log10(hab) - 2) / 4);
}
