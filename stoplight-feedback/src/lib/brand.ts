/**
 * Brand details taken from https://www.thestoplightapproach.org.
 * The logo and the three pillar pictures are loaded from the organisation's own site.
 * To use local copies instead, put the files in /public and change the URLs below.
 */
const CDN = "https://images.squarespace-cdn.com/content/v1/5614036de4b0014b6b21ce4f";

export const BRAND = {
  name: "The Stoplight Approach",
  legalName: "The Stoplight Approach International Association",
  site: "https://www.thestoplightapproach.org",
  tagline: "Connected people. Caring communities. Kinder world.",
  /** Official logo (transparent PNG). */
  logoUrl: `${CDN}/1570439049847-LHGJKY22FMOTMLNLXVJD/stoplight+logo_final.png`,
  /** Stoplight colours, matching the website: red = stop, orange = slow down, green = go. */
  colors: { red: "#F5003C", orange: "#FF8A00", green: "#00854F" },
  /** The three vision pillars shown on the home page. */
  pillars: [
    { title: "Connected People", text: "Emotional intelligence and empathy.", color: "#F5003C", img: `${CDN}/1570793273622-PZ1TASOP9ENYT5MUBCWE/image-asset.png` },
    { title: "Caring Communities", text: "Relationships and moral identity.", color: "#FF8A00", img: `${CDN}/1570793564853-NYWFIWBJC241LUA1O54T/Communities.png` },
    { title: "A Kinder World", text: "Engagement and social responsibility.", color: "#00854F", img: `${CDN}/1570793305119-D8QBW8276MTFGRQUESGH/Kinder+World.png` },
  ],
} as const;
