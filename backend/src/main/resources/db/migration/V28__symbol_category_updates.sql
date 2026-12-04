-- Imported rows keep their captured timestamp. Older edits without a recorded time remain undated.
ALTER TABLE risk_setting ADD COLUMN changed_at DATETIME(6) NULL;
UPDATE risk_setting
SET config=JSON_SET(config,'$.category',UPPER(TRIM(config->>'$.category')),'$.pattern',TRIM(config->>'$.pattern')),
    revision=revision+1
WHERE kind='category' AND (
    BINARY (config->>'$.category') <> BINARY UPPER(TRIM(config->>'$.category'))
    OR BINARY (config->>'$.pattern') <> BINARY TRIM(config->>'$.pattern')
);
