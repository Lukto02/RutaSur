// ¿Se cierra la pestaña al cargar un lugar? Con placa y registro de memoria: GPU=1 node survey/cierre.mjs puerto,lat,lon[,extra] ... (extra: calidad=media)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { execSync } from "node:child_process";
for (const q of process.argv.slice(2)) {
  const [puerto, lat, lon, extra = "calidad=alta"] = q.split(","), b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info"] });
  const p = await b.newPage({ viewport: { width: 1100, height: 640 } }), t0 = Date.now(), log = []; let cayo = 0;
  p.on("crash", () => (cayo = ((Date.now() - t0) / 1000).toFixed(0))); p.on("pageerror", (e) => log.push("ERROR " + e.message.slice(0, 120))); p.on("console", (m) => /CONTEXT_LOST|memory|alloc/i.test(m.text()) && log.push(m.text().slice(0, 160)));
  await p.goto(`http://localhost:${puerto}/?lat=${lat}&lon=${lon}&${extra}&hora=14&policia=0`, { waitUntil: "commit" }).catch(() => {});
  while (!cayo && Date.now() - t0 < 60000) {
    await new Promise((r) => setTimeout(r, 4000));
    const m = await Promise.race([p.evaluate(() => { const i = globalThis.__renderer?.info; return `${(performance.memory.usedJSHeapSize / 1e6).toFixed(0)}/${(performance.memory.totalJSHeapSize / 1e6).toFixed(0)} geo ${i?.memory.geometries} tex ${i?.memory.textures} tris ${((i?.render.triangles || 0) / 1e6).toFixed(1)}M tes ${__world?.tiles?.size}`; }).catch(() => "-"), new Promise((r) => setTimeout(r, 3000, "ocupada"))]);
    let ws = ""; try { ws = execSync('powershell -NoProfile -Command "Get-Process chrome-headless-shell,chrome,headless_shell -EA SilentlyContinue | ? {$_.Path -like \'*ms-playwright*\'} | sort WS -desc | select -First 2 | % {[int]($_.PrivateMemorySize64/1MB)}"').toString().trim().replace(/\s+/g, "+"); } catch {}
    log.push(`${((Date.now() - t0) / 1000).toFixed(0)}s ${m} · procesos MB ${ws}`);
  }
  console.log(puerto, extra, cayo ? `SE CERRÓ a los ${cayo} s` : "aguantó 60 s", "\n  " + log.join("\n  ")); await b.close().catch(() => {});
}
