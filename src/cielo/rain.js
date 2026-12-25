// Lluvia: cielo cubierto, gotas que caen alrededor de la cámara, piso mojado con charcos y el reflejo
// de las luminarias, y gotas en el parabrisas (post.js). Se prende con ?clima=lluvia o la tecla L
// (main.js). Agente gráficos; ver README, "Lluvia y piso mojado".
import * as T from "three";
import { LAMPS, CARS, SODIUM, LED, nightUniforms } from "./daylight.js";
import { climaUniforms, PISO_CLIMA_GLSL } from "./clima-vista.js";
import { ruidoGLSL } from "../graficos/ruido-glsl.js";

// wet: 0 seco, 1 empapado (sube y baja de a poco). wetSky: el color del cielo que se refleja en el
// piso. rainTime: el reloj de las ondas en los charcos.
export const rainUniforms = {
  wet: { value: 0 },
  wetSky: { value: new T.Color() },
  rainTime: { value: 0 },
  // Cuánto llueve ahora (0 a 1). El piso sigue mojado un rato largo después: sin esto, a pleno sol seguían cayendo gotas en los charcos.
  gotas: { value: 0 },
  // Nieve en el asfalto y espejismo (clima-vista.js, climaPiso).
  pisoClima: climaUniforms.pisoClima,
  pisoCielo: climaUniforms.pisoCielo,
  soplo: climaUniforms.soplo,
};

// Para el sombreador de la calle (world.js), después de LAMP_GLSL (usa lampPos y night).
// wetFloor oscurece el albedo (lo poroso mojado refleja menos difuso) y devuelve lo que el piso
// refleja: el cielo con Fresnel y cada luminaria como una mancha alargada hacia la cámara. En los
// charcos el reflejo es casi espejo y tiene las ondas de las gotas.
export const WET_GLSL = `
uniform float wet, rainTime, gotas;
uniform vec3 wetSky;
// Sin seno (Hoskins): el mismo de surface.js (puddle, los charcos que frenan) y de post.js (ssrHash).
float wetHash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
${ruidoGLSL("wetNoise")}
// Ondas: una gota por celda de 40 cm cada ~0,8 s, un anillo que se abre y se apaga.
vec2 wetRipple(vec2 p){
  vec2 c=floor(p/.4),g=vec2(0.);
  for(int k=0;k<4;k++){
    vec2 o=c+vec2(k==1||k==3?1.:0.,k>1?1.:0.);
    float h=wetHash(o),t=fract(rainTime*1.25+h*7.);
    vec2 d=p-(o+vec2(wetHash(o+3.1),wetHash(o+7.7)))*.4;
    float r=length(d),ring=r-t*.22;
    g+=d/max(r,1e-3)*sin(ring*90.)*exp(-ring*ring*900.)*(1.-t)*(1.-t);
  }
  return g;
}
vec3 wetFloor(inout vec3 albedo, vec3 p){
  // Lo verde (pasto de la banquina) no hace charcos ni brilla.
  float green=smoothstep(1.05,1.3,albedo.g/max(max(albedo.r,albedo.b),1e-3));
  float honda=wetNoise(p.xz/3.1)*.65+wetNoise(p.xz/.9+5.)*.35;
  float pud=smoothstep(.55,.63,honda)*(1.-green)*smoothstep(.5,.9,wet);
  // Alrededor del charco el piso está empapado y más oscuro: sin ese borde parecía un vidrio apoyado.
  albedo*=1.-wet*mix(.45+.13*smoothstep(.44,.56,honda),.6,pud)*(1.-.5*green);
  float dist=length(cameraPosition-p);
  vec3 V=(cameraPosition-p)/max(dist,1e-3);
  // Normal: el asfalto mojado tiene grano (la mancha de cada luz se estira y se rompe); el charco, ondas.
  // Los mismos dos ruidos hacen el grano del asfalto y, en el charco, la arruga del viento que camina.
  vec2 gr=pud>.5?p.xz*5.+rainTime*vec2(1.7,.9):p.xz*9.;
  vec2 tilt=(vec2(wetNoise(gr),wetNoise(gr+13.))-.5)*mix(.09*(1.-pud),.022*(1.-smoothstep(8.,30.,dist)),step(.5,pud));
  if(gotas>0.&&pud>0.&&dist<25.) tilt+=wetRipple(p.xz)*.035*pud*gotas*(1.-smoothstep(6.,25.,dist));
  vec3 N=normalize(vec3(tilt.x,1.,tilt.y));
  float nv=max(dot(N,V),0.);
  float F=.02+.98*pow(1.-nv,5.);
  float shine=wet*(1.-green)*mix(.65,1.,pud);
  vec3 refl=reflect(-V,N);
  vec3 r=wetSky*F*shine*(.6+.4*smoothstep(0.,.3,refl.y));
  if(night>0.){
    float sh=mix(60.,700.,pud);
    vec3 s=vec3(0.);
    for(int i=0;i<lampN;i++){
      vec3 L=lampPos[i].xyz-p;
      float d2=dot(L,L)+.5;
      L*=inversesqrt(d2);
      vec3 H=normalize(L+V);
      float w=lampPos[i].w;
      float fh=.02+.98*pow(1.-max(dot(H,V),0.),5.);
      s+=abs(w)*max(L.y,0.)/d2*pow(max(dot(N,H),0.),sh)*fh*(w<0.?vec3(${LED}):vec3(${SODIUM}));
    }
    // Los faros del tránsito que vienen de frente: la misma mancha, con el haz del faro.
    for(int i=0;i<carN;i++){
      vec3 L=carLamp[i].xyz-p;
      float d2=dot(L,L)+.5;
      L*=inversesqrt(d2);
      vec3 H=normalize(L+V);
      float fh=.02+.98*pow(1.-max(dot(H,V),0.),5.);
      s+=vec3(1.,.93,.8)*16.*carBeam(i,-L)*max(L.y,0.)/d2*pow(max(dot(N,H),0.),sh)*fh;
    }
    r+=s*55.*(sh+8.)/8.*night*shine;
  }
  return r;
}
${PISO_CLIMA_GLSL}`;

