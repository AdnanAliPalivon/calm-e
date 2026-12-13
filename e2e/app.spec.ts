import { expect, test, type Page } from "@playwright/test";

async function onboard(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Get started" }).click();
  await page.getByLabel("Search a city").fill("Seattle");
  await page.getByRole("option", { name: /Seattle, Washington/ }).click();
  await expect(page.getByText(/Sunrise \d\d:\d\d · sunset \d\d:\d\d/)).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: /Citrine/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open Today" }).click();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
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
  await expect(page.getByRole("img", { name: /1 trail from today: Mt. Rainier/ })).toBeVisible();
  await page.getByRole("button", { name: "Trail map" }).click();
  await expect(page.getByRole("img", { name: /1 trail from today: Mt. Rainier/ })).toBeVisible();
  await page.getByRole("button", { name: "Ascent" }).click();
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

test("a planned bead can be ticked off and shows in play history", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: /^Open session, 19:00 to 19:25/ }).click();
  await page.getByRole("button", { name: "Run" }).click();
  await page.getByRole("button", { name: "Mark as done" }).click();
  await expect(page.getByRole("button", { name: /^Run session, 19:00 to 19:25, done/ })).toBeVisible();
  await page.getByRole("button", { name: "Play history" }).click();
  const sheet = page.getByRole("dialog", { name: "Play history" });
  await expect(sheet.getByText("Today · 1 of 1 done")).toBeVisible();
  await sheet.getByRole("checkbox", { name: "Run at 19:00 done" }).click();
  await expect(sheet.getByText("Today · 0 of 1 done")).toBeVisible();
  await sheet.getByRole("group", { name: "View" }).getByRole("button", { name: "Blocks" }).click();
  await expect(sheet.getByRole("button", { name: /: 0 of 1 done/ })).toBeVisible();
});

test("sleep and play are set with two-handle sliders", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Edit" }).click();
  const bed = page.getByRole("slider", { name: "Sleep starts" });
  const before = await bed.getAttribute("aria-valuetext");
  await bed.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  expect(await bed.getAttribute("aria-valuetext")).not.toBe(before);
  const playEnd = page.getByRole("slider", { name: "Play ends" });
  await playEnd.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(playEnd).toHaveAttribute("aria-valuetext", /\d\d:\d\d/);
});
