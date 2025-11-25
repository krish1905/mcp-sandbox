/**
 * Types for task definitions and grading.
 */

export interface TaskDefinition {
  /** Unique task identifier */
  id: string;
  /** Human-readable name */
  name: string;
  /** Full problem description/statement */
  description: string;
  /** Timeout in seconds */
  timeoutSeconds: number;
  /** Files to copy into sandbox at start */
  startingFiles: string[];
  /** Files to extract for grading */
  expectedOutputs: string[];
  /** Grading configuration */
  grading: GradingConfig;
  /** Optional hints for the agent */
  hints?: string[];
  /** Difficulty level */
  difficulty?: "easy" | "medium" | "hard";
  /** Tags for categorization */
  tags?: string[];
}

export interface GradingConfig {
  /** Type of grading to perform */
  type: "spreadsheet_comparison" | "file_comparison" | "custom";
  /** Numeric tolerance for comparisons */
  tolerance?: number;
  /** Whether to check formulas */
  checkFormulas?: boolean;
  /** Specific cells to check (if not all) */
  cellsToCheck?: string[];
  /** Custom grader script path */
  customGraderPath?: string;
  /** Partial credit enabled */
  partialCredit?: boolean;
}

export interface GradingResult {
  /** Score from 0 to 1 */
  score: number;
  /** Whether the task passed (typically score >= threshold) */
  passed: boolean;
  /** Detailed breakdown */
  details: GradingDetails;
  /** List of errors encountered */
  errors: GradingError[];
  /** Time taken to grade in ms */
  gradingTimeMs: number;
}

export interface GradingDetails {
  /** Total cells/items checked */
  totalChecked: number;
  /** Number of correct items */
  correct: number;
  /** Number of incorrect items */
  incorrect: number;
  /** Cells that matched */
  matchedCells?: string[];
  /** Cells that didn't match */
  mismatchedCells?: CellMismatch[];
  /** Formula check results */
  formulaResults?: FormulaCheckResult[];
}

export interface CellMismatch {
  cellRef: string;
  expected: unknown;
  actual: unknown;
  difference?: number;
}

export interface FormulaCheckResult {
  cellRef: string;
  expectedFormula: string;
  actualFormula: string | null;
  matches: boolean;
}

export interface GradingError {
  code: string;
  message: string;
  cellRef?: string;
}

export interface TaskState {
  /** Task definition */
  task: TaskDefinition;
  /** Sandbox ID running the task */
  sandboxId: string;
  /** Current status */
  status: TaskStatus;
  /** Start time */
  startedAt: Date;
  /** Completion time */
  completedAt?: Date;
  /** Grading result if completed */
  gradingResult?: GradingResult;
}

export type TaskStatus =
  | "initializing"
  | "running"
  | "submitted"
  | "grading"
  | "completed"
  | "failed"
  | "timeout";


