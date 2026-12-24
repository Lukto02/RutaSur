// Busca modelos descargables en Sketchfab (API pública, sin token):
//   node survey/buscar-sketchfab.mjs "fiat fiorino" "ford falcon" ...
// Imprime caras, licencia, autor y uid de los primeros 12 de cada búsqueda, de menos a más caras.
for (const q of process.argv.slice(2)) {
  const url = `https://api.sketchfab.com/v3/search?type=models&downloadable=true&count=24&q=${encodeURIComponent(q)}`;
  const res = await (await fetch(url)).json();
  console.log(`== ${q}`);
  for (const m of (res.results || []).sort((a, b) => a.faceCount - b.faceCount).slice(0, 12))
    console.log(String(m.faceCount).padStart(8), (m.license?.label || "?").padEnd(28), m.uid, m.name.slice(0, 50), "·", m.user?.username);
}
