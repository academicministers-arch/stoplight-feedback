import { sql } from "drizzle-orm";
import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const ts = (name: string) => integer(name, { mode: "timestamp" });
const now = sql`(unixepoch())`;

export type Role = "owner" | "admin" | "viewer";
/** Every form uses the kind "feedback". Many forms can exist side by side; they are told apart by id and slug, never by kind. */
export type FeedbackKind = "feedback";
export type QuestionType = "short_text" | "long_text" | "single_choice" | "multiple_choice" | "star_rating" | "numeric_rating" | "yes_no" | "date";
export type Sentiment = "positive" | "neutral" | "negative";

/* ------------------------------ administrators ------------------------------ */
export const adminUsers = sqliteTable("admin_users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<Role>().notNull().default("admin"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: ts("locked_until"),
  /** Bumped on password change / deactivation to invalidate existing sessions. */
  sessionVersion: integer("session_version").notNull().default(0),
  lastLoginAt: ts("last_login_at"),
  createdAt: ts("created_at").notNull().default(now),
  updatedAt: ts("updated_at").notNull().default(now),
}, (t) => [uniqueIndex("admin_users_email_uq").on(t.email)]);

/* ----------------------------------- forms ---------------------------------- */
export const forms = sqliteTable("forms", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<FeedbackKind>().notNull(),
  title: text("title").notNull(),
  publishedVersionId: text("published_version_id"),
  draftVersionId: text("draft_version_id"),
  /** When true the public page shows "coming soon" even though a published version exists (admin took the form offline). */
  paused: integer("paused", { mode: "boolean" }).notNull().default(false),
  createdAt: ts("created_at").notNull().default(now),
  updatedAt: ts("updated_at").notNull().default(now),
  /** Web address of this form: /feedback/<slug>. Unique. */
  slug: text("slug"),
  /** Who the form is for, e.g. School, Organisation, Conference, Individual. Used to group forms. */
  audience: text("audience"),
  /** Private note for the team (never shown to the public), e.g. "Camp 2026, ages 12 to 16". */
  description: text("description"),
  /** Finished forms are archived: closed to new answers and hidden from the public list, but all responses and analytics stay. */
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
}, (t) => [uniqueIndex("forms_slug_uq").on(t.slug)]);

