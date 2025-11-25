/**
 * Types for sandbox management and container operations.
 */

export interface SandboxConfig {
  /** Docker image to use for sandbox */
  imageName: string;
  /** Maximum time in seconds before container is killed */
  timeoutSeconds: number;
  /** Memory limit (e.g., "512m", "1g") */
  memoryLimit: string;
  /** CPU limit (number of cores) */
  cpuLimit: number;
  /** Enable network access */
  networkEnabled: boolean;
  /** Enable VNC for debugging */
  vncEnabled: boolean;
  /** Working directory inside container */
  workDir: string;
}

export interface Sandbox {
  /** Unique sandbox identifier */
  id: string;
  /** Docker container ID */
  containerId: string;
  /** Associated task ID */
  taskId: string;
  /** Current status */
  status: SandboxStatus;
  /** Creation timestamp */
  createdAt: Date;
  /** Configuration used */
  config: SandboxConfig;
}

export type SandboxStatus = 
  | "creating"
  | "running"
  | "stopped"
  | "error"
  | "destroyed";

export interface ExecResult {
  /** Exit code from the command */
  exitCode: number;
  /** Standard output */
  stdout: string;
  /** Standard error */
  stderr: string;
  /** Execution time in milliseconds */
  durationMs: number;
}

export interface FileMap {
  [relativePath: string]: Buffer | string;
}

export interface PythonCommandResult {
  success: boolean;
  data?: unknown;
  error?: {
    code: string;
    message: string;
  };
}

export const DEFAULT_SANDBOX_CONFIG: SandboxConfig = {
  imageName: "mcp-sandbox:latest",
  timeoutSeconds: 300,
  memoryLimit: "1g",
  cpuLimit: 1,
  networkEnabled: false,
  vncEnabled: false,
  workDir: "/workspace",
};


