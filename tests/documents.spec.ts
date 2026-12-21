import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("two members can share and download documents, images and audio", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(50000);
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
  const photo = {
    name: "Diagram.PNG",
    mimeType: "image/png",
    buffer: await readFile("public/orbit.png"),
  };
  const imagePicker = sender.getByLabel("Choose image");
  await imagePicker.setInputFiles({
    ...photo,
    buffer: Buffer.from("invalid image"),
  });
  await expect(sender.getByRole("alert")).toContainText("couldn’t be read");
  const selection = sender.waitForEvent("filechooser");
  await sender.getByLabel("Attach image").click();
  await (await selection).setFiles(photo);
  await expect(sender.getByAltText("Selected image")).toBeVisible();
  await sender
    .getByLabel("Message", { exact: true })
    .fill("Diagram for revision");
  await sender.getByLabel("Send", { exact: true }).click();
  await recipient
    .getByRole("button", { name: "View Diagram.PNG" })
    .click({ timeout: 9000 });
  const viewer = recipient.getByRole("dialog", { name: "Image preview" });
  await expect(viewer.getByAltText(photo.name)).toBeVisible();
  const savedImage = recipient.waitForEvent("download");
  await viewer.getByLabel("Save Diagram.PNG").click();
  expect(
    (await readFile(await (await savedImage).path())).equals(photo.buffer),
  ).toBe(true);
  await viewer.getByLabel("Close image").click();
  await expect(
    recipient.getByText("Diagram for revision", { exact: false }),
  ).toBeVisible();
  await expect(
    sender.getByRole("button", { name: "View Diagram.PNG" }),
  ).toBeVisible();
  const wav = Buffer.alloc(8044, 128);
  Buffer.from(
    "52494646641f000057415645666d74201000000001000100401f0000401f00000100080064617461401f0000",
    "hex",
  ).copy(wav);
  const song = { name: "Practice.wav", mimeType: "audio/wav", buffer: wav };
  await sender
    .getByLabel("Choose audio")
    .setInputFiles({ ...song, buffer: Buffer.from("not audio") });
  await expect(sender.getByRole("alert")).toContainText(
    "audio couldn’t be read",
  );
  const chooseAudio = sender.waitForEvent("filechooser");
  await sender.getByLabel("Attach audio").click();
  await (await chooseAudio).setFiles(song);
  await sender.getByLabel("Send", { exact: true }).click();
  const play = recipient.getByLabel("Play Practice.wav");
  await play.waitFor({ timeout: 9000 });
  await play.click();
  await expect(recipient.locator("audio")).toHaveJSProperty("duration", 1);
  await expect
    .poll(() =>
      recipient
        .locator("audio")
        .evaluate((el) => (el as HTMLAudioElement).currentTime),
    )
    .toBeGreaterThan(0);
  const savedAudio = recipient.waitForEvent("download");
  await recipient.getByLabel("Download Practice.wav").click();
  expect((await readFile(await (await savedAudio).path())).equals(wav)).toBe(
    true,
  );
  await sender.screenshot({ path: test.info().outputPath("files.png") });
  await recipient.getByLabel("Shared documents").click();
  await expect(recipient.locator(".room-files .room-file")).toHaveCount(4);
  await recipient.getByText("Back to chat").click();
  const timer = (page: typeof sender) =>
    page.getByLabel("Chat history settings");
  await timer(sender).click();
  await expect(
    sender.getByRole("button", { name: "Keep until cleared" }),
  ).toHaveAttribute("aria-pressed", "true");
  await sender.screenshot({ path: test.info().outputPath("history.png") });
  await sender.getByText("After 24 hours", { exact: true }).click();
  await sender.getByText("Enable 24-hour deletion").click();
  await expect(recipient.getByText("24h auto-delete")).toBeVisible({
    timeout: 7000,
  });
  await timer(recipient).click();
  await recipient.getByText("Keep until cleared", { exact: true }).click();
  await recipient.getByText("Keep messages", { exact: true }).click();
  await expect(sender.getByText("24h auto-delete")).toBeHidden({
    timeout: 7000,
  });
  await timer(sender).click();
  await sender.getByText("Clear chat now", { exact: true }).click();
  await sender.getByText("Cancel", { exact: true }).click();
  await sender.getByText("Back to chat").click();
  await expect(
    sender.getByRole("button", { name: "View Diagram.PNG" }),
  ).toBeVisible();
  await recipient.getByLabel("Shared documents").click();
  await timer(sender).click();
  await sender.getByText("Clear chat now", { exact: true }).click();
  await sender.getByText("Clear for both", { exact: true }).click();
  await expect(sender.locator(".room-line")).toHaveCount(0);
  await expect(recipient.getByText("No files shared yet.")).toBeVisible({
    timeout: 7000,
  });
  await recipient.getByText("Back to chat").click();
  await expect(recipient.locator(".room-line")).toHaveCount(0);
  for (const p of [sender, recipient]) {
    await p.getByLabel("Close room").click();
    await p.close();
  }
});
