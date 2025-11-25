# MCP Sandbox Environment

An RL training environment for AI agents to practice real-world spreadsheet tasks. Supports both programmatic (Tool Use) and GUI-based (Computer Use) interaction via the Model Context Protocol (MCP), with automated grading and isolated Docker sandboxes.

## Architecture

```
┌─────────────────┐
│   AI Agent      │  (Claude, GPT, Local LLM, etc.)
│                 │
└────────┬────────┘
         │ Connects via MCP
         ▼
┌─────────────────┐
│   MCP Server    │  TypeScript, runs on host
│                 │
│ • Exposes tools │
│ • Manages tasks │
│ • Two modes:    │
│   - Tool Use    │
│   - Computer Use│
└────────┬────────┘
         │ Docker API
         ▼
┌─────────────────┐
│ Docker Sandbox  │  Isolated container
│                 │
│ • LibreOffice   │
│ • Python + libs │
│ • Xvfb (GUI)    │
│ • Fresh per task│
└─────────────────┘
```

## Features

- **Two Interaction Modes**:
  - **Tool Use**: Programmatic access via Python (odfpy, pandas)
  - **Computer Use**: GUI automation (screenshots, mouse, keyboard)

- **Sandboxed Environment**:
  - Isolated Docker containers
  - Fresh start for each task
  - Network isolation
  - Configurable timeouts

- **Automated Grading**:
  - Spreadsheet comparison with tolerance
  - Formula verification
  - Partial credit support
  - Custom graders

## Quick Start

### 1. Build the Docker Image

```bash
cd sandbox-image
docker build -t mcp-sandbox:latest .
```

### 2. Generate Task Files

```bash
cd tasks/banking-reserve
pip install odfpy
python generate_files.py
```

### 3. Install MCP Server Dependencies

```bash
cd mcp-server
npm install
```

### 4. Build and Run

```bash
npm run build
npm start
```

## Project Structure

```
mercor/
├── mcp-server/              # TypeScript MCP Server
│   ├── src/
│   │   ├── index.ts         # Entry point
│   │   ├── tools/           # MCP tool definitions
│   │   ├── sandbox/         # Docker container management
│   │   ├── tasks/           # Task loading
│   │   └── grading/         # Evaluation system
│   └── package.json
├── sandbox-image/           # Docker image
│   ├── Dockerfile
│   ├── scripts/             # Python scripts (run inside container)
│   └── entrypoint.sh
├── tasks/                   # Task definitions
│   └── banking-reserve/
│       ├── task.json        # Problem statement
│       ├── starting/        # Initial files
│       ├── oracle/          # Expected output
│       └── grader.py        # Custom grader
└── README.md
```

## Available Tools

### Task Management
| Tool | Description |
|------|-------------|
| `list_tasks` | List available tasks |
| `start_task` | Initialize sandbox with task |
| `get_task_info` | Get problem statement |
| `submit_task` | Submit for grading |
| `reset_task` | Reset to initial state |

### Spreadsheet (Tool Use)
| Tool | Description |
|------|-------------|
| `list_sheets` | List sheet names |
| `read_cell` | Read cell value |
| `write_cell` | Write to cell |
| `read_range` | Read cell range |
| `write_range` | Write to range |
| `get_formula` | Get cell formula |
| `set_formula` | Set cell formula |
| `get_sheet_data` | Get full sheet data |

### Computer Use (GUI)
| Tool | Description |
|------|-------------|
| `screenshot` | Capture screen |
| `mouse_move` | Move cursor |
| `mouse_click` | Click mouse |
| `keyboard_type` | Type text |
| `keyboard_press` | Press key |
| `keyboard_hotkey` | Key combination |
| `open_file_in_libreoffice` | Open file in GUI |

## Creating New Tasks

1. Create a task directory: `tasks/my-task/`

2. Add `task.json`:
```json
{
  "id": "my-task",
  "name": "My Task Name",
  "description": "Full problem description...",
  "timeoutSeconds": 300,
  "startingFiles": ["data.ods"],
  "expectedOutputs": ["data.ods"],
  "grading": {
    "type": "spreadsheet_comparison",
    "tolerance": 0.01,
    "checkFormulas": true
  }
}
```

3. Add starting files to `starting/`

4. Add expected outputs to `oracle/`

5. Optionally add `grader.py` for custom grading

## Development

```bash
# Watch mode
npm run dev

# Run tests
npm test

# Lint
npm run lint
```

## Example Usage (Agent Perspective)

```
Agent: start_task("banking-reserve")
→ Task started, sandbox created

Agent: get_task_info()
→ Returns problem statement

Agent: list_sheets("cash_flows.ods")
→ ["Sheet1"]

Agent: read_range("cash_flows.ods", "Sheet1", "B1", "B10")
→ Returns first 10 cash flow values

Agent: set_formula("cash_flows.ods", "Sheet1", "D2", "=SUMIF(B2:B101,\">0\")")
→ Formula set successfully

Agent: submit_task()
→ Returns grading result with score
```

## License

MIT

