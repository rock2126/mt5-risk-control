CREATE OR REPLACE VIEW demo_trade AS
SELECT dataset,server_name,account_login,symbol,group_name,event_day,section_name,payload,
       JSON_UNQUOTE(JSON_EXTRACT(payload,'$.country')) AS country,
       JSON_UNQUOTE(JSON_EXTRACT(payload,'$.direction')) AS direction,
       CAST(JSON_UNQUOTE(JSON_EXTRACT(payload,'$.volume')) AS DECIMAL(28,8)) AS lots,
       CAST(JSON_UNQUOTE(JSON_EXTRACT(payload,'$.profitUsd')) AS DECIMAL(28,8)) AS gross_usd,
       CAST(JSON_UNQUOTE(JSON_EXTRACT(payload,'$.profit')) AS DECIMAL(28,8)) AS profit,
       CAST(JSON_UNQUOTE(JSON_EXTRACT(payload,'$.commission')) AS DECIMAL(28,8)) AS commission,
       CAST(JSON_UNQUOTE(JSON_EXTRACT(payload,'$.fee')) AS DECIMAL(28,8)) AS fee,
       CAST(JSON_UNQUOTE(JSON_EXTRACT(payload,'$.swap')) AS DECIMAL(28,8)) AS swap,
       CAST(JSON_UNQUOTE(JSON_EXTRACT(payload,'$.usdFactor')) AS DECIMAL(28,10)) AS usd_factor
FROM report_row WHERE dataset IN ('hub-open','hub-report') AND section_name='positions';
