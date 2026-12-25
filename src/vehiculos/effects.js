// Partículas del auto propio: humo de cubierta, tierra, agua que levantan las ruedas, llamaradas del escape, chispas,
// vidrios y pedazos de los choques, y el vapor del motor roto. Un solo dibujo instanciado (carteles que miran a
// la cámara) y la cuenta en la CPU: son pocas (MAX) y viven poco.
import * as T from "three";
import { humoCine } from "../graficos/cine-autos.js";
import { ESCAPES, escapeDe } from "./escapes.js";

export const MAX = 900;
// drag: freno del aire (1/s); g: gravedad (m/s², negativa sube); grow: m/s de tamaño; fade: 1 se borra de
// a poco, 0 desaparece al final; shape 0: bollo de gas, 1: chispa, 2: pedazo, 3: gota estirada, 4: lámina de agua que se rompe, 5: llamarada; bounce: rebota en el piso; streak: se estira con la velocidad (s).
export const KINDS = {
  // El de goma sale pegado a la rueda, espeso y azulado, y se abre mientras sube.
  // nace: segundos hasta tomar cuerpo; recién salido era una bola blanca al lado de la rueda.
  humo: { life: [1.3, 3], size: [0.12, 0.28], grow: 1.15, drag: 1.7, g: -0.42, alpha: 0.42, nace: 0.55, color: [0.9, 0.88, 0.87], shape: 0 },
  tierra: { life: [1.3, 3.4], size: [0.3, 0.65], grow: 1.25, drag: 1.5, g: -0.08, alpha: 0.36, color: [0.62, 0.5, 0.36], shape: 0 },
  terron: { life: [0.5, 1.1], size: [0.015, 0.05], grow: 0, drag: 0.5, g: 9.8, alpha: 1, color: [0.35, 0.27, 0.19], shape: 2, bounce: 0.25 },
  agua: { life: [0.35, 0.8], size: [0.16, 0.34], grow: 1.7, drag: 2.3, g: 2.6, alpha: 0.3, color: [0.85, 0.9, 0.95], shape: 0 },
  // El agua que levanta una rueda en un vado: gotas que caen y una cortina más blanca.
  gota: { life: [0.45, 1], size: [0.006, 0.016], grow: 0, drag: 0.35, g: 9.8, alpha: 0.5, color: [0.82, 0.88, 0.92], shape: 3, streak: 0.018 },
  cortina: { life: [0.35, 0.75], size: [0.12, 0.3], grow: 1.2, drag: 0.9, g: 9.8, alpha: 0.9, color: [0.9, 0.95, 0.98], shape: 4, streak: 0.03 },
  // Llamarada del escape: la lengua, pegada a la boca mientras dura, y el resplandor en el aire de alrededor.
  lengua: { life: [0.05, 0.1], size: [1, 1], grow: 0, drag: 0, g: 0, alpha: 1, color: [0, 0, 0], shape: 5 },
  brillo: { life: [0.06, 0.1], size: [0.5, 0.7], grow: 1.5, drag: 0, g: 0, alpha: 0.1, color: [1.6, 0.5, 0.1], shape: 0, glow: true },
  // Lo que quedó sin quemar: el hollín de un petardeo rico o de un diésel exigido.
  hollin: { life: [0.7, 1.5], size: [0.09, 0.16], grow: 0.75, drag: 2.6, g: -0.55, alpha: 0.4, color: [0.13, 0.125, 0.12], shape: 0 },
  vapor: { life: [1.2, 2.4], size: [0.2, 0.35], grow: 0.7, drag: 1.2, g: -1.6, alpha: 0.22, color: [0.9, 0.9, 0.92], shape: 0 },
  chispa: { life: [0.25, 0.8], size: [0.006, 0.013], grow: 0, drag: 0.6, g: 9.8, alpha: 1, color: [9, 4.2, 1.1], shape: 1, streak: 0.024, bounce: 0.4, glow: true },
  // Carbón encendido que escupe el escape: más fino, y se apaga en el piso.
  brasa: { life: [0.25, 0.95], size: [0.0015, 0.004], grow: 0, drag: 1.1, g: 9.8, alpha: 1, color: [3.4, 1.7, 0.4], shape: 1, streak: 0.016, bounce: 0.35, glow: true, frio: 0.45 },
  vidrio: { life: [0.9, 1.8], size: [0.015, 0.04], grow: 0, drag: 0.4, g: 9.8, alpha: 0.85, color: [0.75, 0.9, 0.9], shape: 2, bounce: 0.3, queda: 0.55 },
  pedazo: { life: [2.5, 5], size: [0.025, 0.08], grow: 0, drag: 0.5, g: 9.8, alpha: 1, color: [0.06, 0.06, 0.065], shape: 2, bounce: 0.35, queda: 0.8 },
};

