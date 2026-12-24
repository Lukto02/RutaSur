import test from "node:test";
import assert from "node:assert/strict";
import { ShaderChunk } from "three";
const original = ShaderChunk.lights_fragment_begin;
const { saltearApagadas } = await import("./post.js");
test("las luces en cero se saltean, y el sombreador sigue bien armado", () => {
  const s = saltearApagadas(original);
  assert.equal(s.split("color != vec3( 0.0 )").length, 3);
  assert.equal(s.split("{").length, s.split("}").length);
  // three desenrolla los lazos con esta expresión: cada uno tiene que seguir entero.
  const lazos = [...s.matchAll(/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*[^;]+;\s*i\s*<\s*[^;]+;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g)].map((m) => m[1]);
  assert.equal(lazos.length, [...original.matchAll(/unroll_loop_start/g)].length);
  for (const l of lazos) assert.equal(l.split("{").length, l.split("}").length, l.slice(0, 80));
  assert.equal(ShaderChunk.lights_fragment_begin, s, "post.js lo aplica al cargarse");
});
