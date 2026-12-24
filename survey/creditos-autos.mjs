// Arma public/autos/creditos.html (la página del enlace "Autos 3D · CC BY" del pie) desde
// public/autos/creditos.json: CC-BY pide nombrar autor, obra, licencia y enlace de cada modelo.
//   node survey/creditos-autos.mjs   (lo corre también survey/autos.mjs al preparar los modelos)
import { readFileSync, writeFileSync } from "node:fs";
const credits = JSON.parse(readFileSync("public/autos/creditos.json", "utf8"));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rows = Object.values(credits)
  .map((c) => `<li><a href="${esc(c.url)}">${esc(c.name)}</a> · <a href="${esc(c.user)}">${esc(c.author)}</a> · ${esc(c.license)} (CC BY 4.0). Modificado: escala, orientación, simplificado y pintura por auto.</li>`)
  .join("\n");
writeFileSync(
  "public/autos/creditos.html",
  `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Créditos de los autos</title>
<style>body{font:15px/1.6 system-ui,sans-serif;max-width:720px;margin:32px auto;padding:0 16px;color:#1b1e22}a{color:#1b4697}</style></head>
<body><h1>Autos 3D</h1><p>Modelos de <a href="https://sketchfab.com/">Sketchfab</a> con licencia
<a href="https://creativecommons.org/licenses/by/4.0/">Creative Commons Atribución 4.0</a>:</p>
<ul>
${rows}
</ul></body></html>
`,
);
console.log("public/autos/creditos.html:", Object.keys(credits).length, "modelos");
