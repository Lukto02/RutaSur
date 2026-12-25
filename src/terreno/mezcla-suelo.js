// Cómo se junta un material del suelo con el de al lado. Cada mallita (camino de tierra, playa de una garita, manto de pasto, banquina, zanja) terminaba en
// el borde de su polígono, y se veía un corte de tijera; las que ya se deshacían lo hacían con `discard`, a manchones duros y todos del mismo tamaño.
//
// Acá la regla común: cada vértice sabe a cuántos metros está del borde (d) y el sombreador saca de ahí cuánto tapa (0 a 1). La línea entra y sale con ruido a
// tres escalas, y en la franja manda la altura del grano de los dos materiales: el pasto alto asoma entre la tierra y la tierra queda en los huecos, que es como
// se juntan de verdad (un degradé liso se ve borroso, tan falso como el corte). La malla se dibuja mezclada sobre lo que tenga abajo, así que el color del
// borde es siempre el de lo que hay del otro lado, sea foto, pasto o roca.
//
// Lo que en la realidad es nítido (cordones, veredas, hormigón, canteros, canchas) no pasa por acá.
import * as T from "three";

/**
 * mezclaSuelo(p, d, ancho, alto): p, en metros; d, metros al borde, para adentro; ancho, el de la franja (el medio del borde cae en ancho / 2); alto, cuánto
 * más alto es el grano de lo de abajo (-1 a 1, media 0). Exacto en las puntas: 0 en d = 0 (la malla termina sin que se note) y 1 en d = ancho.
 * Necesita roadNoise. De lejos, los ruidos más chicos que un píxel se van y la línea se ablanda: no parpadea.
 */
export const MEZCLA_GLSL = `
 float mezclaSuelo(vec2 p,float d,float ancho,float alto){
   float t=clamp(d/ancho,0.,1.),e=4.*t*(1.-t);
   if(e<=0.) return t;
   vec2 fw=fwidth(p); float px=max(max(fw.x,fw.y),.0005)/ancho; // lo que mide un píxel, en anchos de franja
   // Las matas, de tamaño distinto según el lugar: con una sola medida se veían como papel picado. Donde son grandes, el borde es más blando.
   float talla=smoothstep(.3,.7,roadNoise(p/(ancho*.9)+51.));
   float chica=mix(roadNoise(p/(ancho*.075)+29.),roadNoise(mat2(.6,.8,-.8,.6)*p/(ancho*.23)+43.),talla)-.5;
   float n=(roadNoise(p/(ancho*1.7)+3.)-.5)*.95+(roadNoise(mat2(.8,-.6,.6,.8)*p/(ancho*.46)+17.)-.5)*.6*(1.-smoothstep(.2,.6,px))
     +chica*mix(.34,.5,talla)*(1.-smoothstep(.06,.2,px));
   float s=mix(.15+.1*talla,.5,smoothstep(.02,.4,px));
   return smoothstep(.5-s,.5+s,t+e*(n*.8-alto*.5));
 }
 // La altura de un pasto según su textura (la media da 0); los mipmaps la aplanan solos con la distancia.
 float altoPasto(sampler2D t,vec2 p){ return clamp(dot(texture2D(t,p).rgb,vec3(.333))/.21-1.,-1.,1.); }
 // Entre las matas no hay tierra limpia sino pasto pisado, corto y seco: el tono de la tierra c corrido al del yuyo, a manchones, hasta un ancho y medio adentro.
 vec3 pastoGastado(sampler2D t,vec3 c,vec2 p,float d,float ancho){
   float k=(1.-smoothstep(ancho*.55,ancho*1.5,d))*smoothstep(.38,.68,roadNoise(p/(ancho*.6)+41.)*.6+roadNoise(p/(ancho*.19)+7.)*.4);
   return mix(c,vec3(.98,1.03,.6)*dot(c,vec3(.3,.59,.11))*(.3+.55*dot(texture2D(t,p*.41).rgb,vec3(.333))/.21),k*.6);
 }
`;

/**
 * Deja el material mezclándose con lo que hay abajo. Sin escribir profundidad: en un cruce, la franja de un camino tapaba el medio del otro. El alfa de la escena
 * queda como está, porque el agua lo usa de marca (agua-reflejo.js). `orden` de dibujo negativo: antes que el agua, las sombras de contacto y el humo.
 */
export function blando(m) {
  Object.assign(m, { transparent: true, forceSinglePass: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
  m.defines = { ...m.defines, MEZCLA: "" };
  m.userData.piso = true; // cine-pasto.js no mira lo transparente, y esto es piso
  return m;
}
/** El orden de cada uno entre lo transparente (los de abajo, primero). Más de -5: los espejos y el reflejo de los autos saltean lo de menos. */
export const ORDEN = { manto: -4.4, banquina: -4.3, zanja: -4.2, tierra: -4.1, asfalto: -4.05 };
export const ORDEN_PLAYA = ORDEN.tierra;

const cambia = (s, de, a) => {
  if (!s.includes(de)) console.warn("mezcla-suelo: falta el ancla", de.slice(0, 60));
  return s.replace(de, a);
};
/**
 * La playa de un lote de la ruta (rutas-vida.js), a partir del material de los caminos de tierra (tierraMat, world.js): el mismo grano, como un cruce de medio
 * ancho 4 y tipo 3 (uv.x = 34, uv.y = 404,5 - metros al borde). El atributo `luz` es lo que la alumbra de noche.
 */
export function materialPlaya(tierra) {
  const m = blando(tierra.clone());
  m.onBeforeCompile = (shader) => {
    tierra.onBeforeCompile(shader);
    shader.vertexShader = "attribute float luz; varying float vLuz;\n" + cambia(shader.vertexShader, "#include <begin_vertex>", "#include <begin_vertex>\n vLuz=luz;");
    let f = "varying float vLuz;\n" + shader.fragmentShader;
    f = cambia(f, "   if(borde>H+.1) discard;", `   float adentro=H+.5-abs(lat),tapa=mezclaSuelo(worldXZ,adentro,3.2,altoPasto(lawn,worldXZ*.29));
   if(tapa<.02) discard;
   diffuseColor.a=tapa;`);
    f = cambia(f, "   c=mix(c,weed,max(lomo*.8,orilla));", "   c=mix(c,weed,max(lomo*.8,orilla));\n   c=pastoGastado(lawn,c,worldXZ,adentro,3.2);");
    f = cambia(f, "   vec4 k=crater(", "   vec4 k=vec4(0.); if(tipo<2.5) k=crater("); // sin pozos: la nivelan
    // El ripio, de la textura: con el ruido de los caminos salían lunares claros, como papel picado.
    f = cambia(f, "   c=mix(c,c*(.7+1.1*roadNoise(worldXZ/.05+4.)),piedra*(tipo>1.5?.85:.5));", `   piedra=smoothstep(.35,.7,roadNoise(worldXZ/.8+4.))*(1.-smoothstep(12.,40.,lejos));
   c*=mix(1.,clamp(.1+.9*dot(texture2D(asphaltColor,mat2(.8,-.6,.6,.8)*worldXZ/.95).rgb,vec3(.333))/.227,.5,1.6),piedra*.85);`);
    shader.fragmentShader = cambia(f, "#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.66)*vLuz*(.08+.92*night);");
  };
  m.customProgramCacheKey = () => "playa|" + tierra.customProgramCacheKey();
  return m;
}
