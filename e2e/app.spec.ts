import { expect, test, type Page } from "@playwright/test";

/** Open Settings at one of its pages. */
async function settings(page: Page, section: string) {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("list", { name: "Settings sections" }).getByRole("listitem", { name: new RegExp(`^${section}:`) }).click();
}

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
  await page.getByRole("button", { name: "Not now" }).click();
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
  await settings(page, "Look");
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
  await page.locator("#peak-name").fill("Mt. Rainier");
  await page.getByLabel("Date", { exact: true }).fill("2027-07-11");
  await page.getByRole("button", { name: "Add peak" }).click();
  await expect(page.getByRole("button", { name: "Edit Mt. Rainier" }).first()).toBeVisible();
  await expect(page.getByText(/days to go/)).toBeVisible();
  await expect(page.getByRole("img", { name: /1 trail from today: Mt. Rainier, 0 of \d+ days worked/ })).toBeVisible();
  await page.getByRole("button", { name: "Worked on Mt. Rainier today" }).click();
  await expect(page.getByRole("img", { name: /Mt. Rainier, 1 of \d+ days worked/ })).toBeVisible();
  await settings(page, "Look");
  await page.getByRole("radio", { name: /Trail map/ }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("img", { name: /1 trail from today: Mt. Rainier/ })).toBeVisible();
  await settings(page, "Look");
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
  await expect(page.getByRole("list", { name: "Recent pages" }).getByText("Long run in the rain")).toBeVisible();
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
  await settings(page, "Your day");
  const sum = page.getByRole("img", { name: /: 24 hours$/ });
  const total = async () => {
    const parts = /Sleep (.+), work (.+), play (.+): 24 hours/.exec((await sum.getAttribute("aria-label"))!)!.slice(1);
    const mins = (t: string) => Number(/(\d+) h/.exec(t)?.[1] ?? 0) * 60 + Number(/(\d+) min/.exec(t)?.[1] ?? 0);
    return parts.map(mins);
  };
  // bedtime before midnight
  await page.getByLabel("Sleep", { exact: true }).fill("540");
  await expect(page.getByText("Bed 21:00 → wake 06:00")).toBeVisible();
  expect((await total()).reduce((a, b) => a + b)).toBe(1440);
  // work takes all it can: play keeps 30 minutes
  await page.getByLabel("Work", { exact: true }).fill("1440");
  expect((await total())[2]).toBe(30);
  // wake-up moves the whole day
  await page.getByLabel("Wake up", { exact: true }).fill("420");
  await expect(page.getByText("Bed 22:00 → wake 07:00")).toBeVisible();
  // work beads can be turned on right here
  const sw = page.getByRole("switch", { name: "Beads in work time" });
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
});

test("the name can be typed in Settings, letter by letter", async ({ page }) => {
  await onboard(page);
  await settings(page, "You and your greeting");
  const f = page.getByLabel("Name", { exact: true });
  await f.click();
  await f.evaluate((i: HTMLInputElement) => i.setSelectionRange(i.value.length, i.value.length));
  await page.keyboard.type(" Lee", { delay: 30 });
  await expect(f).toHaveValue("Sam Lee");
  await expect(f).toBeFocused();
});

test("dictation shows words live and survives pause and resume", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.__recs = [];
    w.webkitSpeechRecognition = class {
      onresult: any; onend: any; onerror: any;
      constructor() { w.__recs.push(this); }
      start() {}
      stop() { setTimeout(() => this.onend?.(), 150); }
      abort() { setTimeout(() => this.onend?.(), 150); }
    };
    w.SpeechRecognition = w.webkitSpeechRecognition;
    w.__say = (parts: [string, boolean][]) => {
      const r = w.__recs[w.__recs.length - 1];
      const results = parts.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: f }));
      r.onresult({ resultIndex: 0, results });
    };
  });
  await onboard(page);
  await page.getByRole("link", { name: "Debrief" }).click();
  const page_ = page.getByLabel(/What stood out today/);
  await page.getByRole("button", { name: "Dictate" }).click();
  await page.evaluate(() => (window as any).__say([["I climbed", false]]));
  await expect(page_).toHaveValue("I climbed");
  await page.evaluate(() => (window as any).__say([["I climbed the ridge", true]]));
  await page.getByRole("button", { name: "Pause dictation" }).click({ force: true }); // it pulses while listening
  await page.getByRole("button", { name: "Dictate" }).click();
  await page.waitForTimeout(400);
  await expect(page.getByRole("button", { name: "Pause dictation" })).toBeVisible();
  await page.evaluate(() => (window as any).__say([["then rested", false]]));
  await expect(page_).toHaveValue("I climbed the ridge then rested");
  // Safari ends a session by itself after a pause in speech: dictation carries on.
  await page.evaluate(() => (window as any).__say([["then rested", true]]));
  await page.evaluate(() => { const w = window as any; w.__recs[w.__recs.length - 1].onend(); });
  await expect(page.getByRole("button", { name: "Pause dictation" })).toBeVisible();
  await page.evaluate(() => (window as any).__say([["and slept", false]]));
  await expect(page_).toHaveValue("I climbed the ridge then rested and slept");
});

