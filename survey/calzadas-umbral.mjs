// Cuánta tierra acierta y cuánto asfalto confunde la foto según cuánto se le exija, dejando afuera un tramo por vez (como calzadas-ajuste.mjs).
import fs from "node:fs";
const data = JSON.parse(fs.readFileSync("survey/cache/calzadas.json", "utf8")), R = {};
for (const list of Object.values(data)) for (const t of list) {
  const ex = (t.labeled || []).filter((q) => q[1] === "minor" || q[1] === "service").map((q) => ({ d: q[0] === "unpaved", c: q.slice(3, 6) })), D = ex.filter((e) => e.d).length;
  if (D < 5 || ex.length - D < 5) continue;
  for (const e of ex) for (const K of [7, 11, 15]) {
    const n = ex.filter((q) => q !== e).map((q) => [(q.c[0] - e.c[0]) ** 2 + (q.c[1] - e.c[1]) ** 2 + (q.c[2] - e.c[2]) ** 2, q.d]).sort((a, b) => a[0] - b[0]).slice(0, K), f = n.filter((q) => q[1]).length / n.length;
    for (const u of [0.5, 0.7, 0.85, 0.95]) for (const pm of [0, 0.35, 0.5]) { const k = `K${K} fracción>${u} con ${pm * 100}% o más de tierra en la tesela`, m = (R[k] ||= [0, 0, 0]), si = f > u && D / ex.length >= pm; if (e.d) m[1]++; if (si) m[e.d ? 0 : 2]++; }
  }
}
for (const [k, [tp, d, fp]] of Object.entries(R).filter(([, m]) => m[0]).sort((a, b) => b[1][0] / (b[1][0] + b[1][2]) - a[1][0] / (a[1][0] + a[1][2])).slice(0, 14)) console.log(((100 * tp) / (tp + fp)).toFixed(0) + " % de aciertos ·", tp, "de", d, "de tierra ·", fp, "asfaltadas mal ·", k);
