package com.vts.lex.risk;

import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Mappings are evaluated in display order, once per symbol, against its name. */
@Repository
public class SymbolCategories {
  public record Mapping(
      long id, long revision, String pattern, String category, int priority, String updatedAt) {}

  private static final String SELECT =
      """
      SELECT id,revision,config->>'$.pattern',config->>'$.category',
             CAST(config->>'$.priority' AS SIGNED) AS priority,
             COALESCE(DATE_FORMAT(changed_at,'%Y-%m-%dT%H:%i:%s.%fZ'),config->>'$.updatedAt')
      FROM risk_setting WHERE kind='category' AND data_mode=
      """;
  private final JdbcTemplate jdbc;

  public SymbolCategories(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public List<Mapping> forMode(String mode) {
    return read("?", mode);
  }

  public List<Mapping> forSource(long source) {
    return read("(SELECT mode FROM risk_source WHERE id=?)", source);
  }

  private List<Mapping> read(String scope, Object key) {
    return jdbc.query(
        SELECT + scope + " ORDER BY priority,id",
        (rs, i) ->
            new Mapping(
                rs.getLong(1),
                rs.getLong(2),
                rs.getString(3),
                rs.getString(4),
                rs.getInt(5),
                rs.getString(6)),
        key);
  }

  public static Optional<Mapping> match(List<Mapping> mappings, String symbol) {
    return mappings.stream().filter(row -> SymbolMask.matches(symbol, row.pattern())).findFirst();
  }
}