test("the moon shows only when it is up and the sky is dark", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-14T02:00:00Z") }); // 18:00 in Seattle, crescent still up
  await onboard(page);
  await expect(page.getByRole("group", { name: /^24-hour dial/ })).toHaveAttribute("aria-label", /Moon: waxing crescent, \d+% lit\./);
  await page.clock.setFixedTime(new Date("2026-12-13T20:40:00Z")); // midday
  await page.reload();
  await expect(page.getByRole("group", { name: /^24-hour dial/ })).not.toHaveAttribute("aria-label", /Moon:/);
});

test("bead activities can be renamed, deleted and added in Settings", async ({ page }) => {
  await onboard(page);
  await settings(page, "Your day");
  const list = page.getByRole("list", { name: "Bead activities" });
  await list.getByLabel("Rename Clinic").fill("Ward round");
  await list.getByLabel("Rename Ward round").or(list.getByLabel("Rename Clinic")).press("Enter");
  await list.getByRole("button", { name: "Delete Study" }).click();
  await list.getByRole("button", { name: "Delete", exact: true }).click();
  await list.getByLabel("New activity name").fill("Spanish");
  await list.getByRole("button", { name: "Add" }).click();
  await page.getByRole("button", { name: "Done" }).first().click();
  await page.getByRole("button", { name: /^Open session, 19:00 to/ }).click();
  const chips = page.getByRole("group", { name: "Activity for this session" });
  await expect(chips.getByRole("button", { name: "Ward round" })).toBeVisible();
  await expect(chips.getByRole("button", { name: "Spanish" })).toBeVisible();
  await expect(chips.getByRole("button", { name: "Study" })).toHaveCount(0);
});

