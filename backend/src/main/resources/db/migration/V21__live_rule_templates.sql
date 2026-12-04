-- Keep the receipt after a rule is removed so an operator's deletion survives deployment.
CREATE TABLE live_rule_template (
    source_id BIGINT NOT NULL,
    template_id BIGINT NOT NULL,
    template_revision BIGINT NOT NULL,
    rule_id BIGINT,
    disabled_reason VARCHAR(200),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (source_id, template_id),
    UNIQUE KEY (rule_id)
);
