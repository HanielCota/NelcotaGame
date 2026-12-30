CREATE TABLE `bag` (
	`user_id` text PRIMARY KEY NOT NULL,
	`drinks` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "bag_drinks" CHECK("bag"."drinks" between 0 and 3)
);
--> statement-breakpoint
CREATE TABLE `outfit` (
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`is_worn` integer NOT NULL,
	PRIMARY KEY(`user_id`, `name`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