test("a peak's dates can be changed", async ({ page }) => {
  await onboard(page);
  await page.getByRole("link", { name: "Peaks" }).click();
  await page.getByRole("button", { name: "Add a peak" }).first().click();
  await page.locator("#peak-name").fill("Spring marathon");
  await page.getByLabel("Date", { exact: true }).fill("2031-04-20");
  await page.getByRole("button", { name: "Add peak" }).click();
  await expect(page.getByText(/^20 Apr 2031/).first()).toBeVisible();
  await page.getByRole("button", { name: "Edit Spring marathon" }).first().click();
  const sheet = page.getByRole("dialog", { name: "Edit peak" });
  await sheet.getByLabel("Peak name").fill("Boston marathon");
  await sheet.getByLabel("Peak name").press("Enter");
  await sheet.getByLabel("Peak date").fill("2031-05-18");
  await sheet.getByLabel("Start date").fill("2030-01-01");
  await expect(sheet.getByText(/^\d+ days on the trail/)).toBeVisible();
  await sheet.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText(/^18 May 2031/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit Boston marathon" }).first()).toBeVisible();
});

test("the greeting can be my own words, and Wakhi words replace English ones", async ({ page }) => {
  await onboard(page);
  await settings(page, "You and your greeting");
  await page.getByRole("radio", { name: "In my own words" }).click();
  const words = page.getByLabel("Greeting words");
  await expect(words).toBeFocused();
  await expect(words).toHaveValue("");
  await expect(words).toHaveAttribute("placeholder", /Subha khair/);
  await words.fill("Welcome back");
  await page.getByRole("button", { name: "‹ Settings" }).click();
  await page.getByRole("listitem", { name: /^Language:/ }).click();
  await page.getByRole("radio", { name: /Wakhi/ }).click();
  await page.getByLabel("Wakhi for Peaks").fill("Test-peaks");
  await page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back, Sam" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Test-peaks" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Debrief" })).toBeVisible();
});

test("only three recent pages show until the handle is pulled", async ({ page }) => {
  await onboard(page);
  await page.getByRole("link", { name: "Debrief" }).click();
  for (const h of ["One", "Two", "Three", "Four", "Five"]) {
    await page.getByLabel("Heading").fill(h);
    await page.getByRole("button", { name: "Save" }).click();
  }
  const list = page.getByRole("list", { name: "Recent pages" });
  await expect(list.getByRole("listitem").filter({ visible: true })).toHaveCount(3);
  await expect(list.getByRole("listitem").first()).toContainText("Five");
  await page.getByRole("button", { name: "Pull down for 2 more" }).click();
  await expect(list.getByRole("listitem").filter({ visible: true })).toHaveCount(5);
});

test("ticking a peak linked to an activity marks its bead done on the dial", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: /^Open session, 19:00 to/ }).click();
  await page.getByRole("group", { name: "Activity for this session" }).getByRole("button", { name: "Run" }).click();
  await page.getByRole("link", { name: "Peaks" }).click();
  await page.getByRole("button", { name: "Add a peak" }).first().click();
  await page.locator("#peak-name").fill("Spring marathon");
  await page.getByLabel("Date", { exact: true }).fill("2031-04-20");
  await page.getByRole("group", { name: "Linked activity" }).getByRole("button", { name: "Run" }).click();
  await page.getByRole("button", { name: "Add peak" }).click();
  await page.getByRole("button", { name: "Worked on Spring marathon today" }).first().click();
  await expect(page.getByRole("button", { name: "Worked on Spring marathon today" }).first()).toContainText("Done today · Run bead");
  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByRole("button", { name: /^Run session, 19:00 to 19:25, done/ })).toBeVisible();
  await expect(page.getByText("Sessions · 1 done of 1")).toBeVisible();
});

test("tapping a recent page opens just that page", async ({ page }) => {
  await onboard(page);
  await page.getByRole("link", { name: "Debrief" }).click();
  await page.getByRole("slider", { name: "Mood" }).fill("4");
  await page.getByRole("slider", { name: "Energy" }).fill("2");
  await page.getByLabel("Heading").fill("Ridge run");
  await page.getByLabel("What stood out today?").fill("Cold wind, good legs.");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByLabel("Heading").fill("Second page");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("list", { name: "Recent pages" }).getByRole("listitem", { name: /^Ridge run/ }).click();
  const sheet = page.getByRole("dialog", { name: "Today" });
  await expect(sheet.getByRole("heading", { name: "Ridge run" })).toBeVisible();
  await expect(sheet.getByText("Cold wind, good legs.")).toBeVisible();
  await expect(sheet.getByText("Mood: Good")).toBeVisible();
  await expect(sheet.getByText("Energy: Low")).toBeVisible();
  await expect(sheet.getByText("Second page")).toHaveCount(0);
});

const typePin = async (page: Page, pin: string) => { for (const d of pin) await page.getByRole("button", { name: d, exact: true }).click(); };

test("a passcode locks the journal, encrypted, and opens with the right digits", async ({ page }) => {
  await onboard(page);
  await page.getByRole("link", { name: "Debrief" }).click();
  await page.getByLabel("Heading").fill("Synthetic secret page");
  await page.getByRole("button", { name: "Save" }).click();
  await settings(page, "Privacy");
  await page.getByRole("button", { name: "Turn on passcode" }).click();
  await typePin(page, "4826");
  await typePin(page, "4826");
  await page.getByRole("radio", { name: "In which town did you grow up?" }).click();
  await page.getByLabel("Answer", { exact: true }).fill("Testville");
  await page.getByRole("button", { name: "Turn on passcode" }).click();
  await expect(page.getByText("Passcode on. Your journal is now encrypted on this device.")).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem("calme:v1") ?? "");
  expect(stored).toContain("calmeVault");
  expect(stored).not.toContain("Synthetic secret page");
  expect(stored).not.toContain("Sam");
  await page.reload();
  await expect(page.getByRole("main", { name: "Calm-e is locked" })).toBeVisible();
  await typePin(page, "1111");
  await expect(page.getByText("Wrong passcode.")).toBeVisible();
  await typePin(page, "4826");
  await expect(page.getByRole("list", { name: "Recent pages" }).getByText("Synthetic secret page")).toBeVisible();
});

