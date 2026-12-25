// Servidor aparte para medir (survey/rendimiento.mjs --puerto 5197): el mismo proyecto, pero sin
// recarga en vivo. Con cuatro agentes guardando archivos, el de 5194 recarga la página en el medio
// de la medición; éste toma los cambios en la próxima carga y nunca recarga solo.
//   npx vite --config survey/vite-medir.config.mjs
import { createReadStream, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)), publico = path.join(root, "public");
const TIPOS = {
  ".bin": "application/octet-stream", ".glb": "model/gltf-binary", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg",
  ".js": "text/javascript", ".json": "application/json", ".html": "text/html; charset=utf-8", ".ogg": "audio/ogg", ".mp3": "audio/mpeg",
};

// Vite lista public/ al arrancar: un archivo agregado después contesta index.html hasta reiniciar, y reiniciar corta lo que
// estén capturando los demás. Los que nacieron después del arranque salen directo del disco; el resto sigue yendo por vite.
const nuevos = {
  name: "public-nuevos",
  configureServer(server) {
    const arranque = Date.now();
    server.middlewares.use((req, res, next) => {
      try {
        const archivo = path.join(publico, decodeURIComponent(req.url.split("?")[0]));
        if (req.method !== "GET" || !archivo.startsWith(publico + path.sep)) return next();
        const s = statSync(archivo, { throwIfNoEntry: false });
        const tipo = TIPOS[path.extname(archivo).toLowerCase()];
        if (!s?.isFile() || s.birthtimeMs < arranque || !tipo) return next();
        res.writeHead(200, { "Content-Type": tipo, "Content-Length": s.size, "Cache-Control": "no-cache" });
        createReadStream(archivo).on("error", () => res.destroy()).pipe(res);
      } catch {
        next();
      }
    });
  },
};

export default {
  root,
  plugins: [nuevos],
  server: { port: 5197, strictPort: true, hmr: false, watch: { ignored: ["**/public/**", "**/survey/**", "**/dist/**"] } },
};
