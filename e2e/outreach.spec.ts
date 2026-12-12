import { expect, test } from "@playwright/test";

const DEMO_002 = "00000000-0000-4000-8000-000000000102";
const DEMO_001 = "00000000-0000-4000-8000-000000000101";

test("shows the test banner and fictitious demo mode", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("TEST ENVIRONMENT — DO NOT ENTER REAL RESIDENT DATA").first()).toBeVisible();
  await expect(page.getByText(/Fictitious Demo \/ Evaluation Mode/).first()).toBeVisible();
  await expect(page.getByText(/Supabase is not connected/).first()).toBeVisible();
});

test("volunteer records a quick visit without horizontal scrolling", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo-volunteer").click();
  await page.getByRole("link", { name: "Door-to-Door Visit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Door-to-Door Visit" })).toBeVisible();
  await page.getByRole("link", { name: "Quick visit", exact: true }).click();
  await expect(page).toHaveURL(/\/visits\/quick/);
  await page.getByLabel("Block number").fill("999");
  await page.getByLabel("Street name").fill("Playwright Lane");
  await page.getByLabel("Unit number").fill("01-01");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await page.getByRole("button", { name: "No response", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: /fictitious/i })).toHaveCount(0);
  const scroll = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.clientWidth + 1);
  await page.getByRole("button", { name: "Save visit" }).click();
  await expect(page.getByRole("heading", { name: "Record saved" })).toBeVisible();
  await page.getByRole("button", { name: "Add next unit" }).click();
  await expect(page.getByLabel("Block number")).toHaveValue("999");
  await expect(page.getByLabel("Street name")).toHaveValue("Playwright Lane");
  await expect(page.getByLabel("Unit number")).toHaveValue("");
});

test("address and visit date share the first profile step", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo-volunteer").click();

  await page.goto("/visits/full");
  await expect(page.getByRole("heading", { name: "Full household visit" })).toBeVisible();
  await expect(page.getByText("Step 1 of 6: Visit & Address")).toBeVisible();
  await expect(page.locator("form label, form legend")).toHaveText([
    "Block number",
    "Street name",
    "Unit number",
    "Postal code",
    "Housing type",
    "Visit date",
    "Visit time",
    "Door status",
    "Visit outcome",
  ]);

  await page.goto("/visits/event");
  await expect(page.getByRole("heading", { name: "Event outreach" })).toBeVisible();
  await expect(page.getByText("Step 1 of 6: Visit & Address")).toBeVisible();
  await expect(page.locator("form label, form legend")).toHaveText([
    "Block number",
    "Street name",
    "Unit number",
    "Postal code",
    "Housing type",
    "Visit date",
    "Visit time",
    "Event",
    "Event name if it is not listed",
    "Event location",
    "Visit outcome",
  ]);
  await expect(page.getByText("Door status")).toHaveCount(0);

  await page.goto("/households/new");
  await expect(page.getByRole("heading", { name: "New household profile" })).toBeVisible();
  await expect(page.getByText("Step 1 of 6: Visit & Address")).toBeVisible();
  await expect(page.getByLabel("Block number")).toBeVisible();
  await expect(page.getByLabel("Visit date")).toBeVisible();
  await expect(page.getByLabel("Visit time")).toBeVisible();
});

test("children can be added and removal asks for confirmation", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo-volunteer").click();
  await page.goto("/households/new");
  await expect(page.getByText("Step 1 of 6: Visit & Address")).toBeVisible();
  await expect(page.getByLabel("Visit date")).toBeVisible();
  await expect(page.getByLabel("Visit time")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Enter the block, street, and unit.")).toBeVisible();
  await expect(page.getByText("Step 1 of 6: Visit & Address")).toBeVisible();
  await page.getByLabel("Block number").fill("101");
  await page.getByLabel("Street name").fill("Fictitious Crescent");
  await page.getByLabel("Unit number").fill("12-12");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Step 2 of 6: Household")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Step 3 of 6: Members")).toBeVisible();
  await page.getByLabel("Number of children staying together").fill("2");
  await expect(page.getByText("Child 1")).toBeVisible();
  await expect(page.getByText("Child 2")).toBeVisible();
  await page.getByRole("button", { name: "Add child" }).click();
  await expect(page.getByText("Child 3")).toBeVisible();
  await page.locator("#child-gender-2").selectOption("female");
  await page.locator("#child-years-2").fill("4");
  await page.getByLabel("Number of children staying together").fill("2");
  await expect(page.getByRole("heading", { name: "Remove child details?" })).toBeVisible();
});