test("a forgotten passcode: the answer opens it, then a new passcode is set", async ({ page }) => {
  await onboard(page);
  await settings(page, "Privacy");
  await page.getByRole("button", { name: "Turn on passcode" }).click();
  await typePin(page, "4826");
  await typePin(page, "4826");
  await page.getByLabel("Answer", { exact: true }).fill("Hill Road School");
  await page.getByRole("button", { name: "Turn on passcode" }).click();
  await page.getByRole("button", { name: "Lock now" }).click();
  await expect(page.getByRole("main", { name: "Calm-e is locked" })).toBeVisible();
  await page.getByRole("button", { name: "Forgot passcode?" }).click();
  await expect(page.getByText("What was the name of your first school?")).toBeVisible();
  await page.getByLabel("Your answer").fill("valley school");
  await page.getByRole("button", { name: "Open my journal" }).click();
  await expect(page.getByText("That answer doesn’t match.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Erase and start over…" })).toBeVisible();
  await page.getByLabel("Your answer").fill("  hill road SCHOOL ");
  await page.getByRole("button", { name: "Open my journal" }).click();
  await expect(page.getByRole("heading", { name: "Set a new passcode" })).toBeVisible();
  await typePin(page, "7310");
  await typePin(page, "7310");
  await expect(page.getByRole("heading", { name: /, Sam$/ })).toBeVisible();
  await page.reload();
  await typePin(page, "4826");
  await expect(page.getByText("Wrong passcode.")).toBeVisible();
  await typePin(page, "7310");
  await expect(page.getByRole("heading", { name: /, Sam$/ })).toBeVisible();
});

test("an encrypted backup moves the journal to a new phone", async ({ page, browser }) => {
  await page.addInitScript(() => { (navigator as any).canShare = undefined; });
  await onboard(page);
  await page.getByRole("link", { name: "Debrief" }).click();
  await page.getByLabel("Heading").fill("Synthetic page to move");
  await page.getByRole("button", { name: "Save" }).click();
  await settings(page, "Privacy");
  await page.getByRole("button", { name: "Turn on passcode" }).click();
  await typePin(page, "4826");
  await typePin(page, "4826");
  await page.getByLabel("Answer", { exact: true }).fill("Testville");
  await page.getByRole("button", { name: "Turn on passcode" }).click();
  await expect(page.getByText("Passcode on. Your journal is now encrypted on this device.")).toBeVisible();
  await page.getByRole("button", { name: "‹ Settings" }).click();
  await page.getByRole("listitem", { name: /^Your data:/ }).click();
  await expect(page.getByText("Never")).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Back up now" }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^calm-e-backup-\d{4}-\d\d-\d\d\.json$/);
  const path = await dl.path();
  const text = (await import("node:fs")).readFileSync(path!, "utf8");
  expect(text).toContain("calmeVault");
  expect(text).not.toContain("Synthetic page to move");
  await expect(page.locator(".sheet.open").getByText("Today", { exact: true })).toBeVisible();

  // the new phone
  const ctx = await browser.newContext();
  const phone = await ctx.newPage();
  await phone.goto("/");
  await expect(phone.getByRole("button", { name: "Moving from another phone?" })).toBeVisible();
  await phone.getByLabel("Backup file").setInputFiles(path!);
  await expect(phone.getByRole("main", { name: "Calm-e is locked" })).toBeVisible();
  await typePin(phone, "4826");
  await phone.getByRole("link", { name: "Debrief" }).click();
  await expect(phone.getByRole("list", { name: "Recent pages" }).getByText("Synthetic page to move")).toBeVisible();
  await ctx.close();
});

test("a daily card asks for a backup until one is saved today", async ({ page }) => {
  await page.addInitScript(() => { (navigator as any).canShare = undefined; });
  await onboard(page);
  await expect(page.getByRole("region", { name: "Daily backup" })).toHaveCount(0);
  await page.getByRole("button", { name: /^Open session, 19:00 to/ }).click();
  await page.getByRole("group", { name: "Activity for this session" }).getByRole("button", { name: "Run" }).click();
  const card = page.getByRole("region", { name: "Daily backup" });
  await expect(card).toBeVisible();
  await Promise.all([page.waitForEvent("download"), card.getByRole("button", { name: "Back up" }).click()]);
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: /, Sam$/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Daily backup" })).toHaveCount(0);
});

