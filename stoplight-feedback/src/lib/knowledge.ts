import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { settings } from "@/lib/db/schema";
import { CONTACT } from "@/lib/contact";

/**
 * Verified facts the support assistant may use. Only information published by
 * The Stoplight Approach belongs here. The admin can edit this in Settings.
 */
export const DEFAULT_KNOWLEDGE = `ABOUT
The Stoplight Approach (website: ${CONTACT.website}) is a not-for-profit that works to build emotional intelligence, empathy and kindness in people, families, schools and communities. Its vision is "Resilient people. Responsive communities. A transformed world." Its three pillars are Connected People, Caring Communities and A Kinder World. It uses the simple image of a traffic light: red means stop and calm down, orange means slow down and think, and green means go and choose a good way forward. The idea began in Kampala, Uganda. ${CONTACT.legal}

WHAT IT DOES
It raises awareness of the importance of emotional intelligence, develops and distributes resources (books, courses, podcasts, videos and more) and provides collaboration and training that create and support cross-cultural connections. Resources are listed at ${CONTACT.resources}.

THIS FEEDBACK WEBSITE
This website is only for sharing feedback with The Stoplight Approach team. People fill in the feedback form on the Feedback page. Giving a name, email or phone number is optional, so feedback can be anonymous. Every response is read by the team. When there is no form online yet, the Feedback page says the form is coming soon. Announcements from the team appear on the home page. Never quote prices, fees or promises about follow-up.

CONTACT
Email: ${CONTACT.email}
Website: ${CONTACT.website}
Facebook: ${CONTACT.facebook}
Donations: ${CONTACT.donate}

SUPPORT
For anything not covered here, people can email ${CONTACT.email}.`;

export async function getKnowledge() {
  const [row] = await db.select().from(settings).where(eq(settings.key, "ai_knowledge")).limit(1);
  return row?.value?.trim() || DEFAULT_KNOWLEDGE;
}
