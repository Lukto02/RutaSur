import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
mkdirSync("survey/cache", { recursive: true });
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1050, height: 620 } });
  p.on("requestfailed", (r) => console.log("failed", r.url().slice(0, 85)));
  p.on("pageerror", (e) => console.error(e.stack));
  p.on("console", (m) => {
    if (m.type() === "error" || /Fachada|Estéreo/.test(m.text()))
      console.error(m.text().slice(0, 150));
  });
  p.on("response", (r) => {
    if (r.url().includes("panoramax") && r.url().includes("search"))
      r.json()
        .then((d) => console.log("coverage", d.features.length))
        .catch(() => {});
  });
  for (const [name, lat, lon, h] of [
    ["estereo", -34.3501194, -58.7916742, 40],
    ["cuadra", -34.349607, -58.79117, 64],
    ["centro", -34.349974, -58.791524, 45],
    ["rosario", -32.9452721, -60.6374851, 90],
    ["mendoza", -32.8887146, -68.8439379, 0],
    ["barrio", -34.3536932, -58.7953486, 40],
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name))
      continue;
    await p.goto(
      "http://localhost:5194/?lat=" + lat + "&lon=" + lon + "&rumbo=" + h,
    );
    await p.waitForFunction(
      () => document.querySelector("#coords").textContent,
      undefined,
      { timeout: 70000 },
    );

    await p
      .waitForFunction(
        () => document.querySelector("#panocredit").textContent,
        undefined,
        { timeout: 60000, polling: 250 },
      )
      .catch(() => console.log("no frentes"));
    await p
      .waitForFunction(
        () => +document.querySelector("#panocredit").dataset.stereo > 0,
        undefined,
        { timeout: 95000, polling: 350 },
      )
      .catch(() => console.log("sin relieve"));
    await p.waitForTimeout(2000);

    await p.screenshot({
      path: "survey/cache/pano-" + name + ".jpg",
      timeout: 50000,
    });
    console.log(
      name,
      await p.innerText("#coords"),
      await p.innerText("#panocredit"),
    );
  }
} finally {
  await browser.close();
}
