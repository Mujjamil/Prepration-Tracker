import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("two members can share and download documents", async ({
  browser,
  baseURL,
}) => {
  const sender = await browser.newPage({
    baseURL,
    viewport: { width: 375, height: 760 },
    colorScheme: "dark",
  });
  const recipient = await browser.newPage({ baseURL });
  for (const p of [sender, recipient]) {
    await p.goto("/");
    await p.locator(".appearance-mark").click({ clickCount: 3 });
    await p.getByLabel("Passcode").fill("2022");
    await p.getByLabel("Unlock").click();
    await p.getByLabel("Attach document").waitFor({ timeout: 4000 });
  }
  const picker = sender.getByLabel("Choose document");
  const file = {
    name: "Interview notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n%test\n%%EOF"),
  };
  await picker.setInputFiles({ ...file, name: "test.exe" });
  await expect(sender.getByRole("alert")).toBeVisible();
  await picker.setInputFiles({ ...file, buffer: Buffer.alloc(5242881) });
  await expect(sender.getByRole("alert")).toContainText("5 MB");
  await picker.setInputFiles(file);
  await sender.getByLabel("Remove attachment").click();
  await expect(sender.getByLabel("Send", { exact: true })).toBeDisabled();
  for (const [i, f] of [
    file,
    {
      name: "Study guide.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: Buffer.alloc(54000, 246),
    },
  ].entries()) {
    await picker.setInputFiles(f);
    if (!i)
      await sender.getByLabel("Message", { exact: true }).fill("For tomorrow");
    await sender.getByLabel("Send", { exact: true }).click();
    const download = recipient.getByRole("button", {
      name: "Download " + f.name,
    });
    await download.waitFor({ timeout: 9000 });
    const pending = recipient.waitForEvent("download");
    await download.click();
    const saved = await pending;
    expect(saved.suggestedFilename()).toBe(f.name);
    expect((await readFile(await saved.path())).equals(f.buffer)).toBe(true);
  }
  await expect(sender.locator(".room-history")).toContainText("For tomorrow");
  await sender.screenshot({ path: test.info().outputPath("files.png") });
  await recipient.getByLabel("Shared documents").click();
  await expect(recipient.locator(".room-files .room-file")).toHaveCount(2);
  await recipient.getByText("Back to chat").click();
  for (const p of [sender, recipient]) {
    await p.getByLabel("Close room").click();
    await p.close();
  }
});
