import { test, expect } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/",
  "/product",
  "/product/observability",
  "/product/prompt-management",
  "/product/evaluations",
  "/product/datasets",
  "/product/ci-quality-gates",
  "/solutions",
  "/solutions/ai-engineering",
  "/solutions/ml-platforms",
  "/solutions/enterprise",
  "/pricing",
  "/security",
  "/resources",
  "/docs",
  "/contact",
];

const VIEWPORTS = [
  { label: "1440", width: 1440, height: 900 },
  { label: "1024", width: 1024, height: 768 },
  { label: "768", width: 768, height: 1024 },
  { label: "390", width: 390, height: 844 },
];

test.describe("VERITAS AI — Multi-Page Marketing Suite", () => {
  test("1. All 16 routes return 200 with zero console/network errors and zero horizontal overflow", async ({
    page,
  }) => {
    const errors: string[] = [];
    const badResponses: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("response", (res) => {
      if (res.status() >= 400) {
        badResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    for (const route of PUBLIC_ROUTES) {
      await page.setViewportSize({ width: 1440, height: 900 });
      const resp = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(resp?.status(), `HTTP status for ${route}`).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();

      const overflow1440 = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow1440, `1440px overflow on ${route}`).toBeLessThanOrEqual(0);
    }

    // Key responsive sweeps across representative flagship & interactive routes
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of [
        "/",
        "/product/observability",
        "/pricing",
        "/security",
        "/docs",
        "/contact",
      ]) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `${vp.label}px overflow on ${route}`).toBeLessThanOrEqual(0);
      }
    }

    expect(errors).toEqual([]);
    expect(badResponses).toEqual([]);
  });

  test("2. Navigation mega-menus, theme persistence, and mobile drawer work cleanly", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    // Desktop Product dropdown opens, closes on Escape
    const productTrigger = page.getByRole("button", { name: /^Product$/i });
    await productTrigger.click();
    await expect(
      page.getByRole("link", { name: /Observability & Redaction/i }).first()
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(productTrigger).toHaveAttribute("aria-expanded", "false");

    // Theme toggle switches html.dark cleanly and persists across reload
    const themeToggle = page.getByRole("button", { name: "Toggle color theme" });
    await themeToggle.click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await themeToggle.click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);

    // Mobile drawer on 390px viewport
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileMenuBtn = page.getByRole("button", { name: "Open navigation menu" });
    await mobileMenuBtn.click();
    await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
    await page.getByRole("button", { name: "Close navigation menu" }).click();
  });

  test("3. Domain simulators respond accurately across all product pillars", async ({
    page,
  }) => {
    // Observability Redaction Sandbox
    await page.goto("/product/observability");
    const textarea = page.locator("#redactor-raw-input");
    await textarea.fill("Contact dev@acme.io SSN 987-65-4321");
    await expect(
      page.getByText("Contact [REDACTED_EMAIL] SSN [REDACTED_SSN]")
    ).toBeVisible();

    // Prompt Diff Lab
    await page.goto("/product/prompt-management");
    await page.getByRole("button", { name: "Role: MEMBER" }).click();
    await expect(page.getByText(/Blocked \(HTTP 403 Forbidden\)/)).toBeVisible();

    // Evaluations Nonce Isolation Demo
    await page.goto("/product/evaluations");
    await page.getByRole("button", { name: "Adversarial Prompt Injection" }).click();
    await expect(page.getByText("INJECTION DEFLECTED · 0.00")).toBeVisible();

    // Golden Dataset JSONL Validator
    await page.goto("/product/datasets");
    await expect(page.getByText("3/3 valid cases")).toBeVisible();

    // CI Regression Gate Simulator
    await page.goto("/product/ci-quality-gates");
    await expect(page.getByText("BLOCKED · exit 1")).toBeVisible();
  });

  test("4. Contact form & /api/contact enforce validation and return confirmation IDs", async ({
    page,
    request,
  }) => {
    // Direct API validation check
    const badRes = await request.post("/api/contact", {
      data: { name: "A", email: "not-an-email" },
    });
    expect(badRes.status()).toBe(400);

    // Interactive browser form check
    await page.goto("/contact?topic=enterprise-quote");
    await page.fill("#contact-name", "Morgan Chen");
    await page.fill("#contact-email", "morgan.chen@northstar-bank.com");
    await page.fill("#contact-org", "Northstar Risk Platform");
    await page.fill(
      "#contact-message",
      "Interested in self-hosted deployment topology and SR 11-7 validation dossier walkthrough."
    );
    await page.getByRole("button", { name: /Submit Engineering Enquiry/i }).click();

    await expect(page.getByText("Architecture request logged cleanly.")).toBeVisible();
    await expect(page.getByText(/VRT-\d{4}-/)).toBeVisible();

    // SEO technical routes check
    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapBody = await sitemapRes.text();
    expect(sitemapBody).toContain("/product/ci-quality-gates");
    expect(sitemapBody).toContain("/security");

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsBody = await robotsRes.text();
    expect(robotsBody).toContain("Disallow: /dashboard");
  });
});
