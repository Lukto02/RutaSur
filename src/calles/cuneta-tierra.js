// La zanja a los costados de una calle de tierra (la V que cava relieve.js: arranca a 0,3 m del borde y tiene 2,2 de ancho).
//
// Eran diez fajas de 31 cm, cada una de un color liso, y se veía como una alfombra a rayas; las del fondo caían en la rama del asfalto del sombreador
// (una trama de tela) y, donde la malla del suelo es más gruesa que la V, el terreno tapaba pedazos y asomaban placas marrones. Ahora son
// seis fajas con los quiebres donde los tiene la V, apoyadas en el suelo dibujado, y el paso del pasto al barro lo hace el sombreador.

/** Los quiebres, en m desde el borde de la calle. */
export const CORTES = [0, 0.3, 0.85, 1.4, 1.95, 2.5, 3.1];
/** 0 en el borde, 1 en el fondo. */
export const fondo = (o) => Math.max(0, 1 - Math.abs(o - 1.4) / 1.25);

/**
 * Un pedazo de a a b (m a lo largo). P(t, o): punto a o m del borde de la calle, ya apoyado; hondo: 0 sin pozo, 1 con la zanja entera;
 * roja: 1 si el barro es colorado; libre(o): si esa faja no cae sobre otra calzada.
 */
export function zanja(lote, P, a, b, hondo, color, roja = 0, libre = () => true) {
  for (let k = 1; k < CORTES.length; k++) {
    const o0 = CORTES[k - 1],
      o1 = CORTES[k];
    if (!libre((o0 + o1) / 2)) continue;
    const p = [P(a, o0), P(b, o0), P(b, o1), P(a, o1)],
      u0 = o0 + 10 * roja, // la distancia al borde; de 10 para arriba, barro colorado
      u1 = o1 + 10 * roja,
      v0 = -12 - hondo * fondo(o0),
      v1 = -12 - hondo * fondo(o1);
    lote.tri(p[0], p[1], p[2], color, [u0, v0, u0, v0, u1, v1]);
    lote.tri(p[0], p[2], p[3], color, [u0, v0, u1, v1, u1, v1]);
  }
}

/** La rama del sombreador de la calle (roadMat, world.js): roadUV.y de -12 (pasto) a -13 (fondo). */
export const zanjaDeTierra = `}else if(roadUV.y<-11.&&roadUV.y>-14.){
   float hondo=-12.-roadUV.y,rojaZ=step(5.,roadUV.x),oz=roadUV.x-10.*rojaZ,lejosZ=smoothstep(12.,60.,length(vViewPosition));
   // Los bordes no son una línea: el pasto entra y sale.
   float dienteZ=roadNoise(worldXZ/.9)*.6+roadNoise(worldXZ/.23+7.)*.4;
   if(oz>3.1-1.1*dienteZ||oz<.4*dienteZ-.08) discard;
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
