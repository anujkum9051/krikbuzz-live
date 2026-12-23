import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 150));
  });
  await p.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        this.onresult({ results: [[{ transcript: "How many wickets?" }]] });
      }
    };
  });
  await p.goto(process.env.UI_URL || "http://localhost:5188");
  await p.getByText("Connected", { exact: true }).waitFor({ timeout: 15000 });
  await p.getByText("Mumbai Tide", { exact: false }).first().waitFor();

  await p.getByRole("button", { name: "Scorecard" }).click();
  await p.getByText("Batter").first().waitFor();
  await p.getByRole("button", { name: "Sign in" }).click();
  await p.getByText("New here?", { exact: false }).click();
  await p.getByLabel("Email").fill(crypto.randomUUID() + "@example.test");
  await p.getByLabel("Password").fill(crypto.randomUUID());
  await p.getByLabel("Display name").fill("UI test");
  await p.getByText("Create account").click();
  await p.getByText("Sign out").waitFor();
  await p.getByRole("button", { name: "Dictate question" }).click();
  if (
    (await p.getByLabel("Question", { exact: true }).inputValue()) !==
    "How many wickets?"
  )
    throw Error("Voice UI failed");
  console.log("Simulated voice callback passed");
  await p.getByText("Top scorer?").click();
  await p.getByLabel("Ask", { exact: true }).click();
  await p.locator("#ask").getByText(/Factual fallback|Groq · verified facts/).waitFor();
  await p.setViewportSize({ width: 375, height: 812 });

  if ((await p.evaluate(() => document.documentElement.scrollWidth)) > 375)
    throw Error("Mobile overflow");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.context().setOffline(true);
  await p.reload();
  await p.getByText("LAST SCORE", { exact: false }).waitFor({ timeout: 5000 });
  await p.getByRole("button", { name: "Scorecard" }).click();
  await p.getByText("Batter").first().waitFor();
  console.log("offline card OK");
} finally {
  await browser.close();
}
