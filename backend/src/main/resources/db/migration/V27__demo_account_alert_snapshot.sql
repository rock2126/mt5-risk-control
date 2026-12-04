CREATE TABLE demo_account_alert_snapshot (
    source_id BIGINT NOT NULL,
    account_login VARCHAR(20) NOT NULL,
    pending_count INT UNSIGNED NOT NULL,
    recent_alerts JSON NOT NULL,
    PRIMARY KEY (source_id, account_login),
    FOREIGN KEY (source_id) REFERENCES risk_source(id)
);
