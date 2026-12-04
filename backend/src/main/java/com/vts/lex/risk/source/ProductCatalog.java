package com.vts.lex.risk.source;

import com.vts.lex.risk.DataMode;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

/**
 * Resolve a catalog by source identity: two brokers on one platform may list different contracts.
 */
@RestController
public class ProductCatalog {
  private final DataMode mode;
  private final JdbcTemplate jdbc;
  private final Mt5SnapshotDatabase mt5;
  private final Mt5SymbolDirectory paths;
  private final VtsTradingDatabase vts;
  private final VtsSymbolDirectory vtsSymbols;

  public ProductCatalog(
      DataMode mode,
      JdbcTemplate jdbc,
      Mt5SnapshotDatabase mt5,
      Mt5SymbolDirectory paths,
      VtsTradingDatabase vts,
      VtsSymbolDirectory vtsSymbols) {
    this.mode = mode;
    this.jdbc = jdbc;
    this.mt5 = mt5;
    this.paths = paths;
    this.vts = vts;
    this.vtsSymbols = vtsSymbols;
  }

  public record Product(
      String symbol,
      String path,
      String category,
      Object digits,
      Object contractSize,
      String currencyProfit) {}

  public record Catalog(String origin, List<Product> products) {}

  @GetMapping("/api/reports/products/{source}/directory")
  public Catalog read(@PathVariable long source) {
    mode.requireSource(source);
    String intake =
        jdbc.queryForObject("SELECT intake FROM risk_source WHERE id=?", String.class, source);
    if (mode.name().equals("DEMO") && !"api".equals(intake))
      return new Catalog(
          "snapshot",
          jdbc.query(
              """
SELECT symbol,payload->>'$.path',payload->>'$.category',JSON_VALUE(payload,'$.digits' RETURNING UNSIGNED),
  JSON_VALUE(payload,'$.contractSize' RETURNING DECIMAL(28,8)),payload->>'$.currencyProfit'
FROM report_row WHERE dataset='products' AND section_name=? ORDER BY id
""",
              (rs, i) ->
                  new Product(
                      rs.getString(1),
                      rs.getString(2),
                      rs.getString(3),
                      rs.getObject(4),
                      rs.getBigDecimal(5),
                      rs.getString(6)),
              String.valueOf(source)));
    if (source == 103 && mt5.configured())
      return new Catalog(
          "catalog",
          mt5.read(
              conn -> {
                paths.refresh(conn);
                var directory = paths.paths();
                return TradingDatabase.rows(
                        conn,
                        "SELECT Symbol symbol,Digits digits,ContractSize"
                            + " contractSize,CurrencyProfit currencyProfit FROM mt5_symbols ORDER"
                            + " BY Symbol")
                    .stream()
                    .map(
                        row -> {
                          String symbol = (String) row.get("symbol");
                          String path = directory.get(symbol);
                          return product(row, path, parentPath(path));
                        })
                    .toList();
              }));
    if (source == 102 && vts.configured())
      return new Catalog("catalog", vts.read(vtsSymbols::read));
    // API sources can publish symbol metadata on their normal trading events. Only observed
    // symbols are listed until the source supplies its own full instrument catalog.
    return new Catalog(
        "observed",
        jdbc.query(
            """
SELECT symbol,payload->>'$.symbolPath',JSON_VALUE(payload,'$.digits' RETURNING UNSIGNED),
  JSON_VALUE(payload,'$.unitsPerLot' RETURNING DECIMAL(28,8)),payload->>'$.profitCurrency'
FROM (SELECT symbol,payload,ROW_NUMBER() OVER(PARTITION BY symbol ORDER BY observed_at DESC,event_id DESC) n
      FROM live_observation WHERE source_id=? AND symbol IS NOT NULL AND symbol<>'') seen
WHERE n=1 ORDER BY symbol
""",
            (rs, i) ->
                new Product(
                    rs.getString(1),
                    rs.getString(2),
                    parentPath(rs.getString(2)),
                    rs.getObject(3),
                    rs.getBigDecimal(4),
                    rs.getString(5)),
            source));
  }

  private static String parentPath(String path) {
    if (path == null) return "";
    int index = path.lastIndexOf('\\');
    return index < 0 ? "" : path.substring(0, index);
  }

  private static Product product(Map<String, Object> row, String path, String category) {
    return new Product(
        (String) row.get("symbol"),
        path,
        category,
        row.get("digits"),
        row.get("contractSize"),
        (String) row.get("currencyProfit"));
  }
}
