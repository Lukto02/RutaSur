import test from "node:test";
import assert from "node:assert/strict";
import { TRUCK_KINDS, TRUCK_NAMES, truckColor, truckFor, truckModel, trailerFollow } from "./trucks.js";

const ATTRS = ["position", "normal", "uv", "color", "tint", "rm", "lamp", "head"];
const articulated = TRUCK_NAMES.filter((n) => truckModel(n).tractor);

// Recorre los vértices de una geometría.
function each(g, f) {
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) f(p[i], p[i + 1], p[i + 2], i / 3);
}

test("medidas reales: ancho 2,6 m sin espejos, alto hasta 4,1 m, largo de cada tipo", () => {
  for (const name of TRUCK_NAMES)
    for (const lod of [0, 1]) {
      const t = truckModel(name, { lod });
      assert.ok(t, name);
      const box = t.geometry.boundingBox;
      assert.ok(box.max.y <= 4.1 + 1e-3, `${name} alto ${box.max.y}`);
      assert.ok(box.min.y >= -1e-3, `${name} bajo el piso ${box.min.y}`);
      assert.ok(Math.abs(box.max.z + box.min.z) < 1e-3, `${name} centrado en z`);
      assert.ok(Math.abs(box.max.z - box.min.z - t.L) < 1e-3, `${name} L ${t.L}`);
      assert.ok(t.L <= 20.5, `${name} total ${t.L}`);
      assert.ok(t.W <= 2.6, `${name} ancho ${t.W}`);
      // Lo que no son los espejos (abajo de 1,45 m: los de los chicos bajan hasta 1,5) no pasa del ancho legal.
      let wide = null;
      each(t.geometry, (x, y, z) => {
        if (y <= 1.45 && Math.abs(x) > 1.305 && !wide) wide = [x, y, z].map((v) => v.toFixed(2)).join(" ");
      });
      assert.equal(wide, null, `${name} lod ${lod} pasa el ancho en ${wide}`);
      // Espejos: no más de 0,35 m por lado.
      assert.ok(box.max.x <= 1.3 + 0.35 && box.min.x >= -1.3 - 0.35, `${name} espejos ${box.max.x}`);
      if (t.tractor) {
        const semi = name.startsWith("semi-");
        if (semi) {
          assert.ok(t.tractor.L > 5.6 && t.tractor.L < 6.8, `${name} tractor ${t.tractor.L}`);
          assert.ok(t.trailer.L > 12.4 && t.trailer.L < 14.6, `${name} semi ${t.trailer.L}`);
        }
        assert.ok(t.L > 15.5, `${name} total ${t.L}`);
      } else if (name.startsWith("micro")) assert.ok(t.L > 12 && t.L < 15, `${name} micro ${t.L}`);
      else if (name.startsWith("urbano")) assert.ok(t.L > 9 && t.L < 12.2, `${name} urbano ${t.L}`);
      else assert.ok(t.L > 6 && t.L < 10.5, `${name} rígido ${t.L}`);
    }
});

test("liviano (lod 1) de 4 a 8 mil triángulos por camión entero; el completo, más", () => {
  for (const name of TRUCK_NAMES) {
    const lo = truckModel(name, { lod: 1 }).geometry.attributes.position.count / 3;
    const hi = truckModel(name, { lod: 0 }).geometry.attributes.position.count / 3;
    assert.ok(lo <= 8000, `${name} lod ${lo}`);
    assert.ok(hi > lo * 1.5, `${name} completo ${hi} contra ${lo}`);
  }
});

test("atributos de models.js, sin NaN, ópticas atrás y faros adelante", () => {
  for (const name of TRUCK_NAMES) {
    const t = truckModel(name);
    const n = t.geometry.attributes.position.count;
    for (const a of ATTRS) {
      assert.ok(t.geometry.attributes[a], `${name} sin ${a}`);
      assert.equal(t.geometry.attributes[a].count, n, `${name} ${a}`);
      assert.ok(t.geometry.attributes[a].array.every(Number.isFinite), `${name} ${a} con NaN`);
    }
    let tail = 0,
      head = 0,
      tint = 0;
    const lamp = t.geometry.attributes.lamp.array,
      hd = t.geometry.attributes.head.array,
      ti = t.geometry.attributes.tint.array;
    each(t.geometry, (x, y, z, i) => {
      if (lamp[i] && z < -t.L / 2 + 0.6) tail++;
      if (hd[i] && z > t.L / 2 - 0.6) head++;
      if (ti[i]) tint++;
    });
    assert.ok(tail > 0, `${name} sin ópticas traseras`);
    assert.ok(head > 0, `${name} sin faros`);
    assert.ok(tint > 0, `${name} sin chapa pintable`);
    // Normales unitarias.
    const nr = t.geometry.attributes.normal.array;
    for (let i = 0; i < nr.length; i += 3) assert.ok(Math.abs(Math.hypot(nr[i], nr[i + 1], nr[i + 2]) - 1) < 0.02, `${name} normal ${i / 3}`);
  }
});

