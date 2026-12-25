// El viento en las copas, las matas y los pastos de Alta, Media y Baja (Ultra tiene el suyo, más fino: cine-arboles.js y cine-pasto.js).
// Todo en el sombreador de vértices, por instancia, y sólo cerca de la cámara: lejos no se ve y son la mayoría de los triángulos.
import { cine } from "../graficos/cine.js";

const ALCANCE = 110; // m
/** aire.x: reloj de las ráfagas (corre más rápido con más viento); aire.y: cuánto se mueven, 1 con brisa. */
export const vientoUniforms = { aire: { value: { x: 0, y: 1 } } };
/** soplo: 0 calma, 1 temporal (weather.js, viento por ráfaga). Corre el reloj de a poco: con reloj · viento, un cambio de ráfaga las sacudía. */
export function sopla(dt, soplo) {
  const a = vientoUniforms.aire.value,
    y = 0.75 + 2.6 * Math.min(1, soplo);
  a.x = (a.x + dt * (0.85 + 1.5 * Math.min(1, soplo))) % 6283.185;
  a.y += (y - a.y) * (1 - Math.exp(-dt * 1.2));
}
// Las ráfagas cruzan el lugar: dos ondas largas en el mundo. El reloj vuelve a cero a los 1000 giros: los factores son enteros sobre 20.
const RAFAGA = `vec2 vb=instanceMatrix[3].xz; float vd=distance(cameraPosition.xz,vb), vk=aire.y*(1.-smoothstep(${(ALCANCE * 0.65).toFixed(1)},${ALCANCE.toFixed(1)},vd));
 if(vk>0.){ float vr=.5*sin(vb.x*.21+vb.y*.13-aire.x*1.35)+.5*sin(vb.x*.083-vb.y*.19-aire.x*.8+2.);`;
const FORMAS = {
  // La mata de hojas (radio 1): se mece entera, más arriba que abajo, y cada ramillete tiembla aparte.
  copa: `float vc=float(gl_VertexID/6); transformed.xz+=vec2(.026,.014)*vk*(1.+1.3*vr)*(1.+transformed.y);
 transformed+=vec3(sin(aire.x*2.9+vc*1.7+vb.x),sin(aire.x*3.7+vc*2.3+vb.y),sin(aire.x*3.3+vc*.9))*.013*vk*(1.+vr);`,
  // Un plano de pasto con el pie clavado (uv.y = 0 abajo).
  mata: `float vy=vMapUv.y*vMapUv.y; transformed.xz+=vec2(.065,.03)*vk*(.6+vr+.3*sin(aire.x*4.1+vb.x*3.+position.x*4.))*vy;`,
};
/** Suma el viento a un material de instancias; cual: "copa" o "mata". Va antes de conCine. */
export function conViento(material, cual) {
  const antes = material.onBeforeCompile,
    clave = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = function (shader, renderer) {
    antes?.call(this, shader, renderer);
    if (cine.on) {
      // Una lámina de pasto no es una pared: con esta marca la oclusión de Ultra (cine-post.js) casi no la cuenta. Al pie de cada mata salía un trazo negro.
      if (cual === "mata") shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", "#include <opaque_fragment>\n gl_FragColor.a=2.;");
      return;
    }
    shader.uniforms.aire = vientoUniforms.aire;
    const v = shader.vertexShader;
    if (!v.includes("#include <project_vertex>")) console.warn("viento: falta el ancla");
    shader.vertexShader = "uniform vec2 aire;\n" + v.replace("#include <project_vertex>", `#ifdef USE_INSTANCING\n { ${RAFAGA} ${FORMAS[cual]} } }\n#endif\n#include <project_vertex>`);
  };
  material.customProgramCacheKey = () => clave() + (cine.on ? (cual === "mata" ? "|marca-mata" : "") : "|viento-" + cual);
  return material;
}
