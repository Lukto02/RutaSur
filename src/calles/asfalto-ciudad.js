// El asfalto de las calles de ciudad: el cordón cuneta de hormigón a los costados, la huella y la mancha de aceite de cada carril, la junta
// entre pasadas de la terminadora y las grietas selladas. Lo pinta el sombreador de la calle (roadMat, world.js) con el uv de la calzada: no
// suma ni un triángulo. En la ruta es rutas-detalle.js. Sin nada del navegador (asfalto-ciudad.test.js).

// ?calle=0 apaga esto y lo de pintura-calle.js, para comparar.
export const apagado = /[?&]calle=0/.test(globalThis.location?.search || "");
export const CUNETA = 0.55; // m de la solera de hormigón, del cordón para adentro
const VUELTA = 30, // m a lo largo antes de volver a empezar
  PASO = 32;

/** El uv de un punto de la calzada: o, metros desde el eje; s, metros a lo largo; lados: 1 cuneta a la izquierda (o < 0), 2 a la derecha. */
export const uvDe = (o, s, w, n, lados) => [64 * n + 32 + o, -(PASO * (4 * Math.round(w * 10) + lados) + 1 + s)];
/** Lo que entiende el sombreador (la misma cuenta, para la prueba). */
export function leer(u, v) {
  const q = -v,
    code = Math.floor(q / PASO),
    n = Math.floor(u / 64);
  return { s: q - code * PASO - 1, lados: code % 4, w: Math.floor(code / 4) / 10, n, o: u - n * 64 - 32 };
}
/** Un trozo de calzada de a a b (metros del tramo; se dibuja 45 cm más allá en las puntas que no son un corte). */
export function pone(lote, pt, a, b, w, n, lados, color, h = 0) {
  const s0 = (a + 0.5) % VUELTA, // las puntas se dibujan 45 cm antes de cada múltiplo de 6
    s1 = Math.min(PASO - 1.2, s0 + b - a),
    r = w / 2,
    p = [pt(a, -r, h), pt(b, -r, h), pt(b, r, h), pt(a, r, h)],
    U = [uvDe(-r, s0, w, n, lados), uvDe(-r, s1, w, n, lados), uvDe(r, s1, w, n, lados), uvDe(r, s0, w, n, lados)];
  lote.tri(p[0], p[1], p[2], color, apagado ? undefined : [...U[0], ...U[1], ...U[2]]);
  lote.tri(p[0], p[2], p[3], color, apagado ? undefined : [...U[0], ...U[2], ...U[3]]);
}
/** La cuneta que dobla con el cordón de una esquina redondeada: arco[k] sobre el cordón, adentro[k] del lado de la calle. */
export function poneArco(lote, arco, adentro, color) {
  const W = 20;
  let s = 0;
  for (let k = 0; k + 1 < arco.length; k++) {
    const l = Math.hypot(arco[k + 1][0] - arco[k][0], arco[k + 1][2] - arco[k][2]),
      A = uvDe(-W / 2, s, W, 0, 1),
      B = uvDe(-W / 2, s + l, W, 0, 1),
      C = uvDe(-W / 2 + CUNETA, s + l, W, 0, 1),
      D = uvDe(-W / 2 + CUNETA, s, W, 0, 1);
    lote.tri(arco[k], arco[k + 1], adentro[k + 1], color, [...A, ...B, ...C]);
    lote.tri(arco[k], adentro[k + 1], adentro[k], color, [...A, ...C, ...D]);
    s += l;
  }
}
const de = (texto) => {
  let h = 7;
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) >>> 0;
  return ((h >>> 5) % 997) / 997;
};
/**
 * Si la calle tiene cordón cuneta. OSM no lo dice: en el conurbano y el interior lo lleva la mayoría de las calles de barrio asfaltadas (se hace
 * primero el cordón cuneta y después el pavimento); en las avenidas el asfalto llega más veces hasta el cordón, y en la Capital casi siempre (el
 * cordón es de granito). Va por zonas y por calle entera, no por tramo. zona: ruido de 0 a 1 de unos cientos de metros.
 */