// Cielo cubierto: se aplica sobre lo que devuelve daylight(hora). k de 0 a 1.
const GREY = { zenith: [0.2, 0.21, 0.24], middle: [0.27, 0.28, 0.31], horizon: [0.34, 0.35, 0.37], haze: [0.36, 0.37, 0.38] };
// De noche las nubes bajas reflejan la luz de la ciudad: gris anaranjado muy oscuro, no azul marino.
const GLOW = { zenith: [0.012, 0.009, 0.007], middle: [0.022, 0.016, 0.011], horizon: [0.04, 0.028, 0.018], haze: [0.045, 0.032, 0.02] };
// Luz de las nubes de noche con lluvia: el sombreador del cielo la multiplica por (0,9; 0,93; 1) y por
// ~1,3 (el brillo del HDR), así que da ~GLOW.middle.
const CLOUD_GLOW = [0.019, 0.013, 0.0085];
const lerp = (a, b, t) => a + (b - a) * t;
// Qué parte del sol tapado llega como luz pareja. La real anda por 0,25, pero la cámara abre: en las fotos de un día nublado el pasto
// queda casi tan claro como al sol.
export const DIFUSA = [0.35, 0.5]; // con el sol a medio tapar, y cuánto más tapado del todo (medido en la RP 36: el pasto da 118 nublado y 89 con lluvia, contra 125 al sol)
// Con lluvia: cuánto baja el cielo y cuánto más ilumina.
export const PLOMO = [0.35, 0.6];
// wet: lo mojado del piso (por defecto, lo mismo que cubierto: ?clima=lluvia); fog: niebla cerrada (visibilidad
// de ~120 m); storm: tormenta, más oscuro; polvo: tierra en el aire (~400 m), del color `tierra` (lineal); nieve: nevando (~350 m).
export function overcast(light, k, { wet = k, fog = 0, storm = 0, polvo = 0, nieve = 0, tierra = [0.42, 0.34, 0.24] } = {}) {
  light.cover = Math.max(k, fog, 0.6 * polvo);
  if (!k && !wet && !fog && !polvo && !nieve) return light;
  const bright = lerp(0.12, 1, light.day) * (1 - light.night),
    solAntes = light.sunIntensity;
  for (const key of Object.keys(light.sky))
    light.sky[key] = light.sky[key].map((v, i) => lerp(v, GREY[key][i] * bright + GLOW[key][i] * light.night, k));
  light.sunIntensity *= 1 - 0.9 * k;
  light.hemiSky.lerp(new T.Color(0.78, 0.8, 0.84), k);
  // Sin sol directo, el cielo entero ilumina: más hemisferio de día, igual de noche.
  light.hemiIntensity *= lerp(1, 1.5, k * (1 - light.night));
  light.fog.lerp(new T.Color(...GREY.haze.map((v, i) => v * bright * 0.9 + GLOW.haze[i] * light.night * 0.5)), k);
  // Las nubes solas no tapan el horizonte: nublado seco se ve tan lejos como con sol. Con lluvia, a un kilómetro, y en la tormenta, a la mitad.
  // Antes iba con las nubes, y en Copina nublado el valle entero era una lámina blanca con un corte recto.
  light.fogDensity = lerp(lerp(0.0009, 0.0021, Math.max(0, (k - 0.7) / 0.3) ** 2), 0.0042, storm);
  // Las nubes del HDR (main.js, cielo) se pintan con cloud: de noche era azul marino y, con la capa
  // cerrada, la mitad del cielo salía azul y la otra (los claros, con el color de sky) anaranjada.
  // Con lluvia van del mismo gris anaranjado que el cielo de noche (tanda 7).
  light.cloud = light.cloud.map((v, i) => lerp(v, v * 0.55 * (1 - light.night) + CLOUD_GLOW[i] * light.night, k));
  // Tapado de punta a punta, el naranja del ocaso no llega, y la capa se apaga con el sol: salía rosada y casi blanca sobre un campo oscuro.
  const gris = (0.2126 * light.cloud[0] + 0.7152 * light.cloud[1] + 0.0722 * light.cloud[2]) * lerp(0.4, 1, light.day),
    apaga = 0.85 * k * k * (1 - light.night);
  light.cloud = light.cloud.map((v) => lerp(v, gris, apaga));
  // Lloviendo el techo es plomo, no blanco, y el campo se sigue viendo: en tres fotos de ruta con lluvia el cielo da 180 a 237, el asfalto
  // mojado 90 a 119 y el pasto hasta 86, y acá daban 203, 88 y 75. Con k a la cuarta el nublado seco casi no cambia. El horizonte no se
  // toca: es lo que refleja el asfalto (wetSky). La tormenta, más abajo, oscurece sobre esto.
  const llueve = k ** 4 * (1 - nieve) * (1 - light.night),
    plomo = 1 - PLOMO[0] * llueve;
  light.cloud = light.cloud.map((v) => v * plomo);
  for (const key of ["middle", "zenith"]) light.sky[key] = light.sky[key].map((v) => v * plomo);
  light.sky.haze = light.sky.haze.map((v) => (v * (1 + plomo)) / 2);
  light.fog.multiplyScalar((1 + plomo) / 2);
  light.hemiIntensity *= 1 + PLOMO[1] * llueve * Math.min(1, Math.max(0, light.dir.y) / 0.8) ** 3; // con el sol bajo, no: aclaraba el atardecer
  light.clouds = lerp(0.25, 1, k);
  light.horizonTint = light.horizonTint.map((v, i) => lerp(v, GREY.haze[i] * bright * 1.1 + GLOW.haze[i] * light.night, k));
  // Un día nublado se ve más oscuro que uno de sol, pero el ojo se acomoda.
  light.exposure *= lerp(1, 1.12, k * (1 - light.night));
  if (storm) {
    for (const key of Object.keys(light.sky)) light.sky[key] = light.sky[key].map((v) => v * (1 - 0.45 * storm));
    light.cloud = light.cloud.map((v) => v * (1 - 0.45 * storm));
    light.fog.multiplyScalar(1 - 0.35 * storm);
    light.hemiIntensity *= 1 - 0.25 * storm;
    light.horizonTint = light.horizonTint.map((v) => v * (1 - 0.35 * storm));
  }
  if (nieve) {
    // Nevando el cielo es claro y parejo: los copos y el piso devuelven la luz.
    const g = 0.42 * bright + 0.012 * light.night,
      n = 0.8 * nieve;
    for (const key of Object.keys(light.sky)) light.sky[key] = light.sky[key].map((v, i) => lerp(v, g * [0.96, 0.99, 1.05][i], n));
    light.fog.lerp(new T.Color(g * 0.94, g * 0.98, g * 1.04), n);
    light.horizonTint = light.horizonTint.map((v) => lerp(v, g, n));
    light.fogDensity = lerp(light.fogDensity, 0.0075, nieve);
  }
  if (polvo) {
    // La tierra tapa primero el horizonte y deja ver algo de cielo arriba. El sol pasa, pálido.
    const luz = (0.25 + 0.75 * light.day) * (1 - light.night) * 0.78 + 0.03 * light.night,
      c = tierra.map((v) => lerp(v, 0.36, 0.1) * luz),
      m = Math.min(1, polvo * 1.1);
    for (const [key, q] of [["haze", 1], ["horizon", 0.95], ["middle", 0.72], ["zenith", 0.3]]) light.sky[key] = light.sky[key].map((v, i) => lerp(v, c[i] * (key === "zenith" ? 0.7 : 1), m * q));
    light.fog.lerp(new T.Color(...c), m);
    light.horizonTint = light.horizonTint.map((v, i) => lerp(v, c[i], m));
    light.cloud = light.cloud.map((v, i) => lerp(v, c[i] * 1.6, 0.5 * m));
    light.sunIntensity *= 1 - 0.4 * polvo;
    light.sunColor.lerp(new T.Color(1, 0.84, 0.6), 0.5 * polvo);
    light.fogDensity = lerp(light.fogDensity, Math.max(light.fogDensity, 0.0062), polvo ** 1.5);
  }
  if (fog) {
    // Adentro de la niebla no se ve ni cielo ni sierras: todo va al color de la niebla.
    const f = [light.fog.r, light.fog.g, light.fog.b],
      m = Math.min(1, fog * 1.15);
    for (const key of Object.keys(light.sky)) light.sky[key] = light.sky[key].map((v, i) => lerp(v, f[i] * (key === "zenith" ? 1.15 : 1), m));
    light.horizonTint = light.horizonTint.map((v, i) => lerp(v, f[i], m));
    light.clouds = light.clouds * (1 - m) - m;
    light.sunIntensity *= 1 - 0.8 * fog;
    light.fogDensity = lerp(light.fogDensity, 0.02, fog * fog);
  }
  // El sol que tapan las nubes, la niebla o el polvo no se pierde: vuelve repartido desde todo el cielo. Sin esto el suelo recibía la
  // cuarta parte de la luz de un día claro bajo un cielo casi blanco, y el pasto salía negro (24/12). Sale del seno de la altura del
  // sol: al atardecer agrega poco y de noche nada.
  const falta = solAntes - light.sunIntensity,
    tapado = solAntes > 0 ? falta / solAntes : 0;
  light.hemiIntensity += (DIFUSA[0] + DIFUSA[1] * tapado ** 3) * falta * Math.max(0, light.dir.y) * (1 - 0.35 * storm);
  light.wet = wet;
  light.wetSky = light.sky.horizon.map((v) => v * 0.9);
  return light;
}

