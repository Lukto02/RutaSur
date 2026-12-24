// Fotos de KartaView (planas, con rumbo) cerca de un punto: para las ciudades sin panorámicas de
// Panoramax (Salta, Tucumán, Comodoro…). Uso: node survey/regiones-karta.mjs lat lon [radio=400]
// El radio va de 1 a 500 m (si no, la API contesta 400). Con radio 0 se prueba una grilla de 5 × 5
// puntos cada 900 m alrededor.
const [lat, lon, radius = 500] = process.argv.slice(2).map(Number);
const ask = async (la, lo, r) => {
  const res = await fetch(
    "https://api.kartaview.org/2.0/photo/?" + new URLSearchParams({ lat: la, lng: lo, radius: Math.min(500, r), itemsPerPage: 100 }),
  );
  const json = await res.json();
  if (!json.result) console.log("error", JSON.stringify(json).slice(0, 200));
  return json.result?.data || [];
};
let rows = [];
if (radius > 0) rows = await ask(lat, lon, radius);
else
  for (let a = -2; a <= 2; a++)
    for (let b = -2; b <= 2; b++) rows.push(...(await ask(lat + a * 0.0081, lon + b * 0.0081 / Math.cos((lat * Math.PI) / 180), 500)));
const d = (r) => Math.hypot((r.lat - lat) * 111000, (r.lng - lon) * 111000 * Math.cos((lat * Math.PI) / 180));
rows.sort((a, b) => d(a) - d(b));
console.log(rows.length, "fotos");
const seen = [];
for (const r of rows) {
  if (seen.some((s) => Math.hypot((s.lat - r.lat) * 111000, (s.lng - r.lng) * 92000) < 60)) continue;
  seen.push(r);
  console.log(
    `${(+r.lat).toFixed(6)} ${(+r.lng).toFixed(6)} a ${Math.round(d(r))} m rumbo ${Math.round(+r.heading || 0)} ${String(r.shotDate || "").slice(0, 10)} sec ${r.sequenceId}/${r.sequenceIndex} ${r.fieldOfView || ""} ${r.projection || ""}`,
  );
  if (seen.length >= 10) break;
}
