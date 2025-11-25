/**
 * Sandbox Manager - Handles Docker container lifecycle.
 * Creates, manages, and destroys isolated sandbox environments.
 */

import Docker from "dockerode";
import { Readable, PassThrough } from "node:stream";
import tar from "tar-stream";
import {
  Sandbox,
  SandboxConfig,
  SandboxStatus,
  ExecResult,
  FileMap,
  DEFAULT_SANDBOX_CONFIG,
  PythonCommandResult,
} from "./types.js";

export class SandboxManager {
  private docker: Docker;
  private sandboxes: Map<string, Sandbox> = new Map();
  private timeoutHandles: Map<string, NodeJS.Timeout> = new Map();

  constructor(dockerOptions?: Docker.DockerOptions) {
    this.docker = new Docker(dockerOptions);
  }

  /**
   * Create a new sandbox for a task.
   */
  async createSandbox(
    taskId: string,
    config: Partial<SandboxConfig> = {}
  ): Promise<Sandbox> {
    const fullConfig: SandboxConfig = { ...DEFAULT_SANDBOX_CONFIG, ...config };
    const sandboxId = `sandbox-${taskId}-${Date.now()}`;

    // Create container
    const container = await this.docker.createContainer({
      Image: fullConfig.imageName,
      name: sandboxId,
      Hostname: "sandbox",
      WorkingDir: fullConfig.workDir,
      Env: [
        `WORKSPACE_PATH=${fullConfig.workDir}`,
        `VNC_ENABLED=${fullConfig.vncEnabled}`,
      ],
      HostConfig: {
        Memory: this.parseMemoryLimit(fullConfig.memoryLimit),
        NanoCpus: fullConfig.cpuLimit * 1e9,
        NetworkMode: fullConfig.networkEnabled ? "bridge" : "none",
        AutoRemove: false,
      },
      Tty: false,
      OpenStdin: false,
    });

    // Start container
    await container.start();

    const sandbox: Sandbox = {
      id: sandboxId,
      containerId: container.id,
      taskId,
      status: "running",
      createdAt: new Date(),
      config: fullConfig,
    };

    this.sandboxes.set(sandboxId, sandbox);

    // Set up timeout
    if (fullConfig.timeoutSeconds > 0) {
      const handle = setTimeout(async () => {
        console.log(`Sandbox ${sandboxId} timed out after ${fullConfig.timeoutSeconds}s`);
        await this.destroySandbox(sandboxId);
      }, fullConfig.timeoutSeconds * 1000);
      this.timeoutHandles.set(sandboxId, handle);
    }

    // Wait for container to be ready
    await this.waitForReady(sandboxId);

    return sandbox;
  }

