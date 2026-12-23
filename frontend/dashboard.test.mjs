// Run against the local test instance only. Creates a fan and submits a points-only prediction.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(
  new URL("../tests/package.json", import.meta.url),
)("playwright");
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", () => errors.push("page error"));
  const button = (name) => p.getByRole("button", { name, exact: true });
  const email = crypto.randomUUID() + "@example.test",
    pass = crypto.randomUUID();
  async function auth(create) {
    await button("Sign in").click();
    if (create) {
      await p.getByText("New here?", { exact: false }).click();
      await p.getByLabel("Display name").fill("UI test");
    }
    await p.getByLabel("Email").fill(email);
    await p.getByLabel("Password").fill(pass);
    await p
      .locator("dialog button[type=submit],dialog form button:not([type])")
      .click();
    await button("Sign out").waitFor();
  }
  const history = p
    .waitForResponse(
      (r) => r.url().includes("/demo/chat") && r.request().method() === "GET",
      { timeout: 15000 },
    )
    .then(
      (r) => r.status(),
      () => null,
    );
  await p.goto(process.env.UI_URL || "http://localhost:5188");
  await p.getByText("Connected", { exact: true }).waitFor();
  await auth(true);
  await button("Sign out").click();
  await auth(false);
  console.log(
    "Registration, sign out, login passed. Chat history HTTP",
    await history,
  );
  const input = p.getByLabel("Message", { exact: true });
  await input.fill(" ");
  assert.equal(await button("Send message").isEnabled(), false);
  await input.fill("Test draft");
  assert(await button("Send message").isEnabled());
  await input.fill("");
  await button("Top scorer?").click();
  const reply = p.waitForResponse(
    (r) => r.url().endsWith("/ask") && r.request().method() === "POST",
  );
  await button("Ask").click();
  const response = await reply;
  console.log("Ask HTTP", response.status());
  assert(response.ok());
  const { answer, source } = await response.json();
  assert(answer?.length);
  await p.locator("#ask").getByText(answer, { exact: false }).first().waitFor();
  await p
    .locator("#ask")
    .getByText(source === "groq" ? /Groq/ : /Factual fallback/)
    .waitFor();
  console.log("Rendered answer and source", source);
  const pick = p.locator("#predict [aria-pressed]").first();
  await pick.click({ timeout: 50000 });
  const posted = p.waitForResponse(
    (r) => r.url().endsWith("/predictions") && r.request().method() === "POST",
  );
  await button("Lock prediction").click();
  assert((await posted).ok());
  await button("Prediction locked").waitFor({ timeout: 3000 });
  console.log("Prediction accepted and locked");
  for (const width of [320, 375, 768, 912, 1024, 1440]) {
    await p.setViewportSize({ width, height: 812 });
    for (const name of ["Insights", "Scorecard", "Commentary"]) {
      await button(name).click();
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + " " + name,
      );
    }
  }
  console.log(
    "Layout passed, Groq commentary rows",
    await p.getByText("Groq AI", { exact: true }).count(),
  );
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.context().setOffline(true);
  await p.reload();
  await p.getByText("LAST SCORE", { exact: true }).waitFor({ timeout: 5000 });
  await button("Scorecard").click();
  await p.getByText("Batter").first().waitFor();
  assert.equal(errors.length, 0);
  console.log("Offline scorecard passed, no page errors");
} finally {
  await browser.close();
}
