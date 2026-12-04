import { write } from "./client";
import type { AlertRow } from "./types";

export type AlertDecision = "handled" | "ignored" | "viewed";

export function saveAlertDecision(
  row: AlertRow,
  status: AlertDecision,
  note = row.note,
) {
  return write("/alerts/" + row.id, "PUT", {
    status,
    note,
    revision: row.revision,
  });
}
