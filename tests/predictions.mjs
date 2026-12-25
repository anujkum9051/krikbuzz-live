// Disposable local simulator only. Two desktop tabs and an isolated mobile login.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
const base = "http://127.0.0.1:18085/api/",
  demo = "matches/demo/";
const ui = "http://localhost:5196";
async function api(path, body, token, status = 200) {
  const res = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body && JSON.stringify(body),
  });
  assert.equal(res.status, status, path);
  if (status === 200) return res.json();
}
const admin = (
  await api("auth/login", {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  })
).token;
const command = (action) => api(demo + "simulate", { action }, admin);
const user = {
  name: "Test fan",
  email: randomUUID() + "@example.test",
  password: randomUUID(),
};
const session = await api("auth/signup", user);
const other = await api("auth/signup", {
  ...user,
  email: randomUUID() + "@example.test",
});
const history = () => api(demo + "predictions", null, session.token);
await api(demo + "predictions", null, null, 401);
const browser = await chromium.launch({ channel: "chrome" });
try {
  let g = await command("pause");
  const step = async () => (g = await command("step"));
  while (
    !g.predictionWindow ||
    g.predictionWindow.over > 16 ||
    g.innings === 2 ||
    g.first.wickets > 5
  )
    await step();
  const start = g.predictionWindow;
  const desktop = await browser.newContext();
  const mobile = await browser.newContext({
    viewport: { width: 375, height: 810 },
    isMobile: true,
  });
  const pages = await Promise.all([
    desktop.newPage(),
    desktop.newPage(),
    mobile.newPage(),
  ]);
  const errors = [];
  await Promise.all(
    pages.map(async (p) => {
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(ui);
      await p.getByRole("button", { name: "Sign in", exact: true }).click();
      await p.getByLabel("Email").fill(user.email);
      await p.getByLabel("Password", { exact: true }).fill(user.password);
      await p.locator("dialog form button.primary").click();
      await p.locator("dialog").waitFor({ state: "hidden" });
      await p.locator("#predict .question").waitFor();
    }),
  );
  const [one, two, phone] = pages;
  const lock = async (p, i) => {
    await p.locator("#predict .picks button").nth(i).click();
    await p.getByRole("button", { name: "Lock prediction" }).click();
  };
  const locked = (p) =>
    p
      .getByText("Prediction locked", { exact: true })
      .waitFor({ timeout: 12000 });
  await lock(one, 1);
  await Promise.all(pages.map(locked));
  assert.deepEqual(
    (await api(demo + "predictions", null, other.token)).predictions,
    [],
  );
  await api(
    demo + "predictions",
    { ...start, bucket: "11+" },
    session.token,
    409,
  );
  console.log(
    "Three views locked from one submission, private history and duplicate protection passed",
  );
  await mobile.setOffline(true);
  while (g.predictionWindow.over === start.over) await step();
  await api(
    demo + "predictions",
    { ...start, bucket: "6-10" },
    other.token,
    409,
  );
  await two
    .locator("#predict .question")
    .getByText("over " + (start.over + 1), { exact: true })
    .waitFor();
  await lock(two, 2);
  await locked(one);
  assert.equal(
    (await history()).predictions.filter((x) => x.points === null).length,
    2,
  );
  await mobile.setOffline(false);
  await phone.reload();
  await locked(phone);
  assert(
    (await phone.locator("#predict .question").textContent()).includes(
      "over " + (start.over + 1) + "?",
    ),
  );
  assert.equal(await phone.getByText("Pending", { exact: true }).count(), 2);
  console.log(
    "Late rejected, next pick accepted while previous pending, mobile reconnect passed",
  );
  while (!g.first.done && g.first.legal < start.over * 6) await step();
  const expected = g.first.overRuns >= 6 && g.first.overRuns <= 10 ? 10 : 3;
  await new Promise((resolve) => setTimeout(resolve, 400));
  const p = (await history()).predictions.find((x) => x.over === start.over);
  assert.equal(p.points, expected);
  assert.equal(p.runs, g.first.overRuns);
  await Promise.all(
    pages.map(async (view) => {
      await view
        .getByText(
          expected === 10 ? "Correct · +10 pts" : "Adjacent · +3 pts",
          {
            exact: true,
          },
        )
        .waitFor();
      assert.equal(await view.getByText("Pending", { exact: true }).count(), 1);
      await view
        .locator("#leaders li")
        .filter({ hasText: "Test fan" })
        .filter({ hasText: "You" })
        .getByText(expected + " pts", { exact: true })
        .waitFor({ timeout: 6000 });
      assert(
        await view.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }),
  );
  assert.equal(
    (await api(demo + "leaderboard")).find((x) => x._id === session.user.id)
      .points,
    expected,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Automatic settlement, actual run total, earned points, standings and narrow layout passed",
  );
} finally {
  await command("resume");
  await browser.close();
}
