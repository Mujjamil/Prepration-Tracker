import { expect, test } from "@playwright/test";

test("appearance follows the system and remembers explicit choices", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const picker = page.getByRole("combobox", { name: "Appearance" });
  const root = page.locator("html");
  await expect(picker).toHaveValue("system");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveAttribute("data-theme", "light");
  await picker.selectOption("dark");
  await page.reload();
  await expect(picker).toHaveValue("dark");
  await expect(root).toHaveCSS("color-scheme", "dark");
  await page.setViewportSize({ width: 320, height: 740 });
  await page
    .getByRole("button", { name: "Continue", exact: true })
    .first()
    .click();
  await page.getByRole("checkbox").first().check();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.screenshot({ path: test.info().outputPath("dark-study.png") });
  await picker.selectOption("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-theme", "light");
  await picker.selectOption("system");
  await expect(root).toHaveAttribute("data-theme", "dark");
});