// Gotas que caen: rayitas en una caja de 44 × 24 × 44 m que acompaña a la cámara (cada gota está
// quieta en el mundo y se envuelve al salir de la caja, así al avanzar se pasa entre ellas). Un solo
// dibujo instanciado; cada gota es un cuadrilátero de 2,2 cm de ancho, estirado según la velocidad de
// caída menos la del auto (al andar las gotas vienen de frente).
const BOX = new T.Vector3(44, 24, 44);
export class Rain {
  constructor(scene, count = 9000) {
    const quad = new T.InstancedBufferGeometry();
    quad.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
    quad.setIndex([0, 1, 2, 1, 3, 2]);
    const seed = new Float32Array(count * 4);
    let s = 12345;
    const rand = () => (s = (1664525 * s + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < count * 4; i++) seed[i] = rand();
    quad.setAttribute("seed", new T.InstancedBufferAttribute(seed, 4));
    quad.instanceCount = count;
    this.uniforms = {
      time: { value: 0 },
      eye: { value: new T.Vector3() },
      box: { value: BOX },
      fall: { value: new T.Vector3(0.6, -8.5, 0.3) },
      color: { value: new T.Color() },
      amount: { value: 0 },
      // De noche cada gota se prende con las luminarias cercanas (el cono de lluvia bajo cada farol).
      lampPos: nightUniforms.lampPos,
      night: nightUniforms.night,
    };
    this.mesh = new T.Mesh(
      quad,
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        // El cuadrilátero se arma en el sombreador y su orden de vértices queda horario visto de frente:
        // con FrontSide three descartaba todas las gotas y no se veía ninguna (tanda 6).
        side: T.DoubleSide,
        vertexShader: `
attribute vec4 seed;
uniform float time, amount;
uniform vec3 eye, box, fall;
uniform vec4 lampPos[${LAMPS}];
uniform float night;
varying float vSide, vAlong, vFade;
varying vec3 vLit;
void main(){
  vec3 p=seed.xyz*box+fall*time*(.85+.3*seed.w);
  p=mod(p-eye+box*.5,box)+eye-box*.5;
  // Velocidad de la gota vista desde el auto: la rayita es lo que recorre en ~1/30 s.
  vec3 tail=p-fall*(.85+.3*seed.w)*.035;
  vec4 a=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(tail,1.);
  vec2 dir=normalize(b.xy-a.xy+vec2(1e-5,0.));
  vec2 side=vec2(-dir.y,dir.x)*.011;
  vec4 v=mix(a,b,position.y);
  v.xy+=side*(position.x*2.-1.);
  vSide=position.x*2.-1.;
  vAlong=position.y;
  float d=length(a.xyz);
  // Más finas y menos lejos; las de muy cerca, apenas (si no, tapan la vista).
  vFade=smoothstep(.6,2.5,d)*(1.-smoothstep(12.,22.,d))*step(seed.w,amount);
  vLit=vec3(0.);
  if(night>0.) for(int i=0;i<${LAMPS};i++){
    vec3 L=lampPos[i].xyz-p; float w=lampPos[i].w;
    vLit+=abs(w)*6./(dot(L,L)+6.)*(w<0.?vec3(${LED}):vec3(${SODIUM}));
  }
  vLit*=night;
  gl_Position=projectionMatrix*v;
}`,
        fragmentShader: `
uniform vec3 color;
varying float vSide, vAlong, vFade;
varying vec3 vLit;
void main(){
  float a=(1.-vSide*vSide)*sin(vAlong*3.1416)*vFade;
  if(a<.01) discard;
  gl_FragColor=vec4(color+vLit,a*.8);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
    this.mesh.name = "lluvia";
    scene.add(this.mesh);
  }
  // k: cuánta lluvia (0 a 1). vel: velocidad del auto (m/s, Vector3). light: lo de daylight + overcast.
  update(dt, camera, k, vel, light) {
    rainUniforms.gotas.value = Math.min(1, k * 1.5);
    this.mesh.visible = k > 0.01;
    if (!this.mesh.visible) return;
    const u = this.uniforms;
    u.time.value += dt;
    u.eye.value.copy(camera.position);
    u.fall.value.set(0.6 - vel.x, -8.5 - vel.y, 0.3 - vel.z);
    u.amount.value = k;
    // De día gris claro (contra el cielo cubierto); de noche apenas, prendidas por las luces.
    const day = (1 - light.night) * (0.35 + 0.65 * light.day);
    u.color.value.setRGB(0.5 * day + 0.07 * light.night, 0.52 * day + 0.06 * light.night, 0.56 * day + 0.05 * light.night);
  }
}
