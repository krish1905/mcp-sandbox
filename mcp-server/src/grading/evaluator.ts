/**
 * Evaluator - Grades task submissions by comparing outputs to oracles.
 */

import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import { SandboxManager } from "../sandbox/manager.js";
import { TaskLoader } from "../tasks/loader.js";
import {
  TaskDefinition,
  GradingResult,
  GradingDetails,
  GradingError,
  CellMismatch,
  FormulaCheckResult,
} from "../tasks/types.js";

export class Evaluator {
  constructor(
    private sandboxManager: SandboxManager,
    private taskLoader: TaskLoader
  ) {}

  /**
   * Evaluate a task submission.
   */
  async evaluate(sandboxId: string, task: TaskDefinition): Promise<GradingResult> {
    const startTime = Date.now();
    const errors: GradingError[] = [];

    try {
      // Recalculate spreadsheets inside sandbox before extraction
      // This uses LibreOffice headless to compute formula values
      for (const outputFile of task.expectedOutputs) {
        if (outputFile.endsWith('.ods') || outputFile.endsWith('.xlsx')) {
          await this.recalculateInSandbox(sandboxId, outputFile);
        }
      }

      // Extract output files from sandbox
      const outputFiles = await this.sandboxManager.copyFilesFromSandbox(
        sandboxId,
        task.expectedOutputs
      );

      // Get oracle files
      const oracleFiles = await this.taskLoader.getOracleFiles(task.id);

      // Grade based on type
      let details: GradingDetails;
      
      switch (task.grading.type) {
        case "spreadsheet_comparison":
          details = await this.gradeSpreadsheetComparison(
            outputFiles,
            oracleFiles,
            task,
            errors
          );
          break;
        
        case "file_comparison":
          details = await this.gradeFileComparison(
            outputFiles,
            oracleFiles,
            task,
            errors
          );
          break;
        
        case "custom":
          details = await this.gradeCustom(sandboxId, task, errors);
          break;
        
        default:
          throw new Error(`Unknown grading type: ${task.grading.type}`);
      }

      // Calculate score
      const score = details.totalChecked > 0
        ? details.correct / details.totalChecked
        : 0;

      return {
        score,
        passed: score >= 0.9, // 90% threshold
        details,
        errors,
        gradingTimeMs: Date.now() - startTime,
      };
    } catch (error) {
      errors.push({
        code: "GRADING_ERROR",
        message: error instanceof Error ? error.message : String(error),
      });

      return {
        score: 0,
        passed: false,
        details: {
          totalChecked: 0,
          correct: 0,
          incorrect: 0,
        },
        errors,
        gradingTimeMs: Date.now() - startTime,
      };
    }
  }