export function llevaCuneta(seg, zona, capital) {
  if (apagado || capital || seg.dirt || seg.sett || seg.concrete || seg.ramp || seg.bridge || seg.ring || seg.foso) return false;
  const tope = { minor: 0.78, tertiary: 0.62, secondary: 0.45, primary: 0.3 }[seg[5]];
  return !!tope && zona * 0.5 + de(seg.name || "") * 0.5 < tope;
}

/**
 * La cuadra de un tramo: él y los que siguen de punta a punta hasta el próximo cruce, como [tramo, sentido] (sentido -1: dibujado al revés que el
 * primero, sus costados van cambiados). en(x, z): los tramos que tocan esa punta. Un puente, una rampa o la tierra también la terminan.
 */
export function cuadra(seg, en, tope = 60) {
  const cad = [[seg, 1]],
    vistos = new Set([seg]);
  for (const punta of [1, 0]) {
    let r = seg,
      v = 1,
      p = punta;
    while (cad.length < tope) {
      const x = r[p * 2],
        z = r[p * 2 + 1],
        l = en(x, z).filter((q) => q[5] !== "path" && q[5] !== "footway" && q[5] !== "track"),
        o = l.length === 2 && l.find((q) => q !== r);
      if (!o || vistos.has(o) || o.bridge || o.ramp || o.ring || o.dirt) break;
      const q = Math.hypot(o[0] - x, o[1] - z) <= Math.hypot(o[2] - x, o[3] - z) ? 0 : 1; // la punta de o que toca
      if (q === p) v = -v;
      vistos.add(o);
      cad.push([o, v]);
      r = o;
      p = 1 - q;
    }
  }
  return cad;
}
/**
 * En qué costados lleva solera la cuadra entera: { -1, 1 } en el sentido del primer tramo. Se decide una vez: por pedazos de 6 m quedaba un trozo
 * suelto junto a la senda y después nada (Centro Cívico de Bariloche). casas(r, t): hay casas cerca a t m del tramo; vereda(r, s): ese lado la lleva.
 */
export function solera(cad, casas, vereda) {
  let largo = 0,
    poblado = 0;
  const con = { [-1]: 0, 1: 0 };
  for (const [r, v] of cad) {
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
      n = Math.max(1, Math.round(L / 12));
    largo += L;
    for (let k = 0; k < n; k++) if (casas(r, ((k + 0.5) * L) / n)) poblado += L / n;
    for (const s of [-1, 1]) if (vereda(r, s * v)) con[s] += L;
  }
  const si = (s) => largo > 0 && poblado >= largo / 2 && con[s] >= largo / 2;
  return { [-1]: si(-1), 1: si(1) };
}

/**
 * El tramo libre más largo entre a y b, o null. pisa(t): ahí el cordón cae sobre otra calzada. Mira de a un cuarto y, si cambia, de a medio metro:
 * con el pedazo entero, tocar la esquina en un punto se llevaba 6 m de solera.
 */
export function libre(a, b, pisa) {
  const q = [0, 0.25, 0.5, 0.75, 1].map((k) => !!pisa(a + (b - a) * k));
  if (q.every((v) => !v)) return [a, b];
  if (q.every((v) => v)) return null;
  const n = Math.max(1, Math.ceil((b - a) / 0.5));
  let mejor = null,
    desde = null;
  for (let k = 0; k <= n + 1; k++) {
    const t = a + ((b - a) * k) / n,
      si = k <= n && !pisa(t);
    if (si) desde ??= t;
    else if (desde !== null) {
      const hasta = a + ((b - a) * (k - 1)) / n;
      if (hasta > desde && (!mejor || hasta - desde > mejor[1] - mejor[0])) mejor = [desde, hasta];
      desde = null;
    }
  }
  return mejor;
}
/** El codo de dos tramos que se juntan en un punto, con los rumbos en que salen de él: [ángulo, vuelta] del arco de afuera, de A a B. */
export function codo(A, B) {
  const ox = -(A.dx + B.dx),
    oz = -(A.dz + B.dz),
    de = ({ dx, dz }) => (-dz * ox + dx * oz >= 0 ? Math.atan2(dx, -dz) : Math.atan2(-dx, dz)),
    a = de(A);
  let v = de(B) - a;
  while (v > Math.PI) v -= 2 * Math.PI;
  while (v < -Math.PI) v += 2 * Math.PI;
  return [a, v];
}

