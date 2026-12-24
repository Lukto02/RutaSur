// El paso de la gente: por dónde va cada pie y cuánto dobla la rodilla para llegar. Lo usan gente-dibujo.js (en la placa) y gente.js y
// choque-transito.js (`zancada`: cuánto avanza el ciclo). El pie apoyado viaja para atrás justo a la velocidad del cuerpo, así que en el
// piso queda quieto; antes las piernas eran un péndulo y en la mitad de la pisada el pie resbalaba.
//
// El sombreador es el mismo texto que prueban en node (`enJs`, paso.test.js): por eso está escrito con lo que las dos lenguas comparten.

/** Metros por ciclo (dos pasos) a v m/s, para una persona de 1,74 m. La fase (0 a 2π) avanza v·dt/zancada. */
export const zancada = (v) => Math.min(3.8, 0.55 + 0.61 * v) * pesoPaso(v);
/** Casi quieto los pasos se achican hasta juntar los pies (nunca del todo: el ciclo no puede durar cero). */
const pesoPaso = (v) => {
  const t = Math.max(0, Math.min(1, v / 0.45));
  return Math.max(0.3, t * t * (3 - 2 * t));
};

const L1 = 0.42, // cadera a rodilla
  L2 = 0.39; // rodilla a tobillo
export const CADERA = 0.9,
  RODILLA = 0.48,
  TOBILLO = 0.09;

/**
 * GLSL. pasoPie(u, v): u, fase de esa pierna de 0 a 1 (0: apoya el talón); da (adelante, alto) del tobillo y cuánto baja la punta.
 * pasoAlto(f, v): cuánto baja la cadera. pasoPierna(pie, baja): ángulos de la cadera (+ adelante) y de la rodilla (- atrás).
 */
export const PASO_GLSL = /* glsl */ `
float pasoCorre(float v){ return smoothstep(1.9,3.8,v); }
float pasoPeso(float v){ return smoothstep(0.,.45,v); }
float pasoApoyo(float v){ return mix(.62-.05*smoothstep(1.3,1.9,v),.3,pasoCorre(v)); }
// El pie apoyado, s de 0 (talón) a 1 (despega la punta). D: lo que recorre.
vec3 pasoPiso(float s, float D, float corre){
  float talon=.3*(1.-smoothstep(0.,.2,s))*(1.-corre), punta=mix(.85,.95,corre)*smoothstep(.55,1.,s);
  float x=mix(.35,.33,corre)-D*s;
  // La punta gira sobre la planta (10 cm adelante del tobillo); el talón, sobre su borde (7,5 cm atrás).
  x+=.10-(.10*cos(punta)-.09*sin(punta))-(.075-(.075*cos(talon)-.09*sin(talon)));
  float y=.09*cos(punta)+.10*sin(punta)+.09*(cos(talon)-1.)+.075*sin(talon);
  return vec3(x,y,punta-talon);
}
vec3 pasoPie(float u, float v){
  float corre=pasoCorre(v), S=pasoApoyo(v), D=S*min(3.8,.55+.61*v);
  vec3 q;
  if(u<S) q=pasoPiso(u/S,D,corre);
  else {
    // En el aire: sale y llega con la velocidad del piso, así no pega tirones.
    float t=(u-S)/(1.-S), m=-D/S*(1.-S)*.75, a=t*t, b=a*t;
    vec3 A=pasoPiso(1.,D,corre), B=pasoPiso(0.,D,corre);
    float k=smoothstep(0.,1.,t);
    q=vec3((2.*b-3.*a+1.)*A.x+(b-2.*a+t)*m+(3.*a-2.*b)*B.x+(b-a)*m,
      mix(A.y,B.y,k)+mix(.035,.30,corre)*sin(3.14159*pow(t,mix(1.,.75,corre))),
      mix(A.z,B.z,smoothstep(0.,.8,t)));
  }
  float w=pasoPeso(v);
  return vec3(q.x*w,.09+(q.y-.09)*w,q.z*w);
}
// Lo más bajo, con los dos pies en el piso; corriendo, al revés: en la mitad de la pisada.
float pasoAlto(float f, float v){
  float corre=pasoCorre(v);
  return pasoPeso(v)*min(1.,v*.8)*mix(.03+.014*cos(2.*f-.5),.085+.04*cos(2.*f-1.9),corre);
}
vec2 pasoPierna(vec3 pie, float baja){
  float x=pie.x, y=.9-baja-pie.y, d=clamp(sqrt(x*x+y*y),.2,.8094);
  float c=clamp((.0243+d*d)/(.84*d),-1.,1.), r=clamp((.3285-d*d)/.3276,-1.,1.);
  return vec2(atan(x,y)+acos(c),acos(r)-3.14159);
}
`;
if (Math.abs(L1 * L1 - L2 * L2 - 0.0243) > 1e-3) throw new Error("paso.js: cambiaron los huesos");

/** Las funciones de PASO_GLSL en JavaScript (para las pruebas). */
export function enJs() {
  const cuerpo = PASO_GLSL.replace(/^(?:float|vec2|vec3) (\w+)\(([^)]*)\)\{/gm, (_, n, a) => `function ${n}(${a.replace(/\b(float|vec3|vec2) /g, "")}){`)
    .replace(/\b(float|vec3|vec2) (?=\w+[=;])/g, "let ");
  return new Function(
    `const {cos,sin,min,sqrt,acos,pow}=Math, atan=Math.atan2, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), mix=(a,b,k)=>a+(b-a)*k,
      smoothstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}, vec3=(x,y,z)=>({x,y,z}), vec2=(x,y)=>({x,y});
    ${cuerpo}\nreturn {pasoPie,pasoAlto,pasoPierna,pasoApoyo};`,
  )();
}
