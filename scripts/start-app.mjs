#!/usr/bin/env node
/**
 * Cross-platform Next.js production launcher for Railway & local runs.
 * Binds 0.0.0.0 and respects Railway's injected PORT environment variable.
 */
import { spawn } from "node:child_process";

const defaultPort = process.argv[2] ?? "3000";
const port = process.env.PORT || defaultPort;
// Always bind 0.0.0.0 in containers (Docker sets HOSTNAME to the container ID).
const host = "0.0.0.0";

const child = spawn("npx", ["next", "start", "-H", host, "-p", String(port)], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
child.on("exit", (code) => process.exit(code ?? 0));
