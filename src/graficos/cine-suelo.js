// El piso en Ultra (cine.js): relieve y brillo del asfalto, el hormigón, el adoquín y la vereda, grietas con hondura, pintura con
// espesor y el grano del suelo de cerca. Se suma a los sombreadores de la calle y del terreno de world.js: los demás perfiles no
// lo compilan. El brillo se calcula acá a mano: los materiales son Lambert, que no tiene.
import * as T from "three";
import { rainUniforms } from "../cielo/rain.js";
import { LADO, N, u as pasto } from "./cine-pasto.js";

// El cielo del horizonte (main.js). wetSky no sirve: en seco queda en cero.
const negro = new T.Vector3();
const cineCielo = {
  get value() {
    return globalThis.__sky?.material?.uniforms?.horizon?.value ?? negro;
  },
};
let baldosaNR = null;
function normalBaldosa() {
  if (!baldosaNR) {
    baldosaNR = new T.TextureLoader().load("/tex/baldosa_nr.jpg");
    baldosaNR.wrapS = baldosaNR.wrapT = T.RepeatWrapping;
    baldosaNR.anisotropy = 8;
  }
  return baldosaNR;
}
// Reflejo del sol en una superficie de rugosidad `rug` (GGX con 4 % de frente), con la sombra ya puesta en directLight, y el del
// cielo bajo al ras. `cineEsp` 0: nada (pasto, tierra).
const BRILLO = `
float cineRug=.8, cineEsp=0.;
vec3 cineBrillo(vec3 N, vec3 V, vec3 L, vec3 luz){
  vec3 H=normalize(L+V);
  float nl=max(dot(N,L),0.),nv=max(dot(N,V),.03),nh=max(dot(N,H),0.),a=cineRug*cineRug,a2=a*a;
  float q=nh*nh*(a2-1.)+1.,D=a2/(3.1416*q*q),k=a*.5;
  float G=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));
  float F=.04+.96*pow(1.-max(dot(H,V),0.),5.);
  return luz*nl*min(D*G*F,6.);
}
`;
const APLICA = `#include <lights_fragment_end>
#if NUM_SUN_LIGHTS > 0
 if(cineEsp>0.){
   vec3 cv=normalize(vViewPosition); cineRug=mix(cineRug,.3,wet);
   reflectedLight.directDiffuse+=cineEsp*cineBrillo(normal,cv,sunLights[0].direction,directLight.color);
   float ras=pow(1.-max(dot(normal,cv),0.),5.);
   reflectedLight.indirectDiffuse+=cineEsp*mix(vec3(dot(cineCielo,vec3(.3,.59,.11))),cineCielo,.45)*ras*(1.-cineRug)*.35*(1.-wet);
 }
#endif`;
const cambia = (s, de, a) => {
  if (!s.includes(de)) console.warn("cine-suelo: falta el ancla", de.slice(0, 60));
  return s.replace(de, a);
};
// Grietas: borde entre celdas de Voronoi (dos vueltas de 9), torcidas con ruido y sólo en algunas zonas. Devuelve hacia dónde cae
// el borde (xy) y qué tan adentro de la grieta está (z).
const GRIETAS = `
vec2 cineH2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 cineGrieta(vec2 x, float ancho){
  vec2 n=floor(x),f=fract(x),mg=vec2(0.),mr=vec2(0.); float md=8.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 g=vec2(float(i),float(j)),r=g+cineH2(n+g)-f; float d=dot(r,r);
    if(d<md){ md=d; mr=r; mg=g; }
  }
  float e=8.; vec2 dir=vec2(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 g=mg+vec2(float(i),float(j)),r=g+cineH2(n+g)-f,k=r-mr;
    if(dot(k,k)>1e-4){ vec2 u=normalize(k); float d=dot(.5*(mr+r),u); if(d<e){ e=d; dir=u; } }
  }
  return vec3(dir,1.-smoothstep(ancho*.35,ancho,e));
}
`;
// Rumbo de la hilera de adoquines en el mundo, de las derivadas de la pantalla.
const HILERA = `
 vec2 cineE1=vec2(1.,0.);
 { vec2 gx=vec2(dFdx(worldXZ.x),dFdy(worldXZ.x)),gz2=vec2(dFdx(worldXZ.y),dFdy(worldXZ.y)),dm=vec2(dFdx(roadUV.x),dFdy(roadUV.x));
   float det=gx.x*gz2.y-gx.y*gz2.x; vec2 e=vec2(dm.x*gz2.y-dm.y*gz2.x,gx.x*dm.y-gx.y*dm.x);
   if(dot(e,e)>1e-20) cineE1=normalize(e)*(det<0.?-1.:1.); }`;
