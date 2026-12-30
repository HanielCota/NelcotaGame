CREATE TABLE `preference` (
	`user_id` text PRIMARY KEY NOT NULL,
	`hero` text,
	`has_learned_steps` integer,
	`has_shake` integer,
	`has_numbers` integer,
	`has_big_cursor` integer,
	`quality` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `wallet` (
	`user_id` text PRIMARY KEY NOT NULL,
	`coins` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "wallet_coins" CHECK("wallet"."coins" between 0 and 999999999)
);
