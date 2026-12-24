import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text().slice(0, 900));
    }
  });
  await p.goto("http://localhost:5194");
  await p.waitForFunction(() => document.querySelector("#coords").textContent);
  for (const key of ["h", "f"]) await p.keyboard.press(key);
  await p.waitForTimeout(2700);
  await p.screenshot({ path: "skyline.jpg", timeout: 60000 });
  console.log("Aérea", await p.innerText("#coords"));
  await p.keyboard.press("c");
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "chase.jpg", timeout: 60000 });
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