  /**
   * Grade spreadsheet files by comparing cell values.
   */
  private async gradeSpreadsheetComparison(
    outputFiles: Record<string, Buffer | string>,
    oracleFiles: Map<string, Buffer>,
    task: TaskDefinition,
    errors: GradingError[]
  ): Promise<GradingDetails> {
    const tolerance = task.grading.tolerance ?? 0.01;
    const checkFormulas = task.grading.checkFormulas ?? false;
    
    let totalChecked = 0;
    let correct = 0;
    let incorrect = 0;
    const mismatchedCells: CellMismatch[] = [];
    const matchedCells: string[] = [];
    const formulaResults: FormulaCheckResult[] = [];

    // Create temporary directory for comparison
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "grading-"));

    try {
      for (const [filename, oracleBuffer] of oracleFiles) {
        const outputContent = outputFiles[filename];
        
        if (!outputContent) {
          errors.push({
            code: "MISSING_OUTPUT",
            message: `Expected output file not found: ${filename}`,
          });
          continue;
        }

        const outputBuffer = typeof outputContent === 'string' 
          ? Buffer.from(outputContent) 
          : outputContent;

        // Write files to temp directory
        const oraclePath = path.join(tempDir, `oracle_${filename}`);
        const outputPath = path.join(tempDir, `output_${filename}`);
        
        await fs.writeFile(oraclePath, oracleBuffer);
        await fs.writeFile(outputPath, outputBuffer);

        // Compare using Python script
        // Note: Formulas were already recalculated in the sandbox before extraction
        const comparisonResult = await this.runSpreadsheetComparison(
          oraclePath,
          outputPath,
          tolerance,
          checkFormulas,
          task.grading.cellsToCheck
        );

        totalChecked += comparisonResult.totalChecked;
        correct += comparisonResult.correct;
        incorrect += comparisonResult.incorrect;
        
        if (comparisonResult.mismatches) {
          mismatchedCells.push(...comparisonResult.mismatches);
        }
        if (comparisonResult.matches) {
          matchedCells.push(...comparisonResult.matches);
        }
        if (comparisonResult.formulaResults) {
          formulaResults.push(...comparisonResult.formulaResults);
        }
      }
    } finally {
      // Clean up temp directory
      await fs.rm(tempDir, { recursive: true, force: true });
    }

    return {
      totalChecked,
      correct,
      incorrect,
      matchedCells,
      mismatchedCells,
      formulaResults: checkFormulas ? formulaResults : undefined,
    };
  }

  /**
   * Recalculate spreadsheet formulas inside the sandbox using LibreOffice headless.
   * LibreOffice will evaluate all formulas and update cached values.
   */
  private async recalculateInSandbox(
    sandboxId: string,
    filename: string
  ): Promise<void> {
    try {
      const filePath = `/workspace/${filename}`;
      
      // Use LibreOffice headless to open and resave the file
      // This recalculates all formulas and updates cached values
      // We use a macro or command-line trick to open, recalc, and save
      const result = await this.sandboxManager.executeCommand(
        sandboxId,
        [
          "bash", "-c",
          // LibreOffice approach: convert to itself, which forces recalculation
          `cd /workspace && libreoffice --headless --calc --convert-to ods --outdir /tmp "${filePath}" && mv /tmp/${filename} "${filePath}"`
        ],
        { timeout: 30000, env: { DISPLAY: ":99", HOME: "/root" } }
      );

      if (result.exitCode !== 0) {
        console.error(`LibreOffice recalculation warning: ${result.stderr}`);
        // Don't fail - we'll still try to compare
      }
    } catch (error) {
      // If recalculation fails, we'll compare with possibly stale values
      console.error(`LibreOffice recalculation failed: ${error}`);
    }
  }

  /**
   * Run Python spreadsheet comparison script.
   */
  private async runSpreadsheetComparison(
    oraclePath: string,
    outputPath: string,
    tolerance: number,
    checkFormulas: boolean,
    cellsToCheck?: string[]
  ): Promise<{
    totalChecked: number;
    correct: number;
    incorrect: number;
    matches?: string[];
    mismatches?: CellMismatch[];
    formulaResults?: FormulaCheckResult[];
  }> {
    // Use a Python script for comparison since we need odfpy/openpyxl
    const script = `
import json
import sys
from pathlib import Path

# Determine file type and load appropriate library
def load_spreadsheet(filepath):
    ext = Path(filepath).suffix.lower()
    if ext == '.ods':
        from odf.opendocument import load as odf_load
        from odf.table import Table, TableRow, TableCell
        from odf.text import P
        
        doc = odf_load(filepath)
        sheets = {}
        for table in doc.spreadsheet.getElementsByType(Table):
            sheet_name = table.getAttribute("name")
            rows = []
            for row in table.getElementsByType(TableRow):
                row_data = []
                for cell in row.getElementsByType(TableCell):
                    value = None
                    value_type = cell.getAttribute("valuetype")
                    formula = cell.getAttribute("formula")
                    
                    if value_type == "float":
                        value = float(cell.getAttribute("value") or 0)
                    elif value_type == "boolean":
                        value = cell.getAttribute("booleanvalue") == "true"
                    else:
                        paragraphs = cell.getElementsByType(P)
                        value = str(paragraphs[0]) if paragraphs else ""
                    
                    row_data.append({"value": value, "formula": formula})
                rows.append(row_data)
            sheets[sheet_name] = rows
        return sheets
    else:
        import openpyxl
        wb = openpyxl.load_workbook(filepath, data_only=False)
        sheets = {}
        for sheet_name in wb.sheetnames:
            sheet = wb[sheet_name]
            rows = []
            for row in sheet.iter_rows():
                row_data = []
                for cell in row:
                    formula = None
                    if cell.data_type == 'f' and isinstance(cell.value, str):
                        formula = cell.value
                    row_data.append({"value": cell.value, "formula": formula})
                rows.append(row_data)
            sheets[sheet_name] = rows
        return sheets

def compare_values(expected, actual, tolerance):
    if expected is None and actual is None:
        return True
    if expected is None or actual is None:
        return False
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        return abs(expected - actual) <= tolerance
    return str(expected) == str(actual)

# Load spreadsheets
oracle = load_spreadsheet(sys.argv[1])
output = load_spreadsheet(sys.argv[2])
tolerance = float(sys.argv[3])
check_formulas = sys.argv[4] == "true"
cells_to_check = json.loads(sys.argv[5]) if len(sys.argv) > 5 and sys.argv[5] != "null" else None

total_checked = 0
correct = 0
incorrect = 0
matches = []
mismatches = []
formula_results = []

for sheet_name, oracle_rows in oracle.items():
    output_rows = output.get(sheet_name, [])
    
    for row_idx, oracle_row in enumerate(oracle_rows):
        output_row = output_rows[row_idx] if row_idx < len(output_rows) else []
        
        for col_idx, oracle_cell in enumerate(oracle_row):
            # Generate cell reference
            col_letter = ""
            temp_col = col_idx
            while temp_col >= 0:
                col_letter = chr(65 + temp_col % 26) + col_letter
                temp_col = temp_col // 26 - 1
            cell_ref = f"{col_letter}{row_idx + 1}"
            
            # Skip if cells_to_check is specified and cell not in list
            if cells_to_check and cell_ref not in cells_to_check:
                continue
            
            output_cell = output_row[col_idx] if col_idx < len(output_row) else {"value": None, "formula": None}
            
            # Skip empty cells in oracle
            if oracle_cell["value"] is None or oracle_cell["value"] == "":
                continue
            
            total_checked += 1
            
            if compare_values(oracle_cell["value"], output_cell["value"], tolerance):
                correct += 1
                matches.append(f"{sheet_name}!{cell_ref}")
            else:
                incorrect += 1
                diff = None
                if isinstance(oracle_cell["value"], (int, float)) and isinstance(output_cell["value"], (int, float)):
                    diff = abs(oracle_cell["value"] - output_cell["value"])
                mismatches.append({
                    "cellRef": f"{sheet_name}!{cell_ref}",
                    "expected": oracle_cell["value"],
                    "actual": output_cell["value"],
                    "difference": diff
                })
            
            # Check formulas if requested
            if check_formulas and oracle_cell["formula"]:
                matches_formula = oracle_cell["formula"] == output_cell["formula"]
                formula_results.append({
                    "cellRef": f"{sheet_name}!{cell_ref}",
                    "expectedFormula": oracle_cell["formula"],
                    "actualFormula": output_cell["formula"],
                    "matches": matches_formula
                })

print(json.dumps({
    "totalChecked": total_checked,
    "correct": correct,
    "incorrect": incorrect,
    "matches": matches[:100],  # Limit for output size
    "mismatches": mismatches[:50],
    "formulaResults": formula_results[:50] if check_formulas else []
}))
`;

    // Write and execute comparison script
    const scriptPath = path.join(os.tmpdir(), `compare_${Date.now()}.py`);
    await fs.writeFile(scriptPath, script);

    try {
      const { execSync } = await import("child_process");
      const result = execSync(
        `python3 "${scriptPath}" "${oraclePath}" "${outputPath}" ${tolerance} ${checkFormulas} '${JSON.stringify(cellsToCheck)}'`,
        { encoding: "utf-8", maxBuffer: 10 * 1024 * 1024 }
      );
      
      return JSON.parse(result);
    } finally {
      await fs.unlink(scriptPath).catch(() => {});
    }
  }

  /**
   * Grade by comparing file contents directly.
   */
  private async gradeFileComparison(
    outputFiles: Record<string, Buffer | string>,
    oracleFiles: Map<string, Buffer>,
    task: TaskDefinition,
    errors: GradingError[]
  ): Promise<GradingDetails> {
    let totalChecked = 0;
    let correct = 0;
    let incorrect = 0;

    for (const [filename, oracleBuffer] of oracleFiles) {
      totalChecked++;
      
      const outputContent = outputFiles[filename];
      if (!outputContent) {
        errors.push({
          code: "MISSING_OUTPUT",
          message: `Expected output file not found: ${filename}`,
        });
        incorrect++;
        continue;
      }

      const outputBuffer = typeof outputContent === 'string' 
        ? Buffer.from(outputContent) 
        : outputContent;

      // Compare buffers
      if (Buffer.compare(oracleBuffer, outputBuffer) === 0) {
        correct++;
      } else {
        incorrect++;
      }
    }

    return {
      totalChecked,
      correct,
      incorrect,
    };
  }

  /**
   * Grade using a custom grader script.
   */
  private async gradeCustom(
    sandboxId: string,
    task: TaskDefinition,
    errors: GradingError[]
  ): Promise<GradingDetails> {
    const graderPath = this.taskLoader.getGraderPath(task.id);

    try {
      // Read grader script
      const graderScript = await fs.readFile(graderPath, "utf-8");

      // Copy grader to sandbox
      await this.sandboxManager.copyFilesToSandbox(sandboxId, {
        "grader.py": graderScript,
      });

      // Run grader
      const result = await this.sandboxManager.executeCommand(
        sandboxId,
        ["python3", "/workspace/grader.py"],
        { timeout: 60000 }
      );

      if (result.exitCode !== 0) {
        errors.push({
          code: "GRADER_ERROR",
          message: result.stderr || `Grader exited with code ${result.exitCode}`,
        });
        return {
          totalChecked: 0,
          correct: 0,
          incorrect: 0,
        };
      }

      // Parse grader output (expects JSON)
      const graderOutput = JSON.parse(result.stdout);
      
      return {
        totalChecked: graderOutput.total_checked || 0,
        correct: graderOutput.correct || 0,
        incorrect: graderOutput.incorrect || 0,
        matchedCells: graderOutput.matched_cells,
        mismatchedCells: graderOutput.mismatched_cells,
      };
    } catch (error) {
      errors.push({
        code: "GRADER_ERROR",
        message: error instanceof Error ? error.message : String(error),
      });
      
      return {
        totalChecked: 0,
        correct: 0,
        incorrect: 0,
      };
    }
  }
}

