import { MCPClient } from "@mastra/mcp";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function findProjectRoot(): string {
  const candidates = [
    path.dirname(fileURLToPath(import.meta.url)),
    process.cwd()
  ];

  for (const candidate of candidates) {
    let current = path.resolve(candidate);

    for (;;) {
      const packagePath = path.join(current, "package.json");
      if (existsSync(packagePath)) {
        try {
          const packageJson = JSON.parse(readFileSync(packagePath, "utf8"));
          if (packageJson.name === "mastra-server") return current;
        } catch {
          // Continue searching upward.
        }
      }

      const parent = path.dirname(current);
      if (parent === current) break;
      current = parent;
    }
  }

  return process.cwd();
}

const projectRoot = findProjectRoot();
const configuredRoot = process.env.MCP_FILESYSTEM_ROOT ?? projectRoot;
const workspaceRoot = path.isAbsolute(configuredRoot)
  ? configuredRoot
  : path.resolve(projectRoot, configuredRoot);

// The MCP filesystem server rejects missing roots and closes the connection.
mkdirSync(workspaceRoot, { recursive: true });

export const mcpClient = new MCPClient({
  id: "my-mcp-client",

  servers: {
    filesystem: {
      command: "npx",

      args: [
        "-y",
        "@modelcontextprotocol/server-filesystem",
        workspaceRoot
      ],

      // Safe discovery/read operations do not need approval.
      // Writes and destructive operations remain approval-gated.
      requireToolApproval: ({ toolName }) => {
        const name = toolName.replace(/^filesystem_/, "");
        return /^(write|create|edit|delete|remove|move|rename|copy)/.test(name);
      }
    }
  }
});
