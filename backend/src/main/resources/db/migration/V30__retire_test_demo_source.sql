-- The prototype used source 1 for TEST DEMO. HUB captures have separate server identities.
START TRANSACTION;
SET @retired = (SELECT id FROM risk_source
    WHERE id=1 AND name='TEST DEMO' AND mode='DEMO' AND intake='managed' FOR UPDATE);
DELETE d FROM alert_delivery d JOIN risk_alert a ON a.id=d.alert_id
    WHERE a.source_id=@retired AND a.data_mode='DEMO';
DELETE FROM risk_alert WHERE source_id=@retired AND data_mode='DEMO';
DELETE t FROM rule_trigger t JOIN risk_rule r ON r.id=t.rule_id WHERE r.source_id=@retired;
DELETE e FROM rule_evaluation e JOIN risk_rule r ON r.id=e.rule_id WHERE r.source_id=@retired;
DELETE FROM risk_rule WHERE source_id=@retired;
DELETE FROM demo_account_alert_snapshot WHERE source_id=@retired;
DELETE FROM report_row WHERE dataset='accounts' AND payload->>'$.dataSourceId'=CAST(@retired AS CHAR);
DELETE FROM report_row WHERE dataset='products' AND section_name=CAST(@retired AS CHAR);
DELETE FROM report_section WHERE dataset='products' AND section_name=CAST(@retired AS CHAR);
DELETE FROM live_observation WHERE source_id=@retired;
DELETE FROM source_snapshot WHERE source_id=@retired;
DELETE FROM engine_inventory WHERE source_id=@retired;
DELETE FROM execution_quote WHERE source_id=@retired;
DELETE FROM quote_tick WHERE source_id=@retired;
DELETE FROM company_reader_source WHERE source_id=@retired;
DELETE FROM company_owned_source WHERE source_id=@retired;
DELETE FROM risk_source WHERE id=@retired;
-- The remaining rows are byte-for-byte the records in the replacement fixtures.
UPDATE demo_import SET sha256='6af83abe4e49c018ebc7d4ac6f4a74d7fcb91d13fac4844bf4da2d3e17363eb3'
WHERE dataset IN ('prototype','alert-display') AND sha256='34e663a8dfff7db3efd06041863f9e35a9fa9f7ceb4c35ec18de803f3b215d64';
UPDATE demo_import SET sha256='1a3efd5e470f813057a4997f7461e289a6bd81c32e1f177c6e59c96b3436cc62'
WHERE dataset='account-alerts' AND sha256='0dbd2c65f6305272d3de6c5affd8a0be16d8bacbabcf7852996241b35a7af95a';
COMMIT;
