CREATE TABLE `friendship` (
	`first_id` text NOT NULL,
	`second_id` text NOT NULL,
	`asker_id` text NOT NULL,
	`is_accepted` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`first_id`, `second_id`),
	FOREIGN KEY (`first_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`second_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "friendship_order" CHECK("friendship"."first_id" < "friendship"."second_id"),
	CONSTRAINT "friendship_asker" CHECK("friendship"."asker_id" in ("friendship"."first_id", "friendship"."second_id"))
);
--> statement-breakpoint
CREATE INDEX `friendship_second_id_index` ON `friendship` (`second_id`);