import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import next from "next";
import { chromium } from "playwright";

let app, browser, server, address;

before(async () => {
  app = next({ dev: false, hostname: "127.0.0.1" });
  await app.prepare();
  server = createServer(app.getRequestHandler());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  address = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
});

after(async () => {
  await browser?.close();
  server?.close();
  await app?.close();
});

async function openSite(t, options = {}) {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.addInitScript(() => {
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    window.paintCount = 0;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.ariaLabel?.startsWith("Simulated device")) window.paintCount++;
      return clear.apply(this, args);
    };
    // Exercise the fallback without accessing the system clipboard.
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText() { return Promise.reject(new Error("clipboard unavailable")); } },
    });
  });
  await page.goto(address, { waitUntil: "networkidle" });
  await page.locator("canvas").scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.paintCount > 0);
  return page;
}

const frames = page => page.evaluate(() => window.paintCount);
const button = (page, name) => page.getByRole("button", { name, exact: true });

async function expectIdle(page) {
  // Allow one pending resize/selection repaint, then observe several refresh periods.
  await page.waitForTimeout(200);
  const before = await frames(page);
  await page.waitForTimeout(350);
  assert.equal(await frames(page), before);
}

async function expectMotion(page) {
  await page.waitForFunction(n => window.paintCount > n + 3, await frames(page));
}

test("playback, offscreen suspension and device selection", async t => {
  const page = await openSite(t, { viewport: { width: 1440, height: 960 } });
  await expectMotion(page);
  await button(page, "Pause Simulation").click();
  await expectIdle(page);
  await button(page, "Dismiss Node Telemetry").click();
  await page.getByRole("button", { name: /^03 Execution$/i }).click();
  await button(page, "Reset Topology Vectors").click();
  await expectIdle(page);
  assert.equal(await button(page, "Dismiss Node Telemetry").count(), 0);
  const devices = page.getByRole("combobox", { name: "Inspect device" });
  await devices.selectOption({ index: 2 });
  const selected = await devices.inputValue();
  await page.getByText(selected, { exact: true }).filter({ visible: true }).first().waitFor();
  await page.setViewportSize({ width: 900, height: 900 });
  await expectIdle(page);
  assert.equal(await devices.inputValue(), selected);
  await button(page, "Resume Simulation").click();
  await expectMotion(page);
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expectIdle(page);
  await page.locator("canvas").scrollIntoViewIfNeeded();
  await expectMotion(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expectIdle(page);
});

test("reduced motion, mobile keyboard navigation and clipboard denial", async t => {
  const page = await openSite(t, {
    viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, hasTouch: true, reducedMotion: "reduce",
  });
  await expectIdle(page);
  await button(page, "Resume Simulation").waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
  const menuButton = button(page, "Open navigation menu");
  await menuButton.click();
  const menu = page.getByRole("dialog", { name: "Site navigation" });
  await menu.waitFor();
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  assert.ok(await menuButton.evaluate(el => document.activeElement === el));
  await menuButton.click();
  await page.setViewportSize({ width: 1280, height: 960 });
  await menu.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 360, height: 800 });
  await menuButton.click();
  await menu.getByRole("link", { name: /Contact/ }).click();
  await menu.waitFor({ state: "hidden" });
  await page.waitForURL("**/#contact");
  await button(page, "Copy Email Address").click();
  await page.getByText(/copy it manually/).waitFor();
  for (const name of ["Terms of Use", "Privacy Notice", "Research Transparency Note"]) {
    const trigger = button(page, name);
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    await page.keyboard.press("Tab");
    assert.ok(await dialog.evaluate(el => el.contains(document.activeElement)));
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await trigger.evaluate(el => document.activeElement === el));
  }
});
