CREATE DATABASE vts_ledger;
GRANT SELECT ON vts_ledger.* TO 'snapshot_reader'@'%';
USE vts_ledger;
CREATE TABLE trade_account_group(id BIGINT PRIMARY KEY,group_code VARCHAR(20));
CREATE TABLE trade_account(id BIGINT PRIMARY KEY,account_group_id BIGINT,is_deleted BOOLEAN,money DECIMAL(16,4),
    margin DECIMAL(16,4),isolated_margin DECIMAL(16,4),currency_unit VARCHAR(4),create_time TIMESTAMP);
CREATE TABLE trade_bag_order(id BIGINT PRIMARY KEY,trade_account_id BIGINT,symbol VARCHAR(32),buy_sell VARCHAR(2),
    order_volume DECIMAL(16,8),start_price DECIMAL(16,8),margin_type VARCHAR(2),order_margin DECIMAL(16,8),
    stop_loss DECIMAL(16,8),take_profit DECIMAL(16,8),create_time TIMESTAMP,status VARCHAR(2));
CREATE TABLE trade_records(id BIGINT PRIMARY KEY,trade_account_id BIGINT,bag_order_id BIGINT,buy_sell VARCHAR(2),
    in_out VARCHAR(2),trading_volume DECIMAL(16,8),symbol VARCHAR(32),trade_price DECIMAL(16,8),
    start_price DECIMAL(16,8),profit DECIMAL(16,8),handling_fees DECIMAL(16,8),interest_fees DECIMAL(16,8),create_time TIMESTAMP);
CREATE TABLE trade_hedge_lot(fill_id BIGINT PRIMARY KEY,position_id BIGINT,open_side VARCHAR(4),source_code VARCHAR(32),lots DECIMAL(16,8),closed_internal DECIMAL(16,8));
CREATE TABLE trade_hedge_leg(id BIGINT PRIMARY KEY,lot_id BIGINT,fill_id BIGINT,symbol VARCHAR(32),source_code VARCHAR(32),side VARCHAR(4),
    opening BOOLEAN,lots DECIMAL(16,8),filled DECIMAL(16,8),exec_price DECIMAL(16,8),state INT,lp_order_id VARCHAR(32));
INSERT INTO trade_account_group VALUES (1,'real');
INSERT INTO trade_account VALUES (10,1,0,1000,50,0,'USD',UTC_DATE()-INTERVAL 4 DAY);
INSERT INTO trade_bag_order VALUES (20,10,'EURUSD','10',.6,1.1,'10',50,0,0,UTC_DATE()-INTERVAL 3 DAY,'10');
INSERT INTO trade_records VALUES (30,10,20,'10','10',1,'EURUSD',1.1,1.1,0,0,0,UTC_DATE()-INTERVAL 3 DAY),
    (31,10,20,'20','20',.4,'EURUSD',1.15,1.1,5,0,0,UTC_DATE()),
    (32,10,21,'20','10',.5,'EURUSD',1.2,1.2,0,0,0,UTC_DATE()-INTERVAL 2 DAY),
    (33,10,21,'10','20',.5,'EURUSD',1.1,1.2,5,0,0,UTC_DATE()-INTERVAL 1 DAY);
INSERT INTO trade_hedge_lot VALUES (30,20,'BUY','LP1',1,.4),(32,21,'SELL',NULL,.5,.5);
INSERT INTO trade_hedge_leg VALUES (40,30,30,'EURUSD','LP1','BUY',1,1,.4,1.11,2,'LP-40');
CREATE TABLE trade_hedge_allocation(close_fill_id BIGINT,lot_id BIGINT,lots DECIMAL(16,8),price DECIMAL(16,8));
INSERT INTO trade_hedge_allocation VALUES(31,30,.4,1.15);

CREATE TABLE operation_user_daymoney(id VARCHAR(64) PRIMARY KEY, trade_account_id BIGINT, day_str VARCHAR(20), money DECIMAL(20,8));
CREATE TABLE trade_inventory_fee_settlement(bag_order_id BIGINT, settlement_date DATE, currency VARCHAR(32),
    native_fees DECIMAL(24,8), usd_fees DECIMAL(24,8), PRIMARY KEY(bag_order_id,settlement_date));
INSERT INTO operation_user_daymoney VALUES
    ('2026-01-01_10',10,'2026-01-01',999999999999.12345678),
    ('2026-01-02_10',10,'2026-01-02',0),('2026-01-02_11',11,'2026-01-02',-12.34567891);
INSERT INTO trade_inventory_fee_settlement VALUES
    (20,'2026-01-01','EUR',-1.12345678,-1.24681357),
    (20,'2026-01-02','EUR',0,0),(21,'2026-01-02','USD',0.005,0.005);
