// El viento de Alta para abajo (viento.js): entra en el sombreador, no salta con las ráfagas y en calma casi no mueve.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { cine } from "../graficos/cine.js";
import { conViento, sopla, vientoUniforms } from "./viento.js";

test("entra por instancias en el material de hojas y de pasto", () => {
  for (const cual of ["copa", "mata"]) {
    const m = conViento(new T.MeshLambertMaterial(), cual),
      s = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: "" };
    m.onBeforeCompile(s);
    assert.ok(s.uniforms.aire === vientoUniforms.aire && s.vertexShader.includes("instanceMatrix[3].xz") && m.customProgramCacheKey().includes("viento-" + cual));
    const abre = (s.vertexShader.match(/{/g) || []).length, cierra = (s.vertexShader.match(/}/g) || []).length;
    assert.equal(abre, cierra);
  }
});
test("en Ultra marca las láminas de pasto para la oclusión, con su propia clave; las copas no", () => {
  const antes = cine.on;
  try {
    cine.on = true;
    for (const cual of ["copa", "mata"]) {
      const m = conViento(new T.MeshLambertMaterial(), cual),
        s = { uniforms: {}, vertexShader: "", fragmentShader: T.ShaderLib.lambert.fragmentShader };
      m.onBeforeCompile(s);
      assert.equal(s.fragmentShader.includes("gl_FragColor.a=2."), cual === "mata", cual);
      assert.equal(m.customProgramCacheKey().includes("marca-mata"), cual === "mata", cual);
    }
  } finally {
    cine.on = antes;
  }
});
test("una ráfaga de golpe no sacude: el reloj sigue parejo y la fuerza sube de a poco", () => {
  const a = vientoUniforms.aire.value;
  let x = a.x, y = a.y;
  for (let k = 0; k < 600; k++) {
    sopla(1 / 60, k % 120 < 60 ? 0 : 1);
    assert.ok(a.x > x && a.x - x < 0.05 && Math.abs(a.y - y) < 0.06);
    (x = a.x), (y = a.y);
  }
});
