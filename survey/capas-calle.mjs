// Qué mallas se apilan sobre el asfalto cerca del auto: GPU=1 node survey/capas-calle.mjs foto.jpg lat lon [extra de la URL]
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const [foto, lat, lon, extra = ""] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 160)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&policia=0&trafico=0${extra}`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__noche?.fase !== undefined && !__world.pending.size, undefined, { timeout: 90000 }).catch(() => console.log("seguía cargando"));
await p.waitForTimeout(5000);
await p.screenshot({ path: foto, type: "jpeg", quality: 90 });
console.log(await p.evaluate(() => {
  const T = __T, c = __coche.position, R = new T.Raycaster(), out = [], cam = __camera;
  R.camera = cam;
  const esc = []; let raiz = __coche; while (raiz.parent) raiz = raiz.parent;
  const f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize(), l = new T.Vector3(-f.z, 0, f.x);
  for (const [a, d] of [[6, 0], [6, 5], [6, -5], [9, 5], [9, -5], [12, 0], [12, 6], [14, 9]]) {
    R.set(new T.Vector3(c.x + f.x * a + l.x * d, c.y + 2.5, c.z + f.z * a + l.z * d), new T.Vector3(0, -1, 0)); R.far = 4;
    const h = R.intersectObjects(raiz.children, true).filter((q) => { let o = q.object; while (o) { if (o === __coche || !o.visible) return false; o = o.parent; } return true; });
    out.push(`adelante ${a} costado ${d}: ` + h.slice(0, 9).map((q) => { const m = [q.object.material].flat()[0]; return `${(q.point.y - c.y).toFixed(3)} ${q.object.name || q.object.userData.quien || m.name || m.type} ${m.transparent ? "TRANSP " + m.opacity : ""} ro${q.object.renderOrder} #${m.color?.getHexString?.() || ""}`; }).join(" | "));
  }
  return out.join("\n");
}));
await b.close(); process.exit();
