/**
 * Command Executor - High-level interface for executing operations in sandboxes.
 * Wraps SandboxManager with convenience methods for spreadsheet and computer use.
 */

import { SandboxManager } from "./manager.js";
import { PythonCommandResult } from "./types.js";

export interface SpreadsheetCell {
  value: unknown;
  type: string;
  formula: string | null;
  cell_ref: string;
}

export interface SpreadsheetRange {
  start: string;
  end: string;
  data: unknown[][];
}

export interface ScreenshotResult {
  image: string;  // Base64 PNG
  format: string;
  width: number;
  height: number;
}

export interface MousePosition {
  x: number;
  y: number;
}

export class CommandExecutor {
  constructor(private sandboxManager: SandboxManager) {}

  // ============ Spreadsheet Operations ============

  async listSheets(sandboxId: string, filename: string): Promise<string[]> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "spreadsheet_ops.py",
      "list_sheets",
      { filename }
    );
    this.assertSuccess(result);
    return result.data as string[];
  }

  async readCell(
    sandboxId: string,
    filename: string,
    sheet: string,
    cellRef: string
  ): Promise<SpreadsheetCell> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "spreadsheet_ops.py",
      "read_cell",
      { filename, sheet, cell_ref: cellRef }
    );
    this.assertSuccess(result);
    return result.data as SpreadsheetCell;
  }

  async writeCell(
    sandboxId: string,
    filename: string,
    sheet: string,
    cellRef: string,
    value: unknown,
    valueType: string = "auto"
  ): Promise<SpreadsheetCell> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "spreadsheet_ops.py",
      "write_cell",
      { filename, sheet, cell_ref: cellRef, value, value_type: valueType }
    );
    this.assertSuccess(result);
    return result.data as SpreadsheetCell;
  }

  async getFormula(
    sandboxId: string,
    filename: string,
    sheet: string,
    cellRef: string
  ): Promise<{ formula: string | null; value: unknown }> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "spreadsheet_ops.py",
      "get_formula",
      { filename, sheet, cell_ref: cellRef }
    );
    this.assertSuccess(result);
    return result.data as { formula: string | null; value: unknown };
  }

  async setFormula(
    sandboxId: string,
    filename: string,
    sheet: string,
    cellRef: string,
    formula: string
  ): Promise<{ cell_ref: string; formula: string }> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "spreadsheet_ops.py",
      "set_formula",
      { filename, sheet, cell_ref: cellRef, formula }
    );
    this.assertSuccess(result);
    return result.data as { cell_ref: string; formula: string };
  }

  async readRange(
    sandboxId: string,
    filename: string,
    sheet: string,
    startRef: string,
    endRef: string
  ): Promise<SpreadsheetRange> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "spreadsheet_ops.py",
      "read_range",
      { filename, sheet, start_ref: startRef, end_ref: endRef }
    );
    this.assertSuccess(result);
    return result.data as SpreadsheetRange;
  }

  async writeRange(
    sandboxId: string,
    filename: string,
    sheet: string,
    startRef: string,
    data: unknown[][]
  ): Promise<{ start: string; rows_written: number; cells_written: number }> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "spreadsheet_ops.py",
      "write_range",
      { filename, sheet, start_ref: startRef, data }
    );
    this.assertSuccess(result);
    return result.data as { start: string; rows_written: number; cells_written: number };
  }

  async getSheetData(
    sandboxId: string,
    filename: string,
    sheet: string,
    maxRows: number = 1000,
    maxCols: number = 100
  ): Promise<{ sheet_name: string; rows: number; data: unknown[][] }> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "spreadsheet_ops.py",
      "get_sheet_data",
      { filename, sheet, max_rows: maxRows, max_cols: maxCols }
    );
    this.assertSuccess(result);
    return result.data as { sheet_name: string; rows: number; data: unknown[][] };
  }

  // ============ Computer Use Operations ============

  async screenshot(sandboxId: string): Promise<ScreenshotResult> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "screenshot",
      {}
    );
    this.assertSuccess(result);
    return result.data as ScreenshotResult;
  }

  async screenshotRegion(
    sandboxId: string,
    x: number,
    y: number,
    width: number,
    height: number
  ): Promise<ScreenshotResult> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "screenshot_region",
      { x, y, width, height }
    );
    this.assertSuccess(result);
    return result.data as ScreenshotResult;
  }

  async mouseMove(
    sandboxId: string,
    x: number,
    y: number,
    duration: number = 0.25
  ): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "mouse_move",
      { x, y, duration }
    );
    this.assertSuccess(result);
  }

  async mouseClick(
    sandboxId: string,
    x?: number,
    y?: number,
    button: "left" | "right" | "middle" = "left",
    clicks: number = 1
  ): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "mouse_click",
      { x, y, button, clicks }
    );
    this.assertSuccess(result);
  }

  async mouseDoubleClick(sandboxId: string, x?: number, y?: number): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "mouse_double_click",
      { x, y }
    );
    this.assertSuccess(result);
  }

  async mouseRightClick(sandboxId: string, x?: number, y?: number): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "mouse_right_click",
      { x, y }
    );
    this.assertSuccess(result);
  }

  async mouseDrag(
    sandboxId: string,
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    duration: number = 0.5
  ): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "mouse_drag",
      { start_x: startX, start_y: startY, end_x: endX, end_y: endY, duration }
    );
    this.assertSuccess(result);
  }

  async mouseScroll(
    sandboxId: string,
    amount: number,
    x?: number,
    y?: number
  ): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "mouse_scroll",
      { amount, x, y }
    );
    this.assertSuccess(result);
  }

  async getMousePosition(sandboxId: string): Promise<MousePosition> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "get_mouse_position",
      {}
    );
    this.assertSuccess(result);
    return result.data as MousePosition;
  }

  async keyboardType(
    sandboxId: string,
    text: string,
    interval: number = 0.02
  ): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "keyboard_type",
      { text, interval }
    );
    this.assertSuccess(result);
  }

  async keyboardPress(
    sandboxId: string,
    key: string,
    presses: number = 1
  ): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "keyboard_press",
      { key, presses }
    );
    this.assertSuccess(result);
  }

  async keyboardHotkey(sandboxId: string, keys: string[]): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "keyboard_hotkey",
      { keys }
    );
    this.assertSuccess(result);
  }

  async getScreenSize(sandboxId: string): Promise<{ width: number; height: number }> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "get_screen_size",
      {}
    );
    this.assertSuccess(result);
    return result.data as { width: number; height: number };
  }

  // ============ LibreOffice Operations ============

  async openFileInLibreOffice(sandboxId: string, filename: string): Promise<{ pid: number }> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "open_file_in_libreoffice",
      { filename }
    );
    this.assertSuccess(result);
    return result.data as { pid: number };
  }

  async saveLibreOffice(sandboxId: string): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "save_libreoffice",
      {}
    );
    this.assertSuccess(result);
  }

  async closeLibreOffice(sandboxId: string): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "close_libreoffice",
      {}
    );
    this.assertSuccess(result);
  }

  // ============ Utility ============

  async wait(sandboxId: string, seconds: number): Promise<void> {
    const result = await this.sandboxManager.executePythonCommand(
      sandboxId,
      "computer_use.py",
      "wait",
      { seconds }
    );
    this.assertSuccess(result);
  }

  private assertSuccess(result: PythonCommandResult): void {
    if (!result.success) {
      throw new Error(
        `Command failed: ${result.error?.message || "Unknown error"} (${result.error?.code || "UNKNOWN"})`
      );
    }
  }
}


