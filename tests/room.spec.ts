import { test, expect } from "@playwright/test";

test("private room opens discreetly, acknowledges messages and locks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.route("**/src/storage.ts*", async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace("import.meta.env.VITE_SUPABASE_URL", '"https://room.example"')
      .replace("import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY", '"public"');
    await route.fulfill({ response, body });
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      "sb-room-auth-token",
      JSON.stringify({
        access_token: "sample",
        refresh_token: "sample",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "user", email: "user@example.org" },
      }),
    ),
  );
  const messages = [
    { id: 1, mine: false, body: "Revision?", sent: new Date().toISOString() },
  ];
  let seen = 0;
  await page.route("https://room.example/**", async (route) => {
    const req = route.request();
    if (!req.url().includes("prep_room")) return route.fulfill({ json: [] });
    const { action, pin, through_id, message } = req.postDataJSON();
    seen = Math.max(seen, through_id || 0);
    if (action === "send")
      messages.push({
        id: 2,
        mine: true,
        body: message,
        sent: new Date().toISOString(),
      });
    await route.fulfill({
      json:
        action === "unread"
          ? { unread: seen < 1 }
          : action === "unlock"
            ? pin === "1234"
              ? { token: "ticket" }
              : { status: "denied" }
            : { messages },
    });
  });
  await page.goto("/");
  const mark = page.locator(".appearance-mark");
  const dot = page.locator(".room-dot");
  await expect(dot).toBeVisible();
  await mark.dblclick();
  await expect(page.getByRole("dialog")).toBeHidden();
  await mark.click();
  const pin = page.getByLabel("Passcode");
  await pin.fill("0000");
  await pin.press("Enter");
  await expect(
    page.getByText("Check your account and passcode."),
  ).toBeVisible();
  await pin.fill("1234");
  await pin.press("Enter");
  await expect(page.getByText("Revision?", { exact: false })).toBeVisible();
  await page.getByLabel("Message", { exact: true }).fill("Yes");
  await page.getByLabel("Emojis").click();
  await page.getByRole("button", { name: "Hearts" }).click();
  await page.getByRole("button", { name: "💜", exact: true }).click();
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue(
    "Yes💜",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Send", { exact: true }).click();
  await expect(page.locator(".room-history .mine")).toContainText("Yes💜");
  await page.keyboard.press("Escape");
  await expect(dot).toBeHidden();
  await mark.click({ clickCount: 3 });
  await expect(pin).toHaveValue("");
  await expect(page.locator(".room-history")).toHaveCount(0);
});

test("three touch taps open the local room", async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 375, height: 760 },
  });
  await page.goto("/");
  const icon = page.getByRole("button", { name: "Appearance icon" });
  await icon.tap();
  await icon.tap();
  await expect(page.getByRole("dialog")).toBeHidden();
  await icon.tap();
  await expect(page.getByLabel("Passcode")).toBeVisible();
  await page.close();
});
