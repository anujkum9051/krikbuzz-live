import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";

// Use the isolated QA server. Never write test messages to the public demo.
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const sessions = await Promise.all([browser.newContext(), browser.newContext()]);
  const pages = await Promise.all(sessions.map((s) => s.newPage()));
  const frames = [[], []];
  await Promise.all(pages.map(async (page, i) => {
    page.on("websocket", socket => socket.on("framereceived", ({ payload }) => {
      const event = JSON.parse(String(payload));
      if (event.type === "chat") frames[i].push(event.message.id);
    }));
    await page.goto("http://localhost:5196/");
    await page.getByText("Connected", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByText(/New here/).click();
    await page.getByLabel("Email").fill(randomUUID() + "@example.test");
    await page.getByLabel("Password", {exact:true}).fill(randomUUID());
    await page.getByLabel("Display name").fill("Fan " + (i+1));
    await page.getByText("Create account", {exact:true}).click();
    await page.getByText("Sign out").waitFor();
  }));
  for (const sender of pages) {
    const message = "Nice over " + randomUUID().slice(0,8);
    await sender.getByLabel("Message",{exact:true}).fill(message);
    const sent = sender.waitForResponse(r => r.url().endsWith("/chat") && r.request().method()==="POST");
    await sender.getByRole("button",{name:"Send message"}).click();
    const response = await sent;
    assert.equal(response.status(),200);
    const {id} = await response.json();
    assert.ok(id);
    for (const [i,page] of pages.entries()) {
      const shown = page.getByText(message,{exact:true});
      await shown.waitFor({timeout:5000});
      assert.equal(await shown.count(),1);
      assert.equal(frames[i].filter(x=>x===id).length,1);
    }
  }
  console.log("Two isolated Chrome sessions, both directions, one WebSocket frame and UI message per session passed");
} finally {
  await browser.close();
}
