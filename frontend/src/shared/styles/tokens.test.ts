import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const srcDir = path.resolve(import.meta.dirname, "../..");
const tokensCss = readFileSync(path.join(import.meta.dirname, "tokens.css"), "utf8");
const sources = readdirSync(srcDir, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.(css|tsx?)$/.test(file))
  .map((file) => [file, readFileSync(path.join(srcDir, file), "utf8")] as const);

const COLOR_VALUE = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|\b(?:white|black)\b(?!-)/i;

// Colors that look the same in both modes on purpose (Decision 15, the brand colors and the fills under white text).
const SAME_IN_BOTH_MODES = new Set([
  "--midnight",
  "--mist",
  "--nav-ink-strong",
  "--nav-ink-muted",
  "--nav-hover",
  "--primary",
  "--primary-strong",
  "--secondary",
  "--tertiary",
  "--info",
  "--alert",
  "--neutral",
  "--danger",
  "--danger-strong",
  "--lost-strong",
  "--on-strong",
  "--alert-wash",
  "--alert-hover",
  "--alert-tint",
  "--info-tint",
  "--primary-tint",
  "--secondary-tint",
  "--tertiary-tint",
  "--neutral-tint",
]);

function block(selector: string): Map<string, string> {
  const start = tokensCss.indexOf(`${selector} {`);
  const body = tokensCss.slice(start, tokensCss.indexOf("\n}", start));
  return new Map([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
}

describe("color tokens", () => {
  it("keeps every color in tokens.css", () => {
    const offenders = sources
      .filter(([file]) => !file.endsWith("tokens.css") && !/\.test\.tsx?$/.test(file))
      .flatMap(([file, text]) =>
        text
          .split("\n")
          .filter((line) => COLOR_VALUE.test(line))
          .map((line) => `${file}: ${line.trim()}`),
      );
    expect(offenders).toEqual([]);
  });

  it("gives every mode-dependent color a dark value", () => {
    const light = block(":root");
    const dark = block(':root[data-theme="dark"]');
    const missing = [...light]
      .filter(([name, value]) => COLOR_VALUE.test(value) && !SAME_IN_BOTH_MODES.has(name) && !dark.has(name))
      .map(([name]) => name);
    expect(missing).toEqual([]);
  });

  it("defines every token the spec names", () => {
    // The spec has named tokens the build later renamed, so a stale name fails here.
    const spec = readFileSync(path.resolve(srcDir, "../../docs/spec.md"), "utf8");
    const light = block(":root");
    const named = new Set([...spec.matchAll(/`(--[a-z0-9-]+)`/g)].map((m) => m[1]!));
    expect(named.size).toBeGreaterThan(0);
    expect([...named].filter((name) => !light.has(name))).toEqual([]);
  });

  it("only overrides colors that exist in light mode", () => {
    const light = block(":root");
    expect([...block(':root[data-theme="dark"]').keys()].filter((name) => !light.has(name))).toEqual([]);
  });
});
