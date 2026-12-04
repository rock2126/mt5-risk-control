INSERT INTO console_role(role_key,label,system_role) VALUES ('COMPANY_READER','公司风控只读',TRUE);
INSERT INTO console_role_grant(role_key,permission) VALUES
('COMPANY_READER','RULE_READ'),('COMPANY_READER','ALERT_READ');

CREATE TABLE company_owned_source (
    source_id BIGINT PRIMARY KEY,
    company_id BIGINT NOT NULL,
    UNIQUE (source_id,company_id),
    FOREIGN KEY (source_id) REFERENCES risk_source(id),
    FOREIGN KEY (company_id) REFERENCES console_company(id)
);
CREATE TABLE company_reader (
    user_id BIGINT NOT NULL,
    company_id BIGINT NOT NULL,
    PRIMARY KEY (user_id,company_id),
    FOREIGN KEY (user_id) REFERENCES console_user(id),
    FOREIGN KEY (company_id) REFERENCES console_company(id)
);
CREATE TABLE company_reader_source (
    user_id BIGINT NOT NULL,
    company_id BIGINT NOT NULL,
    source_id BIGINT NOT NULL,
    PRIMARY KEY (user_id,source_id),
    FOREIGN KEY (user_id,company_id) REFERENCES company_reader(user_id,company_id) ON DELETE CASCADE,
    FOREIGN KEY (source_id,company_id) REFERENCES company_owned_source(source_id,company_id)
);
CREATE TABLE company_reader_rule_type (
    user_id BIGINT NOT NULL,
    company_id BIGINT NOT NULL,
    rule_type INT NOT NULL,
    PRIMARY KEY (user_id,company_id,rule_type),
    FOREIGN KEY (user_id,company_id) REFERENCES company_reader(user_id,company_id) ON DELETE CASCADE,
    FOREIGN KEY (rule_type) REFERENCES rule_schema(rule_type)
);
CREATE VIEW visible_company_source AS
SELECT g.user_id,g.source_id,g.company_id FROM company_reader_source g
JOIN console_company c ON c.id=g.company_id AND c.active
JOIN risk_source s ON s.id=g.source_id AND s.active AND s.mode=c.data_mode;
CREATE VIEW visible_company_rule_type AS
SELECT s.user_id,s.source_id,t.rule_type FROM visible_company_source s
JOIN company_reader_rule_type t ON t.user_id=s.user_id AND t.company_id=s.company_id;