/** Dentro de la rama de asfalto de roadMat, con `c` el color y `patchM` el bacheo. */
export const desgasteDeCiudad = `
 float calleS=0.,calleE=9.,callePx=.01; bool deCiudad=roadUV.y<-20.;
 if(deCiudad){
   float q=-roadUV.y,code=floor(q/32.),carriles=floor(roadUV.x/64.),o=roadUV.x-carriles*64.-32.,W=floor(code/4.)*.1,lado=mod(code,4.);
   calleS=q-code*32.-1.;
   callePx=max(max(fwidth(worldXZ.x),fwidth(worldXZ.y)),.003);
   float eI=W*.5+o,eD=W*.5-o;
   // Contra el cordón se junta la tierra y no pasa nadie: más oscuro.
   // max: lejos, con suavizado, el uv se pasa varios metros del borde y exp daba infinito (rayitas negras con halo en el horizonte).
   c*=1.-.3*exp(-max(0.,min(eI,eD))/.16);
   if(mod(lado,2.)>.5) calleE=eI;
   if(lado>1.5) calleE=min(calleE,eD);
#ifdef RUTA_HUELLA
   if(carriles>.5&&W<19.){
     float ancho=W/carriles,en=(o+W*.5)/ancho,eje=abs(fract(en)-.5)*ancho;
     float manchon=roadNoise(worldXZ/3.7+21.),zona=roadNoise(worldXZ/71.+9.);
     // La huella pulida (más clara) o exudada, y en el medio la raya de aceite, a manchones.
     c*=1.+exp(-pow((eje-.8)/.32,2.))*mix(-.1,.1,smoothstep(.35,.65,zona))-.17*exp(-pow(eje/.3,2.))*(.35+.9*manchon);
     // La junta entre dos pasadas, en el límite de los carriles: un hilo que se abre y lo sellan con brea.
     // Los ruidos, sólo donde pueden dar algo: a más de medio metro por píxel la junta no se ve, y la grieta se aparta 58 cm como mucho de su lugar.
     float vieja=callePx>.5?0.:smoothstep(.42,.56,roadNoise(worldXZ/47.+40.));
     float recta=abs(eje-ancho*.5);
     if(vieja>0.&&recta<.05+callePx){
     float junta=recta+(roadNoise(worldXZ*1.7)-.5)*.035,tapa=min(1.,.03/callePx)*(1.-patchM)*step(.5,en)*step(en,carriles-.5);
     c*=1.-.42*(1.-smoothstep(.008,.014+callePx,abs(junta)))*vieja*tapa*smoothstep(.3,.45,roadNoise(worldXZ/7.+3.));
     }
#ifdef RUTA_GRIETAS
     if(vieja>0.&&callePx<.2){
       float paso=floor(calleS/5.);
       float lugar=calleS-(paso+.5)*5.-(roadHash(vec2(paso,3.))-.5)*2.,rota=abs(lugar)<.6+callePx?smoothstep(.5,.56,roadNoise(worldXZ/6.+paso*7.)):0.;
       if(rota>0.){
       float tr=abs(lugar-(roadNoise(worldXZ*.45)-.5)*.9-(roadNoise(worldXZ*2.9)-.5)*.2-(roadNoise(worldXZ*11.)-.5)*.05); // con más amplitud se cerraba en lazos, como una lombriz
       c*=1.-.5*(1.-smoothstep(.006,.011+callePx,tr))*vieja*min(1.,.02/callePx)*(1.-patchM)*rota;
       }
     }
#endif
   }
#endif
 }
`;
/** Después del tono final del asfalto: la solera de hormigón, con su junta cada 5 m y la línea de barro donde corre el agua. */
export const cunetaDeCiudad = `
 if(deCiudad&&calleE<.7){
   float k=1.-smoothstep(${(CUNETA - 0.01).toFixed(2)},${(CUNETA + 0.01).toFixed(2)}+callePx,calleE+(roadNoise(worldXZ*2.3)-.5)*.05);
   vec3 h=vec3(.285,.275,.25)*(.72+.3*roadNoise(worldXZ/2.7)+.2*roadNoise(worldXZ*4.3))*(.8+.2*clamp(dot(tex,vec3(.333))/.227,.2,2.));
   h*=1.-.34*exp(-pow((calleE-.12)/.13,2.))*(.5+.7*roadNoise(worldXZ/1.3+5.));
   float j=abs(mod(calleS,5.)-2.5);
   h*=1.-.5*(1.-smoothstep(.008,.012+callePx,j))*min(1.,.025/callePx);
   diffuseColor.rgb=mix(diffuseColor.rgb,h,k);
   // Donde se juntan el hormigón y el asfalto, la junta abierta.
   diffuseColor.rgb*=1.-.45*(1.-smoothstep(.012,.02+callePx,abs(calleE-${CUNETA.toFixed(2)}-.01)))*min(1.,.03/callePx);
   roadBump.z*=1.-.6*k;
 }
`;

