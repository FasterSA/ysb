import { expect, type Page } from "@playwright/test";
export const WEB = process.env.E2E_WEB_URL ?? "http://localhost:3000";
export const ADMIN = process.env.E2E_ADMIN_URL ?? "http://localhost:3001";
export const DEMO_PASS = process.env.DEMO_PASSWORD ?? "DemoPass!2026";
export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@ysb.local";
export const ADMIN_PASS = process.env.E2E_ADMIN_PASSWORD ?? "AdminPass!2026";

export async function webLogin(page: Page, email: string, password = DEMO_PASS) {
  await page.goto(`${WEB}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/dashboard/);
}
export async function adminLogin(page: Page, email = ADMIN_EMAIL, password = ADMIN_PASS) {
  await page.goto(`${ADMIN}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("navigation", { name: "Admin" }).first()).toBeVisible();
}
export const uniq = () => Date.now().toString(36);
