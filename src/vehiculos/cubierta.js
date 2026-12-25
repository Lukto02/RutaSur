// La cubierta de las ruedas del auto propio: la banda con sus canales y tacos, el hombro y el flanco con los aros y las letras en relieve (una
// medida genérica, sin marca). Los modelos traen un toro negro liso. Va en el sombreador de models.js, detrás de un uniform (`goma`: radio y
// medio ancho; 0 en todo lo que no es una rueda suelta), así no hay otro programa ni otra textura.
//
// Las letras: una tipografía de 3 × 5 en bits, de arriba a la izquierda para abajo.
const LETRAS = {
  A: "010101111101101", B: "110101110101110", D: "110101101101110", E: "111100110100111", I: "111010010010111", L: "100100100100111", R: "110101110101101", S: "011100010001110",
  T: "111010010010010", U: "101101101101111", 0: "111101101101111", 1: "010110010010111", 4: "101101111001001", 5: "111100110001110", 6: "011100111101111", 8: "111101111101111",
  "/": "001001010100100", " ": "000000000000000", "-": "000000111000000",
};
export const TEXTO = "RADIAL 185/60 R14 - TUBELESS ";
export const bits = [...TEXTO].map((l) => parseInt(LETRAS[l], 2));
const N = bits.length;

export const GOMA_PARS = `
uniform vec2 goma;
float altoG = 0.0;
const int TEXTO_G[${N}] = int[${N}](${bits.join(",")});
// 1 donde hay letra. p: columnas y filas (de arriba para abajo).
float letraG(vec2 p){
  int k = int(floor(p.x / 4.0));
  ivec2 c = ivec2(int(floor(p.x)) - 4 * k, int(floor(p.y)));
  if (k < 0 || k >= ${N} || c.x > 2 || c.y < 0 || c.y > 4) return 0.0;
  return float((TEXTO_G[k] >> (14 - c.x - 3 * c.y)) & 1);
}
float rayaG(float d, float w, float f){ return 1.0 - smoothstep(w - f, w + f, abs(d)); }
`;
export const GOMA_COLOR = `
  if (goma.x > 0.0 && vRm.x > 0.78 && max(vColor.r, vColor.b) < 0.03 && length(vPo.yz) > 0.6 * goma.x) {
    float rG = length(vPo.yz) / goma.x, aG = atan(vPo.y, vPo.z), sG = aG * goma.x, xG = vPo.x / goma.y, axG = abs(xG);
    float pasoG = length(fwidth(vPo)), fG = max(0.0006, pasoG), cercaG = 1.0 - smoothstep(0.004, 0.012, pasoG);
    float bandaG = smoothstep(0.955, 0.965, rG);
    // Banda: dos canales anchos y dos finos, los tacos cortados en diagonal, y el hombro con sus tacos derechos.
    float hondoG = max(rayaG(axG - 0.2, 0.0042 / goma.y, fG / goma.y), rayaG(axG - 0.6, 0.0036 / goma.y, fG / goma.y));
    float t1 = (fract(sG / 0.031 + xG * 0.9 + step(0.0, xG) * 0.5) - 0.5) * 0.031, t2 = (fract(sG / 0.0155 + axG * 0.35) - 0.5) * 0.0155;
    hondoG = max(hondoG, rayaG(t1, 0.0017, fG) * step(0.2, axG) * step(axG, 0.6));
    hondoG = max(hondoG, 0.85 * rayaG(t1, 0.0022, fG) * step(0.62, axG));
    hondoG = max(hondoG, 0.45 * rayaG(t2, 0.0007, 0.7 * fG) * step(axG, 0.58));
    // Flanco: el cordón contra la llanta, dos aros y las letras, dos veces en la vuelta.
    float eG = fG / goma.x, aroG = 0.7 * rayaG(rG - 0.925, 0.004, eG) + 0.6 * rayaG(rG - 0.79, 0.003, eG) + 0.35 * rayaG(rG - 0.9, 0.0015, eG);
    float altoL = 0.052, mitadG = step(0.0, aG), angG = mod(aG, 3.14159265), filaG = (0.885 - rG) / altoL * 5.0;
    float colG = (vPo.x > 0.0 ? angG : 3.14159265 - angG) * 0.85 * goma.x / (altoL * goma.x / 5.0) - 12.0;
    float letrasG = letraG(vec2(colG, filaG)) * (1.0 - smoothstep(0.0018, 0.0045, pasoG));
    // Estrías finas del hombro.
    float estriaG = 0.5 * rayaG((fract(aG * 90.0) - 0.5) / 90.0, 0.0012, eG) * smoothstep(0.93, 0.94, rG) * (1.0 - bandaG);
    float flancoG = clamp(aroG + letrasG + estriaG, 0.0, 1.0);
    altoG = cercaG * mix(0.0012 * flancoG, -0.004 * hondoG, bandaG);
    diffuseColor.rgb = mix(vec3(0.025, 0.025, 0.026) * (1.0 + (1.1 * flancoG + 1.6 * letrasG) * cercaG), vec3(0.036, 0.035, 0.034) * mix(0.72, 1.0 - 0.88 * hondoG, cercaG), bandaG);
  }`;
// El relieve, con las derivadas de lo que se calculó arriba (fuera de toda rama).
export const GOMA_NORMAL = `
  if (goma.x > 0.0) {
    vec3 sxG = dFdx(-vViewPosition), syG = dFdy(-vViewPosition), g1 = cross(syG, normal), g2 = cross(normal, sxG);
    float dG = dot(sxG, g1);
    vec3 nG = abs(dG) * normal - sign(dG) * 0.6 * (dFdx(altoG) * g1 + dFdy(altoG) * g2);
    if (dot(nG, nG) > 1e-16) normal = normalize(nG);
  }`;
