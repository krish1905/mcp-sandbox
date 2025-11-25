/**
 * Spreadsheet Tool Definitions - MCP tools for spreadsheet operations.
 */

import { z } from "zod";

export const spreadsheetTools = [
  {
    name: "list_sheets",
    description: "List all sheet names in a spreadsheet file",
    inputSchema: {
      type: "object" as const,
      properties: {
        filename: {
          type: "string",
          description: "Name of the spreadsheet file (e.g., 'data.ods', 'report.xlsx')",
        },
      },
      required: ["filename"],
    },
  },
  {
    name: "read_cell",
    description: "Read the value, type, and formula from a specific cell",
    inputSchema: {
      type: "object" as const,
      properties: {
        filename: {
          type: "string",
          description: "Name of the spreadsheet file",
        },
        sheet: {
          type: "string",
          description: "Name of the sheet",
        },
        cell_ref: {
          type: "string",
          description: "Cell reference (e.g., 'A1', 'B10', 'AA100')",
        },
      },
      required: ["filename", "sheet", "cell_ref"],
    },
  },
  {
    name: "write_cell",
    description: "Write a value to a specific cell",
    inputSchema: {
      type: "object" as const,
      properties: {
        filename: {
          type: "string",
          description: "Name of the spreadsheet file",
        },
        sheet: {
          type: "string",
          description: "Name of the sheet",
        },
        cell_ref: {
          type: "string",
          description: "Cell reference (e.g., 'A1', 'B10')",
        },
        value: {
          type: ["string", "number", "boolean"],
          description: "Value to write to the cell",
        },
      },
      required: ["filename", "sheet", "cell_ref", "value"],
    },
  },
  {
    name: "read_range",
    description: "Read values from a range of cells",
    inputSchema: {
      type: "object" as const,
      properties: {
        filename: {
          type: "string",
          description: "Name of the spreadsheet file",
        },
        sheet: {
          type: "string",
          description: "Name of the sheet",
        },
        start_ref: {
          type: "string",
          description: "Starting cell reference (e.g., 'A1')",
        },
        end_ref: {
          type: "string",
          description: "Ending cell reference (e.g., 'D10')",
        },
      },
      required: ["filename", "sheet", "start_ref", "end_ref"],
    },
  },
  {
    name: "write_range",
    description: "Write a 2D array of values to a range starting at a specific cell",
    inputSchema: {
      type: "object" as const,
      properties: {
        filename: {
          type: "string",
          description: "Name of the spreadsheet file",
        },
        sheet: {
          type: "string",
          description: "Name of the sheet",
        },
        start_ref: {
          type: "string",
          description: "Starting cell reference (e.g., 'A1')",
        },
        data: {
          type: "array",
          items: {
            type: "array",
          },
          description: "2D array of values to write (rows x columns)",
        },
      },
      required: ["filename", "sheet", "start_ref", "data"],
    },
  },
  {
    name: "get_formula",
    description: "Get the formula from a specific cell",
    inputSchema: {
      type: "object" as const,
      properties: {
        filename: {
          type: "string",
          description: "Name of the spreadsheet file",
        },
        sheet: {
          type: "string",
          description: "Name of the sheet",
        },
        cell_ref: {
          type: "string",
          description: "Cell reference (e.g., 'A1')",
        },
      },
      required: ["filename", "sheet", "cell_ref"],
    },
  },
  {
    name: "set_formula",
    description: "Set a formula in a specific cell",
    inputSchema: {
      type: "object" as const,
      properties: {
        filename: {
          type: "string",
          description: "Name of the spreadsheet file",
        },
        sheet: {
          type: "string",
          description: "Name of the sheet",
        },
        cell_ref: {
          type: "string",
          description: "Cell reference (e.g., 'A1')",
        },
        formula: {
          type: "string",
          description: "Formula to set (e.g., '=SUM(A1:A10)', '=AVERAGE(B1:B5)')",
        },
      },
      required: ["filename", "sheet", "cell_ref", "formula"],
    },
  },
  {
    name: "get_sheet_data",
    description: "Get all data from a sheet as a 2D array (useful for understanding the full spreadsheet structure)",
    inputSchema: {
      type: "object" as const,
      properties: {
        filename: {
          type: "string",
          description: "Name of the spreadsheet file",
        },
        sheet: {
          type: "string",
          description: "Name of the sheet",
        },
        max_rows: {
          type: "number",
          description: "Maximum number of rows to read (default: 1000)",
        },
        max_cols: {
          type: "number",
          description: "Maximum number of columns to read (default: 100)",
        },
      },
      required: ["filename", "sheet"],
    },
  },
];

// Zod schemas for validation
export const ListSheetsSchema = z.object({
  filename: z.string(),
});

export const ReadCellSchema = z.object({
  filename: z.string(),
  sheet: z.string(),
  cell_ref: z.string(),
});

export const WriteCellSchema = z.object({
  filename: z.string(),
  sheet: z.string(),
  cell_ref: z.string(),
  value: z.union([z.string(), z.number(), z.boolean()]),
});

export const ReadRangeSchema = z.object({
  filename: z.string(),
  sheet: z.string(),
  start_ref: z.string(),
  end_ref: z.string(),
});

export const WriteRangeSchema = z.object({
  filename: z.string(),
  sheet: z.string(),
  start_ref: z.string(),
  data: z.array(z.array(z.unknown())),
});

export const GetFormulaSchema = z.object({
  filename: z.string(),
  sheet: z.string(),
  cell_ref: z.string(),
});

export const SetFormulaSchema = z.object({
  filename: z.string(),
  sheet: z.string(),
  cell_ref: z.string(),
  formula: z.string(),
});

export const GetSheetDataSchema = z.object({
  filename: z.string(),
  sheet: z.string(),
  max_rows: z.number().optional(),
  max_cols: z.number().optional(),
});


