// Baja un modelo de Sketchfab (CC-BY, descargable) con el token de RutaSur/.env (SKETCHFAB_TOKEN).
//   node survey/sketchfab.mjs <uid> <nombre>
// Deja el glTF en survey/cache/sketchfab/<nombre>/ (datos de afuera: cada uno en su carpeta) y los
// créditos (autor, licencia, enlace) en credito.json, para la lista de créditos del juego.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const [uid, name] = process.argv.slice(2);
const token = readFileSync(new URL("../.env", import.meta.url), "utf8").match(/SKETCHFAB_TOKEN=(\S+)/)[1];
const headers = { Authorization: `Token ${token}` };
const dir = new URL(`./cache/sketchfab/${name}/`, import.meta.url);
mkdirSync(dir, { recursive: true });
const info = await (await fetch(`https://api.sketchfab.com/v3/models/${uid}`)).json();
const credit = {
  name: info.name,
  author: info.user?.displayName || info.user?.username,
  user: info.user?.profileUrl,
  license: info.license?.label,
  url: info.viewerUrl,
  faces: info.faceCount,
};
writeFileSync(new URL("credito.json", dir), JSON.stringify(credit, null, 2));
const res = await fetch(`https://api.sketchfab.com/v3/models/${uid}/download`, { headers });
if (!res.ok) throw new Error(`download ${res.status} ${await res.text()}`);
const links = await res.json();
// glb si está (un solo archivo), si no el zip del glTF.
const pick = links.glb || links.gltf;
const file = links.glb ? "model.glb" : "model.zip";
const data = Buffer.from(await (await fetch(pick.url)).arrayBuffer());
writeFileSync(new URL(file, dir), data);
if (file === "model.zip") {
  const out = new URL("gltf/", dir);
  mkdirSync(out, { recursive: true });
  execFileSync("tar", ["-xf", new URL(file, dir).pathname.replace(/^\/(\w:)/, "$1"), "-C", out.pathname.replace(/^\/(\w:)/, "$1")]);
}
console.log(name, file, (data.length / 1e6).toFixed(1) + " MB", credit.license, credit.author);
