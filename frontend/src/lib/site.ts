export const GITHUB_REPO_URL =
  "https://github.com/mishrasarthak08/LLM-Risk-Monitoring-Platform";

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return `https://${vercelProd.replace(/\/$/, "")}`;
  }
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/\/$/, "")}`;
  }
  return "http://localhost:3000";
}

export const PUBLIC_MARKETING_ROUTES = [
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
] as const;

export function buildCanonical(pathname: string): string {
  const base = getSiteUrl();
  if (pathname === "/") return `${base}/`;
  return `${base}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}
