CREATE TABLE risk_exposure_limit (
    data_mode VARCHAR(8) NOT NULL,
    core_symbol VARCHAR(128) NOT NULL,
    limit_usd DECIMAL(26,6),
    revision BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (data_mode,core_symbol)
);
