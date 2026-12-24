import "./survey/turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 1100, height: 640 } });
  const errors = [];
  p.on("console", (m) => {
    if (m.text().includes("NaN")) errors.push(m.text());
    if (m.type() != "debug") console.log(m.text().slice(0, 200));
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`http://localhost:${process.env.PUERTO || 5194}`);
  await p.waitForFunction(() => document.querySelector("#coords").textContent && !document.body.classList.contains("flying"), undefined, { timeout: 120000 });
  console.log(await p.locator("body").innerText());
  await p.screenshot({ path: "game.jpg" });
  await p.keyboard.down("w");
  await p.waitForFunction(
    () => Number(document.querySelector("#speed").textContent) > 10,
  );
  await p.keyboard.up("w");
  console.log(await p.locator("#dash").innerText());
  await p.keyboard.press("m");
  await p.waitForSelector(".leaflet-tile-loaded");
  await p.screenshot({ path: "map.jpg" });
  await p.locator("#spots button", { hasText: "Bariloche" }).click();
  await p.waitForFunction(() => document.querySelector("#cardName").textContent === "Bariloche");
  await p.click("#go");
  await p.waitForFunction(
    () =>
      document.querySelector("#coords").textContent.startsWith("-41") && !document.body.classList.contains("flying"),
    undefined,
    { timeout: 120000 },
  );
  await p.screenshot({ path: "south.jpg" });
  if (errors.length) throw Error(errors[0]);
} finally {
  await b.close();
}
