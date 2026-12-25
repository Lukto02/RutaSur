// El ruido de manchas de los sombreadores de la calle, el suelo, la nieve y los charcos: valores al azar en una grilla de 1, mezclados suave, de 0 a 1.
// El azar es el de Hoskins, sin seno: fract((q.x+q.y)*q.z) con q=fract(p.xyx*.1031), q+=dot(q,q.yzx+33.33). Las cuatro esquinas van juntas en un vector: la
// calle lo llama unas setenta veces, la placa lo copia entero en cada una, y es más de la mitad de lo que tarda en compilarse; así, un 20 % menos
// (survey/compila.mjs). La suma de los tres productos sigue siendo un `dot` por esquina: escrita a mano redondea distinto, y en 1 de cada 1.000 casillas
// el azar saltaba de 0 a 1 y cambiaba la mancha.
const esquina = (k) => `dot(vec3(x.${k},y.${k},x.${k}),vec3(Y.${k},X.${k},X.${k}))`;
export const ruidoGLSL = (nombre) => `float ${nombre}(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 vec4 x=fract(vec4(i.x,i.x+1.,i.x,i.x+1.)*.1031),y=fract(vec4(i.y,i.y,i.y+1.,i.y+1.)*.1031),X=x+33.33,Y=y+33.33;
 vec4 s=vec4(${[..."xyzw"].map(esquina)}),h=fract(((x+s)+(y+s))*(x+s));
 vec2 m=mix(h.xz,h.yw,f.x);
 return mix(m.x,m.y,f.y);
}`;
