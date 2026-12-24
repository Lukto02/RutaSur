// Vite vigilaba 31 000 archivos (public/osm, los modelos y las capturas de survey/cache) y dejaba un núcleo al 100 % sin hacer nada.
// Sólo hace falta vigilar el código. Lo que se agregue en public/ se ve al reiniciar el servidor.
export default {
  server: { watch: { ignored: ["**/public/**", "**/survey/**", "**/dist/**", "**/*.test.js", "**/*.md"] } },
};
