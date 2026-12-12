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
  await page.getByRole("checkbox", { name: /fictitious/i }).check();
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

test("desktop search shows a table", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Table layout is for wide screens");
  await page.goto("/");
  await page.getByTestId("demo-admin").click();
  await page.goto("/households");
  await expect(page.getByRole("table")).toBeVisible();
});
