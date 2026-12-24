// Brillo medio (0-255) de un rectángulo de una captura: números en vez de mirar la imagen.
//   node survey/brillo.mjs captura.jpg x0 y0 x1 y1 [más capturas con el mismo rectángulo...]
import sharp from "sharp";

const [, , ...args] = process.argv;
const files = args.filter((a) => !/^\d+$/.test(a)),
  [x0, y0, x1, y1] = args.filter((a) => /^\d+$/.test(a)).map(Number);
for (const f of files) {
  const { data, info } = await sharp(f).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).raw().toBuffer({ resolveWithObject: true });
  let s = 0,
    dark = 0;
  for (let p = 0; p < data.length; p += info.channels) {
    const l = 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
    s += l;
    if (l < 25) dark++;
  }
  const n = data.length / info.channels;
  console.log(f.split(/[\\/]/).pop(), "brillo", (s / n).toFixed(1), "casi negro", ((100 * dark) / n).toFixed(1) + "%");
}
