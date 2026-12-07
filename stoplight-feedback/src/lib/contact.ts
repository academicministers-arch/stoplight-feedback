/** Public contact details, all published on https://www.thestoplightapproach.org. */
export const CONTACT = {
  email: "info@thestoplightapproach.org",
  website: "https://www.thestoplightapproach.org",
  facebook: "http://www.facebook.com/thestoplightapproach",
  youtube: "https://www.youtube.com/channel/UCq-rJ25mnUyq1oihrzR_n_w",
  pinterest: "https://www.pinterest.ca/thestoplight/_saved/",
  donate: "https://www.thestoplightapproach.org/donate",
  resources: "https://www.thestoplightapproach.org/resources",
  contactPage: "https://www.thestoplightapproach.org/contact",
  legal: "The Stoplight Approach International Association is an incorporated not-for-profit society in British Columbia, Canada.",
};
export const mailto = (subject = "Feedback") => `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}`;
