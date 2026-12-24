import * as T from "three";
import { project } from "../mapa/world.js";

// Map a unit square onto the four selected image corners using homogeneous coordinates.
export function rectify(image, points, ratio) {
  const [a, b, c, d] = points;
  const dx = b.x - c.x,
    dy = b.y - c.y,
    ex = d.x - c.x,
    ey = d.y - c.y;
  const rx = a.x - b.x + c.x - d.x,
    ry = a.y - b.y + c.y - d.y;
  const det = dx * ey - dy * ex,
    g = (rx * ey - ry * ex) / det,
    h = (dx * ry - dy * rx) / det;
  if (
    !Number.isFinite(g + h) ||
    Math.min(1 + g, 1 + h, 1 + g + h) < 0.01 ||
    Math.abs(det) < 50
  )
    throw Error("Revisá el orden de las esquinas");
  const ctx = image.getContext("2d"),
    src = ctx.getImageData(0, 0, image.width, image.height).data;
  const out = document.createElement("canvas");
  out.width = Math.max(32, Math.round(1024 * Math.min(1, ratio)));
  out.height = Math.max(32, Math.round(1024 * Math.min(1, 1 / ratio)));
  const dest = out.getContext("2d"),
    pixels = dest.createImageData(out.width, out.height);
  for (let j = 0; j < out.height; j++)
    for (let i = 0; i < out.width; i++) {
      const u = i / out.width,
        v = j / out.height,
        w = 1 + g * u + h * v;
      const coord = (k) =>
        (a[k] * (1 - u - v) + b[k] * (1 + g) * u + d[k] * (1 + h) * v) / w;
      const x = Math.min(image.width - 1, Math.floor(coord("x"))),
        y = Math.min(image.height - 1, Math.floor(coord("y")));
      const index = (y * image.width + x) * 4;
      pixels.data.set(src.subarray(index, index + 4), (j * out.width + i) * 4);
    }
  dest.putImageData(pixels, 0, 0);
  return out;
}
function database() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("rutasur-fronts", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("walls", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function query(method, arg) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      "walls",
      method === "getAll" ? "readonly" : "readwrite",
    );
    const req = tx.objectStore("walls")[method](arg);
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}
function apply(world, row) {
  const pts = row.vertices.map(([lat, lon, y]) => {
    const [a, b] = project(lat, lon);
    return [(a - world.x) * world.size, y, (b - world.z) * world.size];
  });
  const [x, , z] = pts[0],
    tile = world.tile(x, z);
  if (!tile) return;
  const old = tile.group.children.find((o) => o.userData.front === row.id);
  if (old) {
    old.removeFromParent();
    old.geometry.dispose();
    old.material.map.dispose();
    old.material.dispose();
  }
  if (!row.url) return;
  const ground = tile.height(x, z);
  const geom = new T.BufferGeometry();
  geom.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      pts.flatMap(([a, y, b]) => [a, y + ground, b]),
      3,
    ),
  );
  geom.setAttribute(
    "uv",
    new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2),
  );
  geom.setIndex([0, 1, 2, 0, 2, 3]);
  geom.computeVertexNormals();
  geom.computeBoundingSphere();
  const map = new T.TextureLoader().load(row.url);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mat = new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -5,
  });
  mat.userData.local = true;
  const obj = new T.Mesh(geom, mat);
  obj.userData.front = row.id;
  obj.receiveShadow = true;
  tile.group.add(obj);
}
export function fronts(view, camera, getWorld, note) {
  const panel = document.createElement("dialog");
  panel.id = "fronts";
  panel.innerHTML =
    '<strong>Foto en una fachada</strong><span>Una foto tuya o que puedas usar. Queda guardada sólo en este navegador.</span><input type="file" accept="image/*"><span class="help"></span><canvas hidden></canvas><div><button data-save disabled>Guardar</button> <button data-clear>Reiniciar</button> <button data-delete>Quitar foto</button> <button data-close>Cancelar</button></div>';
  document.body.append(panel);
  const el = (s) => panel.querySelector(s),
    cv = el("canvas"),
    ctx = cv.getContext("2d"),
    src = document.createElement("canvas");
  let choosing = false,
    points = [],
    row,
    ratio,
    world,
    rows = [],
    seen = new Set();
  const help = el(".help");
  function clear() {
    points = [];
    el("[data-save]").disabled = true;
    ctx.drawImage(src, 0, 0);
    help.textContent =
      "Marcá arriba izquierda, arriba derecha, abajo derecha y abajo izquierda.";
  }
  el("[data-clear]").onclick = clear;
  el("[data-close]").onclick = () => panel.close();
  el("input").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const img = await createImageBitmap(file),
        scale = Math.min(1, 2048 / Math.max(img.width, img.height));
      src.width = cv.width = img.width * scale;
      src.height = cv.height = img.height * scale;
      src.getContext("2d").drawImage(img, 0, 0, src.width, src.height);
      img.close();
      cv.hidden = false;
      clear();
    } catch {
      help.textContent = "No se pudo leer la imagen.";
    }
  };
  cv.onclick = (e) => {
    if (points.length >= 4) return;
    const box = cv.getBoundingClientRect(),
      x = ((e.clientX - box.left) * cv.width) / box.width,
      y = ((e.clientY - box.top) * cv.height) / box.height;
    points.push({ x, y });
    ctx.strokeStyle = "#dfff44";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.y);
    if (points.length === 4) ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = "#dfff44";
    ctx.fillRect(x - 5, y - 5, 10, 10);
    el("[data-save]").disabled = points.length !== 4;
  };
  async function save(remove) {
    try {
      const record = {
        ...row,
        url: remove
          ? null
          : rectify(src, points, ratio).toDataURL("image/webp", 0.93),
      };
      await query(remove ? "delete" : "put", remove ? row.id : record);
      rows = rows.filter((r) => r.id !== row.id);
      if (!remove) rows.push(record);
      apply(world, record);
      panel.close();
      note(remove ? "Foto quitada" : "Foto guardada");
    } catch (e) {
      help.textContent = e.message;
    }
  }
  el("[data-save]").onclick = () => save(false);
  el("[data-delete]").onclick = () => save(true);
  function toggle() {
    choosing = !choosing;
    view.style.cursor = choosing ? "crosshair" : "";
    note(
      choosing ? "Elegí una pared · Clic para marcarla, Esc para cancelar" : "",
      0,
    );
  }
  view.addEventListener(
    "pointerdown",
    (e) => {
      if (!choosing) return;
      e.stopImmediatePropagation();
      const ray = new T.Raycaster();
      ray.far = 85;
      ray.setFromCamera(
        new T.Vector2(
          (e.clientX / innerWidth) * 2 - 1,
          1 - (e.clientY / innerHeight) * 2,
        ),
        camera,
      );
      const meshes = [];
      for (const t of world.tiles.values())
        t.group.traverseVisible((o) => {
          if (o.userData.wall) meshes.push(o);
        });
      const hit = ray.intersectObjects(meshes, false)[0];
      if (!hit) {
        note("Está muy lejos · Elegí una pared más cerca, Esc para cancelar", 0);
        return;
      }
      const geo = hit.object.geometry,
        start = 6 * Math.floor(hit.faceIndex / 2);
      const corners = [0, 1, 2, 5].map((i) =>
        new T.Vector3().fromBufferAttribute(
          geo.attributes.position,
          geo.index ? geo.index.getX(start + i) : start + i,
        ),
      );
      if (
        corners[0].clone().project(camera).x >
        corners[1].clone().project(camera).x
      )
        (corners.reverse(), corners.push(corners.shift(), corners.shift()));
      const [a, b, c] = corners,
        tile = world.tile(a.x, a.z);
      if (!tile) return;
      const ground = tile.height(a.x, a.z);
      if (!geo.index) {
        a.y = ground;
        b.y = ground;
      }
      ratio = a.distanceTo(b) / b.distanceTo(c);
      const vertices = corners.map((p) => [
        ...world.ll(p.x, p.z),
        p.y - ground,
      ]);
      const id =
        vertices
          .slice(0, 2)
          .map(([x, z]) => x.toFixed(6) + "," + z.toFixed(6))
          .sort()
          .join("/") +
        ":" +
        Math.round(a.y - ground);
      row = { vertices, id };
      toggle();
      cv.hidden = true;
      el("input").value = "";
      help.textContent = "";
      el("[data-save]").disabled = true;
      el("[data-delete]").disabled = !rows.some((r) => r.id === id);
      panel.showModal();
    },
    true,
  );
  return {
    toggle,
    get busy() {
      return choosing || panel.open;
    },
    get choosing() {
      return choosing;
    },
    async refresh() {
      const current = getWorld();
      if (current !== world) {
        world = current;
        seen.clear();
        rows = [];
        const data = await query("getAll").catch(() => []);
        if (world !== current) return;
        rows = data;
        seen.clear();
      }
      for (const t of world.tiles.values())
        if (!seen.has(t)) {
          seen.add(t);
          for (const r of rows) {
            const [a, b] = project(...r.vertices[0]);
            if (Math.floor(a) === t.i && Math.floor(b) === t.j) apply(world, r);
          }
        }
      for (const t of seen) if (!t.group.parent) seen.delete(t);
    },
  };
}
