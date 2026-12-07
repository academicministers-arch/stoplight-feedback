import type { MetadataRoute } from "next";

/** Search engines may read the public pages but never the admin area or the API. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api"] }] };
}
