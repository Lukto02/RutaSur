// Las gotas del parabrisas con la cámara de adentro: cada píxel se lleva al vidrio de verdad (metros a lo ancho y vidrio arriba) y ahí se sabe cuándo lo
// barrió cada escobilla (limpiaparabrisas.js), con su eje, su largo y su ritmo. Antes las gotas estaban pegadas a la pantalla y se limpiaban con otro
// reloj, por un lugar por el que la escobilla no pasaba. El texto va en el último pase (post.js y cine-post.js).
import * as T from "three";

export const PARABRISAS = {
  // De la pantalla (u, v, 1) al vidrio: x y s son los dos primeros sobre el tercero.
  vidrioH: { value: new T.Matrix3() },
  // Medio ancho abajo y arriba, el largo, y si se está mirando desde adentro.
  vidrioB: { value: new T.Vector4(0.6, 0.5, 0.6, 0) },
  // El ojo en los ejes del vidrio (x, s, alto) y cuánto se curva hacia los costados.
  vidrioO: { value: new T.Vector4(0, 0, 1, 0) },
  escoA: { value: new T.Vector4(-0.52, 0, 0.03, 0) }, // los dos ejes
  escoR: { value: new T.Vector4(0.08, 0.53, 0.06, 1.62) }, // desde y hasta qué radio; ángulo parado y cuánto gira
  escoT: { value: new T.Vector4(1e3, 1.35, 1e3, 1.35) }, // cuánto hace que arrancó esta pasada y cuánto dura; y la anterior
};
export const PARABRISAS_GLSL = `uniform mat3 vidrioH;
uniform vec4 vidrioB, vidrioO, escoA, escoR, escoT;
float azarV(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ruidoV(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(azarV(i),azarV(i+vec2(1,0)),f.x),mix(azarV(i+vec2(0,1)),azarV(i+1.),f.x),f.y); }
// Cuánto hace que pasó una escobilla por este punto del vidrio (1e3: no llega). borde: metros adentro del abanico (negativo, afuera).
float barridoV(vec2 g, out float borde){
  float edad=1e3; borde=-9.;
  for(int i=0;i<2;i++){
    vec2 d=g-(i==0?escoA.xy:escoA.zw);
    float R=length(d),th=atan(d.y,d.x),b=min(min(R-escoR.x,escoR.y-R),min(th-escoR.z,escoR.z+escoR.w-th)*R);
    borde=max(borde,b);
    if(b<0.) continue;
    // Sube y baja como un seno: el momento en que pasa por este ángulo, yendo y volviendo.
    float f=acos(1.-2.*clamp((th-escoR.z)/escoR.w,0.,1.))/6.28319,e=escoT.x,D=escoT.y;
    edad=min(edad,e>=(1.-f)*D?e-(1.-f)*D:e>=f*D?e-f*D:escoT.z-(1.-f)*escoT.w);
  }
  return edad;
}
vec2 gotasVidrio(vec2 uv, out float drop, out float rim, out float glint){
  drop=0.; rim=0.; glint=0.;
  vec3 h=vidrioH*vec3(uv,1.);
  vec2 g=h.xy/max(h.z,1e-4);
  // Metros por unidad de pantalla, para devolver la imagen de la gota.
  vec2 m=max(abs(vec2(vidrioH[0].x-g.x*vidrioH[0].z,vidrioH[1].y-g.y*vidrioH[1].z))/max(h.z,1e-4),.05);
  // La curva: el vidrio se aparta del plano hacia los costados.
  g=mix(g,vidrioO.xy,clamp(vidrioO.w*g.x*g.x/vidrioO.z,-.3,.3));
  if(h.z<=0.||g.y<-.03||g.y>vidrioB.z+.03||abs(g.x)>mix(vidrioB.x,vidrioB.y,g.y/vidrioB.z)) return uv;
  float borde,edad=barridoV(g,borde);
  bool barre=edad<60.;
  vec2 res=uv;
  float seca=rain*(barre?smoothstep(.3,7.,edad)*.5:1.);
  // La película de agua donde la goma no llega: la imagen ondula, chorreada para abajo.
  vec2 q0=vec2(g.x*62.,g.y*15.+rainTime*.35);
  float onda=ruidoV(q0)-.5;
  res+=vec2(onda,ruidoV(q0+19.)-.5)*vec2(.0075,.0045)*seca;
  rim+=seca*.22*smoothstep(.1,.45,abs(onda));
  // El cordón de agua que la goma deja en el borde de lo barrido.
  if(escoT.x<60.){
    float c=smoothstep(.007,.0015,abs(borde+.002+.004*(ruidoV(g*95.)-.5)))*rain;
    res+=vec2(0.,.016)*c; rim=max(rim,c*.65); glint+=c*.35*ruidoV(g*140.);
    // Y las rayitas finas que quedan un momento atrás de la goma.
    if(barre){ vec2 d=g-(length(g-escoA.xy)<escoR.y&&g.x<escoA.z+.1?escoA.xy:escoA.zw); float r=ruidoV(vec2(length(d)*420.,atan(d.y,d.x)*3.)); rim+=.3*smoothstep(.72,.9,r)*smoothstep(1.1,.0,edad)*rain; }
  }
  for(int l=0;l<3;l++){
    float sc=l==0?26.:l==1?46.:84.;
    vec2 q=g*sc+float(l)*3.7,id=floor(q),f=fract(q)-.5;
    float a=azarV(id+float(l)*17.),b=fract(a*7.13),c3=fract(a*13.7),d4=fract(a*31.3);
    float here=step(d4,rain*mix(.5,.3,g.y/vidrioB.z)*(l==0?.45:l==1?.75:1.));
    // En lo barrido cada gota cae a su tiempo después de la pasada; afuera viven, se cargan y se secan.
    float cae=b*3.4,life=fract(rainTime*(.03+.04*a)+a*5.);
    float show=barre?smoothstep(cae,cae+.05,edad):smoothstep(1.,.7,life)*smoothstep(0.,.04,life);
    float t=barre?max(0.,edad-cae):life*9.;
    // El viento las lleva vidrio arriba; paradas, las gordas se caen de a poco.
    float slide=(max(speed-7.,0.)*.0034-(l==0?.004:.0))*max(t,0.)*sc;
    vec2 c=vec2(a-.5,c3-.5)*.5+vec2(0.,clamp(slide,-.6,1.2));
    float r=mix(.13,.3,fract(a*5.9))/(1.+abs(slide)*.3),est=1.+min(2.2,abs(slide)*1.6);
    vec2 d=(f-c)*vec2(1.,1./mix(1.12,est,step(0.,(f.y-c.y)*-sign(slide))));
    float dl=length(d),k=smoothstep(r,r*.8,dl)*here*show*step(abs(c.y),.5+r);
    if(k>0.){
      vec2 dn=d/r;
      res=mix(res,uv-(f-c)/sc/m-dn*vec2(.07/aspect,.07),k);
      drop=max(drop,k);
      rim=max(rim,k*smoothstep(.55,1.,dl/r));
      glint=max(glint,k*smoothstep(.3,0.,length(dn-vec2(-.3,.45))));
    }
  }
  rim=min(rim,1.);
  return clamp(res,.002,.998);
}
`;
/** El plano del vidrio (limpiaparabrisas.js, `vidrio`) y las escobillas, una vez por auto. */
export function medida(V, cual) {
  const a = V.P(0, 0), b = V.P(0, V.L), U = new T.Vector3(0, (b[1] - a[1]) / V.L, (b[2] - a[2]) / V.L), medio = V.d(0, V.L / 2);
  // El borde del vidrio: donde deja de ser vidrio no se sabe; alcanza con el ancho de la cabina.
  return { A: new T.Vector3(...a), U, N: new T.Vector3(...V.n), L: V.L, curva: (V.d(0.5, V.L / 2) + V.d(-0.5, V.L / 2) - 2 * medio) / 2 / 0.25, ...cual };
}
const M3 = new T.Matrix3(), R3 = new T.Matrix3(), O = new T.Vector3(), Q = new T.Vector3(), D = [0, 1, 2].map(() => new T.Vector3()), inv = new T.Matrix4();
/** Con la cámara ya puesta en los ojos de quien maneja. W: medida(); motor: el de las escobillas. */
export function mira(W, camera, chapa, motor) {
  inv.copy(chapa.matrixWorld).invert();
  O.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv);
  // Las tres columnas de la dirección: la esquina de abajo y lo que cambia a lo ancho y a lo alto de la pantalla.
  const e = camera.projectionMatrixInverse.elements, tx = e[0], ty = e[5];
  D[0].set(2 * tx, 0, 0);
  D[1].set(0, 2 * ty, 0);
  D[2].set(-tx, -ty, -1);
  for (const d of D) { const l = d.length(); d.transformDirection(camera.matrixWorld).multiplyScalar(l).transformDirection(inv).multiplyScalar(l); }
  Q.subVectors(W.A, O);
  M3.set(1, W.U.x, Q.x, 0, W.U.y, Q.y, 0, W.U.z, Q.z).invert();
  R3.set(D[0].x, D[1].x, D[2].x, D[0].y, D[1].y, D[2].y, D[0].z, D[1].z, D[2].z);
  PARABRISAS.vidrioH.value.multiplyMatrices(M3, R3);
  Q.subVectors(O, W.A);
  PARABRISAS.vidrioO.value.set(Q.x, Q.dot(W.U), Math.abs(Q.dot(W.N)) || 1, W.curva * Math.sign(Q.dot(W.N)));
  PARABRISAS.vidrioB.value.set(W.w0, W.w1, W.L, 1);
  PARABRISAS.escoA.value.set(...W.ejes);
  PARABRISAS.escoR.value.set(W.r0, W.r1, W.parado, W.gira);
  PARABRISAS.escoT.value.set(motor.t, motor.D, motor.a, motor.aD);
}
/** Dónde cae en el vidrio un punto de la pantalla (0 a 1): lo mismo que el sombreador, para las pruebas. */
export function enVidrio(u, v) {
  const h = new T.Vector3(u, v, 1).applyMatrix3(PARABRISAS.vidrioH.value), o = PARABRISAS.vidrioO.value, g = [h.x / h.z, h.y / h.z], k = Math.min(0.3, Math.max(-0.3, (o.w * g[0] * g[0]) / o.z));
  return h.z > 0 ? [g[0] + (o.x - g[0]) * k, g[1] + (o.y - g[1]) * k] : null;
}
/** Hace cuánto barrió la escobilla `i` un ángulo `k` (0 a 1 de su recorrido). */
export function edad(motor, k) {
  const f = Math.acos(1 - 2 * k) / (2 * Math.PI), { t: e, D } = motor;
  return e >= (1 - f) * D ? e - (1 - f) * D : e >= f * D ? e - f * D : motor.a - (1 - f) * motor.aD;
}