test("a volunteer cannot open administration or another household", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo-volunteer").click();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Not available" })).toBeVisible();
  await page.goto(`/households/${DEMO_002}`);
  await expect(page.getByText("This household is not available to your account.")).toBeVisible();
});

test("a deactivated account cannot use the workspace", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo-revoked").click();
  await expect(page.getByText(/deactivated/i)).toBeVisible();
});

test("admin WhatsApp summary omits the resident name", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo-admin").click();
  await page.goto(`/households/${DEMO_001}`);
  const summary = page.getByTestId("whatsapp-summary");
  await expect(summary).toContainText("DEMO-001");
  await expect(summary).not.toContainText("Mdm Demo Tan");
  await expect(summary).not.toContainText("02-15");
  await expect(summary).not.toContainText("61110001");
});

test("submit household profile explains an earlier-step error and can still save", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo-volunteer").click();
  await page.goto("/households/new");
  await expect(page.locator("#visitDate")).not.toHaveValue("");
  await page.getByLabel("Block number").fill("101");
  await page.getByLabel("Street name").fill("Fictitious Crescent");
  await page.getByLabel("Unit number").fill("12-34");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Current assistance status").selectOption("receiving");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Step 6 of 6: Review")).toBeVisible();
  await expect(page.getByTestId("review-summary")).toBeVisible();
  await expect(page.locator("#TT, #HH, #MMB")).toHaveCount(0);
  await expect(page.getByLabel("Data collection notice")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: /fictitious/i })).toHaveCount(0);
  await page.getByRole("button", { name: "Submit household profile" }).click();

  const alert = page.getByTestId("form-error");
  const submit = page.getByRole("button", { name: "Submit household profile" });
  await expect(alert).toBeVisible();
  await expect(alert).toHaveAttribute("role", "alert");
  await expect(alert).toContainText("Step 4 (Assistance)");
  await expect(alert).toContainText("Add at least one assistance record, or change the assistance status.");
  const alertBox = await alert.boundingBox();
  const submitBox = await submit.boundingBox();
  expect(alertBox).not.toBeNull();
  expect(submitBox).not.toBeNull();
  expect(alertBox!.y + alertBox!.height).toBeLessThanOrEqual(submitBox!.y + 1);

  await alert.getByRole("button", { name: "Go to Step 4" }).click();
  await expect(page.getByText("Step 4 of 6: Assistance")).toBeVisible();
  await expect(page.getByLabel("Current assistance status")).toHaveValue("receiving");
  await expect(page.getByText("Add at least one assistance record, or change the assistance status.", { exact: true })).toBeVisible();

  await page.getByLabel("Current assistance status").selectOption("no_current_assistance");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Submit household profile" }).click();
  await expect(page.getByRole("heading", { name: "Record saved" })).toBeVisible();
});

