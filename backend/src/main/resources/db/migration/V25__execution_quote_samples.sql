CREATE TABLE execution_quote (
    source_id BIGINT NOT NULL,
    symbol VARCHAR(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    time_micro BIGINT NOT NULL,
    sequence_no DECIMAL(20,0) NOT NULL,
    bid DECIMAL(32,12) NOT NULL,
    ask DECIMAL(32,12) NOT NULL,
    PRIMARY KEY(source_id,symbol,time_micro,sequence_no),
    FOREIGN KEY(source_id) REFERENCES risk_source(id)
);
-- Revisit captured fills once to import the broker's contemporaneous bid/ask.
-- Existing observations, operator changes and real-time cursors stay intact.
UPDATE mt5_history_cursor SET last_deal=0,complete=FALSE;
