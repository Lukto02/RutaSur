// Lo que se ve del clima además de la lluvia (rain.js): la tormenta que viene por el horizonte, la tierra y las pajitas que arrastra
// el viento, la nieve que cae y, en el asfalto (climaPiso), la nieve y el espejismo. Los pesos los pone weather.js.
import * as T from "three";

export const climaUniforms = {
  // Hacia dónde está la tormenta (x, z), cuánto se ve (0 a 1) y a cuántos km.
  tormenta: { value: new T.Vector4(1, 0, 0, 40) },
  rayo: { value: 0 },
  tormentaN: { value: 0 }, // cuál va, para que cada rayo caiga en otro lado
  // x: aire caliente sobre el asfalto; y: nieve en el piso. pisoCielo: lo que se ve en el espejismo.
  pisoClima: { value: new T.Vector2() },
  pisoCielo: { value: new T.Color() },
  soplo: { value: 0 }, // viento de 0 a 1, para el pasto de Ultra
};

// En el sombreador del cielo (cielo.js), después de las nubes y de la bruma del horizonte: usa `cumulo` y `cloudLight` de ahí.
export const TORMENTA_GLSL = `
uniform vec4 tormenta; uniform float rayo, tormentaN;
vec3 tormentaEn(vec3 c, vec3 n){
  float el=asin(clamp(n.y,-1.,1.)),D=max(tormenta.w,3.);
  // Ángulo desde el medio de la tormenta, con signo.
  float a=atan(tormenta.x*n.z-tormenta.y*n.x,dot(n.xz,tormenta.xy));
  // Una celda de ~30 km de ancho, 12 de alto y la base a 1,1.
  float media=atan(16.,D),techo=atan(12.,D),base=atan(1.1,D),y=(el-base)/(techo-base);
  if(abs(a)>media*1.9||y>1.35) return c;
  vec2 q=vec2(a/media*3.1+5.,y*2.6+D*.04);
  // Girado y torcido: derecho, la grilla del ruido se veía como una tela cuadriculada en la panza de la nube.
  vec2 qt=mat2(.8,-.6,.6,.8)*q; qt+=vec2(ruN(qt*2.3+11.),ruN(qt*2.3+47.))*.18;
  float r=cumulo(qt*1.35)-.48,fino=cumulo(mat2(.5,-.87,.87,.5)*qt*4.3+3.)-.48;
  // Arriba se abre como un yunque.
  float ancho=mix(.82,1.25,smoothstep(.55,.95,y))+r*.7+fino*.18;
  float nube=smoothstep(ancho+.05,ancho-.13,abs(a)/media)*smoothstep(1.12+r*.6,.97+r*.6,y)*smoothstep(-.05,.02,y+r*.06);
  float dia=dot(cloudLight,vec3(.333));
  // Panza azul oscura; la copa, con la luz de las nubes.
  vec3 osc=mix(vec3(.04,.055,.08),vec3(.2,.23,.28),smoothstep(0.,.55,y+r*.5))*dia;
  vec3 cl=mix(osc,vec3(.82,.85,.9)*cloudLight,smoothstep(.45,1.05,y+r*1.1+fino*.5)*.8);
  // Lejos se pierde un poco en el aire.
  float aire=.35*smoothstep(12.,42.,D);
  cl=mix(cl,horizon*.9,aire);
  // La cortina de agua debajo.
  float agua=0.;
  if(y<.12){
    float hebra=ruN(vec2(a/media*24.+y*2.,1.7))*.5+ruN(vec2(a/media*7.,9.2))*.5;
    agua=smoothstep(.86,.35,abs(a)/media+(hebra-.5)*.5)*smoothstep(.12,-.05,y)*smoothstep(-.035,.0,n.y)*(.5+.45*hebra)*.85;
  }
  // Tapa el sol.
  c=min(c,mix(vec3(60.),vec3(1.3),smoothstep(.1,.6,nube)*tormenta.z));
  c=mix(c,mix(vec3(.1,.12,.15)*dia,horizon*.6,aire),agua*tormenta.z);
  c=mix(c,cl,nube*tormenta.z*.97);
  if(rayo>0.){
    float w=a/media-(fract(floor(tormentaN)*.618)-.5)*1.1;
    c+=vec3(.75,.8,1.)*rayo*tormenta.z*(nube*exp(-w*w*9.-(y-.3)*(y-.3)*5.)*1.6);
    // El rayo mismo, de la base al piso.
    float x=w*media+.012*(ruN(vec2(el*90.,floor(tormentaN)))-.5)+.004*(ruN(vec2(el*400.,2.))-.5);
    c+=vec3(1.6,1.7,2.)*rayo*tormenta.z*smoothstep(.0022,.0004,abs(x))*step(el,base*1.15)*step(0.,n.y);
  }
  return c;
}
`;

