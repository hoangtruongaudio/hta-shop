CREATE TABLE `orders` (
	`request_id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`payload` text NOT NULL,
	`fingerprint` text NOT NULL,
	`client_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`notification_status` text NOT NULL,
	`notification_attempts` integer DEFAULT 0 NOT NULL,
	`notification_result` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `orders_order_id_unique` ON `orders` (`order_id`);--> statement-breakpoint
CREATE INDEX `orders_client_created_idx` ON `orders` (`client_hash`,`created_at`);