test("review step summarises the household without TT, HH, or MMB and submits", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo-volunteer").click();
  await page.goto("/households/new");
  await page.getByLabel("Block number").fill("202");
  await page.getByLabel("Street name").fill("Summary Street");
  await page.getByLabel("Unit number").fill("08-08");
  await page.getByLabel("Postal code").fill("123456");
  await page.getByLabel("Housing type").selectOption("hdb_rental");
  await page.getByLabel("Visit date").fill("2026-12-11");
  await page.getByLabel("Visit time").fill("09:30");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await page.getByRole("button", { name: "Resident contacted", exact: true }).click();
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByLabel("Resident name").fill("Mdm Summary");
  await page.getByLabel("Contact number").fill("61234567");
  await page.getByLabel("Reported household size").fill("3");
  await page.getByRole("button", { name: "Next" }).click();

  await page.locator("#wife-status").selectOption("known");
  await page.locator("#wife-years").fill("70");
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByLabel("Current assistance status").selectOption("receiving");
  await page.getByRole("button", { name: "Add assistance record" }).click();
  await page.locator("#assist-0").selectOption({ label: "Food rations" });
  await page.getByRole("button", { name: "Next" }).click();

  await page.getByLabel("Additional assistance").selectOption("needs_identified");
  await page.getByRole("button", { name: "Add assistance need" }).click();
  await page.locator("#need-0").selectOption({ label: "Mobility assistance" });
  await page.getByLabel("Follow-up required").check();
  await page.getByLabel("Follow-up description").fill("Call back next week");
  await page.getByLabel("Target date").fill("2026-12-20");
  await page.getByRole("button", { name: "Next" }).click();

  await expect(page.getByText("Step 6 of 6: Review")).toBeVisible();
  const summary = page.getByTestId("review-summary");
  await expect(summary).toBeVisible();
  await expect(summary.locator("select, input, textarea")).toHaveCount(0);
  await expect(summary).toContainText("202");
  await expect(summary).toContainText("Summary Street");
  await expect(summary).toContainText("08-08");
  await expect(summary).toContainText("123456");
  await expect(summary).toContainText("HDB rental flat");
  await expect(summary).toContainText("11 Dec 2026");
  await expect(summary).toContainText("09:30");
  await expect(summary).toContainText("Open");
  await expect(summary).toContainText("Resident contacted");
  await expect(summary).toContainText("Mdm Summary");
  await expect(summary).toContainText("61234567");
  await expect(summary.getByText("Recorded members", { exact: true }).locator("..")).toContainText("1");
  await expect(summary.getByText("Reported size", { exact: true }).locator("..")).toContainText("3");
  await expect(summary).toContainText("Reported household size (3) differs from recorded members (1). You can still submit.");
  await expect(summary).toContainText("Receiving assistance");
  await expect(summary.getByText("Assistance records", { exact: true }).locator("..")).toContainText("1");
  await expect(summary).toContainText("Additional assistance identified");
  await expect(summary.getByText("Assistance needs", { exact: true }).locator("..")).toContainText("1");
  await expect(summary).toContainText("Call back next week (target 20 Dec 2026)");
  await expect(page.locator("#TT, #HH, #MMB")).toHaveCount(0);
  await expect(page.getByText("definition to be confirmed")).toHaveCount(0);
  await expect(page.getByLabel("Data collection notice")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: /fictitious/i })).toHaveCount(0);

  await page.getByRole("button", { name: "Submit household profile" }).click();
  await expect(page.getByRole("heading", { name: "Record saved" })).toBeVisible();
});

test("event review shows the event instead of door status", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo-volunteer").click();
  await page.goto("/visits/event");
  await page.getByLabel("Block number").fill("303");
  await page.getByLabel("Street name").fill("Event Lane");
  await page.getByLabel("Unit number").fill("04-04");
  await page.getByLabel("Event name if it is not listed").fill("Void Deck Gathering");
  await page.getByLabel("Event location").fill("Fictitious Crescent void deck");
  for (let step = 0; step < 5; step += 1) {
    await page.getByRole("button", { name: "Next" }).click();
  }
  const summary = page.getByTestId("review-summary");
  await expect(page.getByText("Step 6 of 6: Review")).toBeVisible();
  await expect(summary).toContainText("Void Deck Gathering");
  await expect(summary).toContainText("Fictitious Crescent void deck");
  await expect(summary.getByText("Door status")).toHaveCount(0);
  await expect(page.locator("#TT, #HH, #MMB")).toHaveCount(0);
});

test("quick visit explains a validation error instead of failing silently", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("demo-volunteer").click();
  await page.goto("/visits/quick");
  await page.getByRole("button", { name: "Save visit" }).click();
  const alert = page.getByTestId("form-error");
  await expect(alert).toBeVisible();
  await expect(alert).toHaveAttribute("role", "alert");
  await expect(alert).toContainText("Enter the block number.");
});

test("page content keeps bottom actions above the mobile browser toolbar", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByTestId("demo-volunteer").click();
  await page.goto("/households/new");
  const padding = await page.locator("#main").evaluate((element) => Number.parseFloat(getComputedStyle(element).paddingBottom));
  const expected = testInfo.project.name === "desktop" ? 112 : 126;
  expect(padding).toBeGreaterThanOrEqual(expected - 1);
});

test("desktop search shows a table", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Table layout is for wide screens");
  await page.goto("/");
  await page.getByTestId("demo-admin").click();
  await page.goto("/households");
  await expect(page.getByRole("table")).toBeVisible();
});
