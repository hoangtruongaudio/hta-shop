CREATE TABLE `chat_assisted_orders` (
	`order_id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `chat_daily` (
	`day` text NOT NULL,
	`metric` text NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`day`, `metric`)
);
--> statement-breakpoint
CREATE TABLE `chat_messages` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`session_id` text NOT NULL,
	`role` text NOT NULL,
	`message` text NOT NULL,
	`details` text DEFAULT '{}' NOT NULL,
	`client_id` text,
	FOREIGN KEY (`session_id`) REFERENCES `chat_sessions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `chat_messages_session_id_client_id_unique` ON `chat_messages` (`session_id`,`client_id`);--> statement-breakpoint
CREATE TABLE `chat_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`updated_at` integer NOT NULL,
	`mode` text DEFAULT 'bot' NOT NULL,
	`topic` text,
	`lease` text,
	`lease_until` integer DEFAULT 0 NOT NULL,
	`notice` text DEFAULT 'none' NOT NULL,
	`notice_attempts` integer DEFAULT 0 NOT NULL,
	`notice_after` integer DEFAULT 0 NOT NULL,
	`notice_chat` text,
	`notice_message` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `chat_sessions_token_hash_unique` ON `chat_sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `chat_sessions_updated` ON `chat_sessions` (`updated_at`);--> statement-breakpoint
CREATE INDEX `chat_sessions_notice` ON `chat_sessions` (`notice`,`notice_after`);--> statement-breakpoint
CREATE TABLE `chat_telegram_updates` (
	`update_id` integer PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL
);
