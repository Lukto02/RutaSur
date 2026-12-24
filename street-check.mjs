import "./survey/turno-gpu.mjs";
import { chromium } from "playwright";
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 650 } });
  p.on("pageerror", console.error);
  p.on("requestfailed", (r) => console.log(r.failure(), r.url().slice(0, 75)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5194}`);
  await p.waitForFunction(() => document.querySelector("#coords").textContent && !document.body.classList.contains("flying"), undefined, { timeout: 120000 });
  // Las fotos, con la tecla V (el botón está en Ajustes).
  await p.keyboard.press("v");
  await p.waitForSelector("#picture img", { timeout: 22000 });
  const a = await p.innerText("#photoInfo");
  console.log(a);
  await p.screenshot({ path: "street.jpg" });
  await p.keyboard.press("w");
  await p.waitForFunction(
    (old) => document.querySelector("#photoInfo").textContent !== old,
    a,
    { timeout: 16000 },
  );
  console.log(await p.innerText("#photoInfo"));
  await p.keyboard.press("v");
  await p.waitForSelector("#dash");
  console.log(await p.innerText("#coords"));
  await p.click("#open");
  await p.locator("#spots button").first().click();
  await p.click("#photoGo");
  await p.waitForSelector("#picture img", { timeout: 30000 });
  console.log("Fotos desde el mapa", await p.innerText("#photoInfo"));
} finally {
  await browser.close();
}
