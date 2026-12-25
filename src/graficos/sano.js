// Red de seguridad del posproceso: un color inválido (NaN o infinito) en un solo píxel, el resplandor lo agranda a un cuadrado negro con
// halo blanco. El arreglo va siempre en el sombreador que lo produce (survey/negros.mjs dibuja la escena sin pasar por acá y dice cuál);
// esto es para que el próximo no se vea. tColor: la escena recién dibujada.
// Por los bits del exponente y no con isnan(): el compilador de Direct3D da por hecho que no hay NaN y lo borra (en una RTX 5070, siempre
// falso, igual que comparar con !(x<1e6)). Y un infinito, leído con filtro lineal al lado de uno sano, ya llega como NaN (infinito por 0).
// El tope: la placa guarda 1/0 como 65504, que es finito, y con 8 muestras una sola mala deja 8188; mirando al sol la escena da 42.
export const SANO_GLSL = `
bool invalido(vec3 c){ return any(equal(floatBitsToUint(c)&uvec3(0x7f800000u),uvec3(0x7f800000u)))||any(greaterThan(abs(c),vec3(4000.))); }
vec3 sano(vec3 c){ return invalido(c)?vec3(0.):c; }
// El promedio de los vecinos que valen.
vec3 escena(sampler2D t, vec2 uv){
  vec3 c=texture2D(t,uv).rgb;
  if(!invalido(c)) return c;
  ivec2 lim=textureSize(t,0)-1,p=ivec2(uv*vec2(lim+1));
  // El filtro lineal ensucia también a los de al lado: si el suyo vale, es ése.
  vec3 yo=texelFetch(t,clamp(p,ivec2(0),lim),0).rgb;
  if(!invalido(yo)) return yo;
  vec4 s=vec4(0.);
  for(int i=0;i<25;i++){ vec3 q=texelFetch(t,clamp(p+ivec2(i%5,i/5)-2,ivec2(0),lim),0).rgb; if(!invalido(q)) s+=vec4(q,1.); }
  return s.rgb/max(s.a,1.);
}
`;
