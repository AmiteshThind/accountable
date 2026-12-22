// Stop hook: runs `npm run check:quick` when Claude finishes a turn. If it fails, the
// failure goes back to Claude to fix. It blocks only once: when Claude stops again after
// being blocked (stop_hook_active), it lets it stop, so it can't loop forever.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const run = spawnSync("npm", ["run", "check:quick"], {
  // The project root, not the shell's current folder: check:quick only exists at the root.
  cwd: process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd(),
  encoding: "utf8",
  shell: process.platform === "win32",
  maxBuffer: 64 * 1024 * 1024,
});
if (run.status === 0) process.exit(0);

// Only the end of the output, where the failure is, without terminal colours.
const output = `${run.stdout ?? ""}${run.stderr ?? ""}${run.error ? String(run.error) : ""}`
  .replace(/\x1b\[[0-9;]*m/g, "")
  .split("\n")
  .slice(-80)
  .join("\n");
console.log(
  JSON.stringify({
    decision: "block",
    reason: `npm run check:quick failed. Fix the failure, without weakening any rule, then finish.\n\n${output}`,
  }),
);
