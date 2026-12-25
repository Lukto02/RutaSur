// Poste del tendido de barrio: tronco de cono de hormigón (el pretensado redondo que usan las distribuidoras) o palo de eucalipto en las calles de tierra.
// Era un prisma de cuatro caras de un color liso, muy notorio de cerca (Esquel, Trelew, Santa Fe). Ocho caras y ni un vértice repartido en el alto: la
// veta, los poros y la humedad los pone el sombreador de barrio.js (`posteGlsl`), que lo reconoce por el color. Sin nada del navegador (poste.test.js).
import * as T from "three";

const LADOS = 8;

/** Color marcado para el sombreador: +8 en el verde hormigón, +12 madera (+4 es la baldosa, barrio.js). */
export const dePoste = (hex, madera) => {
  const c = new T.Color(hex);
  c.g += madera ? 12 : 8;
  return c;
};

/** Tronco de cono de base a punta ([x, y, z]), radios r0 y r1, en lote.quad(a, b, c, d, color). */
export function poste(lote, base, punta, r0, r1, color, lados = LADOS) {
  const anillo = (p, r) => Array.from({ length: lados }, (_, k) => {
      const a = ((k + 0.5) / lados) * Math.PI * 2;
      return [p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r];
    }),
    A = anillo(base, r0),
    B = anillo(punta, r1);
  for (let k = 0; k < lados; k++) {
    const n = (k + 1) % lados;
    lote.quad(A[n], A[k], B[k], B[n], color);
  }
}

/** Va después de color_fragment, antes de la baldosa. Usa lampWorld y baldosaAzar. */
export const posteGlsl = `
 if(diffuseColor.g>7.){
   bool palo=diffuseColor.g>11.;
   diffuseColor.g-=palo?12.:8.;
   vec3 w=lampWorld;
   float cerca=1.-smoothstep(12.,40.,length(cameraPosition-w)), giro=w.x*(palo?61.:19.)+w.z*(palo?47.:23.);
   vec2 g=vec2(giro,w.y*(palo?.9:1.3)), i=floor(g), f=fract(g); f=f*f*(3.-2.*f);
   float veta=mix(mix(baldosaAzar(i),baldosaAzar(i+vec2(1.,0.)),f.x),mix(baldosaAzar(i+vec2(0.,1.)),baldosaAzar(i+vec2(1.,1.)),f.x),f.y),
     poro=baldosaAzar(floor(vec2(w.x*83.+w.z*71.,w.y*90.)));
   if(palo) diffuseColor.rgb*=mix(1.,.62+.62*veta,.35+.65*cerca)*(1.-.3*cerca*step(.94,poro));
   else {
     // Chorreado de lluvia, anillos del molde cada 1,2 m y poros de la colada.
     float aro=abs(fract(w.y/1.2)-.5);
     diffuseColor.rgb*=(.84+.26*veta)*(1.-.09*cerca*smoothstep(.485,.497,aro))*(1.-.22*cerca*step(.965,poro)+.05*cerca*(poro-.5));
   }
 }`;
