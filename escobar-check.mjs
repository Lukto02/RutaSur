import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1160, height: 680 } });
  const errors = [];
  p.on("pageerror", (err) => {
    console.log(err.message);
    errors.push(err);
  });
  p.on("console", (msg) => {
    if (
      ["error", "warning"].includes(msg.type()) &&
      !msg.text().includes("GPU stall")
    )
      console.log(msg.text().slice(0, 280));
  });
  await p.goto("http://localhost:5194/?estacion=1464220352");
  await p.waitForFunction(
    () => document.querySelector("#surface").textContent === "ESTACIÓN",
    undefined,
    { timeout: 55000 },
  );
  console.log(await p.innerText("#place"));
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "escobar.jpg" });
  const original = await p.innerText("#coords");
  await p.keyboard.down("w");
  await p.waitForFunction(
    () => Number(document.querySelector("#speed").textContent) >= 32,
    undefined,
    { timeout: 50000 },
  );
  await p.keyboard.up("w");
  await p.waitForFunction(
    () => document.querySelector("#surface").textContent !== "ESTACIÓN",
    undefined,
    { timeout: 65000 },
  );
  assert.notEqual(original, await p.innerText("#coords"));
  console.log(original, await p.innerText("#coords"));
  await p.keyboard.press("f");
  await p.keyboard.press("h");
  await p.waitForTimeout(1600);
  await p.screenshot({ path: "escobar-aerea.jpg", timeout: 60000 });
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
