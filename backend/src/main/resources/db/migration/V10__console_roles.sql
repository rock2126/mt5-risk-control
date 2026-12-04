CREATE TABLE console_role (
    role_key VARCHAR(32) PRIMARY KEY,
    label VARCHAR(100) NOT NULL,
    system_role BOOLEAN NOT NULL DEFAULT FALSE,
    revision BIGINT NOT NULL DEFAULT 1
);
INSERT INTO console_role(role_key,label,system_role) VALUES ('ADMIN','管理员',TRUE),('VIEWER','只读用户',TRUE);
CREATE TABLE console_role_grant (
    role_key VARCHAR(32) NOT NULL,
    permission VARCHAR(40) NOT NULL,
    PRIMARY KEY(role_key,permission),
    FOREIGN KEY(role_key) REFERENCES console_role(role_key) ON DELETE CASCADE
);
ALTER TABLE console_user DROP CHECK chk_console_role;
ALTER TABLE console_user MODIFY role VARCHAR(32) NOT NULL,
    ADD CONSTRAINT fk_console_user_role FOREIGN KEY(role) REFERENCES console_role(role_key);