// En el asfalto (world.js, roadMat): después de la lluvia. albedo y lo que emite se cambian ahí mismo. N: la normal en el mundo.
export const PISO_CLIMA_GLSL = `
uniform vec2 pisoClima; uniform vec3 pisoCielo;
void climaPiso(inout vec3 albedo, inout vec3 emite, vec3 p, vec3 N, vec2 uv){
  float claro=max(max(albedo.r,albedo.g),albedo.b),gris=claro-min(min(albedo.r,albedo.g),albedo.b);
  if(pisoClima.y>0.){
    // La nieve queda a manchones y se va en las huellas de las ruedas.
    float n=wetNoise(p.xz/2.7)*.5+wetNoise(p.xz/.55+4.)*.3+wetNoise(p.xz/11.+9.)*.35;
    float k=smoothstep(n-.12,n+.16,pisoClima.y*1.25-.1);
    albedo=mix(albedo,vec3(.5,.53,.59),k*.9);
  }
  if(pisoClima.x>0.&&gris<.06&&claro<.3){
    vec3 V=cameraPosition-p; float d=length(V),nv=abs(dot(V/d,N)); // hay calles con la normal para abajo: daba negativo y desde el aire la ciudad entera salía celeste
    // El aire caliente dobla la luz sólo casi rasante: se ve cielo donde debería verse asfalto. El borde tiembla.
    float t=rainTime,m=(wetNoise(vec2(p.x*.5+t*1.1,p.z*.5-t*.7))-.5)*.006+(wetNoise(p.xz*.13+t*.35)-.5)*.007;
    float k=(1.-smoothstep(.0125,.0205,nv+m))*(1.-smoothstep(.05,.09,abs(V.y)/d))*smoothstep(45.,90.,d)*pisoClima.x;
    albedo*=1.-k; emite+=pisoCielo*k*.85;
  }
}
`;

const cuadro = () => {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  return g;
};
const semillas = (n) => {
  const a = new Float32Array(n * 4);
  let s = 777;
  for (let i = 0; i < a.length; i++) a[i] = (s = (1664525 * s + 1013904223) >>> 0) / 4294967296;
  return new T.InstancedBufferAttribute(a, 4);
};
// Lo que vuela se envuelve en una caja alrededor de la cámara, como las gotas de rain.js, pero corriéndose lo que sopló el viento en
// cada cuadro (`corrido`): con viento · tiempo, cada cambio de racha lo mandaba a otro lado.
const ENVUELVE = `
  vec3 p=seed.xyz*caja+corrido*(.75+.5*seed.w);
  p.xz=mod(p.xz-eye.xz+caja.xz*.5,caja.xz)+eye.xz-caja.xz*.5;`;