export const formVersions = sqliteTable("form_versions", {
  id: text("id").primaryKey(),
  formId: text("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
  versionNumber: integer("version_number").notNull(),
  status: text("status").$type<"draft" | "published" | "archived">().notNull(),
  /** Heading shown above the form. Falls back to the form's own title. */
  title: text("title"),
  intro: text("intro"),
  createdAt: ts("created_at").notNull().default(now),
  publishedAt: ts("published_at"),
  publishedBy: text("published_by"),
}, (t) => [uniqueIndex("form_versions_uq").on(t.formId, t.versionNumber), index("form_versions_form_idx").on(t.formId)]);

export const formQuestions = sqliteTable("form_questions", {
  id: text("id").primaryKey(),
  versionId: text("version_id").notNull().references(() => formVersions.id, { onDelete: "cascade" }),
  /** Stable identifier shared by all versions of the same question. */
  key: text("key").notNull(),
  position: integer("position").notNull(),
  type: text("type").$type<QuestionType>().notNull(),
  label: text("label").notNull(),
  description: text("description"),
  required: integer("required", { mode: "boolean" }).notNull().default(false),
  /** Topic used for analytics, e.g. "Cleanliness". */
  category: text("category"),
  isOverall: integer("is_overall", { mode: "boolean" }).notNull().default(false),
  /** JSON: { options?: {value,label}[], min?, max?, minLabel?, maxLabel?, scaleLabels?: string[] } */
  config: text("config").notNull().default("{}"),
}, (t) => [index("form_questions_version_idx").on(t.versionId, t.position)]);

/** The PDF an administrator uploaded to create the form. Stored so it can be offered as a printable copy and re-imported. */
export const formSources = sqliteTable("form_sources", {
  id: text("id").primaryKey(),
  formId: text("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
  fileName: text("file_name").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  /** Base64 of the PDF. Never selected in list queries. */
  data: text("data").notNull(),
  /** How many questions the importer found. */
  questionCount: integer("question_count").notNull().default(0),
  /** Show a "download the printable PDF" link next to the online form. */
  offerDownload: integer("offer_download", { mode: "boolean" }).notNull().default(false),
  uploadedBy: text("uploaded_by"),
  createdAt: ts("created_at").notNull().default(now),
}, (t) => [uniqueIndex("form_sources_form_uq").on(t.formId)]);

/* --------------------------------- feedback --------------------------------- */
export const feedback = sqliteTable("feedback", {
  id: text("id").primaryKey(),
  /** Short human-friendly reference shown to the guest and in the admin. */
  ref: text("ref").notNull(),
  kind: text("kind").$type<FeedbackKind>().notNull(),
  formId: text("form_id").references(() => forms.id, { onDelete: "set null" }),
  formVersionId: text("form_version_id").references(() => formVersions.id, { onDelete: "set null" }),
  name: text("name"),
  phone: text("phone"),
  email: text("email"),
  overallRating: real("overall_rating"),
  sentiment: text("sentiment").$type<Sentiment>(),
  comments: text("comments"),
  reviewStatus: text("review_status").$type<"unreviewed" | "reviewed">().notNull().default("unreviewed"),
  reviewedAt: ts("reviewed_at"),
  reviewedBy: text("reviewed_by"),
  /** none = no issue, open = needs follow-up, resolved = handled */
  resolution: text("resolution").$type<"none" | "open" | "resolved">().notNull().default("none"),
  resolvedAt: ts("resolved_at"),
  resolvedBy: text("resolved_by"),
  consentAt: ts("consent_at"),
  createdAt: ts("created_at").notNull().default(now),
}, (t) => [
  uniqueIndex("feedback_ref_uq").on(t.ref),
  index("feedback_created_idx").on(t.createdAt),
  index("feedback_kind_idx").on(t.kind, t.createdAt),
  index("feedback_form_idx").on(t.formId, t.createdAt),
  index("feedback_review_idx").on(t.reviewStatus),
  index("feedback_resolution_idx").on(t.resolution),
]);

export const feedbackAnswers = sqliteTable("feedback_answers", {
  id: text("id").primaryKey(),
  feedbackId: text("feedback_id").notNull().references(() => feedback.id, { onDelete: "cascade" }),
  questionId: text("question_id"),
  /* Snapshot of the question exactly as the guest saw it. */
  questionKey: text("question_key").notNull(),
  position: integer("position").notNull(),
  type: text("type").$type<QuestionType>().notNull(),
  label: text("label").notNull(),
  description: text("description"),
  required: integer("required", { mode: "boolean" }).notNull().default(false),
  category: text("category"),
  isOverall: integer("is_overall", { mode: "boolean" }).notNull().default(false),
  config: text("config").notNull().default("{}"),
  /* The guest's answer. */
  valueText: text("value_text"),
  valueNumber: real("value_number"),
  valueJson: text("value_json"),
}, (t) => [index("feedback_answers_fb_idx").on(t.feedbackId, t.position), index("feedback_answers_cat_idx").on(t.category)]);

export const feedbackTags = sqliteTable("feedback_tags", {
  feedbackId: text("feedback_id").notNull().references(() => feedback.id, { onDelete: "cascade" }),
  tag: text("tag").notNull(),
}, (t) => [primaryKey({ columns: [t.feedbackId, t.tag] }), index("feedback_tags_tag_idx").on(t.tag)]);

export const adminNotes = sqliteTable("admin_notes", {
  id: text("id").primaryKey(),
  feedbackId: text("feedback_id").notNull().references(() => feedback.id, { onDelete: "cascade" }),
  authorId: text("author_id"),
  authorName: text("author_name").notNull(),
  body: text("body").notNull(),
  createdAt: ts("created_at").notNull().default(now),
}, (t) => [index("admin_notes_fb_idx").on(t.feedbackId)]);

/* ----------------------------- AI & support chat ---------------------------- */
export const supportConversations = sqliteTable("support_conversations", {
  id: text("id").primaryKey(),
  /** Random id generated in the guest's browser; not linked to any identity. */
  sessionId: text("session_id").notNull(),
  messages: text("messages").notNull().default("[]"),
  messageCount: integer("message_count").notNull().default(0),
  usedFallback: integer("used_fallback", { mode: "boolean" }).notNull().default(false),
  createdAt: ts("created_at").notNull().default(now),
  updatedAt: ts("updated_at").notNull().default(now),
}, (t) => [uniqueIndex("support_session_uq").on(t.sessionId), index("support_updated_idx").on(t.updatedAt)]);

export const aiSummaries = sqliteTable("ai_summaries", {
  id: text("id").primaryKey(),
  scope: text("scope").$type<"feedback" | "range">().notNull(),
  feedbackId: text("feedback_id").references(() => feedback.id, { onDelete: "cascade" }),
  kind: text("kind"),
  /** The form this summary covers. Null = all forms. */
  formId: text("form_id"),
  focus: text("focus"),
  dateFrom: text("date_from"),
  dateTo: text("date_to"),
  responseCount: integer("response_count").notNull(),
  content: text("content").notNull(),
  model: text("model").notNull(),
  createdBy: text("created_by"),
  createdAt: ts("created_at").notNull().default(now),
}, (t) => [index("ai_summaries_created_idx").on(t.createdAt), index("ai_summaries_fb_idx").on(t.feedbackId)]);

/* ------------------------------ announcements ------------------------------- */
export const announcements = sqliteTable("announcements", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(false),
  /** Shown only from this moment on. Null = as soon as it is active. */
  publishAt: ts("publish_at"),
  createdAt: ts("created_at").notNull().default(now),
  updatedAt: ts("updated_at").notNull().default(now),
}, (t) => [index("announcements_active_idx").on(t.active, t.publishAt)]);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: ts("updated_at").notNull().default(now),
});
