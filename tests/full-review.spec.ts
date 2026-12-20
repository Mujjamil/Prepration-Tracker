import { test, expect } from "@playwright/test";
for (const width of [375, 1280]) {
  test("Open fully shows the entire tracker at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: width === 375 ? "light" : "dark" });
    await page.goto("/");
    const count = await page.evaluate(() => {
      const key = Object.keys(localStorage).find(
        (k) =>
          k.startsWith("prepration-tracker:v1:tracker:") &&
          JSON.parse(localStorage[k]).title === "Java Full Stack",
      )!;
      const t = JSON.parse(localStorage[key]);
      const topics = t.phases.flatMap((p: any) =>
        p.sections.flatMap((s: any) => s.topics),
      );
      Object.assign(topics[0], {
        done: true,
        notes:
          "Java source compiles to bytecode.\n\n| Component | Role |\n| --- | --- |\n| JVM | Runs bytecode |",
        examples: [
          { id: "example", language: "Java", code: "int value = 42;" },
        ],
      });
      topics.at(-1).notes = "Last answer";
      localStorage[key] = JSON.stringify(t);
      return topics.length;
    });
    await page.reload();
    await page
      .getByRole("button", { name: "Continue", exact: true })
      .first()
      .click();
    const search = page.getByLabel("Search topics");
    await search.fill("JDK");
    await page.getByRole("button", { name: "Open fully" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("article")).toHaveCount(count);
    await expect(dialog.getByRole("table")).toBeVisible();
    await expect(dialog.locator("pre")).toContainText("int value = 42;");
    await expect(dialog.locator("article").last()).toContainText("Last answer");
    expect(
      await dialog
        .locator(".full-scroll")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBeTruthy();
    await page.screenshot({
      path: test.info().outputPath("review-" + width + ".png"),
    });
    const jump = dialog.getByLabel("Jump to module");
    await jump.selectOption({
      index: (await jump.locator("option").count()) - 1,
    });
    await expect(dialog.locator(".full-module h2").last()).toBeInViewport();
    if (width === 375)
      await dialog.getByRole("button", { name: "Close" }).click();
    else await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(search).toHaveValue("JDK");
    await expect(page.getByRole("checkbox").first()).toBeChecked();
  });
}
