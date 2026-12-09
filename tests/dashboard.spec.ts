import { expect, test } from "@playwright/test";

test("creates from a template, renames, duplicates and deletes an independent tracker", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Browse templates" }).click();
  const analytics = page
    .locator("article")
    .filter({
      has: page.getByRole("heading", { name: "Data Analytics & Data Science" }),
    });
  await analytics.getByRole("button", { name: "Use template" }).click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Tracker name").fill("Analytics interviews");
  await modal.getByRole("button", { name: "Create tracker" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Analytics interviews",
  );
  await page.getByRole("checkbox").first().check();
  await page.locator(".st-back").click();
  const options = (name: string) =>
    page
      .getByRole("button", { name: "Options for " + name, exact: true })
      .click();
  await options("Analytics interviews");
  await modal.getByRole("button", { name: "Rename" }).click();
  await modal.getByLabel("Tracker name").fill("Analytics practice");
  await modal.getByRole("button", { name: "Save name" }).click();
  await options("Analytics practice");
  await modal.getByRole("button", { name: "Duplicate", exact: true }).click();
  await modal.getByLabel("Tracker name").fill("Analytics copy");
  await modal.getByRole("button", { name: "Duplicate tracker" }).click();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await page.getByRole("checkbox").first().uncheck();
  await page.locator(".st-back").click();
  const original = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Analytics practice" }) });
  await expect(original).toContainText("1 of 27 completed");
  await options("Analytics copy");
  await modal.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(modal).toContainText("27 topics");
  await modal.getByRole("button", { name: "Delete tracker" }).click();
  await page.reload();
  await expect(original).toContainText("1 of 27 completed");
  await expect(
    page.getByRole("heading", { name: "Analytics copy" }),
  ).toHaveCount(0);
});

test("retains an unsaved edit, offers retry across navigation and persists it after retry", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Continue", exact: true })
    .first()
    .click();
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.includes(":tracker:")) {
        Storage.prototype.setItem = save;
        throw Error("Simulated storage failure");
      }
      return save.call(this, k, v);
    };
  });
  await page.getByRole("checkbox").first().check();
  await expect(page.getByRole("status")).toContainText("Save failed");
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await page.locator(".st-back").click();
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await page.reload();
  await page
    .getByRole("button", { name: "Continue", exact: true })
    .first()
    .click();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
});
