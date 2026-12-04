"""Translate archived broker labels when comparing LEX screens and exports to the capture."""
import csv


def mt5_labels(value):
    return value.replace("MT4-Live-01", "MT5-Live-02").replace("MT4", "MT5").replace("mt4", "mt5")


def reference_csv(stream):
    return csv.reader(mt5_labels(line) for line in stream)
