import { expect, test } from "@playwright/test";
import { ADMIN, DEMO_PASS, WEB, adminLogin, uniq } from "./helpers";

test("news article: editor submits → reviewer approves → publisher publishes → visible on the website", async ({ browser }) => {
  const title = `E2E CMS news ${uniq()}`;

  const editor = await browser.newPage();
  await adminLogin(editor, "editor@demo.ysb.invalid", DEMO_PASS);
  await editor.goto(`${ADMIN}/content/stories/news/new`);
  await editor.locator("input[name=title]").fill(title);
  await editor.locator("textarea[name=excerpt]").fill("A short summary written by the editor for the review test.");
  await editor.getByRole("textbox", { name: "Body" }).fill("## What happened\n\nThe CMS workflow works end to end.\n\n- Drafted\n- Reviewed\n- Published");
  await editor.getByRole("button", { name: "Save & submit for review" }).click();
  await expect(editor).toHaveURL(/\/content\/stories\/news\/[a-z0-9]+/);
  await expect(editor.getByText("In review").first()).toBeVisible();
  // Editors can't publish.
  await expect(editor.getByRole("button", { name: "Publish now" })).toHaveCount(0);
  const slug = (await editor.locator("main span.font-mono").first().innerText()).replace("/news/", "").trim();

  const reviewer = await browser.newPage();
  await adminLogin(reviewer, "reviewer@demo.ysb.invalid", DEMO_PASS);
  await reviewer.goto(`${ADMIN}/content/review`);
  const row = reviewer.locator("tr", { hasText: title });
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(reviewer.locator("tr", { hasText: title }).getByText("Approved")).toBeVisible();

  const pub = await browser.newPage();
  expect((await pub.goto(`${WEB}/news/${slug}`))?.status()).toBe(404);

  const publisher = await browser.newPage();
  await adminLogin(publisher, "content@demo.ysb.invalid", DEMO_PASS);
  await publisher.goto(`${ADMIN}/content/review`);
  await publisher.locator("tr", { hasText: title }).getByRole("button", { name: "Publish" }).click();
  await publisher.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
  await expect(publisher.locator("tr", { hasText: title })).toHaveCount(0);

  await pub.goto(`${WEB}/news/${slug}`);
  await expect(pub.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(pub.getByRole("heading", { name: "What happened" })).toBeVisible();
});