export class Effects {
  constructor(scene, random = Math.random) {
    this.random = random;
    this.list = [];
    const g = (this.geometry = new T.InstancedBufferGeometry());
    g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    const attr = (name, n) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(MAX * n), n);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.at = attr("at", 4); // lugar y tamaño
    this.tone = attr("tone", 4); // color y opacidad
    this.way = attr("way", 4); // velocidad por el estirado (m) y forma + giro/100
    this.pie = attr("pie", 2); // el piso ahí (-2e9: brilla solo) y un número propio
    this.marcha = [0, 0]; // la velocidad de la cámara (m/s): el rastro de una chispa es lo que se corre en la imagen, no en la calle
    this.soplo = [0, 0]; // el viento (m/s): lo gaseoso se lo lleva
    // Lo que alumbra al humo de cerca: la llamarada y las luces de cola. `u.foco`: lugar y alcance (m).
    this.u = {
      sol: { value: new T.Vector3(0, 1, 0) },
      solK: { value: new T.Vector3() }, // color del sol por cuánto pega; de noche, cero
      foco: { value: [new T.Vector4(0, -1e5, 0, 1), new T.Vector4(0, -1e5, 0, 1)] },
      noche: { value: 0 }, // de noche la exposición sube: el fuego se quemaba a blanco
      focoCol: { value: [new T.Vector3(), new T.Vector3()] },
    };
    this.destello = { k: 0, x: 0, y: 0, z: 0, azul: 0 };
    g.instanceCount = 0;
    this.mesh = new T.Mesh(
      g,
      humoCine(new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        // Con el color ya multiplicado por la opacidad: lo que da luz (fuego, chispas) se suma y lo demás tapa, en el mismo dibujo.
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        blendSrcAlpha: T.OneFactor,
        blendDstAlpha: T.OneMinusSrcAlphaFactor,
        uniforms: this.u,
        vertexShader: `
attribute vec4 at, tone, way;
attribute vec2 pie;
uniform vec3 sol, focoCol[2];
uniform vec4 foco[2];
varying vec2 q;
varying vec4 col;
varying float alto, asp;
flat varying float form, semi;
flat varying float semi2;
flat varying vec2 giro;
flat varying vec3 solV, luzF;
void main(){
  q=position.xy; col=tone; form=floor(way.w); semi=fract(way.w); semi2=step(1.5,pie.y);
  vec4 v=viewMatrix*vec4(at.xyz,1.);
  luzF=vec3(0.);
  if(form==0.||form==4.) for(int i=0;i<2;i++){ vec3 d=at.xyz-foco[i].xyz; luzF+=focoCol[i]/(1.+dot(d,d)/(foco[i].w*foco[i].w)*4.); }
  solV=(viewMatrix*vec4(sol,0.)).xyz;
  // Lo gaseoso se borra al acercarse a la cámara: el vapor del motor tapaba todo desde el capó.
  if(form==0.) col.a*=smoothstep(.8,4.5,-v.z);
  vec2 s=(viewMatrix*vec4(way.xyz,0.)).xy;
  float l=length(s),a=fract(way.w)*6.2832;
  // Chispas: a lo largo de lo que se mueven en la pantalla. Lo demás, girado lo que diga cada una.
  vec2 u=form==1.||form>2.5?(l>1e-4?s/l:vec2(1.,0.)):vec2(cos(a),sin(a));
  float gr=at.w;
  // Una chispa más fina que un punto de la pantalla titilaba: se dibuja de un punto, y más tenue.
  // Y al revés: la que pasa a un metro de la cámara era un ladrillo encendido.
  if(form==1.){ float m=-v.z*.0009; if(gr<m){ col.a*=gr/m; gr=m; } gr=min(gr,m*1.9); }
  vec2 p=position.xy*gr;
  giro=u;
  // La lengua: un palo redondeado, del ancho at.w y largo lo que se ve de punta a punta. asp: medio largo en anchos.
  asp=(at.w+l*.5)/at.w;
  if(form==5.) p.x=position.x*at.w*asp;
  if(form==1.||(form>2.5&&form<4.5)) p.x=position.x*(gr+l*.5);
  // Un vidrio de 3 cm a un palmo de la cámara era un azulejo en medio de la pantalla.
  if(form==2.) p*=vec2(1.,.55)*smoothstep(.7,3.5,-v.z);
  v.xy+=u*p.x+vec2(-u.y,u.x)*p.y;
  // Alto sobre el piso de cada esquina: contra el piso se borra de a poco, en vez de cortarse en una raya.
  alto=pie.x<-1e9?1e3:(transpose(mat3(viewMatrix))*(v.xyz-viewMatrix[3].xyz)).y-pie.x;
  gl_Position=projectionMatrix*v;
  // El plano mira a la cámara y el piso lo cortaba en línea recta: para la profundidad, un radio más cerca.
  if(form==0.||form>=4.){ vec4 cerca=projectionMatrix*vec4(v.xy,v.z+min(at.w,form==4.?.6:.35),1.); if(cerca.w>.1) gl_Position.z=cerca.z/cerca.w*gl_Position.w; }
}`,
        fragmentShader: `
varying vec2 q;
varying vec4 col;
varying float alto, asp;
flat varying float form, semi;
flat varying float semi2;
flat varying vec2 giro;
flat varying vec3 solV, luzF;
uniform vec3 solK;
uniform float noche;
float azarA(vec2 p){ vec3 k=fract(vec3(p.xyx)*.1031); k+=dot(k,k.yzx+33.33); return fract((k.x+k.y)*k.z); }
float ruidoA(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(azarA(i),azarA(i+vec2(1.,0.)),f.x),mix(azarA(i+vec2(0.,1.)),azarA(i+1.),f.x),f.y); }
void main(){
  float r=dot(q,q),a=col.a,suma=0.;
  vec3 tono=col.rgb;
  // Con margen y flat: interpolado, en algunas placas un 4 llega como 3,9999998 y salía el cuadrado entero.
  if(abs(form-3.)<.5) a*=smoothstep(1.,.25,r);
  // Lámina de agua: hilos a lo largo de la trayectoria que se cortan en gotas a medida que envejece.
  if(abs(form-4.)<.5){
    float n=ruidoA(q*vec2(1.7,2.4)+semi*91.)*.4+ruidoA(q*vec2(4.5,6.5)+semi*53.)*.35+ruidoA(q*vec2(11.,14.)+semi*17.)*.25;
    a=smoothstep(.0,.3,n*(1.-r*.8)-(.5-.36*a))*min(1.,a*1.5)*smoothstep(1.,.3,r)*.6;
  }
  // Un vidrio o una chapa dando vueltas: cada tanto le pega la luz de frente.
  if(abs(form-2.)<.5) tono*=1.+3.*pow(abs(sin(semi*18.85)),24.);
  if(abs(form-1.)<.5){ suma=1.; a*=(1.-q.x*q.x)*(1.-.7*q.y*q.y); // afinada en las puntas
    tono*=mix(1.,.45,noche); }
  if(form<.5&&semi2>.5){ float h=max(0.,1.-r); a*=h*h*h*smoothstep(0.,.3,alto)*noche*(.85+.3*azarA(gl_FragCoord.xy)); suma=1.; } // con grano: en lo oscuro se le veían los escalones
  //bollo{
  else if(form<.5){
    if(r>1.24) discard; // con más, d da cero siempre
    vec2 s=q*1.5+semi*57.;
    float n0=ruidoA(s),n=n0*.6+ruidoA(s*2.6+9.)*.4,d=clamp((1.-r)*1.3-(n-.28)*1.15,0.,1.);
    // El tono ya trae la luz del cielo (la de la niebla, azulada): el sol la entibia, si no el polvo de tosca salía gris.
    // Un bollo, no un disco: la normal de una esfera movida por el ruido, con el sol de un lado y encendido a contraluz.
    vec2 g=q+(vec2(ruidoA(s+vec2(.3,0.)),ruidoA(s+vec2(0.,.3)))-n0)*-1.3;
    vec3 N=normalize(vec3(giro*g.x+vec2(-giro.y,giro.x)*g.y,.35+sqrt(max(0.,1.-r))));
    float da=clamp(dot(N,solV)*.6+.4,0.,1.),contra=pow(max(0.,-solV.z),2.)*(1.-.7*d);
    tono*=mix(vec3(.86+.2*N.y),vec3(.95,.83,.7)+solK*(.65*da+contra),step(.001,solK.g));
    a*=1.25*smoothstep(0.,.72,d);
    a*=smoothstep(-.02,.28,alto);
  }
  //}bollo
  tono+=luzF*(form<.5?.5:.8);
  // La lengua de fuego. col: cuánto azul, edad y fuerza. A lo largo, x va de la boca (0) a la punta (1).
  if(form>4.5){
    float az=col.r,ed=col.g,f=col.b,L=asp-1.;
    vec2 P=vec2(q.x*asp,q.y);
    float x=clamp((P.x+L)/(2.*L+.4),0.,1.),lejos=smoothstep(.25,1.1,L);
    float n=ruidoA(vec2(P.x*1.25-ed*4.,P.y*1.5)+semi*71.)*.6+ruidoA(vec2(P.x*3.-ed*8.,P.y*3.4)+semi*33.)*.4;
    // Sale fina de la boca, se infla y termina deshilachada; vista de atrás es un bollo.
    float ancho=mix(.8,mix(mix(.3,.42,f),mix(.62,.95,f),smoothstep(.02,.5,x))*sqrt(max(0.,1.-x*x*x*x)),lejos);
    float d=1.-length(vec2(max(abs(P.x)-L,0.),P.y/max(ancho,.05)));
    d+=(n-.52)*(.75+.7*ed)*mix(1.,smoothstep(0.,.25,x)+.25,lejos);
    float dens=smoothstep(.02,.45,d),c=clamp(d*1.35-ed*.75-x*.3*lejos+.12*f,0.,1.);
    // Rica: de rojo a amarillo y blanco en el centro. Bien quemada: azul, casi blanca adentro. Pegada a la boca siempre hay algo de azul.
    vec3 rica=mix(vec3(1.3,.13,.008),vec3(4.2,1.15,.1),smoothstep(.08,.55,c));
    rica=mix(rica,vec3(9.,5.6,2.),smoothstep(.62,1.,c));
    vec3 fina=mix(vec3(.03,.07,.9),vec3(.22,.7,3.6),smoothstep(.05,.55,c));
    fina=mix(fina,vec3(2.6,4.4,8.),smoothstep(.68,1.,c));
    tono=mix(rica,fina,clamp(max(smoothstep(.3,.75,az+(n-.5)*.5),(1.-smoothstep(.0,.3,x))*.7*lejos),0.,1.))*mix(1.,.3,noche);
    a*=dens*(1.-ed*ed);
    suma=.85;
  }
  if(a<.004) discard;
  gl_FragColor=vec4(tono,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-suma));
}`,
      })),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.name = "efectos";
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /**
   * Una partícula. y0: el piso ahí (donde rebota). color: para los pedazos de chapa. Devuelve la partícula, por si hay que tocarle algo.
   */
  add(kind, x, y, z, vx, vy, vz, y0 = -1e9, scale = 1, color = null) {
    const K = KINDS[kind],
      r = this.random;
    // Lleno: se va la más vieja.
    if (this.list.length >= MAX) this.list.shift();
    const life = K.life[0] + (K.life[1] - K.life[0]) * r(),
      o = { K, x, y, z, vx, vy, vz, y0, piso: y0 > -1e8 ? y0 : y - 0.14, id: r(), t: 0, life, size: (K.size[0] + (K.size[1] - K.size[0]) * r()) * scale, spin: r(), turn: (r() - 0.5) * (K.shape === 2 ? 3 : 0.15), color: color || K.color, nueva: true };
    this.list.push(o);
    return o;
  }
  /**
   * Llamarada de fuerza f en la boca del escape; back: hacia dónde sale, [x, z] o [x, y, z]; vel: la del auto. azul: 0 mezcla rica
   * (naranja, con hollín) a 1 bien quemada (azul, corta). espera: segundos hasta que se prende, para que caiga con su estampido (escape.js).
   */
  flame(f, x, y, z, back, vel, { azul = clamp01(0.9 - f), espera = 0 } = {}) {
    const r = this.random,
      [bx, by, bz] = back.length > 2 ? back : [back[0], 0, back[1]],
      largo = (0.1 + 0.62 * f ** 1.3) * (1 - 0.3 * azul) * (0.8 + 0.4 * r()),
      // Una sola lengua es un dibujo; dos o tres que se prenden a destiempo ya son fuego.
      n = f > 0.75 ? 3 : f > 0.4 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const o = this.add("lengua", x, y, z, vel[0], 0, vel[1]),
        k = i ? 0.55 + 0.35 * r() : 1,
        abre = 0.05 + 0.16 * r();
      o.boca = [bx + (r() - 0.5) * abre * 2, by + (r() - 0.35) * abre, bz + (r() - 0.5) * abre * 2].map((v) => v * largo * k);
      o.size = (0.045 + 0.1 * f) * k * (1 - 0.25 * azul) * (0.85 + 0.3 * r());
      o.life = (0.045 + 0.06 * f) * (0.8 + 0.4 * r()) * (1 - 0.25 * azul);
      o.t = -espera - i * (0.008 + 0.016 * r());
      o.color = [clamp01(azul + (r() - 0.5) * 0.2), 0, f];
      o.fuerza = f * k;
    }
    const b = this.add("brillo", x + bx * largo * 0.4, y, z + bz * largo * 0.4, vel[0], 0, vel[1], -1e9, 0.5 + 0.7 * f, [0, 1, 2].map((i) => [1.6, 0.5, 0.1][i] * (1 - azul) + [0.12, 0.3, 1.5][i] * azul));
    b.t = -espera;
    // Atrás de la llama, humo: gris y poco, u hollín si quemó rica.
    for (let i = 0, m = f > 0.3 ? Math.round(1 + 2.5 * f) : 0; i < m; i++) {
      const v = 1 + 3.5 * f * r(),
        o = this.add(r() > azul + 0.25 ? "hollin" : "humo", x + bx * 0.08, y, z + bz * 0.08, vel[0] * 0.82 + bx * v + (r() - 0.5) * 0.5, 0.15 + by * v + 0.3 * r(), vel[1] * 0.82 + bz * v + (r() - 0.5) * 0.5, -1e9, 0.7 + 0.5 * f);
      o.t = -espera - 0.02 - 0.03 * r();
      o.suave = 0.5;
      if (o.K === KINDS.humo) ((o.size *= 0.45), (o.life *= 0.45));
    }
    // Carbón encendido, sólo en los más fuertes, y no siempre: cada uno con su tamaño, su velocidad y su rumbo.
    if (f > 0.6 && r() < 0.75)
      for (let i = 0, m = 1 + Math.floor(12 * (f - 0.5) * r()); i < m; i++) {
        const v = 1 + 9 * r() * r(),
          abre = 0.6 + 2.6 * r(),
          o = this.add("brasa", x, y, z, vel[0] * (0.85 + 0.15 * r()) + bx * v + (r() - 0.5) * abre, by * v + (r() - 0.35) * abre, vel[1] * (0.85 + 0.15 * r()) + bz * v + (r() - 0.5) * abre, y - 0.22);
        o.t = -espera - 0.03 * r();
        o.rastro = 0.35 + 1.1 * r();
        const h = enfria(0.35 * r()); // no salen todas igual de calientes
        o.color = o.K.color.map((c, j) => c * h[j]);
      }
  }
  /** Una luz roja (o blanca) quieta que tiñe el humo de cerca: las de cola. k: cuánto; 0 la apaga. */
  cola(x, y, z, k) {
    this.u.foco.value[1].set(x, y, z, 1);
    this.u.focoCol.value[1].set(0.2 * k, 0.016 * k, 0.01 * k);
  }
  /**
   * La luz de la llamarada en el piso y el paragolpes: pide prestada una de las que ya hay (LampBounce, daylight.js; una luz más obliga a
   * recompilar todo), la que menos alumbra. Se llama después de ponerlas en su lugar. noche: 0 a 1.
   */
  alumbra(luces, noche) {
    const d = this.destello;
    this.u.noche.value = noche;
    if (!(d.k > 0.02) || !(noche > 0.05) || !luces?.length) return null;
    const l = luces.reduce((a, b) => (b.intensity < a.intensity ? b : a));
    l.position.set(d.x, d.y, d.z);
    l.color.setRGB(1 - 0.85 * d.azul, 0.33 + 0.07 * d.azul, 0.05 + 0.95 * d.azul);
    l.intensity = 2 * d.k * noche;
    return l;
  }
  /**
   * Un golpe a v m/s en (x, y, z), con la normal n = [nx, nz] hacia el auto y la velocidad del auto:
   * chispas a lo largo de la pared, pedazos y, si es fuerte, vidrios.
   */
  crash(v, x, y, z, n, vel, y0, paint = null, k = 1) {
    // k: cuánto larga (los niveles bajos, menos).
    const r = this.random,
      s = () => r() - 0.5,
      along = vel[0] * -n[1] + vel[1] * n[0],
      sx = -n[1] * along,
      sz = n[0] * along,
      slide = Math.abs(along);
    const sparks = k * Math.min(45, Math.round((v > 1.5 ? v * 2.2 : 0) + (slide > 4 ? slide * 0.35 : 0)));
    for (let i = 0; i < sparks; i++)
      this.add("chispa", x, y + s() * 0.4, z, sx * (0.4 + 0.5 * r()) + (n[0] * r() + s()) * (1.5 + v * 0.4), 0.5 + r() * (1.5 + v * 0.25), sz * (0.4 + 0.5 * r()) + (n[1] * r() + s()) * (1.5 + v * 0.4), y0);
    if (v > 4)
      for (let i = 0; i < k * Math.min(26, (v - 3) * 2.2); i++)
        this.add("pedazo", x + s() * 0.8, y + s() * 0.4, z + s() * 0.8, sx * 0.5 + n[0] * r() * v * 0.35 + s() * 4, 0.8 + r() * v * 0.28, sz * 0.5 + n[1] * r() * v * 0.35 + s() * 4, y0, 1, paint && r() < 0.45 ? paint : null);
    if (v > 6)
      for (let i = 0; i < k * Math.min(70, (v - 5) * 7); i++)
        this.add("vidrio", x + s() * 0.9, y + 0.15 + r() * 0.5, z + s() * 0.9, sx * 0.6 + n[0] * r() * v * 0.3 + s() * 5, 0.6 + r() * v * 0.25, sz * 0.6 + n[1] * r() * v * 0.3 + s() * 5, y0);
    // La nube de polvo, óxido y pintura que salta de golpe, y la que cae de abajo del auto.
    if (v > 5) for (let i = 0; i < k * Math.min(16, v * 0.9); i++) this.add("tierra", x + s(), y0 + 0.2 + r() * 0.5, z + s(), sx * 0.3 + n[0] * r() * 2 + s() * 4, 0.6 + r() * (1 + v * 0.06), sz * 0.3 + n[1] * r() * 2 + s() * 4, y0, 0.9 + v * 0.02, [0.55, 0.53, 0.5]).suave = 0.4; // fina: deja ver el golpe
  }
  /** Un vidrio que estalla en (x, y, z), a lo largo de `u` [x, z] (medio ancho `l`), con la velocidad del auto. */
  estalla(x, y, z, u, l, vel, y0, n = 40) {
    const r = this.random;
    for (let i = 0; i < n; i++) {
      const t = (r() * 2 - 1) * l;
      this.add("vidrio", x + u[0] * t, y + (r() - 0.5) * 0.35, z + u[1] * t, vel[0] * (0.55 + 0.4 * r()) + (r() - 0.5) * 3, r() * 1.8 - 0.3, vel[1] * (0.55 + 0.4 * r()) + (r() - 0.5) * 3, y0, 0.9);
    }
  }
  clear() {
    this.list.length = 0;
  }
  /** Mueve y sube las partículas. light: color de la luz del ambiente (lo que no brilla solo). sol: { dir, color [r, g, b] }, o nada de noche. */
  update(dt, light, sol = null) {
    let n = 0;
    const u = this.u,
      d = this.destello,
      [wx, wz] = this.soplo;
    if (sol) (u.sol.value.copy(sol.dir), u.solK.value.set(...sol.color));
    else u.solK.value.set(0, 0, 0);
    d.k = d.azul = 0;
    d.x = d.y = d.z = 0;
    const { at, tone, way, pie } = this;
    this.list = this.list.filter((o) => {
      if ((o.t += dt) < o.life && !(o.quieto && o.K.queda)) return true;
      // Lo que cayó al piso queda ahí un rato (restos.js), si hay dónde.
      if (this.deja && o.K.queda && o.y < o.y0 + 0.06 && o.id < o.K.queda) this.deja(o.x, o.y0, o.z, o.size * 0.8, o.color);
      return false;
    });
    for (const o of this.list) {
      const K = o.K;
      if (o.nueva) {
        // Recién largada: el auto ya se movió en este cuadro. Moverla otra vez la dejaba medio metro adelante del caño a 100 km/h.
        o.nueva = false;
        if (K.shape === 5) o.t = Math.min(o.t, 0.006);
      } else if (o.t < 0) ((o.x += o.vx * dt), (o.z += o.vz * dt)); // todavía no se prendió: va con el auto
      else this.mueve(o, dt, wx, wz);
      if (o.t < 0) continue;
      const k = o.t / o.life,
        q = (K.streak || 0) * (o.rastro || 1);
      if (K.shape === 5) {
        // Se estira en la primera mitad y después se corta de la boca y se va.
        const sale = Math.min(1, 0.45 + 1.1 * k),
          corre = 0.5 * sale + 0.35 * Math.max(0, k - 0.55),
          [bx, by, bz] = o.boca,
          luz = o.fuerza * (1 - k * k);
        at.setXYZW(n, o.x + bx * corre, o.y + by * corre, o.z + bz * corre, o.size * (0.75 + 0.6 * k));
        tone.setXYZW(n, o.color[0], k, o.color[2], K.alpha);
        pie.setXY(n, -2e9, o.id);
        way.setXYZW(n, bx * sale, by * sale, bz * sale, 5 + o.id * 0.999);
        n++;
        d.k += luz;
        d.azul += luz * clamp01((o.color[0] - 0.5) * 2.5); // el hollín encendido da casi toda la luz: el azul alumbra sólo si no hay naranja
        d.x += luz * (o.x + bx * 0.6);
        d.y += luz * (o.y + 0.04);
        d.z += luz * (o.z + bz * 0.6);
        continue;
      }
      const a = (o.suave || 1) * (K.shape === 0 ? K.alpha * Math.min(1, K.nace ? o.t / Math.min(K.nace, o.life * 0.35) : k * 8) * (1 - k) ** 1.4 : K.shape === 4 ? K.alpha * (1 - k) : K.alpha * Math.min(1, (1 - k) * 4)),
        L = !K.glow ? light : K.shape === 1 ? enfria(k) : [1 - 0.5 * k, (1 - k) * 0.9 + 0.1, 1 - k];
      at.setXYZW(n, o.x, o.y, o.z, o.size);
      tone.setXYZW(n, o.color[0] * L[0], o.color[1] * L[1], o.color[2] * L[2], a);
      pie.setXY(n, o.piso, K.glow && K.shape === 0 ? 2 + o.id : o.id); // de 2 en adelante: resplandor
      const m = K.shape === 1 ? this.marcha : QUIETO;
      way.setXYZW(n, (o.vx - m[0]) * q, o.vy * q, (o.vz - m[1]) * q, K.shape + (((o.spin % 1) + 1) % 1) * 0.999);
      n++;
    }
    if (d.k > 0) ((d.x /= d.k), (d.y /= d.k), (d.z /= d.k), (d.azul /= d.k), (d.k = Math.min(1.6, d.k)));
    u.foco.value[0].set(d.x, d.y, d.z, 1.3);
    u.focoCol.value[0].set(2.2 * d.k * (1 - 0.7 * d.azul), 0.85 * d.k, (0.25 + 1.6 * d.azul) * d.k);
    this.mesh.visible = n > 0;
    this.geometry.instanceCount = n;
    if (n)
      for (const [b, w] of [[at, 4], [tone, 4], [way, 4], [pie, 2]]) {
        b.clearUpdateRanges();
        b.addUpdateRange(0, w * n);
        b.needsUpdate = true;
      }
  }
  mueve(o, dt, wx, wz) {
    const K = o.K,
      f = Math.exp(-K.drag * dt),
      gas = K.shape === 0 && !K.glow;
    o.vx = gas ? wx + (o.vx - wx) * f : o.vx * f;
    o.vz = gas ? wz + (o.vz - wz) * f : o.vz * f;
    o.vy = o.vy * (K.g > 6 ? 1 : f) - K.g * dt;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.z += o.vz * dt;
    o.size += K.grow * dt;
    o.spin += o.turn * dt;
    if (K.bounce && o.y < o.y0 + 0.02) {
      o.y = o.y0 + 0.02;
      if (K.frio && o.vy < -0.6) o.t += K.frio * o.life * this.random(); // cada golpe contra el piso la enfría: algunas se apagan ahí
      o.vy = Math.abs(o.vy) < 0.6 ? 0 : -o.vy * K.bounce;
      o.vx *= 0.6;
      o.vz *= 0.6;
      o.turn *= 0.5;
      o.quieto = o.vy === 0 && Math.abs(o.vx) + Math.abs(o.vz) < 0.15;
    }
    // El humo que crece contra el piso se apoya en él: no se mete abajo.
    if (gas && o.piso > -1e8 && o.y < o.piso + o.size * 0.45) o.y += (o.piso + o.size * 0.45 - o.y) * Math.min(1, dt * 6);
  }
}
/** Una chispa se enfría: amarilla, naranja, roja y nada. k: edad, 0 a 1. */
const enfria = (k) => [(1 - k) ** 0.7, (1 - k) ** 2, (1 - k) ** 4];
/** Las bocas del escape de un auto del tránsito, en sus ejes. nombre: el modelo que se ve; de los que no están en escapes.js, atrás a la derecha. */
export const bocasDe = (nombre, medio) => (ESCAPES[nombre] ? escapeDe(nombre).bocas : escapeDe(null).bocas.map((b) => ({ ...b, z: medio + 0.02 })));
const QUIETO = [0, 0];
const clamp01 = (x) => Math.max(0, Math.min(1, x));
/**
 * Una boca de escape (escapes.js, en los ejes del auto) puesta en el mundo: el auto en (x, y, z) con el giro q (cuaternión, con cabeceo y
 * rolido: al soltar, la cola sube unos centímetros y la llama nacía abajo del caño). dir: hacia dónde tira.
 */
