import { expect, test } from "@playwright/test";
import { WEB, uniq, webLogin } from "./helpers";

test("user registration, onboarding and login", async ({ page }) => {
  const email = `e2e-${uniq()}@test.local`;
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("E2E Founder");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("Password!123");
  await page.getByLabel("Date of birth").fill("1998-04-02");
  await page.getByLabel(/I agree to the/).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/dashboard\/profile\?welcome=1/);
  await expect(page.getByText("Welcome to YSB!")).toBeVisible();
  // Log out via account menu then log back in
  await page.getByLabel("Account menu").click();
  await page.getByRole("button", { name: "Log out" }).click();
  await webLogin(page, email, "Password!123");
});

test("form validation shows field errors and keeps input", async ({ page }) => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("A");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue("not-an-email");
});

test("event registration gives a ticket", async ({ page }) => {
  await webLogin(page, "fariha-tabassum@demo.ysb.invalid");
  await page.goto(`${WEB}/events`);
  const ev = await page.locator("main a[href^='/events/']").first().getAttribute("href");
  await page.goto(WEB + ev);
  await expect(page.getByRole("heading", { name: "Registration" })).toBeVisible();
  const register = page.getByRole("button", { name: /Register|Join the waitlist/ });
  if (await register.isVisible()) {
    await register.click();
    await expect(page.getByText(/Your registration/)).toBeVisible();
  }
  await page.goto(`${WEB}/dashboard/events`);
  await expect(page.getByText(/YSB-[0-9A-F]{10}|Waitlisted/).first()).toBeVisible();
});

test("mentorship request reaches the mentor", async ({ page }) => {
  await webLogin(page, "asif-mahmud@demo.ysb.invalid");
  await page.goto(`${WEB}/mentors?availability=open`);
  const href = await page.locator("main a[href^='/mentors/']").first().getAttribute("href");
  await page.goto(WEB + href);
  const form = page.getByLabel("What would you like help with?");
  await expect(form.or(page.getByText("You have an open request"))).toBeVisible();
  if (await form.isVisible()) {
    await form.fill("Pricing my first product");
    await page.getByLabel("Context").fill("We sell solar kits to farmers and are unsure how to price seasonal plans fairly.");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByText(/open request|Mentorship request sent/)).toBeVisible();
  }
  await page.goto(`${WEB}/dashboard/mentorship`);
  await expect(page.getByText("Pricing my first product").first()).toBeVisible();
});

test("award nomination is tracked in the dashboard", async ({ page }) => {
  await webLogin(page, "rakibul-alam@demo.ysb.invalid");
  await page.goto(`${WEB}/awards/nominate`);
  const cat = page.getByLabel("Category");
  if (!(await cat.isVisible())) test.skip(true, "Nominations closed for current date");
  const options = await cat.locator("option").allTextContents();
  await cat.selectOption({ label: options[options.length - 1 - (Date.now() % 5)] });
  await page.getByLabel("Business").selectOption({ index: 1 });
  await page.getByLabel(/Why does this venture/).fill("This venture solves a real problem for customers across several districts with strong growth.");
  await page.getByLabel("Traction and evidence").fill("500 paying customers, 30% month-on-month growth.");
  await page.getByLabel(/I confirm the information/).check();
  await page.getByLabel(/I consent to YSB/).check();
  await page.getByRole("button", { name: "Submit nomination" }).click();
  await expect(page.getByText(/Nomination submitted|already nominated/)).toBeVisible();
});
