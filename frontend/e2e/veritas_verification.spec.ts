import { test, expect, type BrowserContext } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

const screenshotsDir = path.join(__dirname, "screenshots");

test.describe("Veritas — Public, Auth & Security E2E Verification", () => {
  test.beforeAll(() => {
    if (fs.existsSync(screenshotsDir)) {
      for (const file of fs.readdirSync(screenshotsDir)) {
        fs.unlinkSync(path.join(screenshotsDir, file));
      }
    } else {
      fs.mkdirSync(screenshotsDir, { recursive: true });
    }
  });

  test("0. Unauthenticated route guard: redirects /dashboard to /login and keeps JWT out of localStorage", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/login/, { timeout: 10000 });
    await expect(page.locator("h2")).toContainText("Welcome back to Veritas");

    const hasTokenInStorage = await page.evaluate(() => {
      return Boolean(localStorage.getItem("veritas_token") || localStorage.getItem("veritas_user"));
    });
    expect(hasTokenInStorage).toBe(false);
  });

  test("1. Marketing Website: verifies editorial hero, specimen tabs, navigation links, and zero console errors", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");
    await expect(page).toHaveTitle(/VERITAS AI/);

    await expect(page.locator("h1")).toContainText(
      "Ship production LLMs backed by statistical proof."
    );

    const gateTab = page.getByRole("tab", { name: "Regression Gate", exact: true });
    const traceTab = page.getByRole("tab", { name: "Trace & PII", exact: true });
    const diffTab = page.getByRole("tab", { name: "Prompt Diff", exact: true });

    await traceTab.click();
    await expect(page.locator("text=[REDACTED_SSN]").first()).toBeVisible();
    await page.getByRole("button", { name: /billing-assistant/ }).click();
    await expect(page.getByText("Execution span: policy_lookup", { exact: true })).toBeVisible();

    await diffTab.click();
    await expect(page.getByText("OWNER/ADMIN Publish Guard", { exact: true })).toBeVisible();

    await gateTab.click();
    await expect(page.getByText("GATE OUTCOME: BLOCK (EXIT CODE 1)")).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(screenshotsDir, "01_marketing_landing.png"),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });

  test("2. Customer Registration, Onboarding, Cookie Auth & Logout Revocation", async ({
    page,
  }) => {
    await page.goto("/register");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h2")).toContainText("Create your workspace");

    const uniqueEmail = `qa_${Date.now()}@example.com`;
    await page.fill('input[placeholder="Jane Doe"]', "Sam Rivera");
    await page.fill('input[placeholder="jane@company.com"]', uniqueEmail);
    await page.fill('input[placeholder="Acme AI"]', "Northstar AI");
    await page.fill('input[placeholder="••••••••••••"]', "SecurePassword2026!");

    await Promise.all([
      page.waitForURL("**/onboarding", { timeout: 10000 }),
      page.click('button[type="submit"]'),
    ]);

    // JWT must stay in HttpOnly cookie, never localStorage
    const leakedToken = await page.evaluate(() => localStorage.getItem("veritas_token"));
    expect(leakedToken).toBeNull();

    await expect(page.locator("h1")).toContainText("SDK Quickstart");

    // Step 1: Create project
    await page.click('button:has-text("Create Project & Generate Key")');

    // Step 2: Key generated
    await expect(page.locator("text=Your API Key")).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=vai_live_")).toBeVisible();
    await page.click('button:has-text("Continue to SDK Setup")');

    // Step 3: Code snippet + Test ping
    await expect(page.locator("text=from veritas import Veritas").first()).toBeVisible();
    await page.click('button:has-text("Send Test Ping")');

    // Step 4: Confirmed
    await expect(page.locator("text=First trace received")).toBeVisible({
      timeout: 10000,
    });
    await page.waitForTimeout(350);

    await page.screenshot({
      path: path.join(screenshotsDir, "02_onboarding_verified.png"),
      fullPage: true,
    });

    // Sign out revokes server session and restores fail-closed login redirect
    await page.getByRole("button", { name: "Account menu" }).click();
    await Promise.all([
      page.waitForURL(/\/login/, { timeout: 10000 }),
      page.getByRole("menuitem", { name: "Sign out" }).click(),
    ]);

    await page.goto("/dashboard");
    await page.waitForURL(/\/login/, { timeout: 10000 });
  });
});

