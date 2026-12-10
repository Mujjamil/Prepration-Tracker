import { expect, test } from "@playwright/test";

import { buildBinary } from "plist";

const title = "Data Analytics & Data Science Revision Tracker";
const input = `${title}
Phase 1 – Foundations
1. SQL Basics
1.1 SELECT and WHERE
★

[ ]

1.2 GROUP BY and HAVING
[x]`;

for (const keep of [false, true]) {
  test(
    keep
      ? "TXT upload keeps progress, priority and edits after refresh on mobile"
      : "pasted TXT starts fresh, retries a failed save and preserves one tracker after refresh",
    async ({ page }) => {
      if (keep) await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/");
      await page
        .getByRole("button", { name: "Create tracker", exact: true })
        .first()
        .click();
      await page.getByRole("button", { name: /Import from file/ }).click();
      if (keep) {
        await page.getByLabel("Upload .txt or .textClipping file").setInputFiles({
          name: "analytics.txt",
          mimeType: "text/plain",
          buffer: Buffer.from(input),
        });
      } else await page.getByLabel("Paste your tracker text").fill(input);
      await expect(
        page.getByText("1 phase · 1 section · 2 topics"),
      ).toBeVisible();
      await expect(
        page.getByLabel("Tracker title", { exact: true }),
      ).toHaveValue(title);
      await expect(
        page.getByLabel("Start fresh", { exact: true }),
      ).toBeChecked();
      if (keep) {
        await page.getByLabel("Keep progress from file").check();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
      const preview = page.getByRole("group", {
        name: "Import from file",
        exact: true,
      });
      if (!keep) {
        // Fail exactly the import write, after the local demo workspace has initialized.
        await page.evaluate((trackerTitle) => {
          const setItem = Storage.prototype.setItem;
          Storage.prototype.setItem = function (key, value) {
            if (value.includes(trackerTitle)) {
              Storage.prototype.setItem = setItem;
              throw new Error("Import save interrupted");
            }
            setItem.call(this, key, value);
          };
        }, title);
        await preview
          .getByRole("button", { name: "Create tracker", exact: true })
          .click();
        await expect(page.getByRole("alert")).toHaveText(
          "Import save interrupted",
        );
        await expect(page.getByLabel("Paste your tracker text")).toHaveValue(
          input,
        );
        await preview
          .getByRole("button", { name: "Retry create tracker" })
          .click();
      } else
        await preview
          .getByRole("button", { name: "Create tracker", exact: true })
          .click();
      const progress = page.getByRole("progressbar", {
        name: "Overall tracker progress",
      });
      await expect(
        page.getByRole("heading", { name: title, exact: true }),
      ).toBeVisible();
      await expect(progress).toHaveAttribute(
        "aria-valuenow",
        keep ? "50" : "0",
      );
      const first = page.getByRole("checkbox", {
        name: "Complete SELECT and WHERE",
      });
      const second = page.getByRole("checkbox", {
        name: "Complete GROUP BY and HAVING",
      });
      if (keep)
        await expect(
          page.getByRole("combobox", { name: "Study section" }),
        ).toBeVisible();
      await expect(first).not.toBeChecked();
      await expect(second).toBeChecked({ checked: keep });
      const star = page.getByRole("button", {
        name: "Priority star for SELECT and WHERE",
      });
      await expect(star).toHaveAttribute("aria-pressed", "true");
      await page.reload();
      await expect(progress).toHaveAttribute(
        "aria-valuenow",
        keep ? "50" : "0",
      );
      await expect(star).toHaveAttribute("aria-pressed", "true");
      await page
        .getByRole("button", { name: "Edit tracker", exact: true })
        .click();
      await page
        .getByRole("textbox", { name: "Topic 1 name", exact: true })
        .fill("SELECT, WHERE and predicates");
      await expect(
        page.getByRole("textbox", {
          name: "Topic number for SELECT, WHERE and predicates",
        }),
      ).toHaveValue("1.1");
      await page.reload();
      await expect(
        page.getByRole("checkbox", {
          name: "Complete SELECT, WHERE and predicates",
        }),
      ).toBeVisible();
      await page.goto("/");
      const card = page
        .getByRole("article")
        .filter({
          has: page.getByRole("heading", { name: title, exact: true }),
        });
      await expect(card).toHaveCount(1);
      await expect(card).toContainText(
        keep ? "1 of 2 completed" : "0 of 2 completed",
      );
    },
  );
}

test("creates a Java tracker from a macOS text clipping", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create tracker", exact: true }).first().click();
  await page.getByRole("button", { name: /Import from file/ }).click();
  await page.getByLabel("Upload .txt or .textClipping file").setInputFiles({
    name: "Java Full Stack.textClipping",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(buildBinary({
      "UTI-Data": { "public.utf8-plain-text": "Phase 1 – Java\n1. Strings\n1.1 String pool ★" },
    })),
  });
  await expect(page.getByLabel("Tracker title", { exact: true })).toHaveValue("Java Full Stack");
  await page.getByRole("group", { name: "Import from file", exact: true })
    .getByRole("button", { name: "Create tracker", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Complete String pool" })).toBeVisible();
});
