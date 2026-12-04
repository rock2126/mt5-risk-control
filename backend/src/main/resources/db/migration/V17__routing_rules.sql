CREATE TABLE routing_rule (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  data_mode ENUM('DEMO','LIVE') NOT NULL,
  prototype_id BIGINT,
  revision BIGINT NOT NULL DEFAULT 1,
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE KEY uq_routing_seed(data_mode,prototype_id),
  KEY ix_routing_current(data_mode,deleted)
);
CREATE TABLE routing_rule_version (
  rule_id BIGINT NOT NULL,
  revision BIGINT NOT NULL,
  definition JSON NOT NULL,
  deleted BOOLEAN NOT NULL DEFAULT FALSE,
  actor VARCHAR(128) NOT NULL,
  effective_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY(rule_id,revision),
  FOREIGN KEY(rule_id) REFERENCES routing_rule(id)
);
