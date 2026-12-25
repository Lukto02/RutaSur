// Junta capturas en una hoja: node survey/hoja.mjs salida.jpg columnas ancho a.jpg b.jpg ...
import sharp from "sharp";
const [sal, cols, w, ...fs] = process.argv.slice(2), W = +w, n = +cols;
const ims = await Promise.all(fs.map((f) => sharp(f).resize({ width: W }).toBuffer({ resolveWithObject: true })));
const H = Math.max(...ims.map((i) => i.info.height));
await sharp({ create: { width: W * n, height: H * Math.ceil(ims.length / n), channels: 3, background: "#000" } })
  .composite(ims.map((i, k) => ({ input: i.data, left: (k % n) * W, top: Math.floor(k / n) * H }))).jpeg({ quality: 88 }).toFile(sal);
