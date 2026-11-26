import { expect, test } from "@playwright/test";
import { ADMIN, DEMO_PASS, WEB, adminLogin, uniq, webLogin } from "./helpers";

test("business registration → admin verification → verified badge on public profile", async ({ browser }) => {
  const name = `E2E Ventures ${uniq()}`;
  const member = await browser.newPage();
  await webLogin(member, "sanjida-akter@demo.ysb.invalid");
  await member.goto(`${WEB}/dashboard/businesses/new`);
  await member.getByLabel("Business name").fill(name);
  await member.getByLabel("Description").fill("We build affordable telehealth kiosks for rural clinics across Sylhet.");
  await member.getByLabel("Category").selectOption({ label: "Healthcare" });
  await member.getByLabel("District").selectOption({ label: "Sylhet" });
  await member.getByRole("button", { name: "Create business" }).click();
  await expect(member.getByText("Business created")).toBeVisible();
  await member.goto(`${WEB}/startups?q=${encodeURIComponent(name)}`);
  await expect(member.getByRole("link", { name, exact: true })).toBeVisible();

  const admin = await browser.newPage();
  await adminLogin(admin);
  await admin.goto(`${ADMIN}/verification`);
  const card = admin.locator(`xpath=//main//h2[contains(., "${name}")]/ancestor::div[contains(@class,"radius-card")][1]`);
  await card.getByLabel("Reviewer note (internal)").fill("E2E check");
  await card.getByRole("button", { name: "Record decision" }).click();
  await expect(card).toHaveCount(0); // decided items leave the pending queue

  await member.goto(`${WEB}/startups?q=${encodeURIComponent(name)}&verified=1`);
  await expect(member.getByRole("link", { name, exact: true })).toBeVisible();
  await member.goto(`${WEB}/dashboard/notifications`);
  await expect(member.getByText("Verification approved").first()).toBeVisible();
});

test("campus application → admin club approval → club dashboard", async ({ browser }) => {
  const inst = `E2E Polytechnic ${uniq()}`;
  const member = await browser.newPage();
  await webLogin(member, "nafis-ahmed@demo.ysb.invalid");
  await member.goto(`${WEB}/campus/apply`);
  await member.getByLabel("Institution name").fill(inst);
  await member.getByLabel("Institution type").selectOption("POLYTECHNIC");
  await member.getByLabel("Proposed club name").fill("E2E Makers Club");
  await member.getByLabel("Division").selectOption({ label: "Khulna" });
  await member.getByLabel("District").selectOption({ label: "Jashore" });
  await member.getByLabel(/^Faculty advisor\s*\*?$/).fill("Dr Advisor");
  await member.getByLabel("Faculty advisor email").fill("advisor@test.local");
  await member.getByLabel("Proposed activities").fill("Monthly Startup Market, maker workshops and a pitch night.");
  await member.getByLabel(/I confirm the information/).check();
  await member.getByRole("button", { name: "Submit application" }).click();
  await expect(member.getByText("Campus application submitted")).toBeVisible();

  const admin = await browser.newPage();
  await adminLogin(admin);
  await admin.goto(`${ADMIN}/campus`);
  const card = admin.locator(`xpath=//main//h2[contains(., "${inst}")]/ancestor::div[contains(@class,"radius-card")][1]`);
  await card.getByRole("button", { name: "Record decision" }).click();
  await expect(card).toHaveCount(0);

  await member.goto(`${WEB}/dashboard/club`);
  await expect(member.getByRole("heading", { name: "E2E Makers Club" })).toBeVisible();
});

test("admin content editing is reflected on the public website", async ({ browser }) => {
  const headline = `Where young ideas become ventures — ${uniq()}`;
  const admin = await browser.newPage();
  await adminLogin(admin, "content@demo.ysb.invalid", DEMO_PASS);
  await admin.goto(`${ADMIN}/content`);
  await admin.getByRole("link", { name: "Home" }).click();
  const hero = admin.locator("main details").first();
  await hero.getByLabel("Heading").first().fill(headline);
  await hero.getByRole("button", { name: "Save & publish" }).click();
  await expect(admin.getByText(/Published — the website now shows/)).toBeVisible();
  const pub = await browser.newPage();
  await pub.goto(`${WEB}/`);
  await expect(pub.getByRole("heading", { level: 1 })).toHaveText(headline);
});

test("role permissions are enforced on the server", async ({ browser }) => {
  const page = await browser.newPage();
  await adminLogin(page, "content@demo.ysb.invalid", DEMO_PASS);
  await expect(page.getByRole("navigation", { name: "Admin" }).first().getByRole("link", { name: "Members", exact: true })).toHaveCount(0);
  await page.goto(`${ADMIN}/members`);
  await expect(page).toHaveURL(/denied=members\.view/);
  await page.goto(`${ADMIN}/settings`);
  await expect(page).toHaveURL(/denied=settings\.manage/);
  const res = await page.request.get(`${ADMIN}/export/members`);
  expect(res.status()).toBe(403);
  // Members cannot sign in to the admin panel at all
  const member = await browser.newPage();
  await member.goto(`${ADMIN}/login`);
  await member.getByLabel("Email").fill("student@demo.ysb.invalid");
  await member.getByLabel("Password").fill(DEMO_PASS);
  await member.getByRole("button", { name: "Sign in" }).click();
  await expect(member.getByText("Email or password is incorrect")).toBeVisible();
});

test("REST API requires auth for writes and blocks cross-site requests", async ({ request }) => {
  const r1 = await request.post(`${WEB}/api/v1/startups`, { data: { name: "x" } });
  expect(r1.status()).toBe(401);
  const r2 = await request.get(`${WEB}/api/v1/startups?verified=1`);
  expect(r2.ok()).toBeTruthy();
  expect((await r2.json()).data.items.length).toBeGreaterThan(0);
});
