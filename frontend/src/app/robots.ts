import type { MetadataRoute } from "next";
import { buildCanonical } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/dashboard",
          "/traces",
          "/prompts",
          "/evaluations",
          "/projects",
          "/onboarding",
          "/login",
          "/register",
        ],
      },
    ],
    sitemap: buildCanonical("/sitemap.xml"),
  };
}
