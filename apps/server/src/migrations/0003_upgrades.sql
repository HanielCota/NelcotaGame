CREATE TABLE `upgrade` (
	`user_id` text NOT NULL,
	`hero` text NOT NULL,
	`move` text NOT NULL,
	`level` integer NOT NULL,
	PRIMARY KEY(`user_id`, `hero`, `move`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "upgrade_level" CHECK("upgrade"."level" between 1 and 5)
);
