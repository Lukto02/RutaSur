// Las nubes de buen tiempo de todos los perfiles menos Ultra (cine-nubes.js): cúmulos con espesor, de base chata y gris y copa blanca. Antes
// eran una lámina de ruido calculado: manchas grandes, borrosas y estiradas en todas las capturas. Se recorre la capa de abajo hacia arriba en
// PASOS cortes; el ruido está horneado en public/tex/nubes.png (R: dónde hay nube, G: los bollos; survey/nubes.py lo hace y lo simula).
import * as T from "three";

const ruido = { value: null },
  viento = { get value() { return (performance.now() / 1000) * 0.006; } }; // unos 7 m/s con la base a 1.200 m
export const nubesClaras = { ruidoN: ruido, vientoN: viento };
if (typeof document !== "undefined")
  new T.TextureLoader().load("/tex/nubes.png", (t) => {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.NoColorSpace;
    t.minFilter = T.LinearMipmapLinearFilter;
    ruido.value = t;
  });

export const NUBES_GLSL = `
 uniform sampler2D ruidoN; uniform float vientoN;
 #define PASOS 8
 // xyz: cuánta luz; w: cuánto tapa. h: seno de la altura.
 vec4 cumulosEn(vec3 n,float h,vec3 sol){
  vec2 q=n.xz/(h+.07)+vec2(vientoN,vientoN*.35);
  // Primero, de lejos: donde no puede haber nube no se recorre nada.
  vec2 lado=n.xz/(h+.07)*.3*min(1.,h*3.2+.12);
  if(max(textureLod(ruidoN,q*.24,1.).r,textureLod(ruidoN,(q+lado*.6)*.24,2.).r)<.4) return vec4(0.);
  float lod=max(0.,log2(length(lado)/float(PASOS)*.65*256.*1.3));
  // Corrido al azar por píxel: si no, se ven los cortes.
  float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),paso=1.,L=0.;
  vec2 S=normalize(sol.xz+1e-4)*.13;
  for(int i=0;i<PASOS;i++){
   float k=(float(i)+.3+.4*ign)/float(PASOS);
   vec2 p=(q+lado*k)*.24;
   float m=textureLod(ruidoN,p,0.).r,d=(textureLod(ruidoN,p*2.7+vec2(.3+.05*k,-.03*k),lod).g-.5)*.42*(.55+.9*k)-.66-.34*k*k;
   float a=smoothstep(0.,.17,m+d)*.66;
   if(a>.003){
    float hacia=textureLod(ruidoN,p+S*.24,0.).r+d-.17*k;
    L+=paso*a*(.44+.46*k+.36*(1.-smoothstep(-.12,.18,hacia)));
    paso*=1.-a;
    if(paso<.03) break;
   }
  }
  float t=1.-paso;
  return t<.004?vec4(0.):vec4(vec3(.97,.985,1.)*min(L/t,1.12),t*smoothstep(.012,.07,h));
 }`;
