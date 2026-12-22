import { describe, expect, it } from "vitest";
import { emailProblem, websiteProblem } from "./validation";

describe("websites", () => {
  it.each([
    "",
    "example.com",
    "www.example.com/path",
    "https://example.com",
    "http://example.com",
    "example.com:8080",
    "localhost:3000",
  ])("accepts %s", (url) => expect(websiteProblem(url)).toBeNull());

  it.each([
    ["javascript:alert(1)", "Websites must start with http:// or https://."],
    ["data:text/html,x", "Websites must start with http:// or https://."],
    ["ftp://example.com", "Websites must start with http:// or https://."],
    ["not a url", "Enter a web address like example.com, with no spaces."],
    ["nodots", "Enter a web address like example.com."],
    ["https://", "Enter a web address like example.com."],
  ])("refuses %s", (url, message) => expect(websiteProblem(url)).toBe(message));
});

describe("emails", () => {
  it("accepts good ones and blanks", () => {
    expect(emailProblem("")).toBeNull();
    expect(emailProblem("priya@harbor.example")).toBeNull();
  });

  it("refuses bad ones", () => {
    expect(emailProblem("plain")).toMatch(/email address/);
    expect(emailProblem("a@b")).toMatch(/email address/);
  });
});