test("the page may only talk to its own site", async ({ page }) => {
  await page.goto("/");
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  expect(csp).toContain("connect-src 'self'");
  expect(csp).toContain("script-src 'self'");
  const blocked = await page.evaluate(() => fetch("https://example.com/").then(() => false, () => true));
  expect(blocked).toBe(true);
});

test("settings is a short list; each part opens on its own page and comes back", async ({ page }) => {
  await onboard(page);
  await page.getByRole("button", { name: "Settings" }).click();
  const list = page.getByRole("list", { name: "Settings sections" });
  await expect(list.getByRole("listitem")).toHaveCount(6);
  await list.getByRole("listitem", { name: /^Look:/ }).click();
  await expect(page.getByRole("heading", { name: "Look" })).toBeVisible();
  await expect(page.getByRole("button", { name: "‹ Settings" })).toBeFocused();
  await page.getByRole("button", { name: "‹ Settings" }).click();
  await expect(list.getByRole("listitem", { name: /^Look:/ })).toBeFocused();
});

test("Debrief opens on the writing card; the page type is one picker", async ({ page }) => {
  await onboard(page);
  await page.getByRole("link", { name: "Debrief" }).click();
  const write = page.getByRole("region", { name: "Write a page" });
  const feel = page.getByRole("region", { name: "How are you" });
  expect((await write.boundingBox())!.y).toBeLessThan((await feel.boundingBox())!.y);
  await page.getByLabel("Page type").selectOption("gratitude");
  await expect(write.getByText("Today I’m grateful for…")).toBeVisible();
});

test("a sideways swipe moves between Today, Peaks and Debrief", async ({ page }, info) => {
  test.skip(info.project.name !== "iphone", "touch only");
  await onboard(page);
  const swipe = async (from: number, to: number) => page.evaluate(([a, b]) => {
    const el = document.querySelector("main h1")!;
    const t = (x: number) => ({ identifier: 1, target: el, clientX: x, clientY: 400 });
    const fire = (type: string, touches: object[], changed: object[]) => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { touches, changedTouches: changed }));
    fire("touchstart", [t(a)], [t(a)]);
    fire("touchend", [], [t(b)]);
  }, [from, to]);
  await swipe(320, 80);
  await expect(page).toHaveURL(/#\/peaks$/);
  await swipe(320, 80);
  await expect(page).toHaveURL(/#\/debrief$/);
  await swipe(80, 320);
  await expect(page).toHaveURL(/#\/peaks$/);
});

test("holding a planned bead ticks it done; holding again undoes it", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "mouse hold");
  await onboard(page);
  await page.getByRole("button", { name: /^Open session, 19:00 to/ }).click();
  await page.getByRole("group", { name: "Activity for this session" }).getByRole("button", { name: "Run" }).click();
  const bead = page.getByRole("button", { name: /^Run session, 19:00 to/ });
  const hold = async () => {
    const b = (await bead.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
  };
  const row = page.getByRole("list", { name: "Today’s planned sessions" }).getByRole("listitem").first();
  await hold();
  await expect(page.getByText("Run at 19:00 marked done. Hold again to undo.")).toBeVisible();
  await expect(row.getByText("Done", { exact: true })).toBeVisible();
  await hold();
  await expect(row.getByText("Not marked")).toBeVisible();
});

test("Face ID is the first gate; the passcode opens it when Face ID can't", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "needs Chrome's virtual authenticator");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", ctap2Version: "ctap2_1", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, hasPrf: true, automaticPresenceSimulation: true },
  });
  await onboard(page);
  await settings(page, "Privacy");
  await page.getByRole("button", { name: "Turn on passcode" }).click();
  await typePin(page, "4826");
  await typePin(page, "4826");
  await page.getByLabel("Answer", { exact: true }).fill("Testville");
  await page.getByRole("button", { name: "Turn on passcode" }).click();
  await expect(page.getByRole("heading", { name: "Use Face ID?" })).toBeVisible();
  await page.getByRole("button", { name: "Turn on Face ID" }).click();
  await expect(page.getByRole("switch", { name: /Face ID/ })).toHaveAttribute("aria-checked", "true");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("calme:v1")!).bio?.id)).toBeTruthy();

  // Face ID opens it straight away
  await page.reload();
  await expect(page.getByRole("heading", { name: /, Sam$/ })).toBeVisible();

  // Face ID fails: the passcode is the next gate
  await cdp.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: false });
  await page.reload();
  await expect(page.getByRole("button", { name: "Unlock with Face ID" })).toBeVisible();
  await page.getByRole("button", { name: "Unlock with Face ID" }).click();
  await expect(page.getByText("Face ID didn’t open it. Try again, or use your passcode.")).toBeVisible();
  await page.getByRole("button", { name: "Use passcode" }).click();
  await typePin(page, "4826");
  await expect(page.getByRole("heading", { name: /, Sam$/ })).toBeVisible();
});

