#!/usr/bin/env python3
"""
Generate starting and oracle files for the data-cleanup task.
"""

import random
from pathlib import Path
from odf.opendocument import OpenDocumentSpreadsheet
from odf.table import Table, TableRow, TableCell
from odf.text import P


def create_cell(value, value_type="string", formula=None):
    """Create a table cell."""
    cell = TableCell()
    
    if formula:
        if not formula.startswith("of:"):
            formula = f"of:={formula[1:]}" if formula.startswith("=") else f"of:={formula}"
        cell.setAttribute("formula", formula)
        if isinstance(value, bool):
            cell.setAttribute("valuetype", "boolean")
            cell.setAttribute("booleanvalue", "true" if value else "false")
        elif isinstance(value, (int, float)):
            cell.setAttribute("valuetype", "float")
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
    
    return cell


def create_empty_cell():
    return TableCell()


def generate_customer_data(seed=123):
    """Generate sample customer data with some intentional issues."""
    random.seed(seed)
    
    first_names = ["John", "Jane", "Bob", "Alice", "Charlie", "Diana", "Eve", "Frank"]
    last_names = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller"]
    domains = ["gmail.com", "yahoo.com", "outlook.com", "company.com"]
    
    customers = []
    for i in range(20):
        customer_id = f"C{1000 + i}"
        name = f"{random.choice(first_names)} {random.choice(last_names)}"
        
        # Some emails valid, some missing @
        if random.random() < 0.8:
            email = f"{name.lower().replace(' ', '.')}@{random.choice(domains)}"
        else:
            email = f"{name.lower().replace(' ', '.')}{random.choice(domains)}"  # Missing @
        
        # Some phones valid (10 digits), some not
        if random.random() < 0.75:
            phone = f"{random.randint(200, 999)}{random.randint(1000000, 9999999)}"
        else:
            phone = f"{random.randint(20, 99)}{random.randint(100000, 999999)}"  # Too short
        
        # Status with inconsistent casing
        status_options = ["Active", "ACTIVE", "active", "Inactive", "INACTIVE", "inactive"]
        status = random.choice(status_options)
        
        customers.append({
            "id": customer_id,
            "name": name,
            "email": email,
            "phone": phone,
            "status": status
        })
    
    return customers


def create_starting_file(output_path, customers):
    """Create starting spreadsheet."""
    doc = OpenDocumentSpreadsheet()
    table = Table(name="Sheet1")
    
    # Header row
    header_row = TableRow()
    headers = ["Customer ID", "Name", "Email", "Phone", "Status", "Valid Email", "Valid Phone", "", "Summary"]
    for h in headers:
        header_row.addElement(create_cell(h))
    table.addElement(header_row)
    
    # Data rows
    for i, cust in enumerate(customers):
        row = TableRow()
        row.addElement(create_cell(cust["id"]))
        row.addElement(create_cell(cust["name"]))
        row.addElement(create_cell(cust["email"]))
        row.addElement(create_cell(cust["phone"]))
        row.addElement(create_cell(cust["status"]))
        # Leave F, G, H empty for agent to fill
        row.addElement(create_empty_cell())
        row.addElement(create_empty_cell())
        row.addElement(create_empty_cell())
        
        # Summary labels in column I
        if i == 0:
            row.addElement(create_cell("Active Count"))
        elif i == 1:
            row.addElement(create_cell("Inactive Count"))
        elif i == 2:
            row.addElement(create_cell("Valid Emails"))
        elif i == 3:
            row.addElement(create_cell("Valid Phones"))
        
        table.addElement(row)
    
    doc.spreadsheet.addElement(table)
    doc.save(output_path)
    print(f"Created starting file: {output_path}")


def create_oracle_file(output_path, customers):
    """Create oracle spreadsheet with correct answers."""
    doc = OpenDocumentSpreadsheet()
    table = Table(name="Sheet1")
    
    # Calculate expected values
    active_count = sum(1 for c in customers if c["status"].lower() == "active")
    inactive_count = sum(1 for c in customers if c["status"].lower() == "inactive")
    valid_emails = sum(1 for c in customers if "@" in c["email"])
    valid_phones = sum(1 for c in customers if len(c["phone"]) == 10 and c["phone"].isdigit())
    
    # Header row
    header_row = TableRow()
    headers = ["Customer ID", "Name", "Email", "Phone", "Status", "Valid Email", "Valid Phone", "", "Summary", "Value"]
    for h in headers:
        header_row.addElement(create_cell(h))
    table.addElement(header_row)
    
    # Data rows
    for i, cust in enumerate(customers):
        row = TableRow()
        row.addElement(create_cell(cust["id"]))
        row.addElement(create_cell(cust["name"]))
        row.addElement(create_cell(cust["email"]))
        row.addElement(create_cell(cust["phone"]))
        row.addElement(create_cell(cust["status"].lower()))  # Standardized
        
        # Validation formulas
        valid_email = "@" in cust["email"]
        valid_phone = len(cust["phone"]) == 10 and cust["phone"].isdigit()
        
        row_num = i + 2
        row.addElement(create_cell(valid_email, formula=f'=ISNUMBER(SEARCH("@",C{row_num}))'))
        row.addElement(create_cell(valid_phone, formula=f'=AND(LEN(D{row_num})=10,ISNUMBER(D{row_num}))'))
        row.addElement(create_empty_cell())
        
        # Summary section
        if i == 0:
            row.addElement(create_cell("Active Count"))
            row.addElement(create_cell(active_count, formula='=COUNTIF(E2:E21,"active")'))
        elif i == 1:
            row.addElement(create_cell("Inactive Count"))
            row.addElement(create_cell(inactive_count, formula='=COUNTIF(E2:E21,"inactive")'))
        elif i == 2:
            row.addElement(create_cell("Valid Emails"))
            row.addElement(create_cell(valid_emails, formula='=COUNTIF(F2:F21,TRUE)'))
        elif i == 3:
            row.addElement(create_cell("Valid Phones"))
            row.addElement(create_cell(valid_phones, formula='=COUNTIF(G2:G21,TRUE)'))
        
        table.addElement(row)
    
    doc.spreadsheet.addElement(table)
    doc.save(output_path)
    print(f"Created oracle file: {output_path}")
    
    print(f"\nExpected values:")
    print(f"  Active customers: {active_count}")
    print(f"  Inactive customers: {inactive_count}")
    print(f"  Valid emails: {valid_emails}")
    print(f"  Valid phones: {valid_phones}")


def main():
    script_dir = Path(__file__).parent
    starting_dir = script_dir / "starting"
    oracle_dir = script_dir / "oracle"
    starting_dir.mkdir(exist_ok=True)
    oracle_dir.mkdir(exist_ok=True)
    
    customers = generate_customer_data(seed=123)
    
    create_starting_file(starting_dir / "customers.ods", customers)
    create_oracle_file(oracle_dir / "customers.ods", customers)
    
    print("\nFiles generated successfully!")


if __name__ == "__main__":
    main()


