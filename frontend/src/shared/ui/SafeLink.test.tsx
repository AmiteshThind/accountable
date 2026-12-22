import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { displayUrl, SafeLink, safeHref } from "./SafeLink";

describe("SafeLink", () => {
  it.each(["https://example.com", "http://example.com/path"])("links %s in a new tab", (url) => {
    render(<SafeLink href={url} />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", new URL(url).href);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it.each([
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:x",
    "not a url",
    "",
  ])("never links %s", (url) => {
    render(<SafeLink href={url}>text</SafeLink>);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(safeHref(url)).toBeNull();
  });

  it("shows addresses without the scheme", () => {
    expect(displayUrl("https://northwind.example/")).toBe("northwind.example");
    render(<SafeLink href="https://northwind.example" />);
    expect(screen.getByRole("link")).toHaveTextContent("northwind.example");
  });
});
