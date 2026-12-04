CREATE TABLE console_user (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(10) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    revision BIGINT NOT NULL DEFAULT 1,
    CONSTRAINT chk_console_role CHECK (role IN ('ADMIN','VIEWER'))
);
-- Serialize first-time provisioning and changes to administrative access across instances.
CREATE TABLE console_user_guard (id INT PRIMARY KEY);
INSERT INTO console_user_guard VALUES (1);
