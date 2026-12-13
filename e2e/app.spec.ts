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
});

test("debrief saves a journal page with mood and energy", async ({ page }) => {
  await onboard(page);
  await page.getByRole("link", { name: "Debrief" }).click();
  await page.getByRole("group", { name: "Mood" }).getByRole("button", { name: "Good" }).click();
  await page.getByRole("group", { name: "Energy" }).getByRole("button", { name: "Strong" }).click();
  await expect(page.getByText(/A good day, and you feel it/)).toBeVisible();
  await page.getByLabel("What stood out today?").fill("Long run in the rain, felt strong on the hills.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/^Saved\./)).toBeVisible();
  await expect(page.locator("summary").getByText("Long run in the rain")).toBeVisible();
});