/** La calle y todo lo que usa su sombreador (roadMat, world.js). */
export function calleCine(shader) {
  shader.uniforms.baldosaNR = { value: normalBaldosa() };
  shader.uniforms.cineCielo = cineCielo;
  let f = shader.fragmentShader;
  f = cambia(f, " float roadHash(vec2 p){", ` uniform sampler2D baldosaNR; uniform vec3 cineCielo;${BRILLO}${GRIETAS} float roadHash(vec2 p){`);
  f = cambia(f, " float grainAmt=.39;", " float grainAmt=.39; vec2 cineW=fwidth(worldXZ); float cinePx=max(cineW.x,cineW.y);" + HILERA); // afuera de las ramas
  // Asfalto: el relieve llega más lejos; de cerca, los huecos entre piedras más oscuros.
  f = cambia(
    f,
    "   roadBump=vec3(nr.xy*2.-1.,(1.-patchM*.6)*.55*(1.-smoothstep(8.,40.,length(cameraPosition.xz-worldXZ))));",
    `   float cd=length(cameraPosition.xz-worldXZ);
   vec2 bz=nr.xy*2.-1.;
   float piedra=dot(tex,vec3(.333))/.227,cerca=1.-smoothstep(5.,26.,cd);
   diffuseColor.rgb*=mix(1.,clamp(.42+.58*piedra,.35,1.35),cerca*.6*(1.-patchM*.5));
   // Grietas: dos tamaños, en las zonas gastadas; se van antes de medir menos que un píxel.
   float zona=smoothstep(.5,.76,roadNoise(worldXZ/27.+60.)*.7+roadNoise(worldXZ/6.1+11.)*.3)*(1.-patchM),px=cinePx;
   vec2 gq=worldXZ+vec2(roadNoise(worldXZ*2.3),roadNoise(worldXZ*2.3+50.))*.28+vec2(roadNoise(worldXZ*9.),roadNoise(worldXZ*9.+50.))*.06;
   vec2 gp=vec2(0.); float gz=0.;
   if(zona>0.&&cd<45.){
     float ve=zona*(1.-smoothstep(16.,45.,cd));
     vec3 g1=cineGrieta(gq/2.3,.006+px*.4);
     vec3 g2=cineGrieta(gq/.42,.03+px*2.);
     float fino=smoothstep(.55,.9,zona)*(1.-smoothstep(7.,20.,cd))*smoothstep(.5,.62,roadNoise(worldXZ/2.1+80.));
     gz=max(g1.z,g2.z*fino*.8)*ve;
     gp=(g1.xy*g1.z+g2.xy*g2.z*fino*.6)*ve;
   }
   diffuseColor.rgb*=1.-.52*gz;
   roadBump=vec3(bz+gp*1.3,max((1.-patchM*.6)*mix(.24,.95,1.-smoothstep(6.,60.,cd)),gz*.9));
   // La brea de las juntas y los parches brillan más; lo gastado, menos.
   float brea=1.-smoothstep(.012,.02,d.r);
   cineRug=mix(mix(.62,.5,patchM),.33,brea)+.14*(1.-big)+.12*(1.-nr.z);
   cineEsp=(1.-.8*gz)*mix(1.,clamp(piedra,.3,1.5),cerca);`,
  );
  // Vereda: el relieve de la baldosa.
  f = cambia(
    f,
    "   diffuseColor.rgb=d*vec3(.6,.58,.54)*mix(mix(1.,l,.7),1.,far)*mix(1.,blot/.1,.3);",
    `   diffuseColor.rgb=d*vec3(.6,.58,.54)*mix(mix(1.,l,.7),1.,far)*mix(1.,blot/.1,.3);
   { float cd=length(cameraPosition.xz-worldXZ); vec3 bn=texture2D(baldosaNR,worldXZ/3.2).rgb;
     roadBump=vec3(bn.xy*2.-1.,1.1*(1.-smoothstep(10.,45.,cd))+.01);
     // Alguna baldosa cambiada, más clara o más oscura, y otra floja que mira apenas para otro lado.
     vec2 bc=floor(worldXZ/.4); float bh=roadHash(bc),cb=1.-smoothstep(18.,50.,cd);
     diffuseColor.rgb*=1.+(step(.93,bh)*-.22+step(bh,.05)*.16+(bh-.5)*.1)*cb;
     roadBump.xy+=(vec2(roadHash(bc+9.),roadHash(bc+17.))-.5)*.1*cb;
     cineRug=clamp(.35+.35*bn.b,.4,.8); cineEsp=.8; }`,
  );
  // Adoquín: cada piedra es una almohadilla y el sol bajo la separa de la de al lado.
  f = cambia(
    f,
    "   diffuseColor.rgb=mix(c,c*.42,joint);",
    `   diffuseColor.rgb=mix(c,c*.42,joint);
   { vec2 cu=(f-.5)*2.,e1=cineE1,e2=vec2(-e1.y,e1.x);
     vec2 lomo=cu*cu*cu*fade;
     roadBump=vec3(e1*lomo.x+e2*lomo.y*sign(dot(e2,vec2(1.,1.))+1e-3),.85);
     cineRug=.46+.2*(1.-tone); cineEsp=(1.-joint)*.9; }`,
  );
  f = cambia(
    f,
    "   diffuseColor.rgb=mix(c,c*.5,max(line.x,line.y));",
    `   diffuseColor.rgb=mix(c,c*.5,max(line.x,line.y));
   { float cd=length(cameraPosition.xz-worldXZ); vec3 nr=texture2D(asphaltNormal,worldXZ/3.1).rgb;
     roadBump=vec3(nr.xy*2.-1.,.4*(1.-smoothstep(8.,45.,cd))+.01); cineRug=.6+.12*slab; cineEsp=.9; }`,
  );
  f = cambia(f, "#include <lights_fragment_end>", APLICA);
  shader.fragmentShader = f;
}
/** La pintura: una capa con espesor (el canto de cada saltadura agarra la luz) y más lisa que el asfalto. */
export function pinturaCine(shader) {
  shader.uniforms.cineCielo = cineCielo;
  shader.uniforms.wet = rainUniforms.wet;
  let f = shader.fragmentShader;
  if (!/uniform float [^;]*\bwet\b/.test(f)) f = "uniform float wet;\n" + f;
  f = "uniform vec3 cineCielo; vec2 pintaG=vec2(0.);" + BRILLO + f;
  f = cambia(
    f,
    "   diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.86,.85,.82),vec3(.2,.19,.18),worn); }",
    `   float hx=paintN((atlasPos+vec2(.012,0.))*9.)*.55+paintN((atlasPos+vec2(.012,0.))*31.)*.45,hz=paintN((atlasPos+vec2(0.,.012))*9.)*.55+paintN((atlasPos+vec2(0.,.012))*31.)*.45;
   float canto=worn*(.8-worn)*6.25*(1.-far);
   pintaG=vec2(hx-chip,hz-chip)*canto*7.;
   float mugre=paintN(atlasPos*vec2(1.7,1.9)+20.)*.6+paintN(atlasPos*6.1)*.4;
   diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.86,.85,.82)*(.78+.34*mugre),vec3(.2,.19,.18),worn);
   cineRug=mix(.42,.7,worn); cineEsp=1.-.4*worn; }`,
  );
  f = cambia(
    f,
    "#include <normal_fragment_maps>",
    `#include <normal_fragment_maps>
 { vec3 px_=(viewMatrix*vec4(1.,0.,0.,0.)).xyz,pz_=(viewMatrix*vec4(0.,0.,1.,0.)).xyz; normal=normalize(normal+px_*pintaG.x+pz_*pintaG.y); }`,
  );
  shader.fragmentShader = cambia(f, "#include <lights_fragment_end>", APLICA);
}
/** El terreno: grano, piedras y matas de cerca, con relieve; nada se repite porque son ruidos de tres tamaños. */
export function terrenoCine(shader, asfalto) {
  Object.assign(shader.uniforms, { cinePiedra: { value: asfalto }, pastoPlano: pasto.plano, pastoCentro: pasto.centro });
  let f = shader.fragmentShader;
  f = "uniform sampler2D cinePiedra; uniform highp sampler2D pastoPlano; uniform vec2 pastoCentro; vec3 cineBulto=vec3(0.);\n" + f;
  f = cambia(
    f,
    "        diffuseColor.rgb*=1.-.3*wet;",
    `        { float cd=length(vViewPosition);
          float k=1.-smoothstep(14.,60.,cd);
          vec2 q=mat2(.8,-.6,.6,.8)*atlasPos;
          vec3 a=texture2D(cinePiedra,atlasPos/1.7).rgb,b=texture2D(cinePiedra,q/4.9).rgb;
          if(k>0.){
            float g=dot(mix(a,b,.4),vec3(.333))/.227;
            float verdeK=clamp((diffuseColor.g-max(diffuseColor.r,diffuseColor.b))/max(diffuseColor.g,.001)*5.,0.,1.);
            // Terrones y piedras donde no es verde; en lo verde, matas.
            float t0=groundNoise(atlasPos*3.1)*.6+groundNoise(atlasPos*8.7)*.4,
              tx=groundNoise((atlasPos+vec2(.05,0.))*3.1)*.6+groundNoise((atlasPos+vec2(.05,0.))*8.7)*.4,
              tz=groundNoise((atlasPos+vec2(0.,.05))*3.1)*.6+groundNoise((atlasPos+vec2(0.,.05))*8.7)*.4;
            diffuseColor.rgb*=mix(1.,mix(clamp(.45+.55*g,.45,1.5),1.,verdeK*.7)*(.72+.56*t0),k*.85);
            float pie=smoothstep(.74,.8,groundNoise(q*5.3+8.))*(1.-verdeK)*(1.-smoothstep(8.,24.,cd));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.333)))*vec3(1.35,1.3,1.22),pie*.6);
            cineBulto=vec3(tx-t0,tz-t0,1.)*k*vec3(5.,5.,1.);
            // Donde crece pasto (cine-pasto.js), el suelo entre las hojas y más allá de la última va de su color.
            vec2 pq=(atlasPos-pastoCentro)/${LADO.toFixed(1)};
            float dentro=1.-smoothstep(.14,.46,max(abs(pq.x),abs(pq.y)));
            if(dentro>0.){
              vec4 pl=texelFetch(pastoPlano,ivec2(clamp(vec2(pq.x+.5,.5-pq.y),0.,.9999)*${N.toFixed(1)}),0);
              if(pl.r>=2.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(mod(pl.r,2.),pl.gb)*(.5+.75*t0),.62*dentro);
            }
          } }
        diffuseColor.rgb*=1.-.3*wet;`,
  );
  f = cambia(
    f,
    "#include <normal_fragment_maps>",
    `#include <normal_fragment_maps>
 if(cineBulto.z>0.) normal=normalize(normal-((viewMatrix*vec4(1.,0.,0.,0.)).xyz*cineBulto.x+(viewMatrix*vec4(0.,0.,1.,0.)).xyz*cineBulto.y)*.55);`,
  );
  shader.fragmentShader = f;
}
