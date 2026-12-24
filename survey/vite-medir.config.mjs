// Servidor aparte para medir (survey/rendimiento.mjs --puerto 5197): el mismo proyecto, pero sin
// recarga en vivo. Con cuatro agentes guardando archivos, el de 5194 recarga la página en el medio
// de la medición; éste toma los cambios en la próxima carga y nunca recarga solo.
//   npx vite --config survey/vite-medir.config.mjs
import { fileURLToPath } from "node:url";

export default {
  root: fileURLToPath(new URL("..", import.meta.url)),
  server: { port: 5197, strictPort: true, hmr: false, watch: { ignored: ["**/public/**", "**/survey/**", "**/dist/**"] } },
};
