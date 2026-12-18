CREATE VIRTUAL TABLE `dialogues_fts` USING fts5(
  `dialogue_id` UNINDEXED,
  `quote_text`,
  `character_name`,
  `game_name`
);--> statement-breakpoint
INSERT INTO `dialogues_fts` (`dialogue_id`, `quote_text`, `character_name`, `game_name`)
SELECT
  d.`id`,
  d.`quote_text`,
  COALESCE(d.`character_name`, ''),
  COALESCE(g.`name`, '')
FROM `dialogues` d
LEFT JOIN `games` g ON g.`id` = d.`game_id`;--> statement-breakpoint
CREATE TRIGGER `dialogues_fts_after_insert`
AFTER INSERT ON `dialogues`
BEGIN
  INSERT INTO `dialogues_fts` (`dialogue_id`, `quote_text`, `character_name`, `game_name`)
  VALUES (
    new.`id`,
    new.`quote_text`,
    COALESCE(new.`character_name`, ''),
    COALESCE((SELECT `name` FROM `games` WHERE `id` = new.`game_id`), '')
  );
END;--> statement-breakpoint
CREATE TRIGGER `dialogues_fts_after_update`
AFTER UPDATE OF `quote_text`, `character_name`, `game_id` ON `dialogues`
BEGIN
  DELETE FROM `dialogues_fts` WHERE `dialogue_id` = old.`id`;
  INSERT INTO `dialogues_fts` (`dialogue_id`, `quote_text`, `character_name`, `game_name`)
  VALUES (
    new.`id`,
    new.`quote_text`,
    COALESCE(new.`character_name`, ''),
    COALESCE((SELECT `name` FROM `games` WHERE `id` = new.`game_id`), '')
  );
END;--> statement-breakpoint
CREATE TRIGGER `dialogues_fts_after_delete`
AFTER DELETE ON `dialogues`
BEGIN
  DELETE FROM `dialogues_fts` WHERE `dialogue_id` = old.`id`;
END;--> statement-breakpoint
CREATE TRIGGER `games_fts_before_delete`
BEFORE DELETE ON `games`
BEGIN
  DELETE FROM `dialogues_fts`
  WHERE `dialogue_id` IN (SELECT `id` FROM `dialogues` WHERE `game_id` = old.`id`);
END;--> statement-breakpoint
CREATE TRIGGER `games_fts_after_name_update`
AFTER UPDATE OF `name` ON `games`
BEGIN
  UPDATE `dialogues_fts`
  SET `game_name` = new.`name`
  WHERE `dialogue_id` IN (SELECT `id` FROM `dialogues` WHERE `game_id` = new.`id`);
END;
