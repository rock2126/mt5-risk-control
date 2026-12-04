ALTER TABLE risk_alert ADD COLUMN data_mode VARCHAR(8) NOT NULL DEFAULT 'DEMO';
UPDATE risk_alert a JOIN risk_source s ON a.source_id=s.id SET a.data_mode=s.mode WHERE s.mode='LIVE';
CREATE INDEX ix_alert_mode_queue ON risk_alert(data_mode,status,occurred_at,id);
CREATE INDEX ix_alert_mode_id ON risk_alert(data_mode,id);
