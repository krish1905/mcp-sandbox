#!/usr/bin/env python3
"""
Custom grader for the banking-reserve task.
Validates both values and formulas in the output spreadsheet.
"""

import json
import sys
from pathlib import Path

# Add odfpy support
from odf.opendocument import load as odf_load
from odf.table import Table, TableRow, TableCell
from odf.text import P


def load_ods(filepath):
    """Load an ODS file and extract cell data."""
    doc = odf_load(filepath)
    sheets = {}
    
    for table in doc.spreadsheet.getElementsByType(Table):
        sheet_name = table.getAttribute("name")
        cells = {}
        
        for row_idx, row in enumerate(table.getElementsByType(TableRow)):
            col_idx = 0
            for cell in row.getElementsByType(TableCell):
                # Handle column repeat
                repeat = int(cell.getAttribute("numbercolumnsrepeated") or 1)
                
                for _ in range(repeat):
                    # Generate cell reference
                    col_letter = ""
                    temp_col = col_idx
                    while temp_col >= 0:
                        col_letter = chr(65 + temp_col % 26) + col_letter
                        temp_col = temp_col // 26 - 1
                    cell_ref = f"{col_letter}{row_idx + 1}"
                    
                    # Get value and formula
                    value = None
                    value_type = cell.getAttribute("valuetype")
                    formula = cell.getAttribute("formula")
                    
                    if value_type == "float":
                        value = float(cell.getAttribute("value") or 0)
                    elif value_type == "percentage":
                        value = float(cell.getAttribute("value") or 0)
                    elif value_type == "boolean":
                        value = cell.getAttribute("booleanvalue") == "true"
                    else:
                        paragraphs = cell.getElementsByType(P)
                        value = str(paragraphs[0]) if paragraphs else ""
                    
                    cells[cell_ref] = {
                        "value": value,
                        "formula": formula,
                        "type": value_type
                    }
                    
                    col_idx += 1
        
        sheets[sheet_name] = cells
    
    return sheets


def check_formula_type(formula, expected_pattern):
    """Check if formula contains expected function/pattern."""
    if not formula:
        return False
    formula_upper = formula.upper()
    return expected_pattern.upper() in formula_upper


def main():
    workspace = Path("/workspace")
    output_file = workspace / "cash_flows.ods"
    
    if not output_file.exists():
        print(json.dumps({
            "total_checked": 0,
            "correct": 0,
            "incorrect": 0,
            "error": "Output file not found"
        }))
        sys.exit(0)
    
    # Load the output spreadsheet
    sheets = load_ods(str(output_file))
    
    # Get the first sheet (or "Sheet1")
    sheet = sheets.get("Sheet1") or sheets.get(list(sheets.keys())[0]) if sheets else {}
    
    # Get cash flow data for validation
    cash_flows = []
    for i in range(2, 102):  # B2:B101
        cell = sheet.get(f"B{i}", {})
        if cell.get("value") is not None:
            cash_flows.append(cell["value"])
    
    if not cash_flows:
        print(json.dumps({
            "total_checked": 0,
            "correct": 0,
            "incorrect": 0,
            "error": "No cash flow data found in column B"
        }))
        sys.exit(0)
    
    # Calculate expected values
    positive_flows = sum(v for v in cash_flows if v > 0)
    negative_flows = sum(v for v in cash_flows if v < 0)
    net_flow = positive_flows + negative_flows
    avg_flow = sum(cash_flows) / len(cash_flows)
    required_reserve = 0.15 * abs(negative_flows)
    reserve_ratio = round(required_reserve / positive_flows, 4) if positive_flows != 0 else 0
    
    # Define expected results
    expected = {
        "D2": {"value": positive_flows, "formula_contains": "SUMIF", "description": "Sum of positive flows"},
        "D3": {"value": negative_flows, "formula_contains": "SUMIF", "description": "Sum of negative flows"},
        "D4": {"value": net_flow, "formula_contains": None, "description": "Net cash flow"},
        "D5": {"value": avg_flow, "formula_contains": "AVERAGE", "description": "Average monthly flow"},
        "D6": {"value": required_reserve, "formula_contains": "ABS", "description": "Required reserve (15%)"},
        "D7": {"value": reserve_ratio, "formula_contains": "ROUND", "description": "Reserve ratio"},
    }
    
    # Grade each cell
    total_checked = 0
    correct = 0
    incorrect = 0
    matched_cells = []
    mismatched_cells = []
    
    tolerance = 0.01
    
    for cell_ref, exp in expected.items():
        total_checked += 1
        actual = sheet.get(cell_ref, {})
        actual_value = actual.get("value")
        actual_formula = actual.get("formula")
        
        # Check value
        value_match = False
        if actual_value is not None and exp["value"] is not None:
            if isinstance(exp["value"], (int, float)) and isinstance(actual_value, (int, float)):
                value_match = abs(exp["value"] - actual_value) <= tolerance
            else:
                value_match = str(exp["value"]) == str(actual_value)
        
        # Check formula (if required)
        formula_match = True
        if exp["formula_contains"]:
            formula_match = check_formula_type(actual_formula, exp["formula_contains"])
        
        # Cell passes if value matches and formula (if required) matches
        if value_match and formula_match:
            correct += 1
            matched_cells.append(cell_ref)
        else:
            incorrect += 1
            mismatch = {
                "cellRef": cell_ref,
                "expected": exp["value"],
                "actual": actual_value,
                "description": exp["description"]
            }
            if not value_match:
                if isinstance(exp["value"], (int, float)) and isinstance(actual_value, (int, float)):
                    mismatch["difference"] = abs(exp["value"] - actual_value)
            if exp["formula_contains"] and not formula_match:
                mismatch["formula_issue"] = f"Expected formula containing '{exp['formula_contains']}', got: {actual_formula}"
            mismatched_cells.append(mismatch)
    
    # Output results
    print(json.dumps({
        "total_checked": total_checked,
        "correct": correct,
        "incorrect": incorrect,
        "matched_cells": matched_cells,
        "mismatched_cells": mismatched_cells,
        "expected_values": {k: v["value"] for k, v in expected.items()},
        "score": correct / total_checked if total_checked > 0 else 0
    }))


if __name__ == "__main__":
    main()


