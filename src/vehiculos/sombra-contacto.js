// La mancha de sombra debajo del auto propio. Va a 7 cm del piso, para que la calle abovedada no la tape, y por eso oscurecía lo de abajo de las
// cubiertas con un corte derecho. Acá cada punto sigue la mirada hasta el piso: si antes choca con una cubierta, ahí no hay mancha.
import * as T from "three";

const ALTO = 0.068,
  ANCHO = 0.17; // el de la cubierta, y el de la mancha que le toca

export function sombraContacto(ruedas) {
  const lienzo = document.createElement("canvas"),
    g = lienzo.getContext("2d");
  lienzo.width = lienzo.height = 128;
  const grad = g.createRadialGradient(64, 64, 24, 64, 64, 64);
  grad.addColorStop(0, "#000c");
  grad.addColorStop(1, "#0000");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const U = { ruedaS: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 99, 1, 0)) }, ojoS: { value: new T.Vector3(0, 9, 0) }, escS: { value: new T.Vector2(1, 1) } },
    material = new T.MeshBasicMaterial({ map: new T.CanvasTexture(lienzo), transparent: true, depthWrite: false });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vS;\nuniform vec2 escS;").replace("#include <begin_vertex>", "#include <begin_vertex>\n  vS = vec2(position.x, -position.y) * escS;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vS;\nuniform vec4 ruedaS[4];\nuniform vec3 ojoS;").replace(
      "#include <map_fragment>",
      `#include <map_fragment>
  {
    // De este punto al piso, en planta.
    vec2 q = (vS - ojoS.xz) * ${ALTO} / max(0.02, ojoS.y - ${ALTO});
    q *= min(1.0, 1.2 / max(1e-4, length(q)));
    for (int i = 0; i < 4; i++) {
      vec4 r = ruedaS[i];
      vec2 a = vS - r.xy, o = vec2(a.x * r.z - a.y * r.w, a.x * r.w + a.y * r.z), d = vec2(q.x * r.z - q.y * r.w, q.x * r.w + q.y * r.z);
      d += vec2(lessThan(abs(d), vec2(1e-5))) * 1e-5;
      // Adentro de la cubierta, que a la altura y mide para cada lado la raíz de 2 r y (algo menos: el hombro es redondo): donde entra por el costado, y tres puntos más.
      vec4 t = clamp(vec4((-${ANCHO / 2} * sign(d.x) - o.x) / d.x + 0.002, 0.0, 0.3, 0.6), 0.0, 1.0),
        x = o.x + d.x * t, z = o.y + d.y * t, y = ${ALTO} * (1.0 - t);
      if (any(bvec4(vec4(lessThan(abs(x), vec4(${ANCHO / 2}))) * vec4(lessThan(z * z, 0.24 * y))))) diffuseColor.a *= 0.12;
    }
  }`,
    );
  };
  material.customProgramCacheKey = () => "sombra-contacto";
  const m = new T.Mesh(new T.PlaneGeometry(3.3, 6.6), material),
    inversa = new T.Matrix4();
  m.rotation.x = -Math.PI / 2;
  m.position.y = ALTO;
  m.onBeforeRender = (r, e, camara) => {
    const p = U.ojoS.value.setFromMatrixPosition(camara.matrixWorld).applyMatrix4(inversa.copy(m.matrixWorld).invert());
    // Los ejes del plano a los del auto: su z es el alto y su -y, la z.
    p.set(p.x * m.scale.x, p.z + ALTO, -p.y * m.scale.y);
    U.escS.value.set(m.scale.x, m.scale.y);
    // En el elevador las ruedas están en el aire: no tapan nada.
    const alzado = m.position.y < ALTO - 0.03;
    U.ruedaS.value.forEach((v, i) => {
      const w = ruedas[i]?.pivot;
      if (w && !alzado) v.set(w.position.x, w.position.z, Math.cos(w.rotation.y), Math.sin(w.rotation.y));
      else v.set(0, 99, 1, 0);
    });
  };
  return m;
}
