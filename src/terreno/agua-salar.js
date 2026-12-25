// El salar: donde el mapa trae un humedal y la foto satelital es blanca, la costra de sal con sus polígonos (Salinas Grandes, Arizaro).
// Sin esto era un campo ocre con pasto. La decisión es por píxel de la foto, así que el borde del salar es el de verdad.

/** Cuánto de sal tiene un punto según el color de la foto (lineal, 0 a 1) y la pendiente (1 - normal.y). Es la misma cuenta que el sombreador. */
export function cuantaSal([r, g, b], pendiente = 0) {
  const s = (a, z, v) => ((v = Math.min(1, Math.max(0, (v - a) / (z - a)))), v * v * (3 - 2 * v)),
    hi = Math.max(r, g, b);
  return s(0.36, 0.62, 0.3 * r + 0.59 * g + 0.11 * b) * (1 - s(0.38, 0.62, (hi - Math.min(r, g, b)) / Math.max(hi, 0.001))) * (1 - s(0.03, 0.09, pendiente));
}

/**
 * float salCuanta(foto, pendiente); vec3 salDelSuelo(p, dist): p, metros del mundo; dist, metros a la cámara.
 * La sal cristaliza en polígonos de dos o tres metros con el borde levantado; adentro es más gris y con grano.
 */
export const SALAR_GLSL = `
float salCuanta(vec3 c, float pend){
  float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b));
  return smoothstep(.36,.62,dot(c,vec3(.3,.59,.11)))*(1.-smoothstep(.38,.62,(hi-lo)/max(hi,.001)))*(1.-smoothstep(.03,.09,pend));
}
vec2 salPunto(vec2 c){ c=mod(c,289.); vec3 q=fract(vec3(c.xyx)*vec3(.1031,.103,.0973)); q+=dot(q,q.yzx+33.33); return .16+.68*fract((q.xx+q.yz)*q.zy); }
vec3 salDelSuelo(vec2 p, float dist){
  float ancha=groundNoise(p/37.),fina=groundNoise(p/.23)*.6+groundNoise(p/.71)*.4;
  vec3 c=mix(vec3(.5,.475,.445),vec3(.62,.605,.58),ancha*.6+.4*groundNoise(p/6.));
  float cerca=1.-smoothstep(35.,110.,dist);
  if(cerca>0.){
    // El borde entre polígonos: la distancia a la mediatriz de los dos centros más cercanos.
    vec2 q=p/2.3+.35*vec2(groundNoise(p/1.7),groundNoise(p/1.7+9.)),i=floor(q),f=q-i,cen=vec2(0.),dc=vec2(0.); float m=9.,b=9.;
    for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(float(x),float(y)),r=g+salPunto(i+g)-f; float d=dot(r,r); if(d<m){ m=d; cen=g; dc=r; } }
    for(int y=-2;y<3;y++) for(int x=-2;x<3;x++){ vec2 g=cen+vec2(float(x),float(y)),r=g+salPunto(i+g)-f,e=r-dc; if(dot(e,e)>.0001) b=min(b,dot(.5*(dc+r),normalize(e))); }
    float an=.008+.03*fina*fina,px=dist*.0012,lomo=(1.-smoothstep(an,an+.03+px,b))*(.35+.65*groundNoise(p/.9+4.)),sombra=smoothstep(an,an+.02+px,b)*(1.-smoothstep(an+.02+px,an+.11+px,b));
    c=mix(c,(c*(.8+.3*fina)*(1.-.26*sombra)+vec3(.09,.085,.08)*lomo),cerca);
  }
  return c;
}
`;
const LINEAL = Float32Array.from({ length: 256 }, (_, v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
/** Dónde es sal en una foto de n × n (RGBA, bytes): 1 o 0 por píxel. Ahí no crece nada ni hay piedras sueltas. */
export const sales = (rgba) => Uint8Array.from({ length: rgba.length / 4 }, (_, k) => (cuantaSal([LINEAL[rgba[4 * k]], LINEAL[rgba[4 * k + 1]], LINEAL[rgba[4 * k + 2]]]) > 0.35 ? 1 : 0));
/** Lo mismo desde la imagen de la tesela, reducida a n × n; null si no se puede leer. */
export function salDeFoto(img, n = 256) {
  try {
    const g = new OffscreenCanvas(n, n).getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, n, n);
    return sales(g.getImageData(0, 0, n, n).data);
  } catch {
    return null;
  }
}
