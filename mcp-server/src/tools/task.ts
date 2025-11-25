/**
 * Task Management Tool Definitions - MCP tools for task lifecycle.
 */

import { z } from "zod";

export const taskTools = [
  {
    name: "list_tasks",
    description: "List all available tasks that can be attempted",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "start_task",
    description: "Initialize a sandbox and start working on a task. This creates an isolated environment with the task's starting files.",
    inputSchema: {
      type: "object" as const,
      properties: {
        task_id: {
          type: "string",
          description: "ID of the task to start (e.g., 'banking-reserve')",
        },
      },
      required: ["task_id"],
    },
  },
  {
    name: "get_task_info",
    description: "Get the problem statement and details of the current task",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "get_workspace_files",
    description: "List all files in the current task's workspace",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "submit_task",
    description: "Submit the current task for grading. This extracts output files and runs the grading script.",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "reset_task",
    description: "Reset the current task to its initial state. This destroys the sandbox and creates a new one with fresh starting files.",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "get_task_status",
    description: "Get the current status of the task (running, submitted, completed, etc.)",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
];

// Zod schemas for validation
export const StartTaskSchema = z.object({
  task_id: z.string(),
});

export const EmptySchema = z.object({});


