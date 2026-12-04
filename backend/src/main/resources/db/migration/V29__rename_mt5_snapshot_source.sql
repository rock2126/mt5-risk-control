-- Keep source 103 and its existing rule and account associations.
UPDATE risk_source SET name='MT5 快照',revision=revision+1
WHERE id=103 AND mode='LIVE' AND name='MT5 SQL 快照';

UPDATE risk_rule SET config=JSON_SET(config,'$.dataSourceName','MT5 快照'),revision=revision+1
WHERE source_id=103 AND config->>'$.dataSourceName'='MT5 SQL 快照';

UPDATE risk_alert SET source_fields=JSON_SET(source_fields,'$.dataSourceName','MT5 快照')
WHERE source_id=103 AND data_mode='LIVE' AND source_fields->>'$.dataSourceName'='MT5 SQL 快照';
