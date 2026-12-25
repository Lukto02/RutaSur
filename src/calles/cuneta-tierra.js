// La zanja a los costados de una calle de tierra (la V que cava relieve.js: arranca a 0,3 m del borde y tiene 2,2 de ancho).
//
// Eran diez fajas de 31 cm, cada una de un color liso, y se veía como una alfombra a rayas; las del fondo caían en la rama del asfalto del sombreador
// (una trama de tela) y, donde la malla del suelo es más gruesa que la V, el terreno tapaba pedazos y asomaban placas marrones. Ahora son
// seis fajas con los quiebres donde los tiene la V, apoyadas en el suelo dibujado, y el paso del pasto al barro lo hace el sombreador.

/** Los quiebres, en m desde el borde de la calle. */
// Arranca 0,8 m adentro: el borde de la calle se deshace (tierraMat) y por los huecos se veía la foto, que ahí es de tierra, en vez del pasto.
export const CORTES = [-0.8, 0, 0.3, 0.85, 1.4, 1.95, 2.5, 3.1];
/** 0 en el borde, 1 en el fondo. */
export const fondo = (o) => Math.max(0, 1 - Math.abs(o - 1.4) / 1.25);
/** Adentro de la calle uv.x sería negativo: va corrido 1 m. */
const CORRIDO = 1;

const ANCHO = CORTES.at(-1);
/**
 * Hasta qué distancia del borde llega: y[k], la altura en CORTES[k]. Al pie de un corte no hay zanja: la faja trepaba por la ladera y el terreno, que ahí
 * es un zigzag, la atravesaba y dejaba triángulos de pasto de borde recto (RP 65). Termina donde el suelo sube más de 12 cm por metro (medido ahí: 60 cm en 2,5 m) o
 * cae más de 50, pasado lo hondo de la zanja.
 */
export function alcance(y) {
  const cero = y[CORTES.indexOf(0)];
  let antes = -0.05;
  for (let k = CORTES.indexOf(0) + 1; k < CORTES.length; k++) {
    const o = CORTES[k],
      d = y[k] - cero,
      pasa = Math.max(d - 0.05 - 0.12 * o, -d - 0.9 - 0.5 * o);
    if (pasa > 0) return Math.max(0.4, CORTES[k - 1] + ((o - CORTES[k - 1]) * antes) / (antes - pasa));
    antes = pasa;
  }
  return ANCHO;
}

/**
 * Un pedazo de a a b (m a lo largo). P(t, o): punto a o m del borde de la calle, ya apoyado; hondo: 0 sin pozo, 1 con la zanja entera;
 * roja: 1 si el barro es colorado; libre(o): si esa faja no cae sobre otra calzada.
 */
export function zanja(lote, P, a, b, hondo, color, roja = 0, libre = () => true) {
  const A = CORTES.map((o) => P(a, o)),
    B = CORTES.map((o) => P(b, o)),
    // uv.x: la distancia al borde (de 10 para arriba, barro colorado). Donde llega menos va estirada, así el sombreador la deshace antes de la ladera.
    uDe = (p) => {
      const l = ANCHO / alcance(p.map((q) => q[1]));
      return CORTES.map((o) => (o > 0 ? Math.min(ANCHO, o * l) : o) + CORRIDO + 10 * roja);
    },
    ua = uDe(A),
    ub = uDe(B),
    fin = ANCHO + CORRIDO + 10 * roja - 1e-6;
  for (let k = 1; k < CORTES.length; k++) {
    const o0 = CORTES[k - 1],
      o1 = CORTES[k];
    if (ua[k - 1] >= fin && ub[k - 1] >= fin) break; // de acá para afuera no se ve
    if (!libre((o0 + o1) / 2)) continue;
    const v0 = -12 - hondo * fondo(o0),
      v1 = -12 - hondo * fondo(o1);
    lote.tri(A[k - 1], B[k - 1], B[k], color, [ua[k - 1], v0, ub[k - 1], v0, ub[k], v1]);
    lote.tri(A[k - 1], B[k], A[k], color, [ua[k - 1], v0, ub[k], v1, ua[k], v1]);
  }
}

/** La rama del sombreador de la calle (roadMat, world.js): roadUV.y de -12 (pasto) a -13 (fondo). */
export const zanjaDeTierra = `}else if(roadUV.y<-11.&&roadUV.y>-14.){
   float hondo=-12.-roadUV.y,rojaZ=step(5.,roadUV.x),oz=roadUV.x-10.*rojaZ-1.,lejosZ=smoothstep(12.,60.,length(vViewPosition));
   // Los bordes no son una línea: el pasto entra y sale.
   float dienteZ=roadNoise(worldXZ/.9)*.6+roadNoise(worldXZ/.23+7.)*.4;
   // Contra el campo se mezcla con lo que haya; del lado de la calle entra por abajo y la que se deshace es la tierra.
   float tapaZ=mezclaSuelo(worldXZ,3.1-oz,1.7,altoPasto(lawn,worldXZ*.29))*smoothstep(-.8,-.45,oz);
   if(tapaZ<.02) discard;
   diffuseColor.a=tapaZ;
   float mata=dot(texture2D(lawn,uv0*.65,4.*lejosZ).rgb,vec3(.333))/.21,manchas=roadNoise(worldXZ/7.)*.6+roadNoise(worldXZ/1.6+5.)*.4;
   vec3 pasto=d*(.12+.38*mata)*(.72+.42*manchas); // al mismo tono que el campo de al lado: con el color entero salía pastel
   pasto=mix(pasto,vec3(1.16,1.,.62)*dot(pasto,vec3(.3,.59,.11)),smoothstep(.5,.8,roadNoise(worldXZ/3.7+11.))*.55);
   pasto*=1.-.3*hondo; // abajo crece más tupido y le da menos el cielo
   float grano=dot(texture2D(asphaltColor,worldXZ/1.9).rgb,vec3(.333))/.227;
   vec3 barro=mix(vec3(.15,.118,.08),vec3(.27,.062,.026),rojaZ)*(.5+.5*grano)*(.75+.4*manchas);
   float pelado=smoothstep(.6,.86,hondo+(roadNoise(worldXZ/1.15)-.5)*.55+(roadNoise(worldXZ/.31+3.)-.5)*.35);
   diffuseColor.rgb=mix(pasto,barro,pelado);
   // Agua barrosa en charcos, sólo en lo más hondo (barrio.js ponía hexágonos lisos).
   float aguaZ=smoothstep(.6,.66,roadNoise(worldXZ/3.3+20.)*.8+roadNoise(worldXZ/.8)*.2+(hondo-.95)*.9)*smoothstep(.55,.7,hondo);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.046,.035)+rojaZ*vec3(.05,.0,-.01),aguaZ*.9);
   grainAmt=.12*(1.-aguaZ);
 `;
