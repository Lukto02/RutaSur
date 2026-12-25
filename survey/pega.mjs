// node pega.mjs salida.jpg columnas ancho a.jpg b.jpg …
import sharp from "sharp";
const [out, c, w, ...f] = process.argv.slice(2), C = +c, W = +w;
const im = await Promise.all(f.map(async (p) => sharp(await sharp(p).resize(W).toBuffer())));
const H = (await im[0].metadata()).height;
await sharp({ create: { width: C * W, height: Math.ceil(f.length / C) * H, channels: 3, background: "#000" } }).composite(await Promise.all(im.map(async (x, i) => ({ input: await x.toBuffer(), left: (i % C) * W, top: Math.floor(i / C) * H })))).jpeg({ quality: 88 }).toFile(out);
