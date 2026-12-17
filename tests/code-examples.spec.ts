import { expect, test } from "@playwright/test";

test("code examples retain indentation and language with a topic's notes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Continue", exact: true })
    .first()
    .click();
  const notes = page.getByRole("button", { name: /^Notes for / }).first();
  await notes.click();
  const answer = page.getByRole("textbox", { name: /^Personal notes for / });
  await answer.fill("Return the first row of the result.");
  await page.getByRole("button", { name: "Add code" }).click();
  await page.getByLabel("Code language").selectOption("SQL");
  const source = "SELECT name\n    FROM students\n    LIMIT 1;";
  await page.getByRole("textbox", { name: "Code example" }).fill(source);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator("pre code .hljs-keyword").first()).toHaveText(
    "SELECT",
  );
  const expand = page.getByRole("button", { name: "Full-screen review" });
  await expand.click();
  const review = page.getByRole("dialog");
  await expect(review.getByText("Return the first row of the result.")).toBeVisible();
  expect(await review.locator("pre code").textContent()).toBe(source);
  const revisedAnswer = "Return the first two rows.";
  const revisedCode = source.replace("LIMIT 1", "LIMIT 2");
  await review.getByRole("button", { name: "Edit", exact: true }).click();
  await review.getByRole("textbox", { name: "Answer" }).fill(revisedAnswer);
  await review.getByRole("button", { name: "Edit code" }).click();
  await review.getByRole("textbox", { name: "Code example" }).fill(revisedCode);
  await review.getByRole("button", { name: "Done editing" }).click();
  await expect(review.getByText(revisedAnswer)).toBeVisible();
  expect(await review.locator("pre code").textContent()).toBe(revisedCode);
  await page.keyboard.press("Escape");
  await expect(review).toHaveCount(0);
  await expect(expand).toBeFocused();
  await page.reload();
  await notes.click();
  await expect(answer).toHaveValue(revisedAnswer);
  expect(await page.locator("pre code").textContent()).toBe(revisedCode);
  await page.getByRole("button", { name: "Edit code" }).click();
  await expect(page.getByLabel("Code language")).toHaveValue("SQL");
  await page.getByLabel("Code language").selectOption("HTML");
  const html = "<strong>" + "sample".repeat(40) + "</strong>";
  await page.getByRole("textbox", { name: "Code example" }).fill(html);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  expect(await page.locator("pre code").textContent()).toBe(html);
  await expect(page.locator("pre strong")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Remove code example" }).click();
  await page.getByRole("button", { name: "Delete example" }).click();
  await expect(page.locator("pre code")).toHaveCount(0);
  await expect(answer).toHaveValue(revisedAnswer);
});

test("Output preserves literal results in notes and full-screen review", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Continue", exact: true }).first().click();
  const notes = page.getByRole("button", { name: /^Notes for / }).first();
  await notes.click();
  await page.getByRole("button", { name: "Add code" }).click();
  const output = "Results\n  <strong>John</strong>\n  Sarah\n1200";
  await page.getByLabel("Code example", { exact: true }).fill(output);
  await page.getByLabel("Code language").selectOption("Output");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.reload();
  await notes.click();
  await expect(page.getByRole("button", { name: "Edit output" })).toBeVisible();
  await page.getByRole("button", { name: "Full-screen review" }).click();
  const review = page.getByRole("dialog");
  await expect(review.getByText("Output", { exact: true })).toBeVisible();
  expect(await review.getByLabel("Code output").textContent()).toBe(output);
  await expect(review.locator("pre strong")).toHaveCount(0);
});
