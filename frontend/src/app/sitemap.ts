import type { MetadataRoute } from "next";
import { PUBLIC_MARKETING_ROUTES, buildCanonical } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return PUBLIC_MARKETING_ROUTES.map((route) => {
    const isHome = route === "/";
    const isHub =
      route === "/product" ||
      route === "/solutions" ||
      route === "/pricing" ||
      route === "/security";

    return {
      url: buildCanonical(route),
      lastModified: now,
      changeFrequency: isHome ? "weekly" : "monthly",
      priority: isHome ? 1.0 : isHub ? 0.9 : 0.8,
    };
  });
}
