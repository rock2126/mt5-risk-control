package com.vts.lex.risk.reports;

import com.fasterxml.jackson.databind.JsonNode;
import com.vts.lex.risk.JsonValues;
import jakarta.servlet.http.HttpServletResponse;
import java.io.*;
import java.sql.ResultSet;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
  private final com.vts.lex.risk.DataMode mode;

  public record Section(String dataset, String name, JsonNode fields) {}

  public record Page(List<JsonNode> rows, long total, int page, int size) {}

  private final NamedParameterJdbcTemplate jdbc;
  private final JsonValues json;

  public ReportController(
      com.vts.lex.risk.DataMode mode, NamedParameterJdbcTemplate jdbc, JsonValues json) {
    this.mode = mode;
    this.jdbc = jdbc;
    this.json = json;
  }

  @GetMapping
  public List<Section> catalog() {
    mode.require("DEMO");
    return jdbc.query(
        "SELECT dataset,section_name,fields FROM report_section ORDER BY dataset,section_name",
        (rs, i) -> new Section(rs.getString(1), rs.getString(2), json.parse(rs.getString(3))));
  }

  public record Category(String path, long symbols) {}

  @GetMapping("/products/{source}/categories")
  public List<Category> productCategories(@PathVariable long source) {
    mode.require("DEMO");
    mode.requireSource(source);
    return jdbc.query(
        """
        SELECT payload->>'$.category' AS path,COUNT(*) AS symbols FROM report_row
        WHERE dataset='products' AND section_name=:source GROUP BY path ORDER BY path
        """,
        Map.of("source", String.valueOf(source)),
        (rs, i) -> new Category(rs.getString(1), rs.getLong(2)));
  }

  @Transactional(readOnly = true)
  @GetMapping("/{dataset}/{section}")
  public Page page(
      @PathVariable String dataset,
      @PathVariable String section,
      @ModelAttribute ReportFilter filter,
      @RequestParam(defaultValue = "") String sort,
      @RequestParam(defaultValue = "asc") String directionOrder,
      @RequestParam(defaultValue = "1") int page,
      @RequestParam(defaultValue = "50") int size) {
    mode.require("DEMO");
    if (page < 1 || size < 1 || size > 2000)
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid report page");
    var params = new HashMap<String, Object>();
    params.put("dataset", dataset);
    params.put("section", section);
    params.put("limit", size);
    params.put("offset", (long) (page - 1) * size);
    String order = orderBy(fields(params), sort, directionOrder, params);
    String where = filter.conditions(params);
    long count = jdbc.queryForObject("SELECT COUNT(*) FROM report_row" + where, params, Long.class);
    var rows =
        jdbc.query(
            "SELECT payload FROM report_row" + where + order + " LIMIT :limit OFFSET :offset",
            params,
            (rs, i) -> json.parse(rs.getString(1)));
    return new Page(rows, count, page, size);
  }

  @Transactional(readOnly = true)
  @GetMapping("/{dataset}/{section}/csv")
  public void csv(
      @PathVariable String dataset,
      @PathVariable String section,
      @ModelAttribute ReportFilter filter,
      @RequestParam(defaultValue = "") String sort,
      @RequestParam(defaultValue = "asc") String directionOrder,
      @RequestParam(defaultValue = "fields") String layout,
      HttpServletResponse response)
      throws IOException {
    mode.require("DEMO");
    var params = new HashMap<String, Object>();
    params.put("dataset", dataset);
    params.put("section", section);
    JsonNode fields = fields(params);
    String order = orderBy(fields, sort, directionOrder, params);
    String where = filter.conditions(params);
    response.setContentType("text/csv;charset=utf-8");
    response.setHeader(
        "Content-Disposition", "attachment; filename=\"" + dataset + "-" + section + ".csv\"");
    var writer = response.getWriter();
    writer.print('\ufeff');
    List<String> columns = new ArrayList<>();
    fields.forEach(field -> columns.add(field.asText()));
    var trade = layout.equals("console") ? TradeCsv.forSection(dataset, section) : null;
    var dealer = layout.equals("console") ? DealerCsv.forSection(dataset, section) : null;
    if (dealer != null) {
      writer.print(dealer.header());
    } else if (trade == null) {
      writer.print(
          String.join(",", columns.stream().map(ReportController::quote).toList()) + "\r\n");
    } else {
      writer.print(trade.header());
    }
    jdbc.query(
        "SELECT payload FROM report_row" + where + order,
        params,
        (RowCallbackHandler)
            (ResultSet rs) -> {
              var row = json.parse(rs.getString(1));
              if (dealer != null) {
                writer.print("\r\n" + dealer.row(row, rs.getRow()));
                return;
              }
              if (trade != null) {
                writer.print("\r\n" + trade.row(row));
                return;
              }
              var cells = new ArrayList<String>();
              for (String key : columns) {
                var value = row.path(key);
                cells.add(
                    value.isNumber()
                        ? value.asText()
                        : quote(value.isContainerNode() ? value.toString() : value.asText("")));
              }
              writer.print(String.join(",", cells) + "\r\n");
            });
  }

  private static String orderBy(
      JsonNode fields, String sort, String direction, Map<String, Object> args) {
    if (sort.isEmpty()) return " ORDER BY id";
    boolean valid = false;
    for (var field : fields)
      if (field.asText().equals(sort)) {
        valid = true;
        break;
      }
    if (!valid
        || !sort.matches("[A-Za-z0-9_]+")
        || !(direction.equals("asc") || direction.equals("desc")))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid sort");
    args.put("sortPath", "$." + sort);
    return " ORDER BY JSON_EXTRACT(payload,:sortPath) "
        + (direction.equals("desc") ? "DESC" : "ASC")
        + ",id";
  }

  private JsonNode fields(Map<String, Object> params) {
    return jdbc
        .query(
            "SELECT fields FROM report_section WHERE dataset=:dataset AND section_name=:section",
            params,
            (rs, i) -> json.parse(rs.getString(1)))
        .stream()
        .findFirst()
        .orElseThrow(
            () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report section not found"));
  }

  static String quote(String value) {
    String trimmed = value.stripLeading();
    if (!trimmed.isEmpty() && "=+-@".indexOf(trimmed.charAt(0)) >= 0) value = "'" + value;
    return "\"" + value.replace("\"", "\"\"") + "\"";
  }
}
