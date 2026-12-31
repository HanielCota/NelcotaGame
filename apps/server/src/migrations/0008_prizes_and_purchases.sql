CREATE TABLE `pending_prize` (
	`user_id` text PRIMARY KEY NOT NULL,
	`coins` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `bag` ADD `purchases` integer DEFAULT 0 NOT NULL;