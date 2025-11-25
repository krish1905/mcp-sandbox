/**
 * Computer Use Tool Definitions - MCP tools for GUI automation.
 */

import { z } from "zod";

export const computerUseTools = [
  {
    name: "screenshot",
    description: "Capture the current screen state. Returns a base64-encoded PNG image.",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "screenshot_region",
    description: "Capture a specific region of the screen",
    inputSchema: {
      type: "object" as const,
      properties: {
        x: {
          type: "number",
          description: "X coordinate of the top-left corner",
        },
        y: {
          type: "number",
          description: "Y coordinate of the top-left corner",
        },
        width: {
          type: "number",
          description: "Width of the region",
        },
        height: {
          type: "number",
          description: "Height of the region",
        },
      },
      required: ["x", "y", "width", "height"],
    },
  },
  {
    name: "mouse_move",
    description: "Move the mouse cursor to specified coordinates",
    inputSchema: {
      type: "object" as const,
      properties: {
        x: {
          type: "number",
          description: "X coordinate",
        },
        y: {
          type: "number",
          description: "Y coordinate",
        },
        duration: {
          type: "number",
          description: "Duration of movement in seconds (default: 0.25)",
        },
      },
      required: ["x", "y"],
    },
  },
  {
    name: "mouse_click",
    description: "Click the mouse at specified coordinates (or current position if not specified)",
    inputSchema: {
      type: "object" as const,
      properties: {
        x: {
          type: "number",
          description: "X coordinate (optional, uses current position if not specified)",
        },
        y: {
          type: "number",
          description: "Y coordinate (optional, uses current position if not specified)",
        },
        button: {
          type: "string",
          enum: ["left", "right", "middle"],
          description: "Mouse button to click (default: left)",
        },
        clicks: {
          type: "number",
          description: "Number of clicks (default: 1)",
        },
      },
      required: [],
    },
  },
  {
    name: "mouse_double_click",
    description: "Double-click the mouse at specified coordinates",
    inputSchema: {
      type: "object" as const,
      properties: {
        x: {
          type: "number",
          description: "X coordinate",
        },
        y: {
          type: "number",
          description: "Y coordinate",
        },
      },
      required: [],
    },
  },
  {
    name: "mouse_drag",
    description: "Drag from one position to another",
    inputSchema: {
      type: "object" as const,
      properties: {
        start_x: {
          type: "number",
          description: "Starting X coordinate",
        },
        start_y: {
          type: "number",
          description: "Starting Y coordinate",
        },
        end_x: {
          type: "number",
          description: "Ending X coordinate",
        },
        end_y: {
          type: "number",
          description: "Ending Y coordinate",
        },
        duration: {
          type: "number",
          description: "Duration of drag in seconds (default: 0.5)",
        },
      },
      required: ["start_x", "start_y", "end_x", "end_y"],
    },
  },
  {
    name: "mouse_scroll",
    description: "Scroll the mouse wheel",
    inputSchema: {
      type: "object" as const,
      properties: {
        amount: {
          type: "number",
          description: "Scroll amount (positive = up, negative = down)",
        },
        x: {
          type: "number",
          description: "X coordinate (optional)",
        },
        y: {
          type: "number",
          description: "Y coordinate (optional)",
        },
      },
      required: ["amount"],
    },
  },
  {
    name: "keyboard_type",
    description: "Type text using the keyboard (ASCII characters only)",
    inputSchema: {
      type: "object" as const,
      properties: {
        text: {
          type: "string",
          description: "Text to type",
        },
        interval: {
          type: "number",
          description: "Time between keystrokes in seconds (default: 0.02)",
        },
      },
      required: ["text"],
    },
  },
  {
    name: "keyboard_press",
    description: "Press a single key (e.g., 'enter', 'tab', 'escape', 'f1', 'ctrl', 'shift')",
    inputSchema: {
      type: "object" as const,
      properties: {
        key: {
          type: "string",
          description: "Key to press (e.g., 'enter', 'tab', 'escape', 'backspace', 'delete', 'f1'-'f12', 'up', 'down', 'left', 'right')",
        },
        presses: {
          type: "number",
          description: "Number of times to press (default: 1)",
        },
      },
      required: ["key"],
    },
  },
  {
    name: "keyboard_hotkey",
    description: "Press a key combination (hotkey)",
    inputSchema: {
      type: "object" as const,
      properties: {
        keys: {
          type: "array",
          items: { type: "string" },
          description: "List of keys to press together (e.g., ['ctrl', 'c'] for copy, ['ctrl', 's'] for save)",
        },
      },
      required: ["keys"],
    },
  },
  {
    name: "get_screen_size",
    description: "Get the dimensions of the virtual screen",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "get_mouse_position",
    description: "Get the current mouse cursor position",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "open_file_in_libreoffice",
    description: "Open a spreadsheet file in LibreOffice Calc (for GUI-based editing)",
    inputSchema: {
      type: "object" as const,
      properties: {
        filename: {
          type: "string",
          description: "Name of the file to open",
        },
      },
      required: ["filename"],
    },
  },
  {
    name: "save_libreoffice",
    description: "Save the current document in LibreOffice (sends Ctrl+S)",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "close_libreoffice",
    description: "Close LibreOffice (sends Alt+F4)",
    inputSchema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
  {
    name: "wait",
    description: "Wait for a specified number of seconds",
    inputSchema: {
      type: "object" as const,
      properties: {
        seconds: {
          type: "number",
          description: "Number of seconds to wait",
        },
      },
      required: ["seconds"],
    },
  },
];

// Zod schemas for validation
export const ScreenshotRegionSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});

export const MouseMoveSchema = z.object({
  x: z.number(),
  y: z.number(),
  duration: z.number().optional(),
});

export const MouseClickSchema = z.object({
  x: z.number().optional(),
  y: z.number().optional(),
  button: z.enum(["left", "right", "middle"]).optional(),
  clicks: z.number().optional(),
});

export const MouseDragSchema = z.object({
  start_x: z.number(),
  start_y: z.number(),
  end_x: z.number(),
  end_y: z.number(),
  duration: z.number().optional(),
});

export const MouseScrollSchema = z.object({
  amount: z.number(),
  x: z.number().optional(),
  y: z.number().optional(),
});

export const KeyboardTypeSchema = z.object({
  text: z.string(),
  interval: z.number().optional(),
});

export const KeyboardPressSchema = z.object({
  key: z.string(),
  presses: z.number().optional(),
});

export const KeyboardHotkeySchema = z.object({
  keys: z.array(z.string()),
});

export const WaitSchema = z.object({
  seconds: z.number(),
});

export const OpenFileSchema = z.object({
  filename: z.string(),
});


