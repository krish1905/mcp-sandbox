#!/usr/bin/env python3
"""
Generate starting and oracle files for the banking-reserve task.
Run this script to create the ODS files.
"""

import random
import os
from pathlib import Path

from odf.opendocument import OpenDocumentSpreadsheet
from odf.table import Table, TableRow, TableCell
from odf.text import P
from odf.style import Style, TextProperties, TableCellProperties


def create_cell(value, value_type="string", formula=None):
    """Create a table cell with the given value."""
    cell = TableCell()
    
    if formula:
        # ODF formulas need 'of:' prefix
        if not formula.startswith("of:"):
            formula = f"of:={formula[1:]}" if formula.startswith("=") else f"of:={formula}"
        cell.setAttribute("formula", formula)
        cell.setAttribute("valuetype", "float")
        if isinstance(value, (int, float)):
            cell.setAttribute("value", str(value))
    elif isinstance(value, (int, float)):
        cell.setAttribute("valuetype", "float")
        cell.setAttribute("value", str(value))
        p = P(text=str(value))
        cell.addElement(p)
    elif isinstance(value, str):
        cell.setAttribute("valuetype", "string")
        p = P(text=value)
        cell.addElement(p)
    else:
        cell.setAttribute("valuetype", "string")
        if value is not None:
            p = P(text=str(value))
            cell.addElement(p)
    
    return cell


def create_empty_cell():
    """Create an empty cell."""
    return TableCell()


def generate_cash_flows(seed=42):
    """Generate 100 random cash flow values."""
    random.seed(seed)
    cash_flows = []
    
    for i in range(100):
        # Mix of positive (inflows) and negative (outflows)
        # Roughly 60% positive, 40% negative
        if random.random() < 0.6:
            # Positive cash flow (income): $1,000 to $50,000
            value = round(random.uniform(1000, 50000), 2)
        else:
            # Negative cash flow (expense): -$500 to -$30,000
            value = round(random.uniform(-30000, -500), 2)
        cash_flows.append(value)
    
    return cash_flows


def create_starting_file(output_path, cash_flows):
    """Create the starting spreadsheet with cash flow data."""
    doc = OpenDocumentSpreadsheet()
    
    # Create the main table
    table = Table(name="Sheet1")
    
    # Header row
    header_row = TableRow()
    header_row.addElement(create_cell("Month"))
    header_row.addElement(create_cell("Cash Flow"))
    header_row.addElement(create_empty_cell())
    header_row.addElement(create_cell("Summary"))
    table.addElement(header_row)
    
    # Add label rows for summary section (without values - agent fills these)
    labels = [
        "Total Inflows",
        "Total Outflows", 
        "Net Cash Flow",
        "Average Monthly",
        "Required Reserve (15%)",
        "Reserve Ratio"
    ]
    
    # Data rows with cash flows
    for i, cf in enumerate(cash_flows):
        row = TableRow()
        row.addElement(create_cell(f"Month {i + 1}"))
        row.addElement(create_cell(cf))
        row.addElement(create_empty_cell())
        
        # Add summary label in column D for first 6 rows
        if i < len(labels):
            row.addElement(create_cell(labels[i]))
        
        table.addElement(row)
    
    doc.spreadsheet.addElement(table)
    doc.save(output_path)
    print(f"Created starting file: {output_path}")


def create_oracle_file(output_path, cash_flows):
    """Create the oracle spreadsheet with correct answers."""
    doc = OpenDocumentSpreadsheet()
    
    # Calculate expected values
    positive_flows = sum(v for v in cash_flows if v > 0)
    negative_flows = sum(v for v in cash_flows if v < 0)
    net_flow = positive_flows + negative_flows
    avg_flow = sum(cash_flows) / len(cash_flows)
    required_reserve = 0.15 * abs(negative_flows)
    reserve_ratio = round(required_reserve / positive_flows, 4)
    
    # Create the main table
    table = Table(name="Sheet1")
    
    # Header row
    header_row = TableRow()
    header_row.addElement(create_cell("Month"))
    header_row.addElement(create_cell("Cash Flow"))
    header_row.addElement(create_empty_cell())
    header_row.addElement(create_cell("Summary"))
    table.addElement(header_row)
    
    # Summary values that go in column D (D2:D7)
    # These are the expected VALUES - formulas are checked separately
    # Formulas are in OpenFormula (ODF) format with:
    # - of:= prefix
    # - semicolons as argument separators
    # - [.A1] format for cell references
    summary_values = [
        (positive_flows, "=SUMIF([.B2:.B101];\">0\")"),       # D2
        (negative_flows, "=SUMIF([.B2:.B101];\"<0\")"),       # D3
        (net_flow, "=[.D2]+[.D3]"),                            # D4
        (avg_flow, "=AVERAGE([.B2:.B101])"),                   # D5
        (required_reserve, "=ABS([.D3])*0.15"),                # D6
        (reserve_ratio, "=ROUND([.D6]/[.D2];4)"),              # D7
    ]
    
    # Data rows
    for i, cf in enumerate(cash_flows):
        row = TableRow()
        row.addElement(create_cell(f"Month {i + 1}"))
        row.addElement(create_cell(cf))
        row.addElement(create_empty_cell())
        
        # Add calculated values in column D for first 6 rows
        if i < len(summary_values):
            value, formula = summary_values[i]
            row.addElement(create_cell(value, formula=formula))
        
        table.addElement(row)
    
    doc.spreadsheet.addElement(table)
    doc.save(output_path)
    print(f"Created oracle file: {output_path}")
    
    # Print expected values for reference
    print("\nExpected values:")
    print(f"  D2 (Total Inflows):  {positive_flows:,.2f}")
    print(f"  D3 (Total Outflows): {negative_flows:,.2f}")
    print(f"  D4 (Net Cash Flow):  {net_flow:,.2f}")
    print(f"  D5 (Average):        {avg_flow:,.2f}")
    print(f"  D6 (Reserve 15%):    {required_reserve:,.2f}")
    print(f"  D7 (Reserve Ratio):  {reserve_ratio}")


def main():
    # Get the directory of this script
    script_dir = Path(__file__).parent
    
    # Create directories
    starting_dir = script_dir / "starting"
    oracle_dir = script_dir / "oracle"
    starting_dir.mkdir(exist_ok=True)
    oracle_dir.mkdir(exist_ok=True)
    
    # Generate cash flows
    cash_flows = generate_cash_flows(seed=42)
    
    # Create files
    create_starting_file(starting_dir / "cash_flows.ods", cash_flows)
    create_oracle_file(oracle_dir / "cash_flows.ods", cash_flows)
    
    print("\nFiles generated successfully!")
    print(f"Starting file: {starting_dir / 'cash_flows.ods'}")
    print(f"Oracle file:   {oracle_dir / 'cash_flows.ods'}")


if __name__ == "__main__":
    main()

