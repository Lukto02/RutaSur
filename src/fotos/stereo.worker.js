import { stereo, pairKey } from "./stereo.js";
const images = new Map();
self.onmessage = async ({ data }) => {
  try {
    if (data.bitmap) {
      const { bitmap, id } = data;
      const width = Math.min(2048, bitmap.width),
        height = width / 2;
      const cv = new OffscreenCanvas(width, height),
        ctx = cv.getContext("2d");
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      const pixels = ctx.getImageData(0, 0, width, height).data;
      const gray = new Uint8Array(width * height);
      for (let i = 0; i < gray.length; i++)
        gray[i] =
          (77 * pixels[4 * i] +
            150 * pixels[4 * i + 1] +
            29 * pixels[4 * i + 2]) >>
          8;
      images.set(id, { gray, width, height });
      return;
    }
    const { p, walls } = data;
    const fits = walls.map((w) => {
      const found = [];
      for (const q of w.views) {
        if (!images.has(q.id)) continue;
        const fit = stereo(
          w,
          { ...p, ...images.get(p.id) },
          { ...q, ...images.get(q.id) },
        );
        if (fit) found.push({ ...fit, id: q.id, key: pairKey(w, p, q) });
      }
      return found;
    });
    self.postMessage({ id: p.id, fits });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
