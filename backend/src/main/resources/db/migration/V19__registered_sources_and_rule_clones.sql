ALTER TABLE risk_source ADD COLUMN intake VARCHAR(12) NOT NULL DEFAULT 'managed',
    ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE, ADD COLUMN revision BIGINT NOT NULL DEFAULT 1;
CREATE TABLE source_registry_guard (id INT PRIMARY KEY);
INSERT INTO source_registry_guard VALUES(1);
CREATE TABLE rule_clone_request (
    request_id CHAR(36) NOT NULL PRIMARY KEY,
    actor VARCHAR(120) NOT NULL,
    data_mode VARCHAR(8) NOT NULL,
    signature BINARY(32) NOT NULL,
    result JSON
);