// Cajas de lo sólido de una pieza, con el remolque girado `bend` alrededor del perno (convención de
// three, como trailerMatrix). Devuelve [{name, pts: 4 esquinas xz, y0, y1}].
function placed(solids, cx, cz, a) {
  const c = Math.cos(a),
    s = Math.sin(a);
  return solids.map(({ name, lo, hi }) => ({
    name,
    y0: lo[1],
    y1: hi[1],
    pts: [
      [lo[0], lo[2]],
      [hi[0], lo[2]],
      [hi[0], hi[2]],
      [lo[0], hi[2]],
    ].map(([x, z]) => [cx + x * c + z * s, cz - x * s + z * c]),
  }));
}
// Separación de dos polígonos convexos (ejes separadores).
function overlap2d(A, B) {
  for (const P of [A, B])
    for (let i = 0; i < P.length; i++) {
      const [x0, z0] = P[i],
        [x1, z1] = P[(i + 1) % P.length];
      const nx = z1 - z0,
        nz = x0 - x1;
      const pa = A.map(([x, z]) => x * nx + z * nz),
        pb = B.map(([x, z]) => x * nx + z * nz);
      if (Math.max(...pa) <= Math.min(...pb) + 1e-3 || Math.max(...pb) <= Math.min(...pa) + 1e-3) return false;
    }
  return true;
}

test("el remolque articula sin cruzarse con el tractor (semis ±60°, acoplado ±45°)", () => {
  for (const name of articulated) {
    const t = truckModel(name, { lod: 0 });
    const lim = name === "acoplado" ? 45 : 60;
    const tractor = placed(t.tractor.solids, 0, 0, 0);
    for (let deg = -lim; deg <= lim; deg += 5) {
      const a = (deg * Math.PI) / 180;
      // Centro del remolque: el perno sobre el enganche.
      const cx = -Math.sin(a) * t.trailer.kingpin.z,
        cz = t.hitch.z - Math.cos(a) * t.trailer.kingpin.z;
      const trailer = placed(t.trailer.solids, cx, cz, a);
      for (const A of tractor)
        for (const B of trailer) {
          if (A.y1 <= B.y0 + 0.005 || B.y1 <= A.y0 + 0.005) continue;
          assert.ok(!overlap2d(A.pts, B.pts), `${name} a ${deg}°: ${A.name} del tractor contra ${B.name} del remolque`);
        }
    }
  }
});

test("el perno del remolque cae sobre la quinta rueda (o el enganche) del camión entero", () => {
  for (const name of articulated) {
    const t = truckModel(name);
    const [pt, pr] = t.parts;
    // En el modelo entero, el perno y la quinta rueda coinciden.
    assert.ok(Math.abs(pt.z + t.hitch.z - (pr.z + t.trailer.kingpin.z)) < 1e-6, name);
    // La quinta rueda (el enganche) queda debajo del piso del remolque.
    const under = t.trailer.solids.filter((s) => /chasis/.test(s.name)).map((s) => s.lo[1]);
    assert.ok(t.hitch.y <= Math.min(...under) + 0.01, `${name} enganche ${t.hitch.y} contra ${Math.min(...under)}`);
  }
});

test("trailerFollow: derecho no quiebra; en círculo el remolque se cierra hacia adentro como un tractriz", () => {
  const t = truckModel("semi-tolva");
  const lt = t.trailer.kingpin.z - t.trailer.axleZ;
  // Derecho por x: rumbo π/2 (adelante = (1, 0)).
  let st = {};
  let r;
  for (let i = 0; i < 200; i++) r = trailerFollow(t, i * 0.1, 5, Math.PI / 2, st);
  assert.ok(Math.abs(r.h - Math.PI / 2) < 1e-9, "derecho");
  // El centro del remolque está a kingpin.z del perno.
  const px = 199 * 0.1 + Math.sin(Math.PI / 2) * t.hitch.z,
    pz = 5 - Math.cos(Math.PI / 2) * t.hitch.z;
  assert.ok(Math.abs(Math.hypot(r.x - px, r.z - pz) - t.trailer.kingpin.z) < 1e-6);
  // En círculo de radio R (el perno) el quiebre tiende a asin(lt / R), con el remolque hacia adentro.
  const R = 18;
  st = {};
  let bend = 0;
  for (let i = 0; i <= 4000; i++) {
    const a = i * 0.002; // ~0,036 m por paso, tres vueltas y pico
    // Tractor girando a la izquierda alrededor de (0, 0): el perno sobre el círculo de radio R.
    const h = -a; // rumbo
    const fx = Math.sin(h),
      fz = -Math.cos(h);
    const hx = R * Math.cos(a),
      hz = R * Math.sin(a) * -1;
    // Centro del tractor: perno + adelante · (-hitch.z).
    r = trailerFollow(t, hx - fx * t.hitch.z, hz - fz * t.hitch.z, h, st);
    bend = r.h - h;
  }
  while (bend > Math.PI) bend -= 2 * Math.PI;
  while (bend < -Math.PI) bend += 2 * Math.PI;
  assert.ok(Math.abs(Math.abs(bend) - Math.asin(lt / R)) < 0.03, `quiebre ${bend} contra ${Math.asin(lt / R)}`);
});

test("truckFor y los colores son deterministas y existen todos los tipos", () => {
  for (const [kind, list] of Object.entries(TRUCK_KINDS)) {
    for (const n of list) assert.ok(TRUCK_NAMES.includes(n), `${kind}: ${n}`);
    for (let s = 0; s < 20; s++) {
      assert.equal(truckFor(kind, s), truckFor(kind, s));
      assert.ok(truckFor(kind, s));
    }
  }
  assert.equal(truckFor("hatch", 3), null);
  for (const n of TRUCK_NAMES) for (let s = 0; s < 10; s++) assert.equal(truckColor(n, s * 1.37), truckColor(n, s * 1.37));
});
