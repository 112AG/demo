import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const routes = [
    "",
    "/about",
    "/venue",
    "/facilities",
    "/events",
    "/events/wedding",
    "/events/reception",
    "/events/engagement",
    "/events/birthday",
    "/events/anniversary",
    "/events/corporate",
    "/gallery",
    "/packages",
    "/restaurant",
    "/book",
    "/contact",
    "/faq",
    "/privacy-policy",
    "/terms",
    "/booking-policy",
    "/cancellation-policy",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1.0 : route === "/book" ? 0.9 : 0.7,
  }));
}
