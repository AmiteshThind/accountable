// PreToolUse hook: refuses any change to .env (or .env.local and the like; .env.example is
// allowed), whether through a file tool or a shell command that writes to it.
import { readFileSync } from "node:fs";
import path from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const tool = input.tool_name ?? "";
const args = input.tool_input ?? {};

const isEnvFile = (file) => {
  const name = path.basename(String(file));
  return name === ".env" || (name.startsWith(".env.") && name !== ".env.example");
};

// A shell command that names a .env file and could write to, move or delete it.
const ENV_IN_COMMAND = /(^|[\s"'=/<>|;&(])\.env(\.(?!example\b)[\w.-]+)?(?=$|[\s"';|&)<>])/;
const WRITES = /(>|\btee\b|\bsed\s+(-\w*\s+)*-i|\bperl\s+-\w*i|\bmv\b|\bcp\b|\brm\b|\btruncate\b|\bdd\b|\bln\b|\bchmod\b|\btouch\b|\bln\b|writeFile|open\()/;

let blocked = false;
if (["Edit", "Write", "MultiEdit", "NotebookEdit"].includes(tool)) {
  blocked = isEnvFile(args.file_path ?? args.notebook_path ?? "");
} else if (tool === "Bash" || tool === "PowerShell") {
  const command = String(args.command ?? "");
  blocked = ENV_IN_COMMAND.test(command) && WRITES.test(command);
}

if (blocked) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          ".env holds local secrets and is never edited by the agent. Ask the user to change it themselves.",
      },
    }),
  );
}
