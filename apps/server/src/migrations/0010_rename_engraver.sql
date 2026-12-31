-- The hero kept his name and changed his powers. What people chose and paid for goes with him.
UPDATE `preference` SET `hero` = 'engraver' WHERE `hero` = 'gravityMage';--> statement-breakpoint
UPDATE `upgrade` SET `hero` = 'engraver' WHERE `hero` = 'gravityMage';
