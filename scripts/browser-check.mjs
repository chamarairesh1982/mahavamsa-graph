import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import AxeBuilder from "@axe-core/playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
  headless: true,
  args: [
    "--no-sandbox",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const url = process.env.MAHAVAMSA_URL || "http://localhost:4174/";
try {
  for (const width of [390, 1280, 1440, 1920]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const canvas = page
      .locator(
        ".graph canvas, .cosmos-stage canvas, .cosmos-view canvas, .mah-cosmos canvas",
      )
      .first();
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await canvas.waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), "si");
    await page.getByRole("button", { name: "English", exact: true }).click();
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    await page.keyboard.press("/");
    assert.equal(
      await page.evaluate(() => document.activeElement?.id),
      "search",
    );
    await page.getByRole("searchbox").fill("Vijaya");
    await page.getByRole("searchbox").press("Enter");
    await page
      .locator(".inspector h3")
      .getByText(/Vijaya/i)
      .waitFor();
    assert.ok((await page.locator(".inspector .citations a").count()) > 0);
    await page.getByRole("button", { name: "2D Dynasty Tree" }).click();
    await canvas.waitFor();
    await page.getByRole("button", { name: "Timeline", exact: true }).click();
    await page.locator("#entity-list").waitFor();
    await page.getByRole("button", { name: "3D Cosmos", exact: true }).click();
    await page
      .getByRole("button", { name: "Ask the graph", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Who built Ruwanwelisaya?", exact: true })
      .click();
    await page.locator(".ask-panel .answers button").first().waitFor();
    assert.match(
      await page.locator(".ask-panel .answers").innerText(),
      /Duṭṭha|Dutugemunu|Duttha|Gam[aā]ni/i,
    );
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", {
        name: "Dutugemunu and the Great Stūpa",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", { name: "Fly through path", exact: true })
      .waitFor();
    await page.locator(".path .steps a").first().waitFor();
    await page
      .getByRole("link", { name: "About & Sources", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "About & sources", exact: true })
      .waitFor();
    await page.getByRole("button", { name: /Back to the graph/ }).click();
    await page.locator(".path .steps a").first().waitFor();
    await page
      .getByRole("button", { name: "Ask the graph", exact: true })
      .click();
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    assert.deepEqual(
      result.violations.map((x) => [x.id, x.nodes.map((n) => n.target)]),
      [],
    );
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".ask-panel").count(), 0);
    assert.deepEqual(errors, []);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    if (process.env.MAHAVAMSA_SCREENSHOT && width === 1440)
      await page.screenshot({ path: process.env.MAHAVAMSA_SCREENSHOT });
    console.log(
      width +
        "px: Sinhala default, bilingual search, 3 layouts, source inspector, grounded Q&A, zero overflow, axe pass",
    );
    await context.close();
  }
} finally {
  await browser.close();
}