/** ¿Hay boca de tormenta en ese punto del cordón? La misma cuenta que barrio.js, que dibuja la ranura en la cara del cordón. */
export const hayBoca = (x, z) => Math.abs(Math.round(x * 3.7 + z * 5.3)) % 2 === 0;

/**
 * La reja del sumidero, en la solera y al pie de la ranura: marco de hierro y seis ranuras. P(t, o, h) da el punto (o: m desde el borde de la calzada
 * hacia el eje); de a a a + 1,4 m, como la ranura.
 */
export function reja(lote, P, a) {
  const cuadro = (t0, t1, o0, o1, h, color) => {
    const p0 = P(t0, o0, h),
      p2 = P(t1, o1, h);
    lote.tri(p0, P(t1, o0, h), p2, color);
    lote.tri(p0, p2, P(t0, o1, h), color);
  };
  cuadro(a + 0.2, a + 1.2, 0.06, 0.48, 0.012, 0x5c5e60);
  for (let k = 0; k < 6; k++) cuadro(a + 0.27 + k * 0.15, a + 0.36 + k * 0.15, 0.1, 0.44, 0.017, 0x0b0c0e);
}

/**
 * Tapa de cloaca: el collar de mortero que la rodea, la tapa de fundición y tres nervios. P(a, b, h): a m a lo largo y b a lo ancho del centro.
 * Era un octógono negro en el lote de la pintura, que la gastaba como a una línea: quedaba una mancha con lunares blancos.
 */
export function tapa(lote, P, giro = 0) {
  const disco = (r, h, color) => {
    const q = Array.from({ length: 10 }, (_, k) => P(r * Math.cos((k * Math.PI) / 5), r * Math.sin((k * Math.PI) / 5), h));
    for (let k = 2; k < 10; k++) lote.tri(q[0], q[k - 1], q[k], color);
  };
  disco(0.46, 0.012, 0x6b6863);
  disco(0.33, 0.02, 0x5a5b5c);
  const c = Math.cos(giro),
    s = Math.sin(giro),
    p = (a, b) => P(a * c - b * s, a * s + b * c, 0.027);
  for (const o of [-0.16, 0, 0.16]) {
    const l = o ? 0.25 : 0.29;
    lote.tri(p(-l, o - 0.025), p(l, o - 0.025), p(l, o + 0.025), 0x33353a);
    lote.tri(p(-l, o - 0.025), p(l, o + 0.025), p(-l, o + 0.025), 0x33353a);
  }
}
