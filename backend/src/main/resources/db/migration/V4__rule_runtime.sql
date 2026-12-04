ALTER TABLE live_observation ADD COLUMN input_hash CHAR(64) NOT NULL,
    ADD INDEX ix_event_window(source_id,observed_at,event_id);
ALTER TABLE rule_trigger MODIFY COLUMN dimension_key VARCHAR(220) NOT NULL,
    ADD COLUMN cycle_key VARCHAR(180);
CREATE TABLE engine_inventory (
    source_id BIGINT NOT NULL,
    kind VARCHAR(20) NOT NULL,
    item_key VARCHAR(180) NOT NULL,
    payload JSON NOT NULL,
    PRIMARY KEY(source_id,kind,item_key)
);
CREATE TABLE rule_evaluation (
    rule_id BIGINT PRIMARY KEY,
    revision BIGINT NOT NULL,
    evaluated_at DATETIME(6) NOT NULL
);
