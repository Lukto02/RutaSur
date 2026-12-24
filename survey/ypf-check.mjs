import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 700 },
  });
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err);
    console.log(err.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 180));
  });
  await page.goto("http://localhost:5194/?destino=Escobar");
  await page.waitForFunction(
    () => document.querySelector("#coords").textContent,
  );
  await page.waitForTimeout(2200);
  await page.screenshot({ path: "ypf.jpg" });
  console.log(
    await page.innerText("#place"),
    await page.innerText("#coords"),
    await page.innerText("#surface"),
  );
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => document.querySelector("#surface").textContent === "ESTACIÓN",
    undefined,
    { timeout: 75000 },
  );
  await page.keyboard.up("w");
  await page.keyboard.down("s");
  await page.waitForFunction(
    () => Number(document.querySelector("#speed").textContent) < 6,
    undefined,
    { timeout: 60000 },
  );
  await page.keyboard.up("s");
  await page.screenshot({ path: "ypf-playa.jpg" });
  console.log(await page.innerText("#place"), await page.innerText("#coords"));
  assert.match(await page.innerText("#place"), /YPF/);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
