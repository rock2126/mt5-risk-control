CREATE TABLE mt5_history_cursor (
  partition_name VARCHAR(32) PRIMARY KEY,
  last_deal DECIMAL(20,0) NOT NULL DEFAULT 0,
  through_deal DECIMAL(20,0) NOT NULL,
  complete BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE quote_tick (
  source_id BIGINT NOT NULL,
  symbol VARCHAR(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  time_micro BIGINT NOT NULL,
  sequence_no BIGINT NOT NULL,
  bid DECIMAL(32,12) NOT NULL,
  ask DECIMAL(32,12) NOT NULL,
  PRIMARY KEY(source_id,symbol,time_micro,sequence_no),
  FOREIGN KEY(source_id) REFERENCES risk_source(id)
);
CREATE INDEX ix_observation_account_kind ON live_observation(source_id,account_login,kind,observed_at);
