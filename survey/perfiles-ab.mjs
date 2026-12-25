// Qué funciones suben entre dos perfiles de carga (los .cpuprofile que deja ab.mjs --perfil): propio y total, por nombre y archivo, sin las líneas.
//    node survey/perfiles-ab.mjs antes.cpuprofile ahora.cpuprofile [cuántas]
import { readFileSync } from "node:fs";
const [a, b, n = 40] = process.argv.slice(2);
const lee = (f) => {
  const p = JSON.parse(readFileSync(f, "utf8")), N = new Map(p.nodes.map((q) => [q.id, q])), propio = new Map(), total = new Map(), archivo = new Map();
  for (const q of p.nodes) for (const k of q.children || []) N.get(k).padre = q;
  const nom = (q) => { const c = q.callFrame, f = c.url.split("/").pop().split("?")[0].replace(/-[\w-]{8}\.js/, ".js"); return c.functionName ? `${c.functionName} ${f}` : `(anónima) ${f}:${c.lineNumber + 1}`; };
  p.samples.forEach((id, i) => {
    const d = (p.timeDeltas[i + 1] ?? 0) / 1000, q = N.get(id), v = new Set();
    propio.set(nom(q), (propio.get(nom(q)) || 0) + d);
    const f = q.callFrame.url.split("/").pop().split("?")[0] || q.callFrame.functionName;
    archivo.set(f, (archivo.get(f) || 0) + d);
    for (let r = q; r?.padre; r = r.padre) v.add(nom(r));
    for (const k of v) total.set(k, (total.get(k) || 0) + d);
  });
  return { propio, total, archivo, ms: (p.endTime - p.startTime) / 1000, quieto: propio.get("(idle) ") || 0 };
};
const A = lee(a), B = lee(b);
console.log(`ocupado: ${(A.ms - A.quieto).toFixed(0)} → ${(B.ms - B.quieto).toFixed(0)} ms · sin hacer nada: ${A.quieto.toFixed(0)} → ${B.quieto.toFixed(0)} ms`);
for (const k of ["archivo", "propio", "total"]) {
  console.log(`\n${k.toUpperCase()}: lo que más sube`);
  for (const [f, x, y] of [...new Set([...A[k].keys(), ...B[k].keys()])].map((f) => [f, A[k].get(f) || 0, B[k].get(f) || 0]).sort((p, q) => q[2] - q[1] - (p[2] - p[1])).slice(0, +n)) console.log(`${("+" + (y - x).toFixed(0)).padStart(7)} ms  ${x.toFixed(0).padStart(6)} → ${y.toFixed(0).padStart(6)}  ${f}`);
}
