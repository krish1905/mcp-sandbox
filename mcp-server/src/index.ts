#!/usr/bin/env node
/**
 * MCP Sandbox Server - Main entry point.
 * Exposes tools for AI agents to interact with sandboxed environments.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ErrorCode,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";

import { SandboxManager } from "./sandbox/manager.js";
import { CommandExecutor } from "./sandbox/executor.js";
import { TaskLoader } from "./tasks/loader.js";
import { TaskState } from "./tasks/types.js";
import { Evaluator } from "./grading/evaluator.js";

import { spreadsheetTools } from "./tools/spreadsheet.js";
import { computerUseTools } from "./tools/computer-use.js";
import { taskTools } from "./tools/task.js";

import * as path from "path";

// Configuration
const TASKS_DIR = process.env.TASKS_DIR || path.join(process.cwd(), "..", "tasks");
const SANDBOX_IMAGE = process.env.SANDBOX_IMAGE || "mcp-sandbox:latest";

class MCPSandboxServer {
  private server: Server;
  private sandboxManager: SandboxManager;
  private executor: CommandExecutor;
  private taskLoader: TaskLoader;
  private evaluator: Evaluator;
  
  // Current task state (single agent for simplicity)
  private currentTask: TaskState | null = null;

  constructor() {
    this.server = new Server(
      {
        name: "mcp-sandbox-server",
        version: "1.0.0",
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
      }
    );

    this.sandboxManager = new SandboxManager();
    this.executor = new CommandExecutor(this.sandboxManager);
    this.taskLoader = new TaskLoader(TASKS_DIR);
    this.evaluator = new Evaluator(this.sandboxManager, this.taskLoader);

    this.setupHandlers();
    this.setupShutdownHandlers();
  }

  private setupHandlers(): void {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [...taskTools, ...spreadsheetTools, ...computerUseTools],
    }));

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        const result = await this.handleToolCall(name, args || {});
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ error: message }),
            },
          ],
          isError: true,
        };
      }
    });

    // List resources
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => {
      const resources: Array<{
        uri: string;
        name: string;
        mimeType: string;
        description: string;
      }> = [];

      if (this.currentTask) {
        resources.push({
          uri: "task://current/statement",
          name: "Current Task Statement",
          mimeType: "text/plain",
          description: "The problem statement for the current task",
        });

        resources.push({
          uri: "task://current/files",
          name: "Workspace Files",
          mimeType: "application/json",
          description: "List of files in the current workspace",
        });
      }

      return { resources };
    });

    // Read resources
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;

      if (uri === "task://current/statement") {
        if (!this.currentTask) {
          throw new McpError(ErrorCode.InvalidRequest, "No task is currently active");
        }
        return {
          contents: [
            {
              uri,
              mimeType: "text/plain",
              text: `# ${this.currentTask.task.name}\n\n${this.currentTask.task.description}`,
            },
          ],
        };
      }

      if (uri === "task://current/files") {
        if (!this.currentTask) {
          throw new McpError(ErrorCode.InvalidRequest, "No task is currently active");
        }
        const files = await this.getWorkspaceFiles();
        return {
          contents: [
            {
              uri,
              mimeType: "application/json",
              text: JSON.stringify(files, null, 2),
            },
          ],
        };
      }

      throw new McpError(ErrorCode.InvalidRequest, `Unknown resource: ${uri}`);
    });
  }

  private async handleToolCall(
    name: string,
    args: Record<string, unknown>
  ): Promise<unknown> {
    // Task management tools
    switch (name) {
      case "list_tasks":
        return this.listTasks();
      case "start_task":
        return this.startTask(args.task_id as string);
      case "get_task_info":
        return this.getTaskInfo();
      case "get_workspace_files":
        return this.getWorkspaceFiles();
      case "submit_task":
        return this.submitTask();
      case "reset_task":
        return this.resetTask();
      case "get_task_status":
        return this.getTaskStatus();
    }

    // All other tools require an active task
    if (!this.currentTask) {
      throw new Error("No task is currently active. Use start_task first.");
    }

    const sandboxId = this.currentTask.sandboxId;

    // Spreadsheet tools
    switch (name) {
      case "list_sheets":
        return this.executor.listSheets(sandboxId, args.filename as string);
      case "read_cell":
        return this.executor.readCell(
          sandboxId,
          args.filename as string,
          args.sheet as string,
          args.cell_ref as string
        );
      case "write_cell":
        return this.executor.writeCell(
          sandboxId,
          args.filename as string,
          args.sheet as string,
          args.cell_ref as string,
          args.value
        );
      case "read_range":
        return this.executor.readRange(
          sandboxId,
          args.filename as string,
          args.sheet as string,
          args.start_ref as string,
          args.end_ref as string
        );
      case "write_range":
        return this.executor.writeRange(
          sandboxId,
          args.filename as string,
          args.sheet as string,
          args.start_ref as string,
          args.data as unknown[][]
        );
      case "get_formula":
        return this.executor.getFormula(
          sandboxId,
          args.filename as string,
          args.sheet as string,
          args.cell_ref as string
        );
      case "set_formula":
        return this.executor.setFormula(
          sandboxId,
          args.filename as string,
          args.sheet as string,
          args.cell_ref as string,
          args.formula as string
        );
      case "get_sheet_data":
        return this.executor.getSheetData(
          sandboxId,
          args.filename as string,
          args.sheet as string,
          args.max_rows as number | undefined,
          args.max_cols as number | undefined
        );
    }

    // Computer use tools
    switch (name) {
      case "screenshot":
        return this.executor.screenshot(sandboxId);
      case "screenshot_region":
        return this.executor.screenshotRegion(
          sandboxId,
          args.x as number,
          args.y as number,
          args.width as number,
          args.height as number
        );
      case "mouse_move":
        await this.executor.mouseMove(
          sandboxId,
          args.x as number,
          args.y as number,
          args.duration as number | undefined
        );
        return { success: true };
      case "mouse_click":
        await this.executor.mouseClick(
          sandboxId,
          args.x as number | undefined,
          args.y as number | undefined,
          args.button as "left" | "right" | "middle" | undefined,
          args.clicks as number | undefined
        );
        return { success: true };
      case "mouse_double_click":
        await this.executor.mouseDoubleClick(
          sandboxId,
          args.x as number | undefined,
          args.y as number | undefined
        );
        return { success: true };
      case "mouse_drag":
        await this.executor.mouseDrag(
          sandboxId,
          args.start_x as number,
          args.start_y as number,
          args.end_x as number,
          args.end_y as number,
          args.duration as number | undefined
        );
        return { success: true };
      case "mouse_scroll":
        await this.executor.mouseScroll(
          sandboxId,
          args.amount as number,
          args.x as number | undefined,
          args.y as number | undefined
        );
        return { success: true };
      case "keyboard_type":
        await this.executor.keyboardType(
          sandboxId,
          args.text as string,
          args.interval as number | undefined
        );
        return { success: true };
      case "keyboard_press":
        await this.executor.keyboardPress(
          sandboxId,
          args.key as string,
          args.presses as number | undefined
        );
        return { success: true };
      case "keyboard_hotkey":
        await this.executor.keyboardHotkey(sandboxId, args.keys as string[]);
        return { success: true };
      case "get_screen_size":
        return this.executor.getScreenSize(sandboxId);
      case "get_mouse_position":
        return this.executor.getMousePosition(sandboxId);
      case "open_file_in_libreoffice":
        return this.executor.openFileInLibreOffice(
          sandboxId,
          args.filename as string
        );
      case "save_libreoffice":
        await this.executor.saveLibreOffice(sandboxId);
        return { success: true };
      case "close_libreoffice":
        await this.executor.closeLibreOffice(sandboxId);
        return { success: true };
      case "wait":
        await this.executor.wait(sandboxId, args.seconds as number);
        return { success: true };
    }

    throw new Error(`Unknown tool: ${name}`);
  }

  // ============ Task Management ============

  private async listTasks(): Promise<unknown> {
    const tasks = await this.taskLoader.listTasks();
    return tasks.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description.substring(0, 200) + (t.description.length > 200 ? "..." : ""),
      difficulty: t.difficulty,
      tags: t.tags,
    }));
  }

  private async startTask(taskId: string): Promise<unknown> {
    // Clean up existing task if any
    if (this.currentTask) {
      await this.sandboxManager.destroySandbox(this.currentTask.sandboxId);
    }

    // Load task definition
    const task = await this.taskLoader.loadTask(taskId);
    const startingFiles = await this.taskLoader.getStartingFiles(taskId);

    // Create sandbox
    const sandbox = await this.sandboxManager.createSandbox(taskId, {
      imageName: SANDBOX_IMAGE,
      timeoutSeconds: task.timeoutSeconds,
    });

    // Copy starting files
    const fileMap: Record<string, Buffer> = {};
    for (const [name, content] of startingFiles) {
      fileMap[name] = content;
    }
    await this.sandboxManager.copyFilesToSandbox(sandbox.id, fileMap);

    // Set up task state
    this.currentTask = {
      task,
      sandboxId: sandbox.id,
      status: "running",
      startedAt: new Date(),
    };

    return {
      message: `Task "${task.name}" started successfully`,
      task_id: task.id,
      sandbox_id: sandbox.id,
      files: task.startingFiles,
      timeout_seconds: task.timeoutSeconds,
    };
  }

  private async getTaskInfo(): Promise<unknown> {
    if (!this.currentTask) {
      throw new Error("No task is currently active");
    }

    const task = this.currentTask.task;
    return {
      id: task.id,
      name: task.name,
      description: task.description,
      starting_files: task.startingFiles,
      expected_outputs: task.expectedOutputs,
      hints: task.hints,
      difficulty: task.difficulty,
      timeout_seconds: task.timeoutSeconds,
      status: this.currentTask.status,
      started_at: this.currentTask.startedAt.toISOString(),
    };
  }

  private async getWorkspaceFiles(): Promise<unknown> {
    if (!this.currentTask) {
      throw new Error("No task is currently active");
    }

    const result = await this.sandboxManager.executeCommand(
      this.currentTask.sandboxId,
      ["python3", "-c", `
import json
import os
from pathlib import Path

workspace = Path('/workspace')
files = []
for item in workspace.rglob('*'):
    if item.is_file():
        files.append({
            'path': str(item.relative_to(workspace)),
            'size': item.stat().st_size
        })
print(json.dumps(files))
`]
    );

    return JSON.parse(result.stdout);
  }

  private async submitTask(): Promise<unknown> {
    if (!this.currentTask) {
      throw new Error("No task is currently active");
    }

    this.currentTask.status = "submitted";

    // Run grading
    this.currentTask.status = "grading";
    const result = await this.evaluator.evaluate(
      this.currentTask.sandboxId,
      this.currentTask.task
    );

    this.currentTask.status = "completed";
    this.currentTask.completedAt = new Date();
    this.currentTask.gradingResult = result;

    return {
      score: result.score,
      passed: result.passed,
      details: result.details,
      errors: result.errors,
      grading_time_ms: result.gradingTimeMs,
    };
  }

  private async resetTask(): Promise<unknown> {
    if (!this.currentTask) {
      throw new Error("No task is currently active");
    }

    const taskId = this.currentTask.task.id;
    
    // Destroy and restart
    await this.sandboxManager.destroySandbox(this.currentTask.sandboxId);
    return this.startTask(taskId);
  }

  private getTaskStatus(): unknown {
    if (!this.currentTask) {
      return { active: false };
    }

    return {
      active: true,
      task_id: this.currentTask.task.id,
      task_name: this.currentTask.task.name,
      status: this.currentTask.status,
      started_at: this.currentTask.startedAt.toISOString(),
      completed_at: this.currentTask.completedAt?.toISOString(),
      grading_result: this.currentTask.gradingResult,
    };
  }

  // ============ Lifecycle ============

  private setupShutdownHandlers(): void {
    const cleanup = async () => {
      console.error("Shutting down MCP server...");
      await this.sandboxManager.cleanup();
      process.exit(0);
    };

    process.on("SIGINT", cleanup);
    process.on("SIGTERM", cleanup);
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("MCP Sandbox Server running on stdio");
  }
}

// Run the server
const server = new MCPSandboxServer();
server.run().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});

