import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/ar/admin", "/en/admin", "/ar/account", "/en/account", "/ar/checkout", "/en/checkout", "/ar/orders", "/en/orders", "/ar/login", "/en/login", "/ar/signup", "/en/signup"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
