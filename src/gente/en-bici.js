// Andar en bici con el cuerpo de gente-dibujo.js (la pose 14): dónde están los pedales, los puños y el asiento, y las cuentas para que los pies y las
// manos lleguen. Lo comparten la bici (ciclistas-dibujo.js) y la figura. Todo en metros, con la trompa a -z y el piso en y = 0; los pares son [y, z].
export const CAJA = [0.29, 0.09], // el eje de los pedales
  BIELA = 0.17,
  DIRECCION = -0.4, // z por donde gira el manubrio
  PUNO = [0.28, 1.02, -0.31], // x, y, z
  // La cadera sentado, y parado con el pie derecho en el piso: se baja del asiento y queda sobre el caño.
  SENTADO = [1.0, 0.27],
  APOYADO = [0.9, 0.06],
  INCLINADO = [0.56, 0.28], // el tronco, en cada caso
  PISO = [0.1, 0.02], // el tobillo del pie que apoya
  // El cuerpo parado (gente-dibujo.js): cadera, rodilla, tobillo; hombro, codo, palma.
  HUESOS = { cadera: 0.9, muslo: 0.42, canilla: 0.39, hombro: [1.395, 0.004], brazo: 0.258, antebrazo: 0.33 };
const { cos, sin, hypot, acos, atan2, min, max, PI } = Math;
/** El tobillo con la biela a `a` rad (0: arriba): [y, z]. Avanza para el lado en que rueda. */
export const tobillo = (a) => [CAJA[0] + BIELA * cos(a) + 0.1, CAJA[1] - BIELA * sin(a) + 0.07];
/** Los dos ángulos para llevar la punta a [dy, dz] desde la raíz: el de la raíz y cuánto se dobla (+). La rodilla va para adelante; el codo, para atrás. */
export function llegar([dy, dz], L1, L2, codo = false) {
  const D = max(0.05, min(hypot(dy, dz), (L1 + L2) * 0.998)),
    a = acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D));
  return [atan2(-dz, -dy) + (codo ? -a : a), PI - acos((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2))];
}
const f = (v) => v.toFixed(4),
  v2 = (v) => `vec2(${v.map(f).join(",")})`,
  H = HUESOS;
// pie: 0 pedaleando, 1 con el derecho en el piso. dobla: el manubrio, + a la derecha.
export const EN_BICI_GLSL = /* glsl */ `
float biciPie(float pie){ return pie*pie*(3.-2.*pie); }
vec2 biciCadera(float b){ return mix(${v2(SENTADO)},${v2(APOYADO)},b); }
float biciTronco(float b){ return mix(${f(INCLINADO[0])},${f(INCLINADO[1])},b); }
vec2 biciLlega(vec2 d, float L1, float L2, float lado){
  float D=clamp(length(d),.05,(L1+L2)*.998);
  return vec2(atan(-d.y,-d.x)+lado*acos((L1*L1+D*D-L2*L2)/(2.*L1*D)), 3.14159265-acos((L1*L1+L2*L2-D*D)/(2.*L1*L2)));
}
vec2 biciPierna(float fase, float b, bool der){
  float a=fase+(der?3.14159265:0.);
  vec2 t=vec2(${f(CAJA[0] + 0.1)}+${f(BIELA)}*cos(a),${f(CAJA[1] + 0.07)}-${f(BIELA)}*sin(a));
  if(der) t=mix(t,${v2(PISO)},b);
  vec2 q=biciLlega(t-biciCadera(b),${f(H.muslo)},${f(H.canilla)},1.);
  return vec2(q.x,-q.y);
}
// La palma sobre el puño, con el manubrio girado: x, y, z.
vec3 biciMano(float s, float dobla){
  float k=cos(dobla), q=sin(dobla), x=s*${f(PUNO[0])}, z=${f(PUNO[2] - DIRECCION)};
  return vec3(k*x-q*z, ${f(PUNO[1] + 0.025)}, q*x+k*z+${f(DIRECCION)});
}
vec2 biciBrazo(float b, float s, float dobla){
  // El puño visto desde el tronco sin inclinar.
  vec2 h=biciCadera(b), m=biciMano(s,dobla).yz-h+vec2(${f(H.cadera)}-.92,0.);
  float a=.02+biciTronco(b), k=cos(a), q=sin(a);
  m=vec2(m.x*k-m.y*q, m.x*q+m.y*k)+vec2(.92,0.);
  vec2 r=biciLlega(m-${v2(H.hombro)},${f(H.brazo)},${f(H.antebrazo)},-1.);
  return vec2(r.x,r.y-.12); // la palma, parado, ya cae un poco adelante del codo
}`;
