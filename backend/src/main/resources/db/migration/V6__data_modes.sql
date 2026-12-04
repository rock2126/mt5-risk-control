INSERT INTO risk_source(id,name,platform,mode) VALUES (103,'MT5 SQL 快照','MT5','LIVE');
ALTER TABLE risk_setting ADD COLUMN data_mode VARCHAR(8) NOT NULL DEFAULT 'DEMO';
ALTER TABLE risk_audit ADD COLUMN data_mode VARCHAR(8) NOT NULL DEFAULT 'DEMO',
    ADD INDEX ix_audit_mode(data_mode,id);
CREATE INDEX ix_alert_source_time ON risk_alert(source_id,occurred_at,id);
ALTER TABLE risk_source ADD COLUMN source_as_of DATETIME(6), ADD COLUMN deal_cursor JSON;
