CREATE TABLE risk_source (
    id BIGINT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    platform VARCHAR(16) NOT NULL,
    mode VARCHAR(8) NOT NULL,
    last_success_at DATETIME(6),
    last_error VARCHAR(120)
);
CREATE TABLE demo_import (
    dataset VARCHAR(80) PRIMARY KEY,
    sha256 CHAR(64) NOT NULL,
    imported_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE report_section (
    dataset VARCHAR(80) NOT NULL,
    section_name VARCHAR(80) NOT NULL,
    fields JSON NOT NULL,
    PRIMARY KEY (dataset, section_name)
);
CREATE TABLE report_row (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    dataset VARCHAR(80) NOT NULL,
    section_name VARCHAR(80) NOT NULL,
    server_name VARCHAR(128),
    account_login VARCHAR(80),
    symbol VARCHAR(128),
    group_name VARCHAR(200),
    event_day DATE,
    payload JSON NOT NULL,
    INDEX ix_report_page (dataset, section_name, id),
    INDEX ix_report_account (dataset, section_name, account_login),
    INDEX ix_report_symbol (dataset, section_name, symbol),
    INDEX ix_report_day (dataset, section_name, event_day)
);
CREATE TABLE rule_schema (
    rule_type INT PRIMARY KEY,
    definition JSON NOT NULL
);
CREATE TABLE risk_rule (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    source_id BIGINT NOT NULL,
    rule_type INT NOT NULL,
    name VARCHAR(200) NOT NULL,
    enabled BOOLEAN NOT NULL,
    priority VARCHAR(12) NOT NULL,
    revision BIGINT NOT NULL DEFAULT 1,
    config JSON NOT NULL,
    FOREIGN KEY (source_id) REFERENCES risk_source(id),
    FOREIGN KEY (rule_type) REFERENCES rule_schema(rule_type),
    INDEX ix_rule (source_id, enabled, rule_type)
);
CREATE TABLE risk_alert (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    source_id BIGINT,
    rule_id BIGINT,
    rule_type INT,
    status VARCHAR(12) NOT NULL,
    priority VARCHAR(12),
    summary TEXT NOT NULL,
    account_login VARCHAR(80),
    symbol VARCHAR(128),
    occurred_at DATETIME(6) NOT NULL,
    revision BIGINT NOT NULL DEFAULT 1,
    note VARCHAR(2000),
    handled_by VARCHAR(120),
    detail JSON NOT NULL,
    INDEX ix_alert_time (occurred_at,id),
    INDEX ix_alert_queue (status, occurred_at,id)
);
CREATE TABLE risk_audit (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor VARCHAR(120) NOT NULL,
    action VARCHAR(48) NOT NULL,
    entity_id VARCHAR(120) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
);
CREATE TABLE risk_setting (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    kind VARCHAR(32) NOT NULL,
    revision BIGINT NOT NULL DEFAULT 1,
    config JSON NOT NULL,
    INDEX ix_setting_kind (kind,id)
);
CREATE TABLE live_observation (
    source_id BIGINT NOT NULL,
    event_id VARCHAR(140) NOT NULL,
    observed_at DATETIME(6) NOT NULL,
    kind VARCHAR(20) NOT NULL,
    account_login VARCHAR(80) NOT NULL,
    symbol VARCHAR(128),
    payload JSON NOT NULL,
    PRIMARY KEY (source_id,event_id),
    INDEX ix_event_history (source_id,account_login,observed_at),
    FOREIGN KEY (source_id) REFERENCES risk_source(id)
);
CREATE TABLE rule_trigger (
    rule_id BIGINT NOT NULL,
    revision BIGINT NOT NULL,
    dimension_key VARCHAR(220) NOT NULL,
    sent_at DATETIME(6) NOT NULL,
    sent_count INT NOT NULL,
    metric VARCHAR(100) NOT NULL,
    PRIMARY KEY (rule_id,revision,dimension_key)
);