export function bocaMundo(b, x, y, z, q) {
  const v = new T.Vector3(b.x, b.y, b.z).applyQuaternion(q),
    d = new T.Vector3(...(b.dir || (b.lado ? [0.9, 0, 0.44] : [0, 0, 1]))).applyQuaternion(q);
  return { x: x + v.x, y: y + v.y, z: z + v.z, dir: d.toArray() };
}

/**
 * Sacudida de la cámara: `hit` la carga (0 a 1) y `offset` da el corrimiento, que se apaga solo. Con `lado` y `frente` (hacia dónde lo
 * empujó el golpe, en los ejes del auto) la cámara primero sigue de largo para el otro lado y vuelve una sola vez: eso es lo que da peso;
 * el temblor solo parecía un celular vibrando.
 */
export class Shake {
  constructor() {
    this.k = 0;
    this.t = 0;
    this.golpe = null;
  }
  hit(v, lado = 0, frente = 0) {
    this.k = Math.min(1, this.k + v);
    if ((lado || frente) && v > 0.25 && !(this.golpe?.t < 0.12)) this.golpe = { t: 0, v: Math.min(1, v), lado, frente };
  }
  offset(dt) {
    this.t += dt;
    this.k = Math.max(0, this.k - dt * 1.7);
    const a = this.k * this.k,
      n = (f, s) => Math.sin(this.t * f + s) * 0.6 + Math.sin(this.t * f * 1.73 + s * 2.1) * 0.4;
    let e = 0;
    const g = this.golpe;
    if (g) {
      g.t += dt;
      e = g.v * Math.sin(Math.min(1, g.t / 0.42) ** 0.6 * Math.PI) * Math.exp(-2.5 * g.t);
      if (g.t > 0.42) this.golpe = null;
    }
    if (a < 1e-5 && !this.golpe) return null;
    return {
      x: n(41, 0) * 0.13 * a - (g ? g.lado * e * 0.35 : 0),
      y: n(47, 2) * 0.11 * a - e * 0.06,
      z: g ? g.frente * e * 0.55 : 0,
      roll: n(37, 4) * 0.035 * a + (g ? g.lado * e * 0.05 : 0),
      pitch: n(43, 1) * 0.025 * a - (g ? Math.abs(g.frente) * e * 0.025 : 0),
    };
  }
}

/** Joystick (Gamepad API, disposición estándar) → { steer, gas, frena, mano, bocina, camara, rearma, mapa }. */
export function readPad(pad) {
  if (!pad?.connected) return null;
  const b = (i) => pad.buttons[i]?.value ?? +!!pad.buttons[i]?.pressed,
    raw = pad.axes[0] || 0,
    m = Math.max(0, (Math.abs(raw) - 0.1) / 0.9);
  // Curva suave en el medio; cruceta como teclado.
  const steer = b(14) ? -1 : b(15) ? 1 : Math.sign(raw) * m ** 1.5;
  return { steer, gas: b(7), frena: b(6), mano: b(0) > 0.5, bocina: b(1) > 0.5, camara: b(3) > 0.5, rearma: b(2) > 0.5, mapa: b(8) > 0.5, pausa: b(9) > 0.5, accion: b(12) > 0.5, sube: b(5) > 0.5, baja: b(4) > 0.5, embrague: Math.max(0, ((pad.axes[3] || 0) - 0.12) / 0.8) };
}
