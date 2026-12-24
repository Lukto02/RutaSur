import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RN9, BRANDS } from "./forecourt.js";
export { Forecourt } from "./forecourt.js";
import earcut from "earcut";
const rough = new T.TextureLoader().load("/nueve/asphalt.jpg");
rough.colorSpace = T.SRGBColorSpace;
rough.anisotropy = 8;
rough.wrapS = rough.wrapT = T.RepeatWrapping;
const concrete = new T.MeshLambertMaterial({
  vertexColors: true,
  map: rough,
  color: new T.Color(1.85, 1.8, 1.68),
  side: T.DoubleSide,
});
export const fuelData = fetch("/escobar/fuel.json")
  .then((r) => r.json())
  .catch(() => []);
const palettes = BRANDS;
const white = 0xf2f3f2,
  black = 0x172125,
  steel = 0x788388,
  yellow = 0xfdbb18;
export function buildFuel(site, group, elevation) {
  const root = new T.Group();
  root.position.set(site.x, elevation, site.z);
  root.rotation.y = -site.angle;
  root.name = "Estación " + site.brand;
  group.add(root);
  const parts = [];
  function add(g, x, y, z, color) {
    const geom = g.index ? g.toNonIndexed() : g;
    const colors = new Float32Array(geom.attributes.position.count * 3);
    const c = new T.Color(color);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    geom.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(geom.translate(x, y, z));
  }
  function box(x, y, z, w, h, d, color, rot = 0) {
    add(new T.BoxGeometry(w, h, d).rotateY(rot), x, y, z, color);
  }
  const [base, trim, ink] = palettes[site.brand] || [0x245678, 0x62b7c7, white];
  const { width: w, depth: d, aw, ad } = site;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const css = (c) => "#" + c.toString(16).padStart(6, "0");
  function print(line, row, bg, color, font) {
    ctx.fillStyle = css(bg);
    ctx.fillRect(0, row * 128, 1024, 128);
    ctx.fillStyle = css(color);
    ctx.font = font + "px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(line, 512, row * 128 + 68, 990);
  }
  print(site.brand.toUpperCase(), 0, base, ink, "italic 900 124");
  print(
    site.id === RN9 ? "NAFTA   •   GNC   •   DIÉSEL" : "NAFTA   •   DIÉSEL",
    1,
    black,
    white,
    "bold 81",
  );
  print("←    ENTRADA", 2, base, ink, "bold 89");
  print("1    2    3    4    5    6    7    8", 3, base, ink, "bold 92");
  const atlas = new T.CanvasTexture(canvas);
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 8;
  const badges = [];
  function label(x, y, z, width, height, row, rot = 0, num = 0) {
    const g = new T.PlaneGeometry(width, height).toNonIndexed();
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        num ? (num - 1 + uv.getX(i)) / 8 : uv.getX(i),
        1 - (row + 0.992 - 0.984 * uv.getY(i)) / 4,
      );
    badges.push(g.rotateY(rot).translate(x, y, z));
  }
  // Concrete apron with expansion joints. It is deliberately independent of the roof footprint.
  function surface(points, y) {
    const floor = new T.BufferGeometry();
    floor.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        points.flatMap(([x, z]) => [x, y, z]),
        3,
      ),
    );
    floor.setAttribute(
      "uv",
      new T.Float32BufferAttribute(
        points.flatMap(([x, z]) => [x / 8, z / 8]),
        2,
      ),
    );
    floor.setIndex(earcut(points.flat()));
    floor.computeVertexNormals();
    const colors = [];
    for (const [x, z] of points) {
      const value = y > 0.06 ? 0.82 : 1;
      colors.push(value, value, value);
    }
    floor.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const deck = new T.Mesh(floor, concrete);
    deck.receiveShadow = true;
    root.add(deck);
  }
  surface(
    [
      [-aw, -ad],
      [aw, -ad],
      [aw, ad],
      [-aw, ad],
    ],
    0.064,
  );
  if (site.boundary.length) surface(site.yard, 0.052);
  if (site.id === 1464220352) {
    for (let k = 0; k < 7; k++)
      box(-13.8 + k * 3, 0.073, -37, 0.145, 0.01, 5.6, white);
    for (const x of [-13, 12]) {
      add(new T.CylinderGeometry(0.085, 0.145, 7, 10), x, 3.5, -33, steel);
      box(x, 7, -33, 2.3, 0.12, 0.45, white);
      box(x, 6.92, -33, 1.96, 0.06, 0.4, 0xfff9cb);
      add(new T.CylinderGeometry(0.38, 0.45, 0.8, 12), x, 0.46, -33, yellow);
    }
    for (const x of [-10, 0, 10]) {
      box(x, 0.076, -23, 0.24, 0.016, 3, white);
      for (const s of [-1, 1])
        box(x + 0.379 * s, 0.076, -21.85, 0.23, 0.016, 1.45, white, -0.66 * s);
    }
  }
  for (let a = -aw + 4; a < aw; a += 4)
    box(a, 0.07, 0, 0.023, 0.006, 2 * ad, 0x686d6c);
  for (let b = -ad + 4; b < ad; b += 4)
    box(0, 0.07, b, 2 * aw, 0.006, 0.022, 0x686d6c);
  box(0, 5.45, 0, w, 1.02, d, base);
  box(0, 5, 0, w + 0.04, 0.18, d + 0.04, trim);
  box(0, 4.875, 0, w + 0.06, 0.09, d + 0.06, white);
  box(0, 5.89, 0, w + 0.05, 0.065, d + 0.05, white);
  for (const side of [-1, 1]) {
    box(side * (w / 2 - 0.45), 4.785, 0, 0.09, 0.085, d - 0.16, steel);
    for (let a = -w / 2 + 1.5; a < w / 2 - 1; a += 3)
      box(a, 4.788, side * (d / 2 - 0.9), 0.75, 0.075, 0.29, 0xfdffd9);
  }
  box(0, 5.98, 0, w + 0.02, 0.07, d + 0.02, steel);
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.2)
    box(x, 4.815, 0, 0.02, 0.03, d - 0.1, 0x97999c);
  for (const side of [-1, 1]) {
    const yaw = side > 0 ? 0 : Math.PI;
    label(0, 5.53, side * (d / 2 + 0.013), Math.min(5, w * 0.48), 0.82, 0, yaw);
    label(
      side * (w / 2 + 0.015),
      5.53,
      0,
      Math.min(4, d * 0.55),
      0.81,
      0,
      (side * Math.PI) / 2,
    );
  }
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const brush = shade.getContext("2d");
  const gradient = brush.createRadialGradient(64, 64, 10, 64, 64, 64);
  gradient.addColorStop(0, "#111827cc");
  gradient.addColorStop(0.62, "#11182766");
  gradient.addColorStop(1, "#11182700");
  brush.fillStyle = gradient;
  brush.fillRect(0, 0, 128, 128);
  const shadowMat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shade),
    transparent: true,
    depthWrite: false,
  });
  shadowMat.userData.local = true;
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    shadowMat,
    site.islands().length + 1,
  );
  shadows.setMatrixAt(
    0,
    new T.Matrix4().makeScale(w * 1.52, 1, d * 1.48).setPosition(0, 0.072, 0),
  );
  root.add(shadows);
  let n = 0;
  for (const [x, z] of site.islands()) {
    n++;
    shadows.setMatrixAt(
      n,
      new T.Matrix4().makeScale(4.3, 1, 8).setPosition(x, 0.074, z),
    );
    box(x, 0.155, z, 1.34, 0.18, 5.18, yellow);
    box(x, 0.255, z, 1.26, 0.03, 5.06, 0x96999b);
    box(x, 2.5, z, 0.54, 4.75, 0.64, white);
    box(x, 0.86, z, 0.57, 1.23, 0.67, base);
    box(x, 3.65, z, 0.82, 0.82, 0.85, base);
    for (const s of [-1, 1]) {
      label(x, 3.65, z + s * 0.429, 0.81, 0.8, 3, s > 0 ? 0 : Math.PI, n);
      box(x + s * 1.65, 4.802, z, 0.36, 0.06, 1.53, 0xffffee);
      const p = z + s * 1.34;
      box(x, 1.12, p, 0.68, 1.73, 0.99, white);
      box(x, 0.67, p, 0.71, 0.76, 1.02, base);
      box(x, 2.07, p, 0.81, 0.19, 1.15, trim);
      box(x, 1.59, p, 0.72, 0.55, 0.92, black);
      for (const side of [-1, 1]) {
        box(x + side * 0.369, 1.66, p, 0.025, 0.19, 0.59, 0x99bdba);
        box(x + side * 0.37, 1.45, p, 0.03, 0.08, 0.45, steel);
        const points = [
          [0.27, 1.96],
          [0.52, 1.75],
          [0.53, 0.56],
          [0.4, 0.46],
          [0.36, 1.26],
        ].map(([a, b]) => new T.Vector3(side * a, b, 0.46 * s));
        add(
          new T.TubeGeometry(
            new T.CatmullRomCurve3(points),
            12,
            0.032,
            5,
            false,
          ),
          x,
          0,
          p,
          black,
        );
        box(
          x + 0.39 * side,
          1.29,
          p + s * 0.445,
          0.13,
          0.28,
          0.12,
          s > 0 ? 0x149047 : 0x18304c,
        );
      }
      add(
        new T.CylinderGeometry(0.095, 0.095, 1.08, 8),
        x,
        0.79,
        z + s * 2.32,
        yellow,
      );
      box(x, 0.084, z + s * 2.98, 1.36, 0.018, 0.12, white);
      for (const line of [-1, 1])
        box(x + line * 0.92, 0.084, z + s * 1.73, 0.09, 0.018, 3.5, white);
    }
  }
  if (site.shop) {
    const { x, z, w: sw, d: sd } = site.shop;
    const front = z - sd / 2;
    box(x, 2.19, z, sw, 4.38, sd, 0xe4e1dc);
    box(x, 4.36, z, sw + 0.3, 0.14, sd + 0.34, steel);
    box(x, 0.19, front - 0.5, sw + 1, 0.26, 1.85, 0xbfbab2);
    box(x, 0.33, front - 1.4, sw + 0.85, 0.055, 0.09, yellow);
    box(x, 3.49, front - 0.54, sw + 0.44, 0.81, 1.25, base);
    box(x, 3.06, front - 0.54, sw + 0.44, 0.07, 1.28, trim);
    for (let j = -3; j <= 3; j++) {
      box(x + 1.27 * j, 1.68, front - 0.048, 1.21, 2.65, 0.1, 0x233d46);
      box(x + 1.27 * j, 2.31, front - 0.116, 1.18, 1.34, 0.045, 0x496068);
      box(x + 1.27 * j, 1.25, front - 0.115, 1.22, 0.105, 0.05, trim);
      box(x + 1.27 * j, 0.48, front - 0.12, 1.22, 0.21, 0.055, steel);
    }
    for (let j = 0; j < 4; j++)
      box(
        x + 2.36 + j * 0.28,
        1.75,
        front - 0.15,
        0.19,
        0.61,
        0.07,
        [base, trim, white, yellow][j],
      );
    box(x, 1.36, front - 0.23, 0.08, 0.64, 0.08, white);
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = css(base);
    g.fillRect(0, 0, 1024, 128);
    g.fillStyle = "white";
    g.font = "bold italic 86px Arial";
    g.fillText("YPF   /   TIENDA", 174, 97);
    const m = new T.CanvasTexture(c);
    m.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(
      new T.PlaneGeometry(6, 0.74),
      new T.MeshBasicMaterial({ map: m }),
    );
    sign.material.userData.local = true;
    sign.rotation.y = Math.PI;
    sign.position.set(x, 3.49, front - 1.18);
    root.add(sign);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const v = side * 4.24 + x + 0.46 * side * k;
        add(
          new T.CylinderGeometry(0.215, 0.14, 0.42, 12),
          v,
          0.53,
          front - 0.84,
          0x774332,
        );
        add(
          new T.IcosahedronGeometry(0.335, 1),
          v,
          0.97,
          front - 0.84,
          0x496033,
        );
      }
    }
    for (const x of [-9.65, 19.3]) {
      box(x, 0.084, -12, 0.195, 0.02, 3, white);
      for (const s of [-1, 1])
        box(x + 0.36 * s, 0.084, -10.88, 0.18, 0.02, 1.3, white, -0.69 * s);
    }
    for (let k = 0; k < 3; k++) {
      box(-25 + k * 3, 0.084, -6.8, 0.125, 0.017, 5, white);
    }
    for (const i of [-26, 25]) {
      add(new T.CylinderGeometry(0.065, 0.12, 7.5, 10), i, 3.75, -13, steel);
      box(i, 7.5, -13, 2, 0.15, 0.53, white);
      box(i, 7.4, -13, 1.9, 0.05, 0.48, 0xfdfad4);
      add(new T.CylinderGeometry(0.35, 0.4, 0.72, 12), i, 0.44, -13, yellow);
    }
  }
  if (site.id !== RN9)
    for (let k = 1; k < site.cols; k++) {
      const x = (k - site.cols / 2) * site.spacing,
        z = ad - 2.65;
      box(x, 0.084, z, 0.2, 0.016, 2.28, white);
      for (const s of [-1, 1])
        box(x + 0.285 * s, 0.084, z - 0.81, 0.17, 0.016, 1.02, white, 0.7 * s);
    }
  const { px, pz } = site;
  box(px, 0.19, pz, 2.54, 0.25, 1.24, steel);
  box(px, 3.6, pz, 1.95, 7, 0.48, white);
  box(px, 6.28, pz, 2.23, 1.92, 0.66, base);
  box(px, 5.31, pz, 2.25, 0.17, 0.67, trim);
  for (const s of [-1, 1]) {
    const yaw = s < 0 ? Math.PI : 0;
    label(px, 6.3, pz + s * 0.34, 2.16, 0.78, 0, yaw);
    label(px, 4.64, pz + s * 0.247, 1.92, 0.56, 1, yaw);
    label(px, 2.16, pz + s * 0.247, 1.92, 0.68, 2, yaw);
  }
  for (let i = 0; i < 3; i++)
    box(px, 3.1 + i * 0.42, pz, 1.93, 0.32, 0.49, [base, trim, 0x424a4b][i]);
  for (const [pieces, material] of [
    [
      parts,
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }),
    ],
    [badges, new T.MeshBasicMaterial({ map: atlas })],
  ]) {
    const mesh = new T.Mesh(mergeGeometries(pieces), material);
    material.userData.local = true;
    mesh.castShadow = mesh.receiveShadow = pieces === parts;
    root.add(mesh);
    for (const p of pieces) p.dispose();
  }
  return root;
}