  /**
   * Wait for sandbox to be ready (Xvfb started).
   */
  private async waitForReady(sandboxId: string, maxWaitMs = 10000): Promise<void> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < maxWaitMs) {
      try {
        const result = await this.executeCommand(sandboxId, [
          "bash", "-c", "xdpyinfo -display :99 > /dev/null 2>&1 && echo ready"
        ]);
        
        if (result.stdout.trim() === "ready") {
          return;
        }
      } catch {
        // Container might not be fully started yet
      }
      
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    console.warn(`Sandbox ${sandboxId} may not be fully ready after ${maxWaitMs}ms`);
  }

  /**
   * Destroy a sandbox and clean up resources.
   */
  async destroySandbox(sandboxId: string): Promise<void> {
    const sandbox = this.sandboxes.get(sandboxId);
    if (!sandbox) {
      throw new Error(`Sandbox not found: ${sandboxId}`);
    }

    // Clear timeout
    const timeoutHandle = this.timeoutHandles.get(sandboxId);
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
      this.timeoutHandles.delete(sandboxId);
    }

    try {
      const container = this.docker.getContainer(sandbox.containerId);
      
      // Stop container if running
      try {
        await container.stop({ t: 5 });
      } catch {
        // Container might already be stopped
      }

      // Remove container
      await container.remove({ force: true });
    } catch (error) {
      console.error(`Error destroying sandbox ${sandboxId}:`, error);
    }

    sandbox.status = "destroyed";
    this.sandboxes.delete(sandboxId);
  }

  /**
   * Reset a sandbox to its initial state.
   */
  async resetSandbox(sandboxId: string): Promise<Sandbox> {
    const sandbox = this.sandboxes.get(sandboxId);
    if (!sandbox) {
      throw new Error(`Sandbox not found: ${sandboxId}`);
    }

    // Destroy and recreate
    await this.destroySandbox(sandboxId);
    return this.createSandbox(sandbox.taskId, sandbox.config);
  }

  /**
   * Execute a command inside the sandbox.
   */
  async executeCommand(
    sandboxId: string,
    cmd: string[],
    options: { timeout?: number; stdin?: string; env?: Record<string, string> } = {}
  ): Promise<ExecResult> {
    const sandbox = this.sandboxes.get(sandboxId);
    if (!sandbox) {
      throw new Error(`Sandbox not found: ${sandboxId}`);
    }

    const container = this.docker.getContainer(sandbox.containerId);
    const startTime = Date.now();

    // Build environment variables - merge defaults with any provided ones
    const defaultEnv: Record<string, string> = {
      DISPLAY: ":99",
      PYTHONUNBUFFERED: "1",
    };
    const mergedEnv = { ...defaultEnv, ...options.env };
    const envArray = Object.entries(mergedEnv).map(([k, v]) => `${k}=${v}`);

    const exec = await container.exec({
      Cmd: cmd,
      AttachStdout: true,
      AttachStderr: true,
      AttachStdin: !!options.stdin,
      Env: envArray,
    });

    return new Promise((resolve, reject) => {
      const timeout = options.timeout || 30000;
      let timeoutId: NodeJS.Timeout | undefined;

      exec.start({ Tty: false }, (err, stream) => {
        if (err) {
          reject(err);
          return;
        }

        if (!stream) {
          reject(new Error("No stream returned from exec"));
          return;
        }

        let stdout = "";
        let stderr = "";

        // Set up timeout
        timeoutId = setTimeout(() => {
          stream.destroy();
          reject(new Error(`Command timed out after ${timeout}ms`));
        }, timeout);

        // Docker multiplexes stdout/stderr when Tty is false
        // Use dockerode's demuxStream helper
        const stdoutStream = new PassThrough();
        const stderrStream = new PassThrough();
        
        container.modem.demuxStream(stream, stdoutStream, stderrStream);
        
        stdoutStream.on('data', (chunk: Buffer) => {
          stdout += chunk.toString();
        });
        
        stderrStream.on('data', (chunk: Buffer) => {
          stderr += chunk.toString();
        });

        stream.on("end", async () => {
          if (timeoutId) clearTimeout(timeoutId);
          
          try {
            const inspectResult = await exec.inspect();
            resolve({
              exitCode: inspectResult.ExitCode ?? -1,
              stdout: stdout.trim(),
              stderr: stderr.trim(),
              durationMs: Date.now() - startTime,
            });
          } catch (inspectErr) {
            resolve({
              exitCode: -1,
              stdout: stdout.trim(),
              stderr: stderr.trim(),
              durationMs: Date.now() - startTime,
            });
          }
        });

        stream.on("error", (streamErr) => {
          if (timeoutId) clearTimeout(timeoutId);
          reject(streamErr);
        });
      });
    });
  }

  /**
   * Execute a Python script command inside the sandbox.
   */
  async executePythonCommand(
    sandboxId: string,
    script: string,
    command: string,
    params: Record<string, unknown> = {}
  ): Promise<PythonCommandResult> {
    const input = JSON.stringify({ command, params });
    // Escape single quotes for shell
    const escapedInput = input.replace(/'/g, "'\\''");
    
    // Use echo to pipe input to avoid Docker stdin issues
    const result = await this.executeCommand(
      sandboxId,
      ["bash", "-c", `echo '${escapedInput}' | python3 /opt/sandbox/${script}`],
      { timeout: 60000 }
    );

    if (result.exitCode !== 0) {
      return {
        success: false,
        error: {
          code: "EXEC_ERROR",
          message: result.stderr || `Command failed with exit code ${result.exitCode}`,
        },
      };
    }

    try {
      return JSON.parse(result.stdout);
    } catch {
      return {
        success: false,
        error: {
          code: "PARSE_ERROR",
          message: `Failed to parse response: ${result.stdout.substring(0, 200)}`,
        },
      };
    }
  }

  /**
   * Copy files into the sandbox.
   */
  async copyFilesToSandbox(
    sandboxId: string,
    files: FileMap
  ): Promise<void> {
    const sandbox = this.sandboxes.get(sandboxId);
    if (!sandbox) {
      throw new Error(`Sandbox not found: ${sandboxId}`);
    }

    const container = this.docker.getContainer(sandbox.containerId);

    // Create tar archive
    const pack = tar.pack();
    
    for (const [path, content] of Object.entries(files)) {
      const buffer = typeof content === "string" ? Buffer.from(content) : content;
      pack.entry({ name: path }, buffer);
    }
    
    pack.finalize();

    // Convert pack stream to buffer
    const chunks: Buffer[] = [];
    for await (const chunk of pack) {
      chunks.push(chunk);
    }
    const tarBuffer = Buffer.concat(chunks);

    // Put archive into container
    await container.putArchive(tarBuffer, { path: sandbox.config.workDir });
  }

  /**
   * Copy files from the sandbox.
   */
  async copyFilesFromSandbox(
    sandboxId: string,
    paths: string[]
  ): Promise<FileMap> {
    const sandbox = this.sandboxes.get(sandboxId);
    if (!sandbox) {
      throw new Error(`Sandbox not found: ${sandboxId}`);
    }

    const container = this.docker.getContainer(sandbox.containerId);
    const result: FileMap = {};

    for (const filePath of paths) {
      try {
        const fullPath = `${sandbox.config.workDir}/${filePath}`;
        const archive = await container.getArchive({ path: fullPath });
        
        const extract = tar.extract();
        const fileContents: Buffer[] = [];
        
        await new Promise<void>((resolve, reject) => {
          extract.on("entry", (header, stream, next) => {
            const chunks: Buffer[] = [];
            stream.on("data", (chunk) => chunks.push(chunk));
            stream.on("end", () => {
              fileContents.push(Buffer.concat(chunks));
              next();
            });
            stream.resume();
          });
          
          extract.on("finish", resolve);
          extract.on("error", reject);
          
          (archive as unknown as Readable).pipe(extract);
        });
        
        if (fileContents.length > 0) {
          result[filePath] = fileContents[0];
        }
      } catch (error) {
        console.error(`Error copying file ${filePath}:`, error);
      }
    }

    return result;
  }

  /**
   * Get sandbox by ID.
   */
  getSandbox(sandboxId: string): Sandbox | undefined {
    return this.sandboxes.get(sandboxId);
  }

  /**
   * Get sandbox by task ID.
   */
  getSandboxByTaskId(taskId: string): Sandbox | undefined {
    for (const sandbox of this.sandboxes.values()) {
      if (sandbox.taskId === taskId) {
        return sandbox;
      }
    }
    return undefined;
  }

  /**
   * List all active sandboxes.
   */
  listSandboxes(): Sandbox[] {
    return Array.from(this.sandboxes.values());
  }

  /**
   * Update sandbox status.
   */
  updateStatus(sandboxId: string, status: SandboxStatus): void {
    const sandbox = this.sandboxes.get(sandboxId);
    if (sandbox) {
      sandbox.status = status;
    }
  }

  /**
   * Parse memory limit string to bytes.
   */
  private parseMemoryLimit(limit: string): number {
    const match = limit.match(/^(\d+)([kmg]?)$/i);
    if (!match) {
      return 512 * 1024 * 1024; // Default 512MB
    }

    const value = parseInt(match[1], 10);
    const unit = match[2].toLowerCase();

    switch (unit) {
      case "k":
        return value * 1024;
      case "m":
        return value * 1024 * 1024;
      case "g":
        return value * 1024 * 1024 * 1024;
      default:
        return value;
    }
  }

  /**
   * Clean up all sandboxes on shutdown.
   */
  async cleanup(): Promise<void> {
    const promises = Array.from(this.sandboxes.keys()).map((id) =>
      this.destroySandbox(id).catch((err) =>
        console.error(`Error cleaning up sandbox ${id}:`, err)
      )
    );
    await Promise.all(promises);
  }
}

