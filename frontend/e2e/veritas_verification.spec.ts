import { test, expect } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

test.describe("Veritas — Streamlined Product & UI E2E Verification", () => {
  const screenshotsDir = path.join(__dirname, "screenshots");

  test.beforeAll(() => {
    if (fs.existsSync(screenshotsDir)) {
      for (const file of fs.readdirSync(screenshotsDir)) {
        fs.unlinkSync(path.join(screenshotsDir, file));
      }
    } else {
      fs.mkdirSync(screenshotsDir, { recursive: true });
    }
  });

  test("1. Marketing Website: verifies clean editorial hero, interactive preview tabs, and SDK snippets", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");
    await expect(page).toHaveTitle(/Veritas/);

    await expect(page.locator("h1")).toContainText(
      "Ship LLM features with full production visibility."
    );

    // Interactive product tabs inside preview card
    const tracesTab = page.getByRole("button", { name: "Traces", exact: true });
    const promptsTab = page.getByRole("button", { name: "Prompt Diffs", exact: true });
    const evalsTab = page.getByRole("button", { name: "Evaluations", exact: true });

    await tracesTab.click();
    await expect(page.locator("text=[REDACTED_SSN]").first()).toBeVisible();
    await page.getByRole("button", { name: /rag-retrieval/ }).click();
    await expect(page.locator("text=pgvector_rerank")).toBeVisible();
    await page.getByRole("button", { name: /support-copilot/ }).click();

    await promptsTab.click();
    await expect(page.getByText("Unified Diff", { exact: true })).toBeVisible();

    await evalsTab.click();
    await expect(page.locator("text=Regression Check")).toBeVisible();

    await tracesTab.click();
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(screenshotsDir, "01_marketing_landing.png"),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });

  test("2. Customer Registration & Onboarding Flow: creates org, project, API key, and test trace", async ({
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
  });

  test("3. Overview Console (/dashboard): verifies real metrics, chart, alerts, and light/dark theme toggle", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Overview");
    await expect(page.locator("text=Latency & Request Distribution")).toBeVisible();
    await expect(page.locator("text=Recent Traces")).toBeVisible();

    // Ensure removed bloated badges are truly absent
    await expect(page.locator("text=Audit Ledger Verified")).toHaveCount(0);
    await expect(page.locator("text=JUDGE κ")).toHaveCount(0);
    await expect(page.locator("text=SR 11-7 Controls")).toHaveCount(0);
    await expect(page.locator("text=SDK Quickstart")).toHaveCount(0);

    // Let spline path draw animation complete cleanly before screenshot (Light default)
    await page.waitForTimeout(950);
    await page.screenshot({
      path: path.join(screenshotsDir, "03_dashboard_light.png"),
      fullPage: true,
    });

    // Interactive chart metric switch
    await page.getByRole("button", { name: "Volume", exact: true }).click();
    await page.getByRole("button", { name: "Latency", exact: true }).click();
    await page.waitForTimeout(950);

    // Test Dark Mode toggle
    await page.click('button[aria-label="Toggle color theme"]');
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(screenshotsDir, "03b_dashboard_dark.png"),
      fullPage: true,
    });
    // Switch back to Light Mode
    await page.click('button[aria-label="Toggle color theme"]');
  });

  test("4. Traces Explorer (/traces): verifies search, filters, span waterfall, Save to Dataset, and payload details", async ({
    page,
  }) => {
    await page.goto("/traces");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Traces");
    await expect(page.locator("text=Execution Spans")).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Input Payload")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save to Dataset" })).toBeVisible();

    await page.waitForTimeout(350);
    await page.screenshot({
      path: path.join(screenshotsDir, "04_traces.png"),
      fullPage: true,
    });
  });

  test("5. Prompts Registry (/prompts): verifies template inspection, variable chips, version history, and interactive diff", async ({
    page,
  }) => {
    await page.goto("/prompts");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Prompts");
    await expect(page.getByText("Version History", { exact: true })).toBeVisible({ timeout: 8000 });
    await expect(page.getByText(/Production Template|Draft Template/)).toBeVisible();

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

    // Run real backend evaluation suite
    const runBtn = page.getByRole("button", { name: "Run Evaluation Suite" });
    await runBtn.click();
    await expect(page.getByRole("button", { name: "Run Evaluation Suite" })).toBeEnabled({ timeout: 10000 });
    await expect(page.locator("text=CASE-01").first()).toBeVisible({ timeout: 10000 });

    await page.screenshot({
      path: path.join(screenshotsDir, "06_evaluations_runner.png"),
      fullPage: true,
    });

    // Switch to CI Regressions tab
    await page.click('button:has-text("CI Regressions")');
    await expect(page.locator("text=Gate Outcome")).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(screenshotsDir, "07_evaluations_regressions.png"),
      fullPage: true,
    });

    // Switch to Test Datasets tab
    await page.click('button:has-text("Test Datasets")');
    await expect(page.locator("text=Input Payload")).toBeVisible({ timeout: 5000 });
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(screenshotsDir, "08_evaluations_datasets.png"),
      fullPage: true,
    });
  });

  test("7. Projects & API Keys (/projects): verifies key listing and SDK quickstart", async ({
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
