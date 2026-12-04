-- The two captured brokers have separate accounts and report keys. Keep the existing
-- MT5-Live-01 and give the other broker its own MT5-Live-02 identity.
ALTER TABLE console_company
    MODIFY max_mt5_sources BIGINT NOT NULL,
    ALTER COLUMN max_mt4_sources SET DEFAULT 0;

START TRANSACTION;
UPDATE console_company SET
    platforms = IF(JSON_CONTAINS(platforms, '"MT4"'),
        IF(JSON_CONTAINS(platforms, '"MT5"'),
           JSON_REMOVE(platforms, JSON_UNQUOTE(JSON_SEARCH(platforms,'one','MT4'))),
           JSON_SET(platforms, JSON_UNQUOTE(JSON_SEARCH(platforms,'one','MT4')), 'MT5')),
        platforms),
    max_mt5_sources = max_mt5_sources + max_mt4_sources,
    max_mt4_sources = 0,
    revision = revision + 1
WHERE max_mt4_sources <> 0 OR JSON_CONTAINS(platforms, '"MT4"');

UPDATE risk_source SET name=REPLACE(REPLACE(name,'MT4','MT5'),'mt4','mt5'),
    platform=IF(UPPER(platform)='MT4','MT5',platform),revision=revision+1
WHERE UPPER(platform)='MT4' OR LOWER(name) LIKE '%mt4%';

UPDATE risk_rule SET name=REPLACE(REPLACE(name,'MT4','MT5'),'mt4','mt5'),
    config=JSON_REPLACE(config,
        '$.name',REPLACE(REPLACE(config->>'$.name','MT4','MT5'),'mt4','mt5'),
        '$.dataSourceName',REPLACE(REPLACE(config->>'$.dataSourceName','MT4','MT5'),'mt4','mt5'),
        '$.platform',REPLACE(REPLACE(config->>'$.platform','MT4','MT5'),'mt4','mt5')),
    revision=revision+1
WHERE LOWER(CONCAT_WS(' ',name,config->>'$.dataSourceName',config->>'$.platform')) LIKE '%mt4%';

-- These read models contain captured Demo observations, including compound drill-down keys.
UPDATE report_row SET
    server_name=REPLACE(REPLACE(REPLACE(server_name,'MT4-Live-01','MT5-Live-02'),'MT4','MT5'),'mt4','mt5'),
    payload=REPLACE(REPLACE(REPLACE(CAST(payload AS CHAR),'MT4-Live-01','MT5-Live-02'),'MT4','MT5'),'mt4','mt5')
WHERE LOWER(server_name) LIKE '%mt4%' OR LOWER(CAST(payload AS CHAR)) LIKE '%mt4%';
UPDATE demo_report_detail SET
    subject=REPLACE(subject,'MT4-Live-01','MT5-Live-02'),
    query_params=REPLACE(CAST(query_params AS CHAR),'MT4-Live-01','MT5-Live-02'),
    payload=REPLACE(REPLACE(REPLACE(CAST(payload AS CHAR),'MT4-Live-01','MT5-Live-02'),'MT4','MT5'),'mt4','mt5')
WHERE LOWER(subject) LIKE '%mt4%' OR LOWER(CAST(query_params AS CHAR)) LIKE '%mt4%'
    OR LOWER(CAST(payload AS CHAR)) LIKE '%mt4%';
UPDATE risk_alert SET
    detail=REPLACE(REPLACE(CAST(detail AS CHAR),'MT4','MT5'),'mt4','mt5'),
    source_fields=REPLACE(REPLACE(CAST(source_fields AS CHAR),'MT4','MT5'),'mt4','mt5')
WHERE data_mode='DEMO' AND (LOWER(CAST(detail AS CHAR)) LIKE '%mt4%'
    OR LOWER(CAST(source_fields AS CHAR)) LIKE '%mt4%');
COMMIT;
