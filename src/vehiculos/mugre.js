// La mugre y el desgaste de los autos del tránsito y de los estacionados: salían todos recién lavados. Cada auto lleva su seña en el color (un matiz de
// menos del 2 %, que además hace que dos blancos no sean el mismo blanco) y de ahí sale cuánta tierra tiene. Sin atributos ni texturas nuevas.
const MATIZ = 0.03;
/** Le pone al color (three.Color) el matiz de un auto. r: 0 a 1. */
export function matiz(c, r) {
  const k = 1 + MATIZ * (r - 0.5);
  c.r *= k;
  c.g *= 1 + MATIZ * (((r * 7.13) % 1) - 0.5);
  c.b *= 1 + MATIZ * (((r * 3.71) % 1) - 0.5);
  return c;
}
/** Un número parejo de 0 a 1 a partir de un lugar: el mismo auto estacionado sale siempre igual. */
export const senaDe = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

export const MUGRE_VERT = `
#ifdef USE_INSTANCING_COLOR
  // En logaritmo: el matiz es una proporción, y en un auto negro la diferencia a secas no llegaba a nada.
  { float mM = fract(dot(log2(max(instanceColor.xyz, vec3(1e-4))), vec3(91.7, 43.3, 121.1))); vMugre = vec2(0.06 + 0.94 * mM * mM * mM, fract(mM * 37.7) * 40.0); }
#else
  vMugre = vec2(0.0);
#endif
`;
// Arriba, una película pareja; de la cintura para abajo la tierra que levantan las ruedas, más atrás de cada una, con chorreaduras.
export const MUGRE_COLOR = `
  float tierraM = 0.0;
  if (vMugre.x > 0.0 && vRm.x < 0.78) {
    float nM = 0.5 + 0.25 * sin(vPo.z * 5.3 + vMugre.y) + 0.25 * sin(vPo.z * 13.7 + vPo.y * 9.0 + vMugre.y * 1.7) * sin(vPo.x * 7.0 + vMugre.y);
    float bajoM = 1.0 - smoothstep(0.12, 0.55 + 0.4 * nM, vPo.y);
    tierraM = vMugre.x * (0.16 + 0.1 * nM + 0.85 * bajoM * bajoM) * (vRm.x < 0.06 ? 0.45 : 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.155, 0.115), min(0.82, tierraM));
  }`;
export const MUGRE_RM = `
  roughnessFactor = mix(roughnessFactor, 0.85, min(0.9, 1.4 * tierraM));`;
export const MUGRE_CAPA = `
  material.clearcoat *= 1.0 - min(1.0, 1.7 * tierraM);`;
