import { defineConfig } from "vite";

// Builds the standalone Colmenis MCP server: one Node script with its dependencies
// bundled, run as `node dist-colmenis-mcp/colmenis-mcp.mjs`.
export default defineConfig({
  publicDir: false,
  ssr: { noExternal: true, target: "node" },
  build: {
    outDir: "dist-colmenis-mcp",
    emptyOutDir: true,
    ssr: "src/colmenis-mcp/main.ts",
    rolldownOptions: {
      output: { entryFileNames: "colmenis-mcp.mjs", codeSplitting: false },
    },
  },
});
