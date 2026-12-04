CREATE TABLE alert_channel (
  data_mode ENUM('DEMO','LIVE') NOT NULL,
  channel VARCHAR(16) NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  smtp_id BIGINT,
  sender VARCHAR(254),
  sender_name VARCHAR(150),
  recipient VARCHAR(254),
  destination TEXT,
  credential TEXT,
  revision BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY(data_mode,channel),
  CONSTRAINT fk_channel_smtp FOREIGN KEY(smtp_id) REFERENCES smtp_service(id)
);
INSERT INTO alert_channel(data_mode,channel)
SELECT p.data_mode,c.channel FROM console_policy p CROSS JOIN
JSON_TABLE('["email","telegram","teams","slack","lark","http"]','$[*]'
  COLUMNS(channel VARCHAR(16) PATH '$')) c;

CREATE TABLE alert_delivery (
  alert_id BIGINT NOT NULL,
  channel VARCHAR(16) NOT NULL,
  data_mode ENUM('DEMO','LIVE') NOT NULL,
  config_revision BIGINT NOT NULL,
  state ENUM('pending','sending','sent','failed','cancelled') NOT NULL DEFAULT 'pending',
  attempts INT NOT NULL DEFAULT 0,
  next_attempt TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  lease VARCHAR(36),
  updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY(alert_id,channel),
  KEY ix_delivery_due(state,next_attempt),
  CONSTRAINT fk_delivery_alert FOREIGN KEY(alert_id) REFERENCES risk_alert(id),
  CONSTRAINT fk_delivery_channel FOREIGN KEY(data_mode,channel) REFERENCES alert_channel(data_mode,channel)
);
