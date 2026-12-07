export type ContactInput = { name?: string; phone?: string; email?: string; consent?: boolean };

/** Optional contact details. Anything provided must be valid, and consent is required when personal details are given. */
export function validateContact(v: ContactInput) {
  const errors: Record<string, string> = {};
  const name = v.name?.trim() || "", phone = v.phone?.trim() || "", email = v.email?.trim() || "";
  if (name.length > 100) errors.name = "Please keep your name under 100 characters.";
  if (phone && !/^\+?[0-9 ()\-]{7,20}$/.test(phone)) errors.phone = "Enter a valid phone number, e.g. +256 700 000 000.";
  if (email && (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))) errors.email = "Enter a valid email address.";
  if ((name || phone || email) && !v.consent) errors.consent = "Please agree so we can store your details with your feedback.";
  return { errors, clean: { name: name || null, phone: phone || null, email: email || null } };
}
