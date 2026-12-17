import { test, expect } from "@playwright/test";

for (const width of [1440, 320]) {
  test(`sidebar navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 680 });
    await page.goto("/");
    await page.getByLabel("Appearance").selectOption(width === 320 ? "light" : "dark");
    const rail = page.locator(".rail");
    const open = page.getByRole("button", { name: "Open navigation" });
    await open.click();
    const quick = rail.getByRole("button", { name: "Quick access" });
    const tracker = rail.getByRole("button", { name: /Java Full Stack/ });
    await expect(tracker).toBeVisible();
    expect(await rail.locator(".rail-scroll").evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    expect(await rail.locator(".rail-toggle").evaluate(el => el.getBoundingClientRect().right)).toBeLessThanOrEqual(width);
    await quick.click();
    await expect(tracker).toBeHidden();
    await rail.getByLabel("Collapse sidebar").click();
    await expect(rail.getByLabel("Expand sidebar")).toBeVisible();
    await quick.click();
    await tracker.click();
    await expect(page).toHaveURL(/#study/);
    await expect(rail).toBeHidden();
    await open.click();
    await page.keyboard.press("Escape");
    await expect(rail).toBeHidden();
  });
}
