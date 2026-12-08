DROP INDEX `forms_kind_uq`;--> statement-breakpoint
ALTER TABLE `forms` ADD `slug` text;--> statement-breakpoint
ALTER TABLE `forms` ADD `audience` text;--> statement-breakpoint
ALTER TABLE `forms` ADD `description` text;--> statement-breakpoint
ALTER TABLE `forms` ADD `archived` integer DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE `forms` SET `slug` = 'feedback' WHERE `slug` IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `forms_slug_uq` ON `forms` (`slug`);--> statement-breakpoint
ALTER TABLE `ai_summaries` ADD `form_id` text;--> statement-breakpoint
CREATE INDEX `feedback_form_idx` ON `feedback` (`form_id`,`created_at`);