test.describe("tap a sky mark on the dial", () => {
  test.use({ timezoneId: "Europe/Skopje" });
  const skopje = async (page: Page, at: string) => {
    await page.clock.install({ time: new Date(at) });
    await page.goto("/");
    await page.getByRole("button", { name: "Get started" }).click();
    await page.getByLabel("Your name").fill("Sam");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Search a city").fill("Skopje");
    await page.getByRole("option").first().click();
    for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Not now" }).click();
    await page.getByRole("button", { name: "Open Today" }).click();
  };
  const tip = (page: Page) => page.locator(".sky-tip");

  test("the moon, sunrise and sunset each say what they are", async ({ page }) => {
    await skopje(page, "2026-12-13T17:00:00Z");
    await page.getByRole("button", { name: "The moon: what is it?" }).click();
    await expect(tip(page)).toHaveText("Waxing crescent18% lit · full moon 24 Dec");
    await page.getByRole("button", { name: "Sunrise: what is it?" }).click();
    await expect(tip(page)).toHaveText("Sunrise 06:53The sun clears the horizon");
    await page.getByRole("button", { name: "Sunset: what is it?" }).click();
    await expect(tip(page)).toHaveText("Sunset 16:03The sun drops below the horizon");
    await page.getByRole("heading", { name: /, Sam$/ }).click();
    await expect(tip(page)).toHaveCount(0);
  });

  test("the star explains there's no moon; beads still answer their own taps", async ({ page }) => {
    await skopje(page, "2026-12-13T21:23:00Z");
    await page.getByRole("button", { name: "Night marker: what is it?" }).click();
    await expect(tip(page)).toHaveText("No moon upBelow the horizon · rises 10:29");
    await page.getByRole("button", { name: /^Open session, 19:00 to/ }).click();
    await expect(page.getByRole("group", { name: "Activity for this session" })).toBeVisible();
  });
});

