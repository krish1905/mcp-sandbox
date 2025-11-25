/**
 * Task Loader - Loads task definitions and files from disk.
 */

import * as fs from "fs/promises";
import * as path from "path";
import { TaskDefinition } from "./types.js";

export class TaskLoader {
  private tasksDir: string;
  private taskCache: Map<string, TaskDefinition> = new Map();

  constructor(tasksDir: string) {
    this.tasksDir = tasksDir;
  }

  /**
   * Load a task definition by ID.
   */
  async loadTask(taskId: string): Promise<TaskDefinition> {
    // Check cache
    const cached = this.taskCache.get(taskId);
    if (cached) {
      return cached;
    }

    const taskPath = path.join(this.tasksDir, taskId, "task.json");
    
    try {
      const content = await fs.readFile(taskPath, "utf-8");
      const task: TaskDefinition = JSON.parse(content);
      
      // Validate required fields
      this.validateTask(task);
      
      this.taskCache.set(taskId, task);
      return task;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new Error(`Task not found: ${taskId}`);
      }
      throw error;
    }
  }

  /**
   * Get starting files for a task.
   */
  async getStartingFiles(taskId: string): Promise<Map<string, Buffer>> {
    const task = await this.loadTask(taskId);
    const files = new Map<string, Buffer>();
    const startingDir = path.join(this.tasksDir, taskId, "starting");

    for (const filename of task.startingFiles) {
      const filePath = path.join(startingDir, filename);
      try {
        const content = await fs.readFile(filePath);
        files.set(filename, content);
      } catch (error) {
        console.error(`Failed to load starting file ${filename}:`, error);
        throw new Error(`Starting file not found: ${filename}`);
      }
    }

    return files;
  }

  /**
   * Get oracle (expected output) files for a task.
   */
  async getOracleFiles(taskId: string): Promise<Map<string, Buffer>> {
    const task = await this.loadTask(taskId);
    const files = new Map<string, Buffer>();
    const oracleDir = path.join(this.tasksDir, taskId, "oracle");

    for (const filename of task.expectedOutputs) {
      const filePath = path.join(oracleDir, filename);
      try {
        const content = await fs.readFile(filePath);
        files.set(filename, content);
      } catch (error) {
        console.error(`Failed to load oracle file ${filename}:`, error);
        throw new Error(`Oracle file not found: ${filename}`);
      }
    }

    return files;
  }

  /**
   * Get the grader script path for a task.
   */
  getGraderPath(taskId: string): string {
    return path.join(this.tasksDir, taskId, "grader.py");
  }

  /**
   * List all available tasks.
   */
  async listTasks(): Promise<TaskDefinition[]> {
    const entries = await fs.readdir(this.tasksDir, { withFileTypes: true });
    const tasks: TaskDefinition[] = [];

    for (const entry of entries) {
      if (entry.isDirectory()) {
        try {
          const task = await this.loadTask(entry.name);
          tasks.push(task);
        } catch {
          // Skip invalid task directories
          console.warn(`Skipping invalid task directory: ${entry.name}`);
        }
      }
    }

    return tasks;
  }

  /**
   * Validate task definition.
   */
  private validateTask(task: TaskDefinition): void {
    const required = ["id", "name", "description", "startingFiles", "expectedOutputs", "grading"];
    
    for (const field of required) {
      if (!(field in task)) {
        throw new Error(`Task missing required field: ${field}`);
      }
    }

    if (!task.timeoutSeconds || task.timeoutSeconds <= 0) {
      task.timeoutSeconds = 300; // Default 5 minutes
    }

    if (!["spreadsheet_comparison", "file_comparison", "custom"].includes(task.grading.type)) {
      throw new Error(`Invalid grading type: ${task.grading.type}`);
    }
  }

  /**
   * Clear the task cache.
   */
  clearCache(): void {
    this.taskCache.clear();
  }
}


