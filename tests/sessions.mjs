import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const profile = await mkdtemp(join(tmpdir(), "kb-browser-"));
const open = () =>
  chromium.launchPersistentContext(profile, {
    channel: "chrome",
    headless: true,
  });
let c = await open();
try {
  let p = c.pages()[0];
  const url = "http://localhost:5196";
  await p.goto(url);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByText(/New here/).click();
  await p.getByLabel("Email").fill(randomUUID() + "@example.test");
  await p.getByLabel("Password", { exact: true }).fill(randomUUID());
  await p.getByLabel("Display name").fill("Persistent fan");
  await p.getByText("Create account", { exact: true }).click();
  const logged = () =>
    p.getByRole("button", { name: "Sign out" }).waitFor({ timeout: 12000 });
  await logged();
  assert(
    (await c.cookies()).some(
      (x) =>
        x.name === "__Host-kb" &&
        x.secure &&
        x.httpOnly &&
        x.expires > Date.now() / 1000 + 86400,
    ),
  );
  await p.reload();
  await logged();
  // Assert an actual permission rejection, not a successful fake transcript.
  await c.grantPermissions([], { origin: url });
  assert.equal(
    await p.evaluate(
      async () =>
        (await navigator.permissions.query({ name: "microphone" })).state,
    ),
    "denied",
  );
  const mic = p.getByRole("button", { name: "Dictate question" });
  if (await mic.count()) {
    await mic.click();
    await p
      .getByText("Voice unavailable. Type your question instead.")
      .waitFor({ timeout: 12000 });
    console.log("Microphone denial handled");
  }
  await p.getByLabel("Question", { exact: true }).fill("How many wickets?");
  await p.getByRole("button", { name: "Ask", exact: true }).click();
  await p
    .locator("#ask .response")
    .filter({ hasText: "wickets lost" })
    .waitFor({ timeout: 12000 });
  console.log("Typed fallback answered");

  await c.setOffline(true);
  await p.waitForTimeout(1200);
  await logged();
  await c.setOffline(false);
  await p.getByText("Connected", { exact: true }).waitFor();
  await c.close();
  c = await open();
  p = c.pages()[0];
  await p.goto(url);
  await logged();
  await p.locator("#predict .question").waitFor({ timeout: 65000 });
  await p.getByRole("button", { name: "Sign out" }).click();
  await p.getByRole("button", { name: "Sign in", exact: true }).waitFor();
  await p.reload();
  await p.getByText("Connected", { exact: true }).waitFor();
  assert.equal(await p.getByRole("button", { name: "Sign out" }).count(), 0);
  console.log(
    "Secure cookie, refresh, network interruption, Chrome restart and logout passed",
  );
} finally {
  await c.close();
  await rm(profile, { recursive: true, force: true });
}