test.describe("the sleep and work bands are adjusted on the dial itself", () => {
  /** Screen point on the Today dial for a minute of the day at radius r (dial units; the bands sit at 160). */
  const at = async (page: Page, minute: number, r = 160) => {
    const b = (await page.getByRole("group", { name: /^24-hour dial/ }).first().boundingBox())!;
    const k = b.width / 360, t = (minute / 1440 + 0.5) * Math.PI * 2;
    return { x: b.x + (180 + r * Math.sin(t)) * k, y: b.y + (180 - r * Math.cos(t)) * k };
  };
  const drag = async (page: Page, from: number, to: number, hold = 0) => {
    const a = await at(page, from);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    if (hold) await page.waitForTimeout(hold);
    for (let i = 1; i <= 8; i++) { const p = await at(page, from + ((to - from) * i) / 8); await page.mouse.move(p.x, p.y); }
    await page.mouse.up();
  };

  test("shrink sleep from wake-up: free beads appear before work; work stays put", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "mouse hold");
    await onboard(page);
    const sleep = page.getByRole("button", { name: /^Sleep \d\d:\d\d to \d\d:\d\d/ });
    await expect(sleep).toHaveAccessibleName(/^Sleep 22:30 to 06:00, 7 h 30 min\. Press to adjust\./);
    // hold the band at 02:00: it lifts and shows its two ends
    const p = await at(page, 120);
    await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
    await expect(page.getByRole("slider", { name: "Wake-up" })).toHaveAttribute("aria-valuetext", "06:00");
    await expect(page.getByText(/Drag an end of sleep to stretch it/)).toBeVisible();
    // wake-up can't go later: work starts at 06:00
    await drag(page, 360, 420);
    await expect(page.getByRole("slider", { name: "Wake-up" })).toHaveAttribute("aria-valuetext", "06:00");
    // shrink: wake-up from 06:00 to 05:00
    await drag(page, 360, 300);
    await expect(page.getByRole("slider", { name: "Wake-up" })).toHaveAttribute("aria-valuetext", "05:00");
    await expect(page.getByRole("slider", { name: "Bedtime" })).toHaveAttribute("aria-valuetext", "22:30");
    // put it down: an hour of beads before work, and work still starts at 06:00
    await page.getByRole("button", { name: /timer, 25 min left\. Start\./ }).click();
    await expect(page.getByRole("slider", { name: "Wake-up" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /timer, 25 min left\. Start\./ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Open session, 05:00 to/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Open session, 05:30 to/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Work 06:00 to 17:30/ })).toBeVisible();
    // lift it again and move it whole an hour later, into that free time
    const q = await at(page, 60);
    await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up();
    await drag(page, 105, 165);
    await expect(page.getByRole("slider", { name: "Bedtime" })).toHaveAttribute("aria-valuetext", "23:30");
    await expect(page.getByRole("slider", { name: "Wake-up" })).toHaveAttribute("aria-valuetext", "06:00");
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(sleep).toHaveAccessibleName(/^Sleep 23:30 to 06:00, 6 h 30 min/);
    await settings(page, "Your day");
    await expect(page.getByText("Bed 23:30 → wake 06:00")).toBeVisible();
  });

  test("tap the lifted work band to cut a break, widen it, get beads in it, then close it", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "mouse hold");
    await onboard(page);
    const tap = async (m: number) => { const q = await at(page, m); await page.mouse.click(q.x, q.y); };
    const lift = async (m: number) => { const q = await at(page, m); await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); };
    await lift(720);
    await expect(page.getByRole("slider", { name: "Work ends" })).toHaveAttribute("aria-valuetext", "17:30");
    await expect(page.getByRole("slider", { name: /^Break/ })).toHaveCount(0); // lifting doesn't cut
    await tap(720);
    await expect(page.getByRole("slider", { name: "Break 1 starts" })).toHaveAttribute("aria-valuetext", "11:30");
    await expect(page.getByRole("slider", { name: "Break 1 ends" })).toHaveAttribute("aria-valuetext", "12:30");
    await expect(page.getByRole("button", { name: /^Work 06:00 to 17:30, 10 h 30 min with 1 break\./ })).toBeVisible();
    // widen it by its end, to 13:30
    await drag(page, 750, 810);
    await expect(page.getByRole("slider", { name: "Break 1 ends" })).toHaveAttribute("aria-valuetext", "13:30");
    // put the band down: the break has beads now
    await page.getByRole("button", { name: /timer, 25 min left\. Start\./ }).click();
    await expect(page.getByRole("button", { name: /^Open session, 11:30 to/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Open session, 13:00 to/ })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: /^Work 06:00 to 17:30, 9 h 30 min with 1 break/ })).toBeVisible();
    // lift it again, by the band, and tap the middle of the break to close it
    await lift(540);
    await tap(750);
    await expect(page.getByRole("slider", { name: /^Break/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Work 06:00 to 17:30, 11 h 30 min\./ })).toBeVisible();
  });

  test("work moves with the keyboard too, and the day stays 24 hours", async ({ page }) => {
    await onboard(page);
    const work = page.getByRole("button", { name: /^Work \d\d:\d\d to \d\d:\d\d/ });
    const before = (await work.getAttribute("aria-label"))!;
    await work.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    const [, from, to] = /^Work (\d\d:\d\d) to (\d\d:\d\d)/.exec(before)!;
    const later = (t: string) => { const m = Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) + 30; return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
    await expect(page.getByRole("button", { name: new RegExp(`^Work ${later(from)} to ${later(to)}`) })).toBeVisible();
    await page.getByRole("slider", { name: "Work ends" }).focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("slider", { name: "Work ends" })).toHaveCount(0);
    await settings(page, "Your day");
    const sum = (await page.getByRole("img", { name: /: 24 hours$/ }).getAttribute("aria-label"))!;
    expect(sum).toMatch(/Sleep .+, work .+, play .+: 24 hours/);
  });
});
