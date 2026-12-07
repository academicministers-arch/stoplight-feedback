CREATE TABLE `admin_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`feedback_id` text NOT NULL,
	`author_id` text,
	`author_name` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`feedback_id`) REFERENCES `feedback`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `admin_notes_fb_idx` ON `admin_notes` (`feedback_id`);--> statement-breakpoint
CREATE TABLE `admin_users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text DEFAULT 'admin' NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`failed_attempts` integer DEFAULT 0 NOT NULL,
	`locked_until` integer,
	`session_version` integer DEFAULT 0 NOT NULL,
	`last_login_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `admin_users_email_uq` ON `admin_users` (`email`);--> statement-breakpoint
CREATE TABLE `ai_summaries` (
	`id` text PRIMARY KEY NOT NULL,
	`scope` text NOT NULL,
	`feedback_id` text,
	`kind` text,
	`focus` text,
	`date_from` text,
	`date_to` text,
	`response_count` integer NOT NULL,
	`content` text NOT NULL,
	`model` text NOT NULL,
	`created_by` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`feedback_id`) REFERENCES `feedback`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ai_summaries_created_idx` ON `ai_summaries` (`created_at`);--> statement-breakpoint
CREATE INDEX `ai_summaries_fb_idx` ON `ai_summaries` (`feedback_id`);--> statement-breakpoint
CREATE TABLE `announcements` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`active` integer DEFAULT false NOT NULL,
	`publish_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `announcements_active_idx` ON `announcements` (`active`,`publish_at`);--> statement-breakpoint
CREATE TABLE `feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`ref` text NOT NULL,
	`kind` text NOT NULL,
	`form_id` text,
	`form_version_id` text,
	`name` text,
	`phone` text,
	`email` text,
	`overall_rating` real,
	`sentiment` text,
	`comments` text,
	`review_status` text DEFAULT 'unreviewed' NOT NULL,
	`reviewed_at` integer,
	`reviewed_by` text,
	`resolution` text DEFAULT 'none' NOT NULL,
	`resolved_at` integer,
	`resolved_by` text,
	`consent_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`form_id`) REFERENCES `forms`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`form_version_id`) REFERENCES `form_versions`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `feedback_ref_uq` ON `feedback` (`ref`);--> statement-breakpoint
CREATE INDEX `feedback_created_idx` ON `feedback` (`created_at`);--> statement-breakpoint
CREATE INDEX `feedback_kind_idx` ON `feedback` (`kind`,`created_at`);--> statement-breakpoint
CREATE INDEX `feedback_review_idx` ON `feedback` (`review_status`);--> statement-breakpoint
CREATE INDEX `feedback_resolution_idx` ON `feedback` (`resolution`);--> statement-breakpoint
CREATE TABLE `feedback_answers` (
	`id` text PRIMARY KEY NOT NULL,
	`feedback_id` text NOT NULL,
	`question_id` text,
	`question_key` text NOT NULL,
	`position` integer NOT NULL,
	`type` text NOT NULL,
	`label` text NOT NULL,
	`description` text,
	`required` integer DEFAULT false NOT NULL,
	`category` text,
	`is_overall` integer DEFAULT false NOT NULL,
	`config` text DEFAULT '{}' NOT NULL,
	`value_text` text,
	`value_number` real,
	`value_json` text,
	FOREIGN KEY (`feedback_id`) REFERENCES `feedback`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `feedback_answers_fb_idx` ON `feedback_answers` (`feedback_id`,`position`);--> statement-breakpoint
CREATE INDEX `feedback_answers_cat_idx` ON `feedback_answers` (`category`);--> statement-breakpoint
CREATE TABLE `feedback_tags` (
	`feedback_id` text NOT NULL,
	`tag` text NOT NULL,
	PRIMARY KEY(`feedback_id`, `tag`),
	FOREIGN KEY (`feedback_id`) REFERENCES `feedback`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `feedback_tags_tag_idx` ON `feedback_tags` (`tag`);--> statement-breakpoint
CREATE TABLE `form_questions` (
	`id` text PRIMARY KEY NOT NULL,
	`version_id` text NOT NULL,
	`key` text NOT NULL,
	`position` integer NOT NULL,
	`type` text NOT NULL,
	`label` text NOT NULL,
	`description` text,
	`required` integer DEFAULT false NOT NULL,
	`category` text,
	`is_overall` integer DEFAULT false NOT NULL,
	`config` text DEFAULT '{}' NOT NULL,
	FOREIGN KEY (`version_id`) REFERENCES `form_versions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `form_questions_version_idx` ON `form_questions` (`version_id`,`position`);--> statement-breakpoint
CREATE TABLE `form_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`form_id` text NOT NULL,
	`file_name` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`data` text NOT NULL,
	`question_count` integer DEFAULT 0 NOT NULL,
	`offer_download` integer DEFAULT false NOT NULL,
	`uploaded_by` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`form_id`) REFERENCES `forms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `form_sources_form_uq` ON `form_sources` (`form_id`);--> statement-breakpoint
CREATE TABLE `form_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`form_id` text NOT NULL,
	`version_number` integer NOT NULL,
	`status` text NOT NULL,
	`title` text,
	`intro` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`published_at` integer,
	`published_by` text,
	FOREIGN KEY (`form_id`) REFERENCES `forms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `form_versions_uq` ON `form_versions` (`form_id`,`version_number`);--> statement-breakpoint
CREATE INDEX `form_versions_form_idx` ON `form_versions` (`form_id`);--> statement-breakpoint
CREATE TABLE `forms` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`published_version_id` text,
	`draft_version_id` text,
	`paused` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `forms_kind_uq` ON `forms` (`kind`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `support_conversations` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`messages` text DEFAULT '[]' NOT NULL,
	`message_count` integer DEFAULT 0 NOT NULL,
	`used_fallback` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `support_session_uq` ON `support_conversations` (`session_id`);--> statement-breakpoint
CREATE INDEX `support_updated_idx` ON `support_conversations` (`updated_at`);