import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 1050, height: 620 } });
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" || /Estéreo|Fachada/.test(m.text()))
      console.log(m.text().slice(0, 140));
  });
  p.on("response", (r) => {
    if (r.url().includes("/permanent/")) console.log("HD", r.status());
  });
  // Pause repeated software frames between initial load and screenshot during visual QA.
  await p.addInitScript(() => {
    const raf = requestAnimationFrame;
    window.requestAnimationFrame = (fn) =>
      raf(function next(t) {
        if (document.querySelector("#coords")?.textContent && !window.resume)
          setTimeout(() => raf(next), 140);
        else fn(t);
      });
  });
  for (const [name, lat, lon, h] of [
    ["cuadra", -34.349607, -58.79117, 64],
    ["centro", -34.349974, -58.791524, 45],
    ["rosario", -32.9452721, -60.6374851, 90],
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name))
      continue;
    await p.goto(
      "http://localhost:5194/?lat=" + lat + "&lon=" + lon + "&rumbo=" + h,
    );
    await p.waitForFunction(
      () => Number(document.querySelector("#panocredit").dataset.stereo) > 0,
      undefined,
      { timeout: 80000, polling: 300 },
    );
    await p.waitForTimeout(12000);
    await p.evaluate(() => (window.resume = true));
    await p.waitForTimeout(2400);
    await p.screenshot({
      path: "survey/cache/detail-" + name + ".jpg",
      timeout: 45000,
    });
    console.log(name, await p.innerText("#panocredit"));
  }
} finally {
  await b.close();
}