/** Nubes bajas de tierra y pajitas al ras del piso. */
export class Volado {
  constructor(scene, n = 420) {
    const g = cuadro();
    g.setAttribute("seed", semillas(n));
    this.n = n;
    this.u = {
      eye: { value: new T.Vector3() },
      caja: { value: new T.Vector3(64, 1, 64) },
      corrido: { value: new T.Vector3() },
      soplo: { value: new T.Vector2() },
      piso: { value: new T.Vector3() }, // altura del suelo bajo la cámara y cuánto sube hacia x y z
      color: { value: new T.Color() },
      polvo: { value: 0 },
      viento: { value: 0 },
      hojas: { value: 0 }, // hojas secas del otoño, de 0 a 1 (hojarasca, especies.js)
      reloj: { value: 0 },
    };
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
attribute vec4 seed;
uniform vec3 eye, caja, corrido, piso;
uniform vec2 soplo;
uniform float polvo, viento, reloj, hojas;
varying vec2 q;
varying float vA;
flat varying float paja, azar, hoja;
void main(){
  q=position.xy; azar=seed.w; paja=step(seed.y,.38+.42*hojas); hoja=paja*step(fract(seed.w*17.3+seed.y*5.1),hojas*.85);
  ${ENVUELVE}
  float suelo=piso.x+(p.x-eye.x)*piso.y+(p.z-eye.z)*piso.z,l=length(soplo);
  vec2 dir=soplo/max(l,.1);
  float d=length(p.xz-eye.xz),borde=1.-smoothstep(22.,31.,d);
  if(paja>.5){
    // Pajitas y hojas: saltan y dan vueltas.
    float s=fract(seed.x*7.3+seed.w*3.1),t=reloj*(1.6+2.*seed.z)+seed.w*30.;
    // Las hojas caen de los árboles: hay a la altura de las copas y bajan en vaivén; con poco viento, casi todas por el piso.
    float cae=hoja*step(.55,fract(seed.w*29.1)),sube=max(viento,.35*hoja);
    p.y=suelo+.05+mix(abs(sin(t))*(.12+1.1*s*s)*sube,5.5*(1.-fract(reloj*.16+seed.x*9.)),cae);
    p.xz+=cae*vec2(sin(t*.9),cos(t*.7))*.5;
    vec4 v=viewMatrix*vec4(p,1.);
    float a=t*mix(3.,1.3,hoja)+seed.x*20.;
    v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*(position.xy*mix(vec2(.012+.05*s*s,.006+.012*s),vec2(.034+.03*s,.026+.02*s),hoja))*(.4+.6*abs(sin(a*.7)));
    vA=borde*max(step(seed.w,viento*1.1-.25),hoja*step(fract(seed.w*11.7),.25+viento*1.2));
    gl_Position=projectionMatrix*v;
  } else {
    float alto=.25+1.5*fract(seed.x*5.7)*polvo,largo=1.6+2.6*seed.z;
    p.y=suelo+alto*.55;
    vec3 eje=vec3(dir.x,0.,dir.y),al=normalize(cross(eje,normalize(p-eye))+vec3(0.,1e-3,0.)); al*=sign(al.y);
    p+=eje*position.x*largo+al*position.y*alto;
    vA=borde*smoothstep(3.,9.,d)*(.12+.88*polvo)*step(seed.w,polvo*.85+max(0.,viento-.45)*.45);
    vec4 v=viewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    // La profundidad, un metro más cerca: el piso cortaba cada nube en línea recta.
    vec4 cerca=projectionMatrix*vec4(v.xy,v.z+1.,1.); if(cerca.w>.2) gl_Position.z=cerca.z/cerca.w*gl_Position.w;
  }
  if(vA<.004) gl_Position=vec4(2.,2.,2.,1.);
}`,
        fragmentShader: `
uniform vec3 color; uniform float reloj;
varying vec2 q;
varying float vA;
flat varying float paja, azar, hoja;
float h2(vec2 p){ vec3 k=fract(vec3(p.xyx)*.1031); k+=dot(k,k.yzx+33.33); return fract((k.x+k.y)*k.z); }
float r2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
void main(){
  if(paja>.5){
    // Una hoja: punta y cabo afinados, con la nervadura.
    if(hoja>.5&&abs(q.y)>1.05*(1.-q.x*q.x)*(.75+.25*q.x)) discard;
    vec3 seca=mix(vec3(1.5,.95,.22),vec3(.75,.42,.2),fract(azar*7.7))*(abs(q.y)<.1?.75:1.);
    gl_FragColor=vec4(color*mix(mix(vec3(.45,.4,.3),vec3(1.1,1.,.75),azar),seca,hoja),vA);
  }
  else {
    float r=dot(q,q); if(r>1.) discard;
    float n=r2(q*vec2(1.6,2.2)+vec2(azar*40.-reloj*.9,azar*9.))*.65+r2(q*vec2(4.,5.)+vec2(-reloj*1.7,azar*31.))*.35;
    float a=vA*(1.-r)*(1.-r)*smoothstep(.3,.8,n)*.4;
    if(a<.004) discard;
    gl_FragColor=vec4(color,a);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
    this.mesh.name = "volado";
    scene.add(this.mesh);
  }
  /** soplo: viento [x, z] en m/s; k: viento 0 a 1; polvo 0 a 1; suelo(x, z): altura; color: la tierra ya iluminada. */
  update(dt, camera, { soplo, viento, polvo, suelo, color, detalle = 1, hojas = 0 }) {
    this.mesh.visible = viento > 0.4 || polvo > 0.03 || hojas > 0.05;
    if (!this.mesh.visible) return;
    const u = this.u,
      { x, y, z } = camera.position;
    u.eye.value.set(x, y, z);
    u.corrido.value.x = (u.corrido.value.x + soplo[0] * dt * 0.8) % 64e3;
    u.corrido.value.z = (u.corrido.value.z + soplo[1] * dt * 0.8) % 64e3;
    u.soplo.value.set(...soplo);
    const s = suelo(x, z);
    u.piso.value.set(s, (suelo(x + 12, z) - suelo(x - 12, z)) / 24, (suelo(x, z + 12) - suelo(x, z - 12)) / 24);
    // Desde un puente o desde el aire no se ve al ras del piso.
    if (y - s > 14) return void (this.mesh.visible = false);
    u.color.value.copy(color);
    u.polvo.value = polvo;
    u.viento.value = viento;
    u.hojas.value = hojas;
    u.reloj.value += dt;
    this.mesh.geometry.instanceCount = Math.round(this.n * detalle);
  }
}

/** Copos. */
export class Nevada {
  constructor(scene, n = 5200) {
    const g = cuadro();
    g.setAttribute("seed", semillas(n));
    this.n = n;
    this.u = {
      eye: { value: new T.Vector3() },
      caja: { value: new T.Vector3(40, 20, 40) },
      corrido: { value: new T.Vector3() },
      sigue: { value: new T.Vector3() },
      color: { value: new T.Color() },
      cuanta: { value: 0 },
      reloj: { value: 0 },
      px: { value: 0.001 },
    };
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
attribute vec4 seed;
uniform vec3 eye, caja, corrido, sigue;
uniform float cuanta, reloj, px;
varying vec2 q;
varying float vA;
void main(){
  q=position.xy;
  ${ENVUELVE}
  p.y=mod(p.y-eye.y+caja.y*.5,caja.y)+eye.y-caja.y*.5;
  p.x+=sin(reloj*1.3+seed.w*40.)*.22; p.z+=cos(reloj*1.1+seed.x*40.)*.22;
  vec4 v=viewMatrix*vec4(p,1.);
  float d=length(v.xyz),r=.01+.016*seed.z*seed.z,ve=max(r,d*px);
  // Lo que se mueve respecto del auto en 1/70 s: andando, los copos vienen de frente en rayitas.
  vec2 e=(viewMatrix*vec4(sigue,0.)).xy*.014; float l=length(e);
  vec2 u=l>1e-4?e/l:vec2(1.,0.);
  v.xy+=u*position.x*(ve+min(l*.5,.16))+vec2(-u.y,u.x)*position.y*ve;
  vA=smoothstep(.8,2.4,d)*(1.-smoothstep(11.,19.,d))*step(seed.w,cuanta)*(r/ve)*(ve/(ve+min(l*.5,.16)*.7));
  gl_Position=projectionMatrix*v;
}`,
        fragmentShader: `
uniform vec3 color;
varying vec2 q;
varying float vA;
void main(){
  float a=smoothstep(1.,.2,dot(q,q))*vA;
  if(a<.02) discard;
  gl_FragColor=vec4(color,min(1.,a*1.15));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
    this.mesh.name = "nevada";
    scene.add(this.mesh);
  }
  update(dt, camera, k, soplo, vel, light, alto = 1080, detalle = 1) {
    this.mesh.visible = k > 0.01;
    if (!this.mesh.visible) return;
    const u = this.u,
      c = u.corrido.value;
    u.eye.value.copy(camera.position);
    c.x = (c.x + soplo[0] * 0.7 * dt) % 40e3;
    c.z = (c.z + soplo[1] * 0.7 * dt) % 40e3;
    c.y = (c.y - 1.5 * dt) % 20e3;
    u.sigue.value.set(soplo[0] * 0.7 - vel.x, -1.5, soplo[1] * 0.7 - vel.z);
    u.cuanta.value = k;
    u.reloj.value += dt;
    // Un copo nunca mide menos de medio píxel y pico: lejos titilaban.
    u.px.value = (0.65 * 2 * Math.tan((camera.fov * Math.PI) / 360)) / alto;
    const day = (1 - light.night) * (0.35 + 0.65 * light.day);
    u.color.value.setRGB(1.0 * day + 0.05 * light.night, 1.03 * day + 0.05 * light.night, 1.08 * day + 0.06 * light.night);
    this.mesh.geometry.instanceCount = Math.round(this.n * detalle);
  }
}

/**
 * Bruma baja: bancos de niebla al ras del campo en la madrugada, con el aire húmedo y quieto. Son 46 bandas anchas y chatas que se funden
 * abajo con el pasto; de cerca desaparecen (adentro de un banco así se ve bien). Cuánta hay lo dice `neblina` (clima.js).
 */
export class Neblina {
  constructor(scene, n = 46) {
    const g = cuadro();
    g.setAttribute("seed", semillas(n));
    this.n = n;
    this.u = {
      eye: { value: new T.Vector3() },
      caja: { value: new T.Vector3(420, 1, 420) },
      corrido: { value: new T.Vector3() },
      piso: { value: new T.Vector3() },
      color: { value: new T.Color() },
      cuanta: { value: 0 },
      reloj: { value: 0 },
    };
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
attribute vec4 seed;
uniform vec3 eye, caja, corrido, piso;
uniform float cuanta;
varying vec2 q;
varying float vA;
flat varying float azar;
void main(){
  q=position.xy; azar=seed.w;
  ${ENVUELVE}
  float d=length(p.xz-eye.xz),alto=1.1+1.7*seed.y,ancho=26.+34.*seed.w;
  p.y=piso.x+(p.x-eye.x)*piso.y+(p.z-eye.z)*piso.z+alto*.72;
  vec3 r=normalize(vec3(eye.z-p.z,0.,p.x-eye.x)+vec3(1e-4,0.,0.));
  p+=r*position.x*ancho; p.y+=position.y*alto;
  vA=smoothstep(26.,70.,d)*(1.-smoothstep(150.,206.,d))*cuanta;
  vec4 v=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*v;
  // La profundidad, unos metros más cerca: el pasto no la corta en línea recta.
  vec4 cerca=projectionMatrix*vec4(v.xy,v.z+5.,1.); if(cerca.w>.2) gl_Position.z=cerca.z/cerca.w*gl_Position.w;
  if(vA<.004) gl_Position=vec4(2.,2.,2.,1.);
}`,
        fragmentShader: `
uniform vec3 color; uniform float reloj;
varying vec2 q;
varying float vA;
flat varying float azar;
float h2(vec2 p){ vec3 k=fract(vec3(p.xyx)*.1031); k+=dot(k,k.yzx+33.33); return fract((k.x+k.y)*k.z); }
float r2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
void main(){
  float n=r2(vec2(q.x*4.+azar*50.-reloj*.03,q.y*1.3+azar*9.))*.65+r2(vec2(q.x*11.-reloj*.05,q.y*2.6+azar*31.))*.35;
  // Densa abajo, deshilachada arriba y a los costados.
  float a=vA*smoothstep(1.,.35,abs(q.x))*smoothstep(1.,-.35,q.y+(n-.5)*1.3)*smoothstep(-1.,-.72,q.y)*(.45+.75*n)*.5;
  if(a<.004) discard;
  gl_FragColor=vec4(color,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 4;
    this.mesh.name = "bruma baja";
    scene.add(this.mesh);
  }
  update(dt, camera, k, { soplo, suelo, light, detalle = 1 }) {
    const { x, y, z } = camera.position,
      s = k > 0.02 ? suelo(x, z) : 0,
      sx = k > 0.02 ? (suelo(x + 60, z) - suelo(x - 60, z)) / 120 : 0,
      sz = k > 0.02 ? (suelo(x, z + 60) - suelo(x, z - 60)) / 120 : 0;
    // Se junta en lo llano y en los bajos: en una ladera se escurre. En Baja (detalle chico) no va.
    this.mesh.visible = k > 0.02 && detalle > 0.5 && y - s < 30 && Math.hypot(sx, sz) < 0.05;
    if (!this.mesh.visible) return;
    const u = this.u;
    u.eye.value.set(x, y, z);
    u.piso.value.set(s, sx, sz);
    u.corrido.value.x = (u.corrido.value.x + soplo[0] * dt * 0.25) % 42e3;
    u.corrido.value.z = (u.corrido.value.z + soplo[1] * dt * 0.25) % 42e3;
    u.cuanta.value = k;
    u.reloj.value += dt;
    // Del color del aire de esa hora, algo más clara.
    u.color.value.copy(light.fog).multiplyScalar(1.12);
    this.mesh.geometry.instanceCount = Math.round(this.n * detalle);
  }
}
/** Cuánta bruma baja, de 0 a 1. humedo: el del lugar (HUMEDOS, clima.js); viento, seco: de 0 a 1; azar: 0 a 1, el de esa zona. */
export function neblina(hora, humedo, viento, azar) {
  const s = (a, b, v) => ((v = Math.min(1, Math.max(0, (v - a) / (b - a)))), v * v * (3 - 2 * v));
  return humedo * s(3.5, 5.5, hora) * (1 - s(8, 9.8, hora)) * (1 - s(0.12, 0.35, viento)) * s(0.25, 0.6, azar + humedo * 0.3);
}
