// El cielo: degradé de Rayleigh (horizonte celeste, cenit azul profundo como en las fotos de Argentina), el resplandor del sol, las nubes
// (nubes-volumen.js) y la tormenta que viene (clima-vista.js). Los colores son lineales de escena y pasan por la misma curva que el resto.
import * as T from "three";
import { conCine } from "../graficos/cine.js";
import { climaUniforms, TORMENTA_GLSL } from "./clima-vista.js";
import { NUBES_GLSL, nubesUniforms } from "./nubes-volumen.js";

/** sol: vector hacia el sol, compartido con main.js. */
export function crearCielo(sol) {
  const uniforms = {
    zenith: { value: new T.Vector3(0.022, 0.1, 0.5) },
    middle: { value: new T.Vector3(0.075, 0.25, 0.85) },
    horizon: { value: new T.Vector3(0.24, 0.48, 1.05) },
    haze: { value: new T.Vector3(0.38, 0.5, 0.68) },
    sunDir: { value: sol },
    // Cuánto cubre (overcast, rain.js) y la luz de las nubes de esta hora: blancas de día, rosadas al atardecer. Los leen también el agua y
    // la tormenta; negativo, adentro de la niebla.
    clouds: { value: 0.25 },
    cloudLight: { value: new T.Vector3(1, 1, 1) },
    tormenta: climaUniforms.tormenta,
    rayo: climaUniforms.rayo,
    tormentaN: climaUniforms.tormentaN,
    // Al hornear lo que se refleja (daylight.js, SkyEnv): es también la luz de la sombra, y con las nubes rosadas todo quedaba violeta.
    nubeGris: { value: 0 },
    ...nubesUniforms,
  };
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: "varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform vec3 zenith, middle, horizon, haze, sunDir;
 uniform float clouds, nubeGris;
 uniform vec3 cloudLight;
 varying vec3 ray;
 float azN(vec2 p){ vec3 k=fract(vec3(p.xyx)*.1031); k+=dot(k,k.yzx+33.33); return fract((k.x+k.y)*k.z); }
 float ruN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(azN(i),azN(i+vec2(1.,0.)),f.x),mix(azN(i+vec2(0.,1.)),azN(i+1.),f.x),f.y); }
 float cumulo(vec2 p){ const mat2 R=mat2(1.62,1.18,-1.18,1.62); float s=0.,a=.5; for(int k=0;k<5;k++){ s+=a*ruN(p); p=R*p+7.3; a*=.5; } return s; }
 ${NUBES_GLSL}
 ${TORMENTA_GLSL}
 void main(){
  vec3 n=normalize(ray);
  float h=max(n.y,0.);
  vec3 c=mix(horizon,middle,smoothstep(0.,.28,h));
  c=mix(c,zenith,smoothstep(.18,1.,h));
  // De día el azul de arriba salía celeste chillón: 62,140,229 donde siete fotos despejadas dan 61,106,161 (vueltas 4 a 7).
  c*=mix(vec3(1.),vec3(.95,.69,.56),smoothstep(.03,.42,h)*smoothstep(.12,.4,sunDir.y)*(1.-smoothstep(.05,.45,abs(clouds)))); // nublado o con niebla, nada: quedaba rosa
  float mu=max(0.,dot(n,sunDir));
  // Con el sol bajando, el resplandor es del color del horizonte y se queda abajo; puesto, se apaga. Era blanco a toda hora: de noche quedaba
  // un sector gris claro de un cuarto de cielo.
  vec3 brillo=mix(horizon*vec3(.75,.7,.6)*exp(-h*5.),vec3(1.,.9,.75),smoothstep(0.,.25,sunDir.y))*(.35*pow(mu,6.)+1.2*pow(mu,90.));
  c+=brillo;
  // ULTRA
  c+=vec3(40.)*smoothstep(.99985,.99995,mu)*smoothstep(-.06,.0,sunDir.y);
  vec4 N=nubesHacia(n);
  if(N.a>0.){
   vec3 nc=nubesColor(N);
   // Lo que está lejos toma el color del aire de abajo.
   nc=mix(nc,horizon*N.a*mix(.75,1.,clouds),.45*exp(-h*14.));
   c=c*(1.-N.a)+mix(nc,vec3(dot(nc,vec3(.2126,.7152,.0722))),nubeGris);
  }
  c=mix(haze,c,smoothstep(-.03,.06,n.y));
  if(tormenta.z>0.) c=tormentaEn(c,n);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,
  });
  const cielo = new T.Mesh(new T.SphereGeometry(2050, 32, 24), cieloCine(material));
  // Primero el cielo, después las montañas del horizonte (horizon.js) y encima todo lo demás.
  cielo.renderOrder = -10;
  return cielo;
}
const solTinte = { value: new T.Vector3(1, 1, 1) };
/** Sólo en Ultra, que tiene otra curva de color (cine-post.js): el azul menos de dibujo y más resplandor del lado del sol. */
export function cieloCine(material) {
  return conCine(
    material,
    (shader) => {
      if (!shader.fragmentShader.includes("// ULTRA")) return console.warn("nubes: cambió el cielo");
      Object.assign(shader.uniforms, { solTinte });
      shader.fragmentShader =
        "uniform vec3 solTinte;\n" +
        shader.fragmentShader.replace(
          "// ULTRA",
          `// El azul puro del degradé quedaba de dibujo con la curva de cine: algo más claro y con menos color, como a través del aire.
  c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722)))*vec3(.95,1.02,1.12),.34*solTinte.z)*1.08;
  // El resplandor del sol, de su color: al atardecer era blanco.
  c=max(c+brillo*(solTinte-1.),vec3(0.));
  // Con el sol bajo el horizonte se enciende hacia ese lado.
  c+=horizon*vec3(1.,.8,.55)*.55*pow(mu,3.)*exp(-h*5.);`,
        );
    },
    "cielo",
  );
}
/** El color del resplandor, con la hora (setHour, main.js). */
export function tinteDelSol({ sunColor: s }) {
  const top = Math.max(s.r, s.g, s.b, 1e-4);
  solTinte.value.set(1, Math.min(1, s.g / top / 0.945), Math.min(1, s.b / top / 0.87));
}
