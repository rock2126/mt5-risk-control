ALTER TABLE risk_alert
    ADD COLUMN received_at DATETIME(6) NOT NULL DEFAULT (UTC_TIMESTAMP(6)),
    ADD INDEX ix_alert_retention (data_mode,received_at,id);

-- Online retention starts at arrival so a delayed source event can still be investigated.
-- Imported Demo records are the reproducible reference dataset.
CREATE VIEW retained_risk_alert AS
SELECT a.* FROM risk_alert a JOIN console_policy p ON p.data_mode=a.data_mode
WHERE (a.data_mode='DEMO' AND a.source_fields IS NOT NULL)
   OR a.received_at >= TIMESTAMPADD(DAY,-p.retention_days,UTC_TIMESTAMP(6));

CREATE OR REPLACE VIEW alert_console AS
SELECT a.id, a.data_mode, a.source_id, a.rule_type, a.status, a.priority, a.summary,
       a.account_login, a.symbol, a.occurred_at, a.revision, a.note, a.handled_by,
       COALESCE(JSON_VALUE(a.source_fields, '$.product'), 'RG') AS product,
       IF(a.source_fields IS NULL,s.name,JSON_VALUE(a.source_fields,'$.dataSourceName')) AS source_name,
       IF(a.source_fields IS NULL,s.platform,JSON_VALUE(a.source_fields,'$.platform')) AS platform,
       IF(a.source_fields IS NULL,JSON_VALUE(rs.definition,'$.nameEn'),JSON_VALUE(a.source_fields,'$.ruleTypeName')) AS rule_type_name,
       IF(a.source_fields IS NULL,COALESCE(JSON_VALUE(a.detail,'$.rule.name'),r.name),JSON_VALUE(a.source_fields,'$.ruleName')) AS rule_name,
       IF(a.source_fields IS NULL,a.account_login,JSON_VALUE(a.source_fields,'$.tradeAccount')) AS trade_account,
       IF(a.source_fields IS NULL,JSON_VALUE(a.detail,'$.event.name'),JSON_VALUE(a.source_fields,'$.accountName')) AS account_name,
       IF(a.source_fields IS NULL,JSON_VALUE(a.detail,'$.event.group'),JSON_VALUE(a.source_fields,'$.groupName')) AS group_name,
       IF(a.source_fields IS NULL,JSON_VALUE(a.detail,'$.event.currency'),JSON_VALUE(a.source_fields,'$.currency')) AS currency,
       IF(a.source_fields IS NULL,JSON_VALUE(a.detail,'$.metric'),JSON_VALUE(a.source_fields,'$.valueText')) AS value_text,
       JSON_VALUE(a.source_fields,'$.serverTime') AS server_time,
       JSON_VALUE(a.source_fields,'$.tzLabel') AS server_zone,
       JSON_VALUE(a.source_fields,'$.assignee') AS assignee,
       CASE WHEN a.revision = 1 THEN JSON_VALUE(a.source_fields,'$.handledAt')
            ELSE DATE_FORMAT(a.decision_at,'%Y-%m-%d %H:%i:%s') END AS handled_at
FROM retained_risk_alert a
LEFT JOIN risk_source s ON s.id=a.source_id AND s.mode=a.data_mode
LEFT JOIN risk_rule r ON r.id=a.rule_id AND r.source_id=a.source_id
LEFT JOIN rule_schema rs ON rs.rule_type=a.rule_type;
