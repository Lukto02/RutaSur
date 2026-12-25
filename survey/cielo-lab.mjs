// Hoja de contacto de cielos, sin cargar el juego: node survey/cielo-lab.mjs salida.jpg "nombre;hora;lat;lon;alto;mes;cloud;storm;viento;cabeceo;giro;clave=valor|clave=valor" ...
// Sin placa anda igual (unos segundos por cielo con Q=1). Q: calidad de nubes (0 a 3); TAM=640x360; COLS=3.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
const [salida, ...v] = process.argv.slice(2), E = process.env, [w, h] = (E.TAM || "640x360").split("x");
const b = await chromium.launch({ args: E.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] }),
  p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
p.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 1500)));
await p.goto(`http://localhost:${E.PUERTO || 5197}/survey/cielo-lab.html?w=${w}&h=${h}&q=${E.Q || 1}&ciudad=${E.CIUDAD || 0}`);
await p.waitForFunction(() => globalThis.listo, undefined, { timeout: 60000 });
const tmp = salida + ".tmp";
mkdirSync(tmp, { recursive: true });
const hechas = [];
for (const [i, x] of v.entries()) {
  console.log(JSON.stringify(await p.evaluate((x) => globalThis.foto(x), x)));
  await p.screenshot({ path: `${tmp}/${i}.png` });
  hechas.push(`${tmp}/${i}.png`);
}
await b.close();
writeFileSync(`${tmp}/n.json`, JSON.stringify({ salida, cols: +(E.COLS || 3), fotos: hechas, nombres: v.map((x) => x.split(";").slice(0, 2).join(" ")) }));
execFileSync(process.env.PYTHON || "py", ["-3.10", "-c", `
import json,sys
from PIL import Image,ImageDraw
d=json.load(open(sys.argv[1],encoding='utf8')); f=[Image.open(x).convert('RGB') for x in d['fotos']]; w,h=f[0].size; c=min(d['cols'],len(f)); o=Image.new('RGB',(c*w,-(-len(f)//c)*h))
for i,x in enumerate(f):
    ImageDraw.Draw(x).text((6,4),d['nombres'][i],fill=(255,255,0)); o.paste(x,(i%c*w,i//c*h))
o.save(d['salida'],quality=90)`, `${tmp}/n.json`]);
rmSync(tmp, { recursive: true });
