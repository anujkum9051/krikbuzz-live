// Optional installation check in a disposable Chrome profile. No user profile or account.
import { chromium } from "playwright";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const dir = await mkdtemp(
  join(process.env.PWA_TEST_DIR || tmpdir(), "kb-install-"),
);
const c = await chromium.launchPersistentContext(dir, {
  channel: "chrome",
  headless: true,
  viewport: null,
  args: ["--window-size=1380,900"],
});
const manifestId = "https://krikbuzz-live-sable.vercel.app/";
try {
  const p = c.pages()[0];
  await p.goto(manifestId);
  const session = await c.newCDPSession(p);
  await session.send("Page.enable");
  const { installabilityErrors } = await session.send(
    "Page.getInstallabilityErrors",
  );
  console.log(
    "Chrome installability errors",
    installabilityErrors.map((x) => x.errorId),
  );
  assert.equal(installabilityErrors.length, 0);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
    timeout: 30000,
  });
  console.log(
    "Worker status",
    await p.evaluate(async () => ({
      controlled: !!navigator.serviceWorker.controller,
      registrations: (await navigator.serviceWorker.getRegistrations()).length,
    })),
  );
  await p
    .getByText("Connected", { exact: true })
    .waitFor({ state: "attached", timeout: 90000 });
  const browser = session;
  let installed = false;
  try {
    await browser.send("PWA.install", { manifestId });
    installed = true;
    console.log("Installed in isolated profile");
    await browser.send("PWA.changeAppUserSettings", {
      manifestId,
      displayMode: "standalone",
    });
    const { targetId } = await browser.send("PWA.launch", { manifestId });
    assert(targetId);
    await p.waitForTimeout(2500);
    const app = c
      .pages()
      .find((x) => x !== p && x.url().startsWith(manifestId));
    assert(app);
    assert.equal(
      true,
      await app.evaluate(
        () => matchMedia("(display-mode: standalone)").matches,
      ),
    );

    console.log(
      "App worker",
      await app.evaluate(async () => ({
        controlled: !!navigator.serviceWorker.controller,
        cache: await caches.keys(),
      })),
    );
    await app
      .getByText("Connected", { exact: true })
      .waitFor({ state: "attached" });
    await app.waitForFunction(
      () => !!navigator.serviceWorker.controller,
      null,
      { timeout: 15000 },
    );
    await app.close();
    await c.setOffline(true);
    const next = c.waitForEvent("page", { timeout: 20000 });
    await browser.send("PWA.launch", { manifestId });
    const offline = await next;
    await offline
      .getByText("LAST SCORE", { exact: true })
      .waitFor({ timeout: 10000 });
    await offline
      .getByRole("button", { name: "Scorecard", exact: true })
      .click();
    await offline.getByText("Batter").first().waitFor();
    console.log("PWA launch and offline scorecard passed");
  } finally {
    if (installed) await browser.send("PWA.uninstall", { manifestId });
  }
} finally {
  await c.close();
  await rm(dir, { recursive: true, force: true });
}
