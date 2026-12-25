// La orilla en el agua: los cerros, los edificios, los árboles, los muelles y las luces que se reflejan en un río o un lago. Va en el último
// pase de post.js (Alta) y en el de reflejos de cine-post.js (Ultra): un rayo contra la profundidad de lo ya dibujado, sólo en los píxeles
// que el agua marcó. El cielo reflejado, las olas y el brillo del sol los pone el sombreador del agua (agua-vista.js): donde el rayo no
// encuentra nada queda eso.
//
// La marca es el alfa de la escena en negativo: -1, agua que refleja del todo; 0, nada. Lo que se dibuja encima (vidrios, humo, luces que
// suman) sólo la puede subir, así que nunca aparece agua donde no hay.
import * as T from "three";

/** marca: 1 mientras se dibuja la escena con reflejos; hay: 1 si en este cuadro se dibujó agua; olas: la textura de agua-vista.js. */
export const aguaUniforms = {
  aguaMarca: { value: 0 },
  aguaHay: { value: 0 },
  aguaOlas: { value: null },
};
const blanda = [];
/** Materiales de agua con transparencia: marcan con otra mezcla, y sólo cuando hay quien lea la marca. */
export function mezclaDeAgua(m) {
  Object.assign(m, { transparent: true, forceSinglePass: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor });
  blanda.push(m);
  pone(m, false);
  return m;
}
function pone(m, si) {
  // alfa = lo que había × (1 - a) - 0,75 a: con el agua opaca, -0,75.
  m.blendAlpha = 0.75;
  m.blendEquationAlpha = si ? T.ReverseSubtractEquation : T.AddEquation;
  m.blendSrcAlpha = si ? T.ConstantAlphaFactor : T.ZeroFactor;
  m.blendDstAlpha = si ? T.OneMinusSrcAlphaFactor : T.OneFactor;
}
/** Antes y después de dibujar la escena (post.js). Sin reflejos, el alfa queda como siempre. */
export function marcaAgua(si) {
  if (si) aguaUniforms.aguaHay.value = 0;
  if (aguaUniforms.aguaMarca.value === +si) return;
  aguaUniforms.aguaMarca.value = +si;
  for (const m of blanda) pone(m, si);
}

/**
 * vec4 aguaRefleja(uv, P): P, el punto en la cámara. Devuelve el color ya pesado y, en alfa, cuánto tapa. El que lo incluye define antes:
 * AG_LEJOS(uv), la distancia de lo dibujado; AG_UV(Q), dónde cae en la pantalla; AG_COLOR(uv, borroso); AG_ARRIBA, el cenit en la cámara;
 * AG_MUNDO, la matriz de la cámara al mundo.
 */
export const REFLEJO_AGUA_GLSL = `
uniform sampler2D tAgua, aguaOlas;
uniform float aguaReloj;
/** 1 donde no hay agua marcada, 0 en el agua. */
float aguaSeco(vec2 uv){ return smoothstep(-.12,0.,texture2D(tAgua,uv).a); }
vec4 aguaRefleja(vec2 uv, vec3 P){
  float k=clamp(-texture2D(tAgua,uv).a,0.,1.);
  if(k<.03) return vec4(0.);
  float z=-P.z; vec3 V=normalize(P),W=(AG_MUNDO*vec4(P,1.)).xyz;
  float nv=clamp(-dot(V,AG_ARRIBA),0.,1.),F=.02+.98*pow(1.-nv,4.4)/1.25;
  k*=F;
  if(k<.025) return vec4(0.);
  // Las mismas olas chicas del agua: mueven el reflejo. Más allá de unos metros son menos que un píxel y lo estiran para abajo.
  float lod=log2(max(z*z*.0011/max(nv*z,.4),.0005)*95.);
  vec2 o=(textureLod(aguaOlas,mat2(.94,.34,-.34,.94)*W.xz/5.3+aguaReloj*vec2(.13,.06),lod).rg-.5)*.34
    +(textureLod(aguaOlas,mat2(.5,.87,-.87,.5)*W.xz/21.+aguaReloj*vec2(.07,.035),lod-2.).rg-.5)*.26*(1.-smoothstep(5.,7.5,lod));
  // De costado se mueve menos que a lo largo: al ras, una pendiente cambia la altura del rayo y casi no el rumbo.
  vec3 N=normalize(vec3(-o.x,1.,-o.y)*mat3(AG_MUNDO));
  vec3 R=reflect(V,N);
  float sube=dot(R,AG_ARRIBA);
  if(sube<.006) R=normalize(R+AG_ARRIBA*(.012-sube));
  float t=.25+z*.02,antes=0.; vec2 dio=vec2(-1.); bool fuera=false;
  for(int i=0;i<22;i++){
    vec3 Q=P+R*t;
    if(Q.z>-.1){ fuera=true; break; }
    vec2 q=AG_UV(Q);
    if(q.x<0.||q.x>1.||q.y<0.||q.y>1.){ fuera=true; break; }
    float d=-Q.z-AG_LEJOS(q);
    if(d>0.&&d<t*.4+.3){
      float a=antes,b=t;
      for(int j=0;j<4;j++){ float m=(a+b)*.5; vec3 M=P+R*m; if(-M.z>AG_LEJOS(AG_UV(M))) b=m; else a=m; }
      dio=AG_UV(P+R*b); break;
    }
    antes=t; t*=1.42;
  }
  // Se acabaron los pasos y el rayo sigue en la pantalla: apunta al cielo o a un cerro lejano, y a esa distancia es el píxel que está en
  // esa dirección. Antes el cielo se reflejaba porque el rayo chocaba con el fondo de la cámara: al llevarlo de 2,8 a 10 km se perdieron las
  // nubes del lago y el cerro quedó con el borde cortado. Así no depende de hasta dónde ve la cámara.
  if(dio.x<0.&&!fuera){ vec3 L=P+R*1e5;
    if(L.z<-.1){ vec2 q=AG_UV(L); if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&AG_LEJOS(q)>-(P+R*antes).z) dio=q; } }
  if(dio.x<0.) return vec4(0.);
  // Lo que se encontró es más agua (la misma lámina, por el margen de la profundidad): el cielo de siempre.
  if(texture2D(tAgua,dio).a<-.02) return vec4(0.);
  float borde=smoothstep(0.,.08,dio.x)*smoothstep(1.,.92,dio.x)*smoothstep(1.,.86,dio.y);
  float s=.0025+.012*smoothstep(3.,90.,z);
  vec3 c=(AG_COLOR(dio,s)*2.+AG_COLOR(dio+vec2(0.,s),s)+AG_COLOR(dio+vec2(0.,s*2.2),s))*.25;
  // Las olas mezclan lo de arriba y lo de abajo: menos color. En el agua barrosa, casi gris: un cerro celeste sobre marrón daba lila.
  vec3 b=AG_COLOR(uv,.002); float barro=smoothstep(.08,.35,(b.r-b.b)/max(b.r,.01));
  c=mix(c,dot(c,vec3(.3,.59,.11))*vec3(1.),.22+.6*barro);
  k*=borde*(.92-.3*barro);
  return vec4(min(c,vec3(6.))*k,k);
}
`;
