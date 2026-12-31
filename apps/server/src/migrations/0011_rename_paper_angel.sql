-- The hero kept his name and changed his powers. What people chose and paid for goes with him.
UPDATE `preference` SET `hero` = 'paperAngel' WHERE `hero` = 'engraver';--> statement-breakpoint
UPDATE `upgrade` SET `hero` = 'paperAngel' WHERE `hero` = 'engraver';
