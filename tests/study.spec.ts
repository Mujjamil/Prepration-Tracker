import { expect, test } from "@playwright/test";

test("creates a private scratch tracker and builds an editable outline", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Create tracker", exact: true })
    .click();
  await page.getByRole("button", { name: /Start from scratch/ }).click();
  const modal = page.getByRole("dialog");
  await modal.getByLabel("Tracker name").fill("Systems interview");
  await modal.getByRole("button", { name: "Create tracker" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  await expect(
    page.locator("dt").filter({ hasText: "Topics completed" }).locator("+ dd"),
  ).toHaveText("0/0");
  await page.getByRole("button", { name: "Add topic", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Topic 1 name", exact: true })
    .fill("Cache invalidation");
  await page.getByRole("button", { name: "Add phase", exact: true }).click();
  await page.getByRole("textbox", { name: "Phase 2 name" }).fill("Interviews");
  await page
    .getByRole("button", { name: "Add section", exact: true })
    .last()
    .click();
  await page
    .getByRole("textbox", { name: "Section 1 name in Interviews", exact: true })
    .fill("Practice");
  await page.getByRole("button", { name: "Add topic", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Topic 1 name", exact: true })
    .fill("Design a queue");
  await page.getByRole("button", { name: "Done editing" }).click();
  await page.getByRole("checkbox", { name: "Complete Design a queue" }).check();
  await expect(
    page.locator("dt").filter({ hasText: "Topics completed" }).locator("+ dd"),
  ).toHaveText("1/2");
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "50",
  );
  await page.locator(".st-back").click();
  await page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Systems interview" }) })
    .getByRole("button", { name: "Continue" })
    .click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Practice", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Complete Design a queue" }),
  ).toBeChecked();
});

test("studies, revisits, reorders, and moves a topic with its notes", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("article")
    .filter({
      has: page.getByRole("heading", { name: "Java Full Stack", exact: true }),
    })
    .getByRole("button", { name: "Continue" })
    .click();
  await page.getByRole("button", { name: "Hide outline" }).click();
  await expect(page.locator("#study-outline")).toBeHidden();
  await page.getByRole("button", { name: "Show outline" }).click();
  await page.getByRole("button", { name: /^Strings/ }).click();
  await page
    .getByRole("checkbox", {
      name: "Complete String Constant Pool",
      exact: true,
    })
    .check();
  await page
    .getByRole("button", { name: "Revise again: String Constant Pool" })
    .click();
  await page
    .getByRole("button", { name: "Notes for String Constant Pool" })
    .click();
  await page
    .getByRole("textbox", { name: "Personal notes for String Constant Pool" })
    .fill("Review interned references");
  await page
    .locator(".st-view-tabs")
    .getByRole("button", { name: /^Revision/ })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "Complete String Constant Pool" }),
  ).toBeChecked();
  await expect(
    page.getByRole("textbox", {
      name: "Personal notes for String Constant Pool",
    }),
  ).toHaveValue("Review interned references");
  await page.getByRole("button", { name: "Study", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search topics" }).fill("HashMap");
  await expect(
    page.getByRole("checkbox", { name: "Complete How HashMap works" }),
  ).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "3",
  );
  await page.getByRole("button", { name: "Edit tracker" }).click();
  await page
    .getByRole("button", {
      name: "Move String Constant Pool down",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Topic 2 name", exact: true }),
  ).toHaveValue("String Constant Pool");
  await page
    .getByRole("textbox", { name: "Topic 2 name", exact: true })
    .fill("Interned strings");
  await page
    .getByRole("combobox", { name: "Move Interned strings to section" })
    .selectOption({ label: "Java foundations / Core Java" });
  await page.getByRole("button", { name: "Delete section Core Java" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "5 topics and 1 saved note",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Done editing" }).click();
  await page.setViewportSize({ width: 375, height: 740 });
  await page
    .getByRole("combobox", { name: "Study section" })
    .selectOption({ label: "Core Java" });
  await expect(
    page.getByRole("checkbox", { name: "Complete Interned strings" }),
  ).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Notes for Interned strings" }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("textbox", { name: "Personal notes for Interned strings" }),
  ).toHaveValue("Review interned references");
  await expect(
    page.getByRole("button", { name: "Revise again: Interned strings" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(375);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Core Java", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Complete Interned strings" }),
  ).toBeChecked();
});

test("confirms destructive changes and falls back to a remaining section", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("article")
    .filter({
      has: page.getByRole("heading", { name: "Java Full Stack", exact: true }),
    })
    .getByRole("button", { name: "Continue" })
    .click();
  await page.getByRole("button", { name: /^Strings/ }).click();
  await page.getByRole("button", { name: "Edit tracker" }).click();
  await page
    .getByRole("button", { name: "Delete section Strings", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "4 topics and 0 saved notes",
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete section", exact: true })
    .click();
  await page.getByRole("button", { name: "Done editing" }).click();
  await expect(
    page.getByRole("heading", { name: "Core Java", exact: true }),
  ).toBeVisible();
  await page
    .locator(".st-view-tabs")
    .getByRole("button", { name: /^Revision/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your revision list is clear" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Study", exact: true }).click();
  await page.getByRole("searchbox").fill("unknown query not found");
  await expect(
    page.getByRole("heading", { name: "No matching topics" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(
    page.getByRole("heading", { name: "Core Java", exact: true }),
  ).toBeVisible();
});

test("module dashboard tracks completion and priority across filters on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "Java Full Stack" }) })
    .getByRole("button", { name: "Continue" })
    .click();
  const summary = page.getByRole("region", { name: "Tracker progress" });
  const value = (label: string) =>
    summary.locator("dt").filter({ hasText: label }).locator("+ dd");
  await expect(value("Modules completed")).toHaveText("0/9");
  await page.getByRole("button", { name: "Modules", exact: true }).click();
  const browser = page.getByRole("region", { name: "Module browser" });
  await browser.getByRole("button", { name: "Expand all" }).click();
  const core = browser
    .locator(".st-module")
    .filter({ has: page.getByRole("button", { name: /Core Java.*complete/ }) });
  for (const checkbox of await core.getByRole("checkbox").all())
    await checkbox.check();
  await expect(value("Overall progress")).toHaveText("11%");
  await expect(value("Topics completed")).toHaveText("4/35");
  await expect(value("Modules completed")).toHaveText("1/9");
  await expect(value("Priority topics")).toHaveText("1/9");
  await browser.getByRole("button", { name: "Priority", exact: true }).click();
  await expect(browser.getByRole("checkbox")).toHaveCount(9);
  await browser.getByRole("button", { name: "Pending", exact: true }).click();
  await expect(browser.getByRole("checkbox")).toHaveCount(31);
  await expect(value("Topics completed")).toHaveText("4/35");
  await browser.getByRole("button", { name: "Collapse all" }).click();
  await expect(browser.getByRole("checkbox")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("long outline labels wrap while topic counts stay aligned", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create tracker", exact: true }).click();
  await page.getByRole("button", { name: /Import from file/ }).click();
  const topics = Array.from({ length: 19 }, (_, i) => `2.${i + 1} Topic ${i + 1}`);
  await page.getByLabel("Paste your tracker text").fill([
    "Phase 1 – Study plan", "1. Strings", "1.1 String pool",
    "2. Object-Oriented Programming and Memory Management", ...topics,
  ].join("\n"));
  await page.getByRole("group", { name: "Import from file" })
    .getByRole("button", { name: "Create tracker" }).click();
  const rows = page.locator(".st-section-link");
  await rows.last().click();
  await expect(rows.last()).toHaveAttribute("aria-current", "true");
  await expect(rows.last().locator("small")).toHaveText("19");
  for (const width of [1440, 800]) {
    await page.setViewportSize({ width, height: 900 });
    const counts = await rows.evaluateAll(buttons => buttons.map(button => {
      const badge = button.querySelector("small")!;
      const range = document.createRange();
      range.selectNodeContents(badge);
      const bounds = badge.getBoundingClientRect();
      return {
        right: bounds.right,
        inside: bounds.right <= button.getBoundingClientRect().right,
        lines: range.getClientRects().length,
      };
    }));
    expect(counts[1].right).toEqual(counts[0].right);
    expect(counts.every(c => c.inside && c.lines === 1)).toBe(true);
  }
});
