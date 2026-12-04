CREATE TABLE liquidity_account (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    data_mode VARCHAR(8) NOT NULL,
    demo_id BIGINT,
    label VARCHAR(120) NOT NULL,
    beginning DECIMAL(24,8) NOT NULL,
    net_deposit DECIMAL(24,8) NOT NULL,
    manual_current DECIMAL(24,8),
    snapshot_equity DECIMAL(24,8),
    margin_util_pct DECIMAL(16,8),
    builtin BOOLEAN NOT NULL DEFAULT FALSE,
    removed BOOLEAN NOT NULL DEFAULT FALSE,
    revision BIGINT NOT NULL DEFAULT 1,
    UNIQUE KEY uq_lp_demo (data_mode,demo_id),
    KEY ix_lp_mode (data_mode,removed,id)
);
