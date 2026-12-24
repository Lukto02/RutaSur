let packaged;
const recent = new Map();
export async function maskFor(photo) {
  packaged ??= fetch("/masks.json")
    .then((r) => r.json())
    .then((d) => d.items)
    .catch(() => ({}));
  const cached = (await packaged)[photo.id];
  let labels = recent.get(photo.id);
  if (
    !labels &&
    cached?.author === photo.author &&
    cached.collection === photo.collection
  ) {
    labels = new Uint8Array(160 * 48);
    let n = 0;
    for (let k = 0; k < cached.runs.length; k += 2) {
      const next = n + cached.runs[k + 1];
      labels.fill(cached.runs[k], n, next);
      n = next;
    }
    if (n !== labels.length) labels = null;
  }
  return labels;
}
export async function classify(photo, blob) {
  const labels = await maskFor(photo);
  if (labels)
    return {
      labels,
      image: await createImageBitmap(blob, { imageOrientation: "flipY" }),
    };
  const result = await segment(blob);
  if (recent.size >= 300) recent.delete(recent.keys().next().value);
  recent.set(photo.id, result.labels);
  return result;
}
let worker,
  id = 0;
const tasks = new Map();
export function segment(blob) {
  if (!worker) {
    worker = new Worker(new URL("./segmentation.worker.js", import.meta.url), {
      type: "module",
    });
    worker.onmessage = ({ data }) => {
      const task = tasks.get(data.id);
      tasks.delete(data.id);
      if (!task) {
        data.image?.close();
        return;
      }
      if (data.error) task.reject(Error(data.error));
      else task.resolve(data);
    };
    worker.onerror = () => {
      for (const t of tasks.values())
        t.reject(Error("Segmentación no disponible"));
      tasks.clear();
      worker.terminate();
      worker = null;
    };
  }
  return new Promise((resolve, reject) => {
    const key = ++id;
    const timer = setTimeout(() => {
      tasks.delete(key);
      reject(Error("Tiempo agotado en segmentación"));
    }, 100000);
    tasks.set(key, {
      resolve: (d) => {
        clearTimeout(timer);
        resolve(d);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    worker.postMessage({ id: key, blob });
  });
}
