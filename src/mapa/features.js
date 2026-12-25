import { dobleFaz } from "./cartel.js";
import * as T from "three";
import { closest } from "../fisica/physics";
import { nightUniforms } from "../cielo/daylight.js";

// Use real points and polygons to decide what a place represents.
export function streetDetails(
  each,
  roads,
  height,
  group,
  solid,
  lines,
  fill,
  sites,
) {
  const pitches = [],
    addresses = [],
    shops = [];
  each("poi", (p, r) => {
    const [x, z] = r[0][0];
    if (p.subclass === "bus_stop") addresses.push([x, z]);
    if (p.subclass === "soccer") pitches.push([x, z]);
    if (
      ["supermarket", "pharmacy", "bakery", "bank", "restaurant"].includes(
        p.subclass,
      )
    ) {
      shops.push({ x, z, type: p.subclass });
    }
    // Iglesia o templo: la planta que lo contiene va con nave, techo a dos aguas y campanario
    // (suburb.js). La de la plaza está en todos los pueblos y salía como una casa de dos pisos
    // (Mar del Plata, mdp1).
    if (p.class === "place_of_worship") shops.push({ x, z, type: "church" });
    // Escuela (primaria, secundaria o jardín): la planta va blanca con zócalo celeste y bandera en
    // un asta sobre la puerta (suburb.js). Las universidades no.
    if (p.class === "school" && p.subclass !== "university" && p.subclass !== "college")
      shops.push({ x, z, type: p.subclass === "kindergarten" ? "jardin" : "school" });
    // Hospital, comisaría, bomberos y biblioteca: su puerta con marquesina y cartel (naves.js, institucional).
    const publico = { hospital: "hospital", police: "comisaria", fire_station: "bomberos", library: "biblioteca" }[p.class];
    if (publico && p.subclass !== "nursing_home") shops.push({ x, z, type: publico });
  });
  const displays = [];
  const occupied = (x, z) => sites.some((s) => s.yardEdge(x, z) < 2);
  function post(x, z, h, w, col) {
    const y = height(x, z);
    const corners = [
      [-w, -w],
      [w, -w],
      [w, w],
      [-w, w],
      [-w, -w],
    ];
    for (let n = 1; n < 5; n++) {
      const [a, b] = corners[n - 1],
        [c, d] = corners[n];
      solid.quad(
        [x + a, y - 0.25, z + b],
        [x + c, y - 0.25, z + d],
        [x + c, y + h, z + d],
        [x + a, y + h, z + b],
        col,
      );
    }
  }
  for (const [x, z] of addresses) {
    if (occupied(x, z)) continue;
    let near;
    for (const road of roads) {
      // A más de 22 m de la caja del tramo no puede ser (cada parada recorría todas las calles: 30 a 100 ms por tesela).
      if (road[4] < 7 || x < road[6] - 22 || x > road[7] + 22 || z < road[8] - 22 || z > road[9] + 22) continue;
      const q = closest(x, z, road);
      if (q.d < 22 && (!near || q.d < near.d)) near = { ...q, width: road[4] };
    }
    if (!near) continue;
    const c = Math.cos(near.angle),
      s = Math.sin(near.angle);
    const offset =
      Math.sign((x - near.x) * c + (z - near.z) * s || 1) *
      Math.max(near.width * 0.5 + 0.85, near.d);
    const a = near.x + c * offset,
      b = near.z + s * offset;
    if (occupied(a, b)) continue;
    post(a, b, 2.91, 0.041, 0x31404b);
    displays.push([a, height(a, b) + 2.4, b, -near.angle]);
  }
  if (displays.length) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 384;
    const g = canvas.getContext("2d");
    g.fillStyle = "#125595";
    g.fillRect(0, 0, 256, 384);
    g.fillStyle = "white";
    g.fillRect(12, 12, 232, 255);
    g.fillStyle = "#152533";
    g.fillRect(44, 48, 168, 159);
    g.fillStyle = "white";
    g.fillRect(59, 77, 138, 73);
    for (const x of [66, 166]) {
      g.fillStyle = "#152533";
      g.fillRect(x, 200, 24, 26);
      g.fillStyle = "white";
      g.fillRect(x, 175, 22, 14);
    }
    g.font = "bold 48px Arial";
    g.fillText("PARADA", 23, 333);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    // Sin luz (Basic) brillaba en la niebla y con lluvia. De noche es chapa reflectiva: devuelve algo de las luces de la calle.
    const m = new T.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 });
    m.userData.local = true;
    const mesh = new T.InstancedMesh(
      dobleFaz(0.6, 0.9),
      m,
      displays.length,
    );
    displays.forEach(([x, y, z, h], i) =>
      mesh.setMatrixAt(
        i,
        new T.Matrix4().makeRotationY(h).setPosition(x, y, z),
      ),
    );
    mesh.name = "parada";
    mesh.onBeforeRender = () => void (m.emissiveIntensity = 0.16 * nightUniforms.night.value);
    group.add(mesh);
  }
  // Derive line directions from actual pitch boundaries, only applying football markings when tagged.
  each("landuse", (p, r) => {
    if (p.class !== "pitch") return;
    for (const ring of r) {
      fill(lines, ring, 0x4b8948);
      if (ring.length !== 5) continue;
      const [a, b, , d] = ring;
      const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const [side, end] = length(a, b) < length(a, d) ? [b, d] : [d, b];
      const W = length(a, side),
        D = length(a, end);
      if (W < 8 || D < 16) continue;
      function point(u, v, h = 0.025) {
        const x = a[0] + ((side[0] - a[0]) * u) / W + ((end[0] - a[0]) * v) / D;
        const z = a[1] + ((side[1] - a[1]) * u) / W + ((end[1] - a[1]) * v) / D;
        return [x, height(x, z) + h, z];
      }
      const [x, , z] = point(W / 2, D / 2);
      if (!pitches.some(([u, v]) => Math.hypot(x - u, z - v) < W * 0.3))
        continue;
      function stripe(u, v, w, l) {
        lines.quad(
          point(u, v),
          point(u + w, v),
          point(u + w, v + l),
          point(u, v + l),
          0xebe9d9,
        );
      }
      for (const u of [0.65, W - 0.8]) stripe(u, 0.65, 0.15, D - 1.3);
      for (const v of [0.65, D / 2, D - 0.8]) stripe(0.65, v, W - 1.3, 0.15);
      for (const v of [0.72, D - 0.72]) {
        const goal = Math.min(7.32, W * 0.26);
        for (const u of [W / 2 - goal / 2, W / 2 + goal / 2]) {
          const [px, , pz] = point(u, v);
          post(px, pz, 2.35, 0.06, 0xffffff);
        }
        const bar = (u, h) => point(u, v, h);
        solid.quad(
          bar(W / 2 - goal / 2, 2.3),
          bar(W / 2 + goal / 2, 2.3),
          bar(W / 2 + goal / 2, 2.42),
          bar(W / 2 - goal / 2, 2.42),
          0xffffff,
        );
      }
    }
  });
  return shops;
}
