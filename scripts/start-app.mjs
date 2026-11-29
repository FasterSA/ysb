#!/usr/bin/env node
/**
 * Cross-platform Next.js production launcher for Railway & local runs.
 * Binds 0.0.0.0 and respects Railway's injected PORT environment variable.
 */
import { spawn } from "node:child_process";

const defaultPort = process.argv[2] ?? "3000";
const port = process.env.PORT || defaultPort;
const host = process.env.HOSTNAME || "0.0.0.0";

const child = spawn("npx", ["next", "start", "-H", host, "-p", String(port)], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
child.on("exit", (code) => process.exit(code ?? 0));
