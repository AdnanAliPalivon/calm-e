import { expect, test, type Page } from "@playwright/test";

async function onboard(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByLabel("Your name").fill("Sam");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Search a city").fill("Seattle");
  await page.getByRole("option", { name: /Seattle, Washington/ }).click();
  await expect(page.getByText(/Sunrise \d\d:\d\d · sunset \d\d:\d\d/)).toBeVisible();
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: /Citrine/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open Today" }).click();
  await expect(page.getByRole("heading", { name: /^Good (morning|afternoon|evening|night), Sam$/ })).toBeVisible();
}

test("set up, plan a session, run the timer, and keep it after a reload", async ({ page }) => {
  await onboard(page);
  await expect(page.locator(".ce")).toHaveAttribute("data-theme", "citrine");
  await page.getByRole("button", { name: /^Open session, 19:00 to 19:25/ }).click();
  await page.getByRole("button", { name: "Guitar" }).click();
  await expect(page.getByRole("button", { name: /^Guitar session, 19:00 to 19:25/ })).toBeVisible();
  await expect(page.getByText("25:00")).toHaveCount(0);
  await page.getByRole("button", { name: /^Guitar session, 19:00/ }).click();
  await page.getByRole("button", { name: /^Start / }).click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible();
  await page.getByLabel("Add a to-do").fill("Pack crampons");
  await page.getByLabel("Add a to-do").press("Enter");
  await page.reload();
  await expect(page.getByRole("button", { name: /^Guitar session, 19:00/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible();
  await expect(page.getByText("Pack crampons")).toBeVisible();
});

test("the dial guide explains the sky with times", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "What the dial shows" }).click();
  const guide = page.getByRole("dialog", { name: "The dial" });
  await expect(guide.getByText("Deep twilight")).toBeVisible();
  await expect(guide.getByText(/Seattle/).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(guide).toBeHidden();
});

test("settings switch the theme for every screen", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("radio", { name: /Glass/ }).click();
  await expect(page.locator(".ce")).toHaveAttribute("data-theme", "glass");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("link", { name: "Peaks" }).click();
  await expect(page.locator(".ce")).toHaveAttribute("data-theme", "glass");
});

test("peaks count the days", async ({ page }) => {
  await onboard(page);
  await page.getByRole("link", { name: "Peaks" }).click();
  await page.getByRole("button", { name: "Add a peak" }).first().click();
  await page.getByLabel("Name").fill("Mt. Rainier");
  await page.getByLabel("Date").fill("2027-07-11");
  await page.getByRole("button", { name: "Add peak" }).click();
  await expect(page.getByRole("button", { name: "Mt. Rainier. Rename" })).toBeVisible();
  await expect(page.getByText(/days to go/)).toBeVisible();
  await expect(page.getByRole("img", { name: /1 trail from today: Mt. Rainier, 0 of \d+ days worked/ })).toBeVisible();
  await page.getByRole("button", { name: "Worked on Mt. Rainier today" }).click();
  await expect(page.getByRole("img", { name: /Mt. Rainier, 1 of \d+ days worked/ })).toBeVisible();
  await page.getByRole("button", { name: "Peaks settings" }).click();
  await page.getByRole("radio", { name: /Trail map/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("img", { name: /1 trail from today: Mt. Rainier/ })).toBeVisible();
  await page.getByRole("button", { name: "Peaks settings" }).click();
  await page.getByRole("radio", { name: /Ascent/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("img", { name: /^Mt. Rainier: a trail up a mountain/ })).toBeVisible();
});

test("debrief saves a journal page with mood and energy", async ({ page }) => {
  await onboard(page);
  await page.getByRole("link", { name: "Debrief" }).click();
  await page.getByRole("slider", { name: "Mood" }).fill("4");
  await page.getByRole("slider", { name: "Energy" }).fill("4");
  await expect(page.getByText(/A good day, and you feel it/)).toBeVisible();
  await page.getByLabel("What stood out today?").fill("Long run in the rain, felt strong on the hills.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/^Saved\./)).toBeVisible();
  await expect(page.locator("summary").getByText("Long run in the rain")).toBeVisible();
  await page.getByRole("button", { name: /: 1 page, mood good/ }).click();
  const day = page.getByRole("dialog");
  await expect(day.getByText("Long run in the rain, felt strong on the hills.")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("group", { name: "Journal history view" }).getByRole("button", { name: "Dial" }).click();
  await expect(page.getByText(/^page · 9 weeks$/)).toBeVisible();
});

test("planned beads are marked done or missed on the session cards", async ({ page }) => {
  await onboard(page);
  for (const [t, act] of [["19:00", "Run"], ["19:30", "Guitar"]]) {
    await page.getByRole("button", { name: new RegExp(`^Open session, ${t} to`) }).click();
    await page.getByRole("group", { name: "Activity for this session" }).getByRole("button", { name: act }).click();
  }
  const run = page.getByRole("group", { name: "Run at 19:00" });
  await run.getByRole("button", { name: "Done" }).click();
  await page.getByRole("group", { name: "Guitar at 19:30" }).getByRole("button", { name: "Missed" }).click();
  await expect(page.getByText("Sessions · 1 done · 1 missed of 2")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Run session, 19:00 to 19:25, done/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Guitar session, 19:30 to 19:55, missed/ })).toBeVisible();
  await page.getByRole("button", { name: "Play history" }).click();
  const sheet = page.getByRole("dialog", { name: "Play history" });
  await expect(sheet.getByText("Today · 1 of 2 done")).toBeVisible();
  await expect(sheet.getByText("Missed", { exact: true }).last()).toBeVisible();
  await expect(sheet.getByRole("checkbox")).toHaveCount(0);
});

test("a finished session makes the app glow", async ({ page }) => {
  await page.clock.install();
  await onboard(page);
  await page.getByRole("button", { name: /^Start / }).click();
  await page.clock.fastForward("25:05");
  await expect(page.getByRole("alertdialog", { name: /25 minutes done/ })).toBeVisible();
  await expect(page.locator(".finish-glow")).toBeVisible();
  await page.getByRole("button", { name: "Take a break" }).click();
  await expect(page.locator(".finish-glow")).toHaveCount(0);
});

test("sleep, work and play always add up to 24 hours", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByText(/= 24 h$/)).toBeVisible();
  const bed = page.getByRole("slider", { name: "Sleep: Bedtime" });
  await bed.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("slider", { name: "Play: Bedtime" })).toHaveAttribute("aria-valuetext", (await bed.getAttribute("aria-valuetext"))!);
  const play = page.getByRole("slider", { name: "Play: Play starts" });
  await play.focus();
  for (let i = 0; i < 200; i++) await page.keyboard.press("ArrowRight");
  const sum = await page.getByRole("img", { name: /: 24 hours$/ }).getAttribute("aria-label");
  const parts = /Sleep (.+), work (.+), play (.+): 24 hours/.exec(sum!)!.slice(1);
  const mins = (t: string) => Number(/(\d+) h/.exec(t)?.[1] ?? 0) * 60 + Number(/(\d+) min/.exec(t)?.[1] ?? 0);
  expect(parts.reduce((a, t) => a + mins(t), 0)).toBe(1440);
  expect(parts[2]).toBe("30 min");
});
