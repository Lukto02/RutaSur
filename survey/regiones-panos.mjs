// Panorámicas 360 de Panoramax en las ciudades de las comparaciones de estilos regionales
// (regional.js). Para cada ciudad pide un recuadro alrededor del centro y lista las tomas más
// cercanas al centro (fecha, rumbo, coordenadas), para elegir dónde correr survey/comparar.mjs.
// Uso: node survey/regiones-panos.mjs [ciudad ...] [--radio 0.02]
const CIUDADES = {
  palermo: [-34.5885, -58.4245],
  caballito: [-34.6185, -58.4400],
  mardelplata: [-38.0000, -57.5500],
  mendoza: [-32.8895, -68.8440],
  salta: [-24.7880, -65.4110],
  tucuman: [-26.8300, -65.2050],
  corrientes: [-27.4680, -58.8340],
  posadas: [-27.3680, -55.8960],
  comodoro: [-45.8650, -67.4810],
  bariloche: [-41.1335, -71.3050],
  areco: [-34.2460, -59.4720],
  carmenareco: [-34.3760, -59.8230],
  rosario: [-32.9470, -60.6390],
  resistencia: [-27.4510, -58.9870],
  ushuaia: [-54.8070, -68.3080],
  riogallegos: [-51.6230, -69.2160],
  jujuy: [-24.1860, -65.2990],
  sanjuan: [-31.5375, -68.5250],
  angostura: [-40.7620, -71.6450],
  sanmartinandes: [-40.1570, -71.3530],
  parana: [-31.7330, -60.5290],
  santafe: [-31.6350, -60.7000],
  tilcara: [-23.5770, -65.3960],
  cordoba: [-31.4170, -64.1880],
};
const args = process.argv.slice(2);
const ri = args.indexOf("--radio");
const R = ri >= 0 ? +args[ri + 1] : 0.015;
const names = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--radio");
for (const name of names.length ? names : Object.keys(CIUDADES)) {
  const [lat, lon] = CIUDADES[name] || name.split(",").map(Number);
  let list = [];
  try {
    const res = await fetch(`https://api.panoramax.xyz/api/search?bbox=${lon - R},${lat - R},${lon + R},${lat + R}&limit=400`);
    list = (await res.json()).features || [];
  } catch (e) {
    console.log(name, "error", e.message);
    continue;
  }
  const pano = list.filter((f) => f.properties["pers:interior_orientation"]?.field_of_view === 360);
  const d = (f) => Math.hypot(f.geometry.coordinates[0] - lon, f.geometry.coordinates[1] - lat) * 111000;
  pano.sort((a, b) => d(a) - d(b));
  console.log(`${name}: ${list.length} tomas, ${pano.length} de 360`);
  // Una por cada ~150 m, para no listar la misma cuadra diez veces.
  const shown = [];
  for (const f of pano) {
    const [x, y] = f.geometry.coordinates;
    if (shown.some(([a, b]) => Math.hypot(a - x, b - y) * 111000 < 150)) continue;
    shown.push([x, y]);
    console.log(
      `  ${y.toFixed(6)} ${x.toFixed(6)} a ${Math.round(d(f))} m, rumbo ${Math.round(f.properties["view:azimuth"] ?? 0)}, ${f.properties.datetime?.slice(0, 10)}`,
    );
    if (shown.length >= 6) break;
  }
}
