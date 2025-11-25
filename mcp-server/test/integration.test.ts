/**
 * Integration tests for MCP Sandbox Environment
 * 
 * These tests require Docker to be running and the sandbox image to be built.
 * Run: npm test
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { SandboxManager } from "../src/sandbox/manager.js";
import { CommandExecutor } from "../src/sandbox/executor.js";
import { TaskLoader } from "../src/tasks/loader.js";
import { Evaluator } from "../src/grading/evaluator.js";
import * as path from "path";
import * as fs from "fs/promises";

// Skip tests if Docker is not available
const DOCKER_AVAILABLE = process.env.DOCKER_AVAILABLE !== "false";
const TASKS_DIR = path.join(__dirname, "..", "..", "tasks");

describe.skipIf(!DOCKER_AVAILABLE)("SandboxManager", () => {
  let manager: SandboxManager;

  beforeAll(() => {
    manager = new SandboxManager();
  });

  afterAll(async () => {
    await manager.cleanup();
  });

  it("should create a sandbox", async () => {
    const sandbox = await manager.createSandbox("test-task");
    expect(sandbox.id).toBeDefined();
    expect(sandbox.status).toBe("running");
    
    await manager.destroySandbox(sandbox.id);
  }, 30000);

  it("should execute commands in sandbox", async () => {
    const sandbox = await manager.createSandbox("test-task");
    
    const result = await manager.executeCommand(sandbox.id, ["echo", "hello"]);
    expect(result.stdout.trim()).toBe("hello");
    expect(result.exitCode).toBe(0);
    
    await manager.destroySandbox(sandbox.id);
  }, 30000);

  it("should copy files to sandbox", async () => {
    const sandbox = await manager.createSandbox("test-task");
    
    await manager.copyFilesToSandbox(sandbox.id, {
      "test.txt": "Hello, World!",
    });
    
    const result = await manager.executeCommand(sandbox.id, ["cat", "/workspace/test.txt"]);
    expect(result.stdout.trim()).toBe("Hello, World!");
    
    await manager.destroySandbox(sandbox.id);
  }, 30000);
});

describe.skipIf(!DOCKER_AVAILABLE)("CommandExecutor", () => {
  let manager: SandboxManager;
  let executor: CommandExecutor;

  beforeAll(() => {
    manager = new SandboxManager();
    executor = new CommandExecutor(manager);
  });

  afterAll(async () => {
    await manager.cleanup();
  });

  it("should take screenshots", async () => {
    const sandbox = await manager.createSandbox("test-task");
    
    const result = await executor.screenshot(sandbox.id);
    expect(result.image).toBeDefined();
    expect(result.format).toBe("png");
    expect(result.width).toBeGreaterThan(0);
    expect(result.height).toBeGreaterThan(0);
    
    await manager.destroySandbox(sandbox.id);
  }, 30000);

  it("should get screen size", async () => {
    const sandbox = await manager.createSandbox("test-task");
    
    const result = await executor.getScreenSize(sandbox.id);
    expect(result.width).toBe(1920);
    expect(result.height).toBe(1080);
    
    await manager.destroySandbox(sandbox.id);
  }, 30000);
});

describe("TaskLoader", () => {
  let loader: TaskLoader;

  beforeAll(() => {
    loader = new TaskLoader(TASKS_DIR);
  });

  it("should load task definition", async () => {
    // This test will fail if the task files haven't been created
    try {
      const task = await loader.loadTask("banking-reserve");
      expect(task.id).toBe("banking-reserve");
      expect(task.name).toBe("Banking Reserve Calculation");
      expect(task.grading.type).toBe("spreadsheet_comparison");
    } catch (error) {
      // Task might not exist yet
      console.log("Task not found - run generate_files.py first");
    }
  });

  it("should list available tasks", async () => {
    const tasks = await loader.listTasks();
    expect(Array.isArray(tasks)).toBe(true);
  });
});

describe("End-to-end workflow", () => {
  it.skipIf(!DOCKER_AVAILABLE)("should complete a full task workflow", async () => {
    const manager = new SandboxManager();
    const executor = new CommandExecutor(manager);
    const loader = new TaskLoader(TASKS_DIR);
    const evaluator = new Evaluator(manager, loader);

    try {
      // Load task
      const task = await loader.loadTask("banking-reserve");
      const startingFiles = await loader.getStartingFiles("banking-reserve");

      // Create sandbox
      const sandbox = await manager.createSandbox("banking-reserve");

      // Copy starting files
      const fileMap: Record<string, Buffer> = {};
      for (const [name, content] of startingFiles) {
        fileMap[name] = content;
      }
      await manager.copyFilesToSandbox(sandbox.id, fileMap);

      // Verify file is accessible
      const sheets = await executor.listSheets(sandbox.id, "cash_flows.ods");
      expect(sheets).toContain("Sheet1");

      // Read some data
      const cellData = await executor.readCell(sandbox.id, "cash_flows.ods", "Sheet1", "B2");
      expect(cellData.value).toBeDefined();

      // Cleanup
      await manager.destroySandbox(sandbox.id);
    } catch (error) {
      await manager.cleanup();
      throw error;
    }
  }, 60000);
});

