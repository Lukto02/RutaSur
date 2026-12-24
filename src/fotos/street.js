import route from "../../survey/route.json";
const api = "https://api.kartaview.org/2.0/photo/?";
const $ = (id) => document.getElementById(id);
async function photos(params, signal) {
  const res = await fetch(api + new URLSearchParams(params), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  if (!res.ok) throw Error("KartaView " + res.status);
  const json = await res.json();
  if (json.status.httpCode !== 200) throw Error(json.status.apiMessage);
  return json.result.data;
}
const meters = (a, b) =>
  111320 *
  Math.hypot(
    a.lat - b.lat,
    (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180),
  );
function imageFor(data) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = setTimeout(
      () => reject(Error("Demora al cargar foto")),
      16000,
    );
    const sources = [
      data.imageLthUrl,
      data.imageProcUrl,
      data.fileurlLTh,
    ].filter((url) => url?.startsWith("https://"));
    image.onload = () => {
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      if (sources.length) image.src = sources.shift();
      else reject(Error("Foto no disponible"));
    };
    image.onerror();
  });
}
export function street(getPosition, resume, notice) {
  let current,
    controller,
    active = false,
    cache = new Map(),
    pages = new Map(),
    busy = false,
    held = 0,
    next = 0;
  const panel = $("street"),
    info = $("photoInfo");
  const isActive = () => active;
  function close() {
    active = false;
    held = 0;
    controller?.abort();
    document.body.classList.remove("photographic");
    panel.hidden = true;
    cache.clear();
    pages.clear();
    $("real").textContent = "Fotos";
    $("picture").replaceChildren();
    resume(current);
    current = null;
  }
  function page(index) {
    const n = Math.floor(index / 100) + 1;
    if (!pages.has(n)) {
      const promise = photos(
        { sequenceId: current.sequenceId, itemsPerPage: 100, page: n },
        controller.signal,
      );
      pages.set(n, promise);
      promise.catch(() => pages.delete(n));
    }
    return pages.get(n);
  }
  function load(data) {
    if (!cache.has(data.id)) {
      const task = imageFor(data);
      cache.set(data.id, task);
      task.catch(() => cache.delete(data.id));
      if (cache.size > 14) cache.delete(cache.keys().next().value);
    }
    return cache.get(data.id);
  }
  async function show(data, token, direction = 1) {
    const image = await load(data);
    if (token.aborted) return;
    current = data;
    panel.hidden = false;
    document.body.classList.add("photographic");
    $("picture").replaceChildren(image);
    $("photoSource").href =
      "https://kartaview.org/details/" +
      data.sequenceId +
      "/" +
      data.sequenceIndex;
    $("coords").textContent =
      (+data.lat).toFixed(5) + "°  " + (+data.lng).toFixed(5) + "°";
    info.textContent =
      "Foto " +
      data.sequenceIndex +
      " · " +
      (data.shotDate || data.dateAdded || "").slice(0, 10);
    busy = false;
    notice("");
    const list = await page(+data.sequenceIndex);
    if (token.aborted || current !== data) return;
    for (const delta of [direction, 2 * direction, -direction, 3 * direction]) {
      const near = list.find(
        (row) => +row.sequenceIndex === +data.sequenceIndex + delta,
      );
      if (near) load(near).catch(() => {});
    }
  }
  async function move(dir) {
    if (!active || busy || !current) return;
    const token = controller.signal;
    busy = true;
    try {
      const index = +current.sequenceIndex + dir;
      const list = index < 0 ? [] : await page(index);
      if (token.aborted) return;
      const data = list
        .filter((row) => (+row.sequenceIndex - index) * dir >= 0)
        .sort((a, b) => (a.sequenceIndex - b.sequenceIndex) * dir)[0];
      if (!data || meters(data, current) > 90) {
        held = 0;
        busy = false;
        notice("No hay más fotos por acá");
        return;
      }
      await show(data, token, dir);
    } catch {
      if (!token.aborted) {
        held = 0;
        busy = false;
        notice("No se pudieron cargar más fotos");
      }
    }
  }
  async function toggle(requested) {
    if (active) {
      close();
      notice("");
      return;
    }
    const ll = getPosition(Array.isArray(requested) ? requested : null);
    if (!ll) return;
    current = null;
    active = true;
    busy = true;
    controller = new AbortController();
    const token = controller.signal;
    $("real").textContent = "Conducir en 3D";
    notice("Buscando fotos de la calle", 0);
    try {
      const position = { lat: ll[0], lng: ll[1] };
      const reference = route.reduce((best, item) =>
        meters(position, item) < meters(position, best) ? item : best,
      );
      let data;
      if (meters(position, reference) < 23) {
        const n = Math.floor(reference.index / 100) + 1;
        const rows = await photos(
          { sequenceId: 1264371, itemsPerPage: 100, page: n },
          token,
        );
        if (token.aborted) return;
        data = rows.find((row) => +row.sequenceIndex === reference.index);
        if (data) pages.set(n, Promise.resolve(rows));
      }
      if (!data) {
        const rows = await photos({ ...position, radius: 90 }, token);
        data = rows.sort(
          (a, b) => meters(position, a) - meters(position, b),
        )[0];
      }
      if (token.aborted) return;
      if (!data || meters(data, { lat: ll[0], lng: ll[1] }) > 90) {
        close();
        notice("No hay fotos cerca");
        return;
      }
      await show(data, token);
    } catch (e) {
      if (token.aborted) return;
      if (!current) {
        close();
        notice("KartaView no responde · Probá más tarde");
        return;
      }
      notice("Sólo se pudo abrir esta foto");
    }
  }
  function hold(dir) {
    held = dir;
    next = performance.now() + 420;
    move(dir);
  }
  for (const [button, dir] of [
    [$("prev"), -1],
    [$("next"), 1],
  ]) {
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId);
      hold(dir);
    };
    button.onlostpointercapture = () => (held = 0);
    button.onclick = (e) => {
      if (!e.detail) move(dir);
    };
  }
  window.addEventListener("keydown", (e) => {
    if (!active || e.repeat) return;
    if (e.code === "Escape") {
      close();
      notice("");
      return;
    }
    if (["KeyW", "ArrowUp", "ArrowRight"].includes(e.code)) hold(1);
    if (["KeyS", "ArrowDown", "ArrowLeft"].includes(e.code)) hold(-1);
  });
  window.addEventListener("keyup", () => (held = 0));
  window.addEventListener("blur", () => (held = 0));
  setInterval(() => {
    if (active && held && !busy && performance.now() > next) {
      next = performance.now() + 250;
      move(held);
    }
  }, 50);
  $("real").onclick = toggle;
  return { toggle, close, isActive };
}