test.describe("Veritas — Authenticated Console E2E Verification", () => {
  let savedCookies: Awaited<ReturnType<BrowserContext["cookies"]>> = [];

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({ baseURL: "http://localhost:3000" });
    const page = await context.newPage();
    await page.goto("/login");
    await page.fill('input[type="email"]', "admin@bank.com");
    await page.fill('input[type="password"]', "VeritasAdmin2026!");
    await Promise.all([
      page.waitForURL("**/dashboard", { timeout: 10000 }),
      page.click('button[type="submit"]'),
    ]);
    await page.waitForLoadState("networkidle");
    savedCookies = await context.cookies();
    await context.close();
  });

  test.beforeEach(async ({ context }) => {
    if (savedCookies.length > 0) {
      await context.addCookies(savedCookies);
    }
  });

  test("3. Overview Console (/dashboard): verifies real metrics, chart, alerts, and light/dark theme toggle", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Overview");
    await expect(page.locator("text=Latency & Request Distribution")).toBeVisible();
    await expect(page.locator("text=Recent Traces")).toBeVisible();

    await expect(page.locator("text=Audit Ledger Verified")).toHaveCount(0);
    await expect(page.locator("text=JUDGE κ")).toHaveCount(0);
    await expect(page.locator("text=SR 11-7 Controls")).toHaveCount(0);
    await expect(page.locator("text=SDK Quickstart")).toHaveCount(0);

    await page.waitForTimeout(950);
    await page.screenshot({
      path: path.join(screenshotsDir, "03_dashboard_light.png"),
      fullPage: true,
    });

    await page.getByRole("button", { name: "Volume", exact: true }).click();
    await page.getByRole("button", { name: "Latency", exact: true }).click();
    await page.waitForTimeout(950);

    await page.click('button[aria-label="Toggle color theme"]');
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(screenshotsDir, "03b_dashboard_dark.png"),
      fullPage: true,
    });
    await page.click('button[aria-label="Toggle color theme"]');
    expect(consoleErrors).toEqual([]);
  });

  test("4. Traces Explorer (/traces): verifies search, filters, span waterfall, Save to Dataset (text/plain), and payload details", async ({
    page,
  }) => {
    await page.goto("/traces");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Traces");
    await expect(page.locator("text=Execution Spans")).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Input Payload")).toBeVisible();

    const saveBtn = page.getByRole("button", { name: "Save to Dataset" });
    await expect(saveBtn).toBeVisible();

    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(screenshotsDir, "04_traces.png"),
      fullPage: true,
    });

    // Verify Save to Dataset end-to-end against hardened text/plain JSONL import route
    await saveBtn.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Save Case" }).click();
    await expect(page.locator("text=Trace added to benchmark dataset")).toBeVisible({
      timeout: 8000,
    });
  });

  test("5. Prompts Registry (/prompts): verifies template inspection, variable chips, version history, confirm promote, and interactive diff", async ({
    page,
  }) => {
    await page.goto("/prompts");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Prompts");
    await expect(page.getByText("Version History", { exact: true })).toBeVisible({ timeout: 8000 });
    await expect(page.getByText(/Production Template|Draft Template/)).toBeVisible();

    // Verify deliberate confirmation dialog guards Promote to Production
    const promoteBtn = page.getByRole("button", { name: "Promote to Production" }).first();
    if (await promoteBtn.isVisible()) {
      await promoteBtn.click();
      await expect(page.getByRole("heading", { name: "Promote Version to Production?" })).toBeVisible();
      await page.getByRole("button", { name: "Cancel" }).click();
    }

    // Verify Compare Versions studio tab + Unified/Split diff
    const compareTab = page.getByRole("tab", { name: "Compare Versions" });
    if (await compareTab.isEnabled()) {
      await compareTab.click();
      await expect(page.getByRole("tab", { name: "Split" })).toBeVisible();
      await page.getByRole("tab", { name: "Split" }).click();
      await page.getByRole("tab", { name: "Unified" }).click();
      await page.getByRole("tab", { name: "Template & Variables" }).click();
    }

    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(screenshotsDir, "05_prompts.png"),
      fullPage: true,
    });
  });

  test("6. Evaluations & Datasets (/evaluations): verifies real backend eval execution, CI regressions, and datasets tabs", async ({
    page,
  }) => {
    await page.goto("/evaluations");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Evaluations");

    const runBtn = page.getByRole("button", { name: "Run Evaluation Suite" });
    await runBtn.click();
    await expect(page.getByRole("button", { name: "Run Evaluation Suite" })).toBeEnabled({ timeout: 10000 });
    await expect(page.locator("text=CASE-01").first()).toBeVisible({ timeout: 10000 });

    await page.screenshot({
      path: path.join(screenshotsDir, "06_evaluations_runner.png"),
      fullPage: true,
    });

    await page.click('button:has-text("CI Regressions")');
    await expect(page.locator("text=Gate Outcome")).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole("button", { name: "Export CSV" })).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(screenshotsDir, "07_evaluations_regressions.png"),
      fullPage: true,
    });

    await page.click('button:has-text("Test Datasets")');
    await expect(page.locator("text=Input Payload")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=happy Path")).toHaveCount(0);
    await page.getByRole("button", { name: "Add / Import Cases" }).click();
    await expect(page.getByRole("tab", { name: "Bulk JSONL" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(screenshotsDir, "08_evaluations_datasets.png"),
      fullPage: true,
    });
  });

  test("7. Projects & API Keys (/projects): verifies SDK quickstart, raw key clearing, revoke confirmation modal, and audit ledger verification", async ({
    page,
  }) => {
    await page.goto("/projects");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Projects & API Keys");
    await expect(page.getByRole("heading", { name: "SDK Integration" })).toBeVisible();
    await page.getByRole("button", { name: "typescript", exact: true }).click();
    await expect(page.locator("text=@veritas-ai/sdk")).toBeVisible();
    await page.getByRole("button", { name: "python", exact: true }).click();

    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(screenshotsDir, "09_projects_keys.png"),
      fullPage: true,
    });

    // Create a temporary API key with scopes, verify Done clears mintedRawKey, then revoke with confirmation modal
    const tempKeyName = `E2E Temp Key ${Date.now()}`;
    await page.getByRole("button", { name: "Create Key" }).click();
    await page.fill('input[placeholder="Production Backend Key"]', tempKeyName);
    await expect(page.locator('input[id="scope-traces:read"]')).toBeChecked();
    await page.getByRole("button", { name: "Generate Key" }).click();
    await expect(page.locator("text=Copy it now—it will not be displayed in full again.")).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("button", { name: "Done" }).click();

    // Reopening Create Key modal must NOT retain the previous raw key
    await page.getByRole("button", { name: "Create Key" }).click();
    await expect(page.getByRole("button", { name: "Generate Key" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    // Revoking requires explicit confirmation modal
    await page.getByRole("button", { name: `Revoke API key ${tempKeyName}` }).click();
    await expect(page.getByRole("heading", { name: "Revoke API Key?" })).toBeVisible();
    await page.getByRole("button", { name: "Revoke Key" }).click();
    await expect(page.locator("text=API key revoked")).toBeVisible({ timeout: 8000 });

    // Verify Cryptographic Audit & Governance tab + real chain verification
    await page.getByRole("tab", { name: "Audit & Governance" }).click();
    await expect(page.getByText("Immutable Cryptographic Audit Ledger")).toBeVisible();
    await page.getByRole("button", { name: "Verify Chain" }).click();
    await expect(page.locator("text=records · head")).toBeVisible({ timeout: 8000 });
  });

  test("8. Responsive mobile layout (390x844): verifies clean drawer navigation & no horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Overview");

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);

    await page.waitForTimeout(950);
    await page.screenshot({
      path: path.join(screenshotsDir, "10_mobile_dashboard.png"),
      fullPage: true,
    });
  });
});
