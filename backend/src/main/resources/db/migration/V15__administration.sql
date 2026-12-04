CREATE TABLE console_company (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    data_mode VARCHAR(8) NOT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(150) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    products JSON NOT NULL,
    platforms JSON NOT NULL,
    max_mt4_sources INT NOT NULL,
    max_mt5_sources INT NOT NULL,
    revision BIGINT NOT NULL DEFAULT 1,
    UNIQUE KEY uq_company_code (data_mode,code)
);

CREATE TABLE smtp_service (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    data_mode VARCHAR(8) NOT NULL,
    name VARCHAR(150) NOT NULL,
    host VARCHAR(253) NOT NULL,
    port INT NOT NULL,
    use_tls BOOLEAN NOT NULL,
    smtp_user VARCHAR(254) NOT NULL,
    encrypted_password TEXT,
    verified_senders JSON NOT NULL,
    revision BIGINT NOT NULL DEFAULT 1,
    UNIQUE KEY uq_smtp_name (data_mode,name)
);

CREATE TABLE smtp_company (
    service_id BIGINT NOT NULL REFERENCES smtp_service(id),
    company_id BIGINT NOT NULL REFERENCES console_company(id),
    PRIMARY KEY(service_id,company_id),
    CONSTRAINT fk_smtp_company_service FOREIGN KEY(service_id) REFERENCES smtp_service(id) ON DELETE CASCADE,
    CONSTRAINT fk_smtp_company_company FOREIGN KEY(company_id) REFERENCES console_company(id)
);

CREATE TABLE console_policy (
    data_mode VARCHAR(8) PRIMARY KEY,
    timezone VARCHAR(80) NOT NULL DEFAULT 'UTC',
    retention_days INT NOT NULL DEFAULT 90,
    refresh_sec INT NOT NULL DEFAULT 30,
    storm_per_min INT NOT NULL DEFAULT 60,
    frontend_push BOOLEAN NOT NULL DEFAULT TRUE,
    sound BOOLEAN NOT NULL DEFAULT TRUE,
    desktop_notify BOOLEAN NOT NULL DEFAULT FALSE,
    revision BIGINT NOT NULL DEFAULT 1
);
INSERT INTO console_policy(data_mode) VALUES ('DEMO'),('LIVE');
