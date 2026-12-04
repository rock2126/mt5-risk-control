package com.vts.lex.risk.reports;

import com.vts.lex.risk.DataMode;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reports")
@Transactional(readOnly = true)
public class LedgerSummary {
  private final NamedParameterJdbcTemplate jdbc;
  private final DataMode mode;

  public LedgerSummary(NamedParameterJdbcTemplate jdbc, DataMode mode) {
    this.jdbc = jdbc;
    this.mode = mode;
  }

  public record SnapshotDay(String day, String platform, String server, long positions) {}

  @GetMapping("/hub-eodpos/snapshot-days")
  public List<SnapshotDay> days() {
    mode.require("DEMO");
    return jdbc.query(
        "SELECT event_day,payload->>'$.platform' platform,server_name,COUNT(*) FROM report_row"
            + " WHERE dataset='hub-eodpos' AND section_name='rows' GROUP BY"
            + " event_day,platform,server_name ORDER BY event_day DESC,platform,server_name",
        (rs, i) ->
            new SnapshotDay(rs.getString(1), rs.getString(2), rs.getString(3), rs.getLong(4)));
  }

  public record PositionTotals(
      long positions, long accounts, BigDecimal lots, BigDecimal profit, String currency) {}

  @GetMapping("/hub-eodpos/totals")
  public PositionTotals positions(@ModelAttribute ReportFilter filter) {
    mode.require("DEMO");
    var params = params("hub-eodpos");
    String sql =
        """
SELECT COUNT(*),COUNT(DISTINCT server_name,account_login),
  SUM(CAST(payload->>'$.lots' AS DECIMAL(30,8))),
  SUM(CAST(payload->>'$.profit' AS DECIMAL(30,8))),
  CASE WHEN COUNT(DISTINCT payload->>'$.currency')=1 THEN MIN(payload->>'$.currency') ELSE NULL END
FROM report_row
"""
            + filter.conditions(params);
    return jdbc.queryForObject(
        sql,
        params,
        (rs, i) ->
            new PositionTotals(
                rs.getLong(1),
                rs.getLong(2),
                rs.getBigDecimal(3),
                rs.getBigDecimal(4),
                rs.getString(5)));
  }

  public record CashFlow(String kind, long entries, BigDecimal amountUsd, long unconverted) {}

  @GetMapping("/hub-balance/totals")
  public List<CashFlow> balance(@ModelAttribute ReportFilter filter) {
    mode.require("DEMO");
    var params = params("hub-balance");
    String sql =
        """
        SELECT payload->>'$.kind' AS kind, COUNT(*),
          SUM(CAST(NULLIF(payload->>'$.amountUsd','null') AS DECIMAL(30,8))),
          COUNT(*)-COUNT(NULLIF(payload->>'$.amountUsd','null'))
        FROM report_row
        """
            + filter.conditions(params)
            + " GROUP BY kind ORDER BY kind";
    return jdbc.query(
        sql,
        params,
        (rs, i) ->
            new CashFlow(rs.getString(1), rs.getLong(2), rs.getBigDecimal(3), rs.getLong(4)));
  }

  private Map<String, Object> params(String dataset) {
    var params = new HashMap<String, Object>();
    params.put("dataset", dataset);
    params.put("section", "rows");
    return params;
  }
}
