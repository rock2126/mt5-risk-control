CREATE TABLE source_snapshot (
    source_id BIGINT NOT NULL,
    kind VARCHAR(32) NOT NULL,
    item_key VARCHAR(160) NOT NULL,
    account_login VARCHAR(80),
    symbol VARCHAR(128),
    payload JSON NOT NULL,
    PRIMARY KEY(source_id,kind,item_key),
    FOREIGN KEY(source_id) REFERENCES risk_source(id)
);
