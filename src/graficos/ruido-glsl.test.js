import test from "node:test";
import assert from "node:assert/strict";
import { hash2 } from "../fisica/surface.js";
import { ruidoGLSL } from "./ruido-glsl.js";

test("el ruido junto da en cada esquina el mismo azar que el suelto (los charcos que se ven y los que frenan)", () => {
  const f = Math.fround,
    fract = (v) => f(v - Math.floor(v)),
    glsl = ruidoGLSL("r").replace(/\s/g, "");
  // Las cuentas del sombreador, en fp32, tal como están escritas: si cambian, hay que rehacer esta prueba.
  assert.match(glsl, /x=fract\(vec4\(i\.x,i\.x\+1\.,i\.x,i\.x\+1\.\)\*\.1031\),y=fract\(vec4\(i\.y,i\.y,i\.y\+1\.,i\.y\+1\.\)\*\.1031\)/);
  assert.match(glsl, /X=x\+33\.33,Y=y\+33\.33;/);
  for (const k of "xyzw") assert.ok(glsl.includes(`dot(vec3(x.${k},y.${k},x.${k}),vec3(Y.${k},X.${k},X.${k}))`), "la suma, con dot: a mano redondea distinto");
  assert.match(glsl, /h=fract\(\(\(x\+s\)\+\(y\+s\)\)\*\(x\+s\)\)/);
  assert.match(glsl, /m=mix\(h\.xz,h\.yw,f\.x\);returnmix\(m\.x,m\.y,f\.y\)/);
  for (const [i, j] of [[0, 0], [12, -7], [-431, 902], [5210, -3377]])
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = fract(f(f(i + a) * f(0.1031))),
        y = fract(f(f(j + b) * f(0.1031))),
        s = f(f(f(x * f(y + f(33.33))) + f(y * f(x + f(33.33)))) + f(x * f(x + f(33.33))));
      assert.equal(fract(f(f(f(x + s) + f(y + s)) * f(x + s))), hash2(i + a, j + b));
    }
});